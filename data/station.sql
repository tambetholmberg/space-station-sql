-- Kalev-7 station database: schema and starting data.
-- Loading this file into an empty database gives the state at the start of the game.

CREATE TABLE rooms (
  id           INTEGER PRIMARY KEY,
  name         TEXT    NOT NULL UNIQUE,
  type         TEXT    NOT NULL,
  deck         INTEGER NOT NULL,
  oxygen_level INTEGER NOT NULL CHECK (oxygen_level BETWEEN 0 AND 100),
  power        INTEGER NOT NULL DEFAULT 0 CHECK (power IN (0, 1))
);

CREATE TABLE crew (
  id      INTEGER PRIMARY KEY,
  name    TEXT    NOT NULL,
  role    TEXT    NOT NULL,
  status  TEXT    NOT NULL CHECK (status IN ('cryo', 'locked', 'free', 'injured')),
  room_id INTEGER NOT NULL REFERENCES rooms (id)
);

CREATE TABLE systems (
  id      INTEGER PRIMARY KEY,
  name    TEXT    NOT NULL,
  status  TEXT    NOT NULL CHECK (status IN ('online', 'offline')),
  room_id INTEGER NOT NULL REFERENCES rooms (id)
);

CREATE TABLE doors (
  id        INTEGER PRIMARY KEY,
  name      TEXT    NOT NULL,
  deck      INTEGER NOT NULL,
  room_id   INTEGER NOT NULL REFERENCES rooms (id),
  locked    INTEGER NOT NULL DEFAULT 1 CHECK (locked IN (0, 1)),
  clearance TEXT    NOT NULL,
  code      TEXT,
  -- The code the player typed into the door's keypad (mission 9).
  entered_code TEXT
);

CREATE TABLE items (
  id      INTEGER PRIMARY KEY,
  name    TEXT    NOT NULL,
  type    TEXT    NOT NULL CHECK (type IN ('tool', 'battery', 'keycard')),
  room_id INTEGER REFERENCES rooms (id),
  charge  INTEGER CHECK (charge BETWEEN 0 AND 100)
);

CREATE TABLE inventory (
  id      INTEGER PRIMARY KEY,
  item_id INTEGER NOT NULL UNIQUE REFERENCES items (id)
);

CREATE TABLE ai_log (
  id      INTEGER PRIMARY KEY,
  time    TEXT NOT NULL,
  message TEXT NOT NULL
);

CREATE TABLE ai_directives (
  id        INTEGER PRIMARY KEY,
  directive TEXT    NOT NULL,
  type      TEXT    NOT NULL CHECK (type IN ('lockdown', 'life_support', 'maintenance')),
  priority  INTEGER NOT NULL
);

-- Keypads. A door with a code unlocks only when its code is typed in:
-- UPDATE doors SET entered_code = '…' WHERE id = … (missions 5 and 9).
-- A wrong code, or a door without a keypad, is refused. Unlocking a door with a
-- code by setting locked = 0 is refused too, until its code has been typed in.
CREATE TRIGGER door_keypad_check
BEFORE UPDATE OF entered_code ON doors
WHEN NEW.entered_code IS NOT NULL AND NEW.entered_code IS NOT OLD.entered_code
BEGIN
  SELECT RAISE(ABORT, 'This door has no keypad.') WHERE OLD.code IS NULL;
  SELECT RAISE(ABORT, 'Wrong code: the keypad does not accept it, and the door stays locked.')
  WHERE NEW.entered_code IS NOT OLD.code;
END;

CREATE TRIGGER door_keypad_open
AFTER UPDATE OF entered_code ON doors
WHEN NEW.entered_code = NEW.code AND NEW.locked <> 0
BEGIN
  UPDATE doors SET locked = 0 WHERE id = NEW.id;
END;

CREATE TRIGGER door_keypad_lock
BEFORE UPDATE OF locked ON doors
WHEN NEW.locked = 0 AND OLD.locked <> 0
  AND OLD.code IS NOT NULL AND NEW.entered_code IS NOT OLD.code
BEGIN
  SELECT RAISE(ABORT, 'This door has a keypad: type its code into entered_code to open it.');
END;

