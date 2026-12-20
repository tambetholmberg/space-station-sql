-- Kalev-7 station database: schema.
-- The rows of game data are added by the mission issues.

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
  code      TEXT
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