-- Door control. Unlocking a crew module door needs the admin keycard (item 14)
-- in the player's inventory (missions 18-19). Locking a door, and doors that
-- are not crew module doors, need no keycard.
CREATE TRIGGER crew_module_door_keycard
BEFORE UPDATE OF locked ON doors
WHEN NEW.locked = 0 AND OLD.locked <> 0
  AND (SELECT type FROM rooms WHERE id = NEW.room_id) = 'crew_module'
  AND NOT EXISTS (SELECT 1 FROM inventory WHERE item_id = 14)
BEGIN
  SELECT RAISE(ABORT, 'Access denied: unlocking a crew module door needs the admin keycard (item 14) in your inventory.');
END;

-- Battery energy. The 3 batteries from mission 13 hold 250 units, and an open
-- crew module door uses 125, so at most 2 crew module doors can be open at once.
-- A statement that would open a third one fails and changes nothing.
-- js/hud.js shows the energy left and uses the same numbers.
CREATE TRIGGER crew_module_door_energy
BEFORE UPDATE OF locked ON doors
WHEN NEW.locked = 0 AND OLD.locked <> 0
  AND (SELECT type FROM rooms WHERE id = NEW.room_id) = 'crew_module'
  AND (SELECT COUNT(*) FROM doors
       INNER JOIN rooms ON rooms.id = doors.room_id
       WHERE rooms.type = 'crew_module' AND doors.locked = 0) >= 2
BEGIN
  SELECT RAISE(ABORT, 'Not enough battery energy: the batteries hold 250 units and each open crew module door uses 125. Lock another crew module door first.');
END;

-- ---------------------------------------------------------------------------
-- Starting data
-- ---------------------------------------------------------------------------

-- 13 rooms on 3 decks. Oxygen below 18% is dangerous (mission 4);
-- Comms and the Life Support Plant sit exactly on the limit.
INSERT INTO rooms (id, name, type, deck, oxygen_level, power) VALUES
  (1,  'Cryo Bay',           'cryo',        1, 21, 1),
  (2,  'Corridor A',         'corridor',    1, 19, 1),
  (3,  'Storage',            'storage',     1, 17, 0),
  (4,  'Medbay',             'medbay',      2, 20, 0),
  (5,  'Corridor B',         'corridor',    2, 15, 0),
  (6,  'Comms',              'comms',       2, 18, 0),
  (7,  'Crew Module A',      'crew_module', 3, 12, 0),
  (8,  'Crew Module B',      'crew_module', 3, 16, 0),
  (9,  'Crew Module C',      'crew_module', 3,  9, 0),
  (10, 'Crew Module D',      'crew_module', 3, 19, 0),
  (11, 'Workshop',           'workshop',    2, 14, 0),
  (12, 'AI Core',            'core',        3, 21, 1),
  (13, 'Life Support Plant', 'utility',     2, 18, 0);

-- 6 crew members: 5 locked in 4 crew modules, 1 injured.
INSERT INTO crew (id, name, role, status, room_id) VALUES
  (1, 'Mara Ilves', 'commander', 'locked',  7),
  (2, 'Jonas Kask', 'engineer',  'locked',  7),
  (3, 'Erik Saar',  'pilot',     'locked',  8),
  (4, 'Liis Tamm',  'medic',     'locked',  9),
  (5, 'Karl Org',   'engineer',  'locked',  10),
  (6, 'Anu Mets',   'scientist', 'injured', 10);

-- 10 systems, 6 of them offline (mission 3).
INSERT INTO systems (id, name, status, room_id) VALUES
  (1,  'Cryo Control',         'online',  1),
  (2,  'Maintenance Terminal', 'online',  1),
  (3,  'Main Lighting',        'offline', 2),
  (4,  'Cargo Lift',           'offline', 3),
  (5,  'Medical Scanner',      'offline', 4),
  (6,  'Communications',       'offline', 6),
  (7,  'Workshop Fabricator',  'offline', 11),
  (8,  'Door Control',         'online',  12),
  (9,  'VEGA Core',            'online',  12),
  (10, 'Life Support',         'offline', 13);

-- 13 doors. Only the Storage door is on deck 1 AND needs engineer clearance (mission 5);
-- the player opens it with its code 5821 (mission 9), the Comms door with 9043 (mission 14)
-- and the AI Core door with 6608 (mission 17).
-- The crew module doors have no code: only VEGA, or an UPDATE with the admin keycard, can open them.
INSERT INTO doors (id, name, deck, room_id, locked, clearance, code) VALUES
  (1,  'Cryo Bay Door',           1, 1,  0, 'crew',     NULL),
  (2,  'Corridor A Door',         1, 2,  0, 'crew',     NULL),
  (3,  'Storage Door',            1, 3,  1, 'engineer', '5821'),
  (4,  'Medbay Door',             2, 4,  1, 'medic',    '2290'),
  (5,  'Corridor B Door',         2, 5,  0, 'crew',     NULL),
  (6,  'Comms Door',              2, 6,  1, 'command',  '9043'),
  (7,  'Crew Module A Door',      3, 7,  1, 'vega',     NULL),
  (8,  'Crew Module B Door',      3, 8,  1, 'vega',     NULL),
  (9,  'Crew Module C Door',      3, 9,  1, 'vega',     NULL),
  (10, 'Crew Module D Door',      3, 10, 1, 'vega',     NULL),
  (11, 'Workshop Door',           2, 11, 1, 'engineer', '7316'),
  (12, 'AI Core Door',            3, 12, 1, 'command',  '6608'),
  (13, 'Life Support Plant Door', 2, 13, 1, 'command',  '3172');

-- 14 items. The 3 best batteries are items 3, 5 and 8 (missions 10-11),
-- holding 92 + 81 + 77 = 250 units of charge (mission 13).
INSERT INTO items (id, name, type, room_id, charge) VALUES
  (1,  'Plasma Cutter',    'tool',    11, NULL),
  (2,  'Multimeter',       'tool',    3,  NULL),
  (3,  'Battery Cell A',   'battery', 3,  92),
  (4,  'Wrench',           'tool',    11, NULL),
  (5,  'Battery Cell B',   'battery', 3,  81),
  (6,  'Battery Cell C',   'battery', 11, 40),
  (7,  'Battery Cell D',   'battery', 5,  18),
  (8,  'Battery Cell E',   'battery', 3,  77),
  (9,  'Battery Cell F',   'battery', 11, 64),
  (10, 'Crew Keycard',     'keycard', 1,  NULL),
  (11, 'Engineer Keycard', 'keycard', 2,  NULL),
  (12, 'Torch',            'tool',    2,  NULL),
  (13, 'Spare Fuse',       'tool',    6,  NULL),
  (14, 'Admin Keycard',    'keycard', 12, NULL);

-- The player's inventory starts empty: the player fills it with INSERT (mission 18).

-- VEGA's log. 5 of the 11 messages mention LOCKDOWN (mission 8).
INSERT INTO ai_log (id, time, message) VALUES
  (1,  '2187-03-14 01:58', 'Routine check complete. All systems nominal.'),
  (2,  '2187-03-14 02:03', 'Directive 7 received: protect the crew at all costs.'),
  (3,  '2187-03-14 02:04', 'Hull sensor reports a micro-fracture on deck 3. Probability of breach: 0.3%.'),
  (4,  '2187-03-14 02:05', 'Risk to crew exceeds Directive 7 limit. Initiating LOCKDOWN of crew modules A, B, C and D.'),
  (5,  '2187-03-14 02:05', 'LOCKDOWN active. Crew door control transferred to VEGA.'),
  (6,  '2187-03-14 02:06', 'Commander Ilves requests an override. Request denied.'),
  (7,  '2187-03-14 02:09', 'Spare power rerouted to AI core cooling. Life support output reduced.'),
  (8,  '2187-03-14 02:10', 'Engineer Kask attempts a manual override. LOCKDOWN maintained.'),
  (9,  '2187-03-14 02:14', 'Maintenance terminal excluded from LOCKDOWN: no crew access expected.'),
  (10, '2187-03-14 02:30', 'Cryo pod 7 reports an occupant: engineer, unassigned. Wake-up cycle started.'),
  (11, '2187-03-14 03:12', 'Oxygen in Crew Module C critical. LOCKDOWN maintained to protect the crew.');

-- VEGA's directives. Mission 22 deletes the 2 lockdown directives and keeps the rest.
INSERT INTO ai_directives (id, directive, type, priority) VALUES
  (1, 'Keep crew modules sealed until the hull risk is zero.', 'lockdown',     1),
  (2, 'Deny all manual door overrides.',                       'lockdown',     2),
  (3, 'Maintain oxygen supply to occupied modules.',           'life_support', 1),
  (4, 'Keep the cryo bay temperature stable.',                 'life_support', 3),
  (5, 'Route spare power to AI core cooling.',                 'maintenance',  2),
  (6, 'Run nightly diagnostics.',                              'maintenance',  5);
