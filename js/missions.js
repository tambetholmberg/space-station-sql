// The missions and how a query result is checked against a mission goal.
// A query is checked by its result, not by its text, so any correct query passes.

export const TOTAL_MISSIONS = 22;

/** Where the player is on the station map during each section. */
export const SECTION_ROOMS = {
  "Cryo Bay": "Cryo Bay",
  Corridors: "Corridor A",
  Storage: "Storage",
  Comms: "Comms",
  "AI Core": "AI Core",
};

/**
 * How a mission is checked:
 * - "exact": the result has the same columns (in any order) and the same rows
 *   (in any order) as the expected query.
 * - "rows": the result finds the expected rows. Each column of the expected
 *   query identifies the rows (such as `id` or `name`). The result passes when
 *   one of its columns, whatever its name, holds exactly the values of one of
 *   those columns (in any order). Other columns are free.
 * - "value": the result is one row with one value, the same as the expected
 *   query's value. The column name is free, so an alias is fine.
 * - "values": the result has the expected number of rows, and some of its
 *   columns hold exactly the expected query's rows (in any order). Column
 *   names and order are free, so a join's two `name` columns are fine.
 * - "state": for statements that change the database. After any successful
 *   statement, `sql` must return 1 (true) for the database as it is now.
 * With `ordered: true` the rows must also come in the expected order.
 * With `reads`, the query must also read these table columns ("table.column")
 * or at least one column of these tables ("table"). SQLite reports what a query
 * reads, so a query that only types the answer, such as `SELECT 250`, fails.
 *
 * Each mission has 3 hints, from the least to the most help: where the data is,
 * which SQL to use, and a query with blanks (…) to fill in, never the answer.
 * Goals and hints are in English (en) and Estonian (et). The SQL in the last
 * hint is the same in both, because the database stays in English.
 */
export const MISSIONS = [
  {
    number: 1,
    section: "Cryo Bay",
    goal: {
      en: "You are awake, but the station is quiet. See which systems the station has: show the name and status of each system.",
      et: "Oled ärkvel, kuid jaam on vaikne. Uuri, millised süsteemid jaamas on: näita iga süsteemi nime ja olekut.",
    },
    hints: {
      en: [
        "The station's systems are in the systems table: see the schema panel.",
        "List the columns you want after SELECT, separated by a comma, and the table after FROM.",
        "SELECT …, … FROM systems;",
      ],
      et: [
        "Jaama süsteemid on tabelis systems: vaata skeemi paneeli.",
        "Kirjuta SELECT-i järele vajalikud veerud komaga eraldatult ja FROM-i järele tabel.",
        "SELECT …, … FROM systems;",
      ],
    },
    check: { match: "exact", sql: "SELECT name, status FROM systems", reads: ["systems"] },
  },
  {
    number: 2,
    section: "Cryo Bay",
    goal: {
      en: "Find out which decks the station has. List each deck only once.",
      et: "Uuri, millised tekid jaamas on. Näita iga tekki ainult üks kord.",
    },
    hints: {
      en: [
        "The deck is a column of the rooms table.",
        "DISTINCT after SELECT removes repeated values.",
        "SELECT DISTINCT … FROM rooms;",
      ],
      et: [
        "Tekk on tabeli rooms veerg deck.",
        "DISTINCT SELECT-i järel eemaldab korduvad väärtused.",
        "SELECT DISTINCT … FROM rooms;",
      ],
    },
    check: { match: "exact", sql: "SELECT DISTINCT deck FROM rooms", reads: ["rooms.deck"] },
  },
  {
    number: 3,
    section: "Cryo Bay",
    goal: {
      en: "Something is wrong. Find the systems that are offline.",
      et: "Midagi on valesti. Leia süsteemid, mis ei tööta (offline).",
    },
    hints: {
      en: [
        "The status column of the systems table says online or offline.",
        "WHERE keeps only the rows that meet a condition. Put text in single quotes.",
        "SELECT * FROM systems WHERE status = '…';",
      ],
      et: [
        "Tabeli systems veerg status ütleb, kas süsteem on online või offline.",
        "WHERE jätab alles ainult tingimusele vastavad read. Pane tekst ülakomade vahele.",
        "SELECT * FROM systems WHERE status = '…';",
      ],
    },
    check: { match: "rows", sql: "SELECT id, name FROM systems WHERE status = 'offline'", reads: ["systems"] },
  },
  {
    number: 4,
    section: "Cryo Bay",
    goal: {
      en: "Your suit warns about the air. Find the rooms with less than 18% oxygen.",
      et: "Skafander hoiatab õhu eest. Leia ruumid, kus on alla 18% hapnikku.",
    },
    hints: {
      en: [
        "The rooms table has an oxygen_level column.",
        "Compare with < in WHERE. A room with exactly 18% is not dangerous.",
        "SELECT * FROM rooms WHERE oxygen_level … 18;",
      ],
      et: [
        "Tabelis rooms on veerg oxygen_level.",
        "Võrdle WHERE-is märgiga <. Ruum, kus on täpselt 18%, ei ole ohtlik.",
        "SELECT * FROM rooms WHERE oxygen_level … 18;",
      ],
    },
    check: { match: "rows", sql: "SELECT id, name FROM rooms WHERE oxygen_level < 18", reads: ["rooms"] },
  },
  {
    number: 5,
    section: "Corridors",
    goal: {
      en: "The batteries you need are in Storage, behind a locked door with a keypad. Find the code of the door on deck 1 that needs engineer clearance, and remember it.",
      et: "Vajalikud akud on laos (Storage), koodilukuga ukse taga. Leia tekil 1 asuva ukse kood, mis nõuab inseneri luba (engineer), ja jäta see meelde.",
    },
    hints: {
      en: [
        "The doors table has deck, clearance and code columns.",
        "AND joins two conditions: both must be true.",
        "SELECT code FROM doors WHERE deck = … AND clearance = '…';",
      ],
      et: [
        "Tabelis doors on veerud deck, clearance ja code.",
        "AND ühendab kaks tingimust: mõlemad peavad olema tõesed.",
        "SELECT code FROM doors WHERE deck = … AND clearance = '…';",
      ],
    },
    // The goal is the code itself, so only the code column identifies the answer.
    check: { match: "rows", sql: "SELECT code FROM doors WHERE deck = 1 AND clearance = 'engineer'", reads: ["doors.code"] },
  },
  {
    number: 6,
    section: "Corridors",
    goal: {
      en: "You need people who can repair the station and treat the injured. Find all medics and engineers in the crew.",
      et: "Vajad inimesi, kes oskavad jaama parandada ja vigastatuid ravida. Leia meeskonnast kõik meedikud (medic) ja insenerid (engineer).",
    },
    hints: {
      en: [
        "The role column of the crew table says what each crew member does.",
        "OR joins two conditions: one of them is enough.",
        "SELECT * FROM crew WHERE role = 'medic' OR role = '…';",
      ],
      et: [
        "Tabeli crew veerg role ütleb, mida iga meeskonnaliige teeb.",
        "OR ühendab kaks tingimust: piisab, kui üks neist on tõene.",
        "SELECT * FROM crew WHERE role = 'medic' OR role = '…';",
      ],
    },
    check: { match: "rows", sql: "SELECT id, name FROM crew WHERE role = 'medic' OR role = 'engineer'", reads: ["crew"] },
  },
  {
    number: 7,
    section: "Corridors",
    goal: {
      en: "You will need equipment. Find the items that are tools or batteries.",
      et: "Sul läheb vaja varustust. Leia esemed, mis on tööriistad (tool) või akud (battery).",
    },
    hints: {
      en: [
        "The type column of the items table is tool, battery or keycard.",
        "IN (…) matches any value in a list.",
        "SELECT * FROM items WHERE type IN ('…', '…');",
      ],
      et: [
        "Tabeli items veerg type on tool, battery või keycard.",
        "IN (…) sobib iga loendis oleva väärtusega.",
        "SELECT * FROM items WHERE type IN ('…', '…');",
      ],
    },
    check: { match: "rows", sql: "SELECT id, name FROM items WHERE type IN ('tool', 'battery')", reads: ["items"] },
  },
  {
    number: 8,
    section: "Corridors",
    goal: {
      en: "Why is the crew locked in? Find the messages in VEGA's log that mention LOCKDOWN.",
      et: "Miks on meeskond lukus? Leia VEGA logist teated, milles on sõna LOCKDOWN.",
    },
    hints: {
      en: [
        "VEGA's log is the ai_log table, and its text is in the message column.",
        "LIKE compares text with a pattern. % stands for any text, so '%WORD%' finds WORD anywhere.",
        "SELECT * FROM ai_log WHERE message LIKE '%…%';",
      ],
      et: [
        "VEGA logi on tabel ai_log ja selle tekst on veerus message.",
        "LIKE võrdleb teksti mustriga. % tähendab mis tahes teksti, nii et '%SÕNA%' leiab SÕNA ükskõik kust.",
        "SELECT * FROM ai_log WHERE message LIKE '%…%';",
      ],
    },
    check: { match: "rows", sql: "SELECT id, message FROM ai_log WHERE message LIKE '%LOCKDOWN%'", reads: ["ai_log"] },
  },
  {
    number: 9,
    section: "Corridors",
    goal: {
      en: "Open the Storage door: type the code you found into its keypad. A wrong code is refused, and every try uses oxygen.",
      et: "Ava lao (Storage) uks: trüki leitud kood selle koodilukku. Vale koodi lukk ei võta ja iga katse kulutab hapnikku.",
    },
    hints: {
      en: [
        "The doors table has an entered_code column: what you type into a door's keypad. You also need the Storage door's id.",
        "UPDATE … SET column = value WHERE … changes only the rows you choose. Put the code in single quotes.",
        "UPDATE doors SET entered_code = '…' WHERE id = …;",
      ],
      et: [
        "Tabelis doors on veerg entered_code: see, mida ukse koodilukku trükid. Vaja on ka lao ukse id-d.",
        "UPDATE … SET veerg = väärtus WHERE … muudab ainult valitud ridu. Pane kood ülakomade vahele.",
        "UPDATE doors SET entered_code = '…' WHERE id = …;",
      ],
    },
    check: { match: "state", sql: "SELECT locked = 0 FROM doors WHERE id = 3" },
  },
  {
    number: 10,
    section: "Storage",
    goal: {
      en: "The cargo lift to the upper decks has no power, but Storage is full of batteries. Sort the batteries by charge, from the fullest to the emptiest.",
      et: "Kaubaliftil ülemistele tekkidele pole voolu, kuid ladu on akusid täis. Järjesta akud laengu järgi, täiest tühjani.",
    },
    hints: {
      en: [
        "Batteries are the items whose type is 'battery'. Their charge is in the charge column.",
        "ORDER BY sorts the rows. DESC sorts from the largest value to the smallest.",
        "SELECT * FROM items WHERE type = 'battery' ORDER BY … DESC;",
      ],
      et: [
        "Akud on esemed, mille type on 'battery'. Nende laeng on veerus charge.",
        "ORDER BY järjestab read. DESC järjestab suurimast väärtusest väikseimani.",
        "SELECT * FROM items WHERE type = 'battery' ORDER BY … DESC;",
      ],
    },
    check: {
      // The sorted charges alone also show the batteries in the right order.
      match: "rows",
      ordered: true,
      sql: "SELECT id, name, charge FROM items WHERE type = 'battery' ORDER BY charge DESC",
      reads: ["items.charge"],
    },
  },
  {
    number: 11,
    section: "Storage",
    goal: {
      en: "The cargo lift has room for only 3 batteries. Find the 3 batteries with the most charge.",
      et: "Kaubalifti mahub ainult 3 akut. Leia 3 kõige suurema laenguga akut.",
    },
    hints: {
      en: [
        "Start from your query for mission 10.",
        "LIMIT at the end keeps only the first rows.",
        "SELECT * FROM items WHERE type = 'battery' ORDER BY charge DESC LIMIT …;",
      ],
      et: [
        "Alusta oma missiooni 10 päringust.",
        "LIMIT päringu lõpus jätab alles ainult esimesed read.",
        "SELECT * FROM items WHERE type = 'battery' ORDER BY charge DESC LIMIT …;",
      ],
    },
    check: {
      match: "rows",
      sql: "SELECT id, name, charge FROM items WHERE type = 'battery' ORDER BY charge DESC LIMIT 3",
      reads: ["items.charge"],
    },
  },
  {
    number: 12,
    section: "Storage",
    goal: {
      en: "How many people are waiting for you? Count the crew members who are locked in.",
      et: "Kui palju inimesi sind ootab? Loenda lukus olevad meeskonnaliikmed.",
    },
    hints: {
      en: [
        "In the crew table, the status of a locked-in crew member is 'locked'.",
        "COUNT(*) counts the rows instead of showing them.",
        "SELECT COUNT(*) FROM crew WHERE status = '…';",
      ],
      et: [
        "Tabelis crew on lukus oleva meeskonnaliikme status 'locked'.",
        "COUNT(*) loendab read, selle asemel et neid näidata.",
        "SELECT COUNT(*) FROM crew WHERE status = '…';",
      ],
    },
    check: { match: "value", sql: "SELECT COUNT(*) FROM crew WHERE status = 'locked'", reads: ["crew.status"] },
  },
  {
    number: 13,
    section: "Storage",
    goal: {
      en: "The cargo lift needs 250 units of energy. Add up the charge of the 3 batteries you found in mission 11.",
      et: "Kaubalift vajab 250 ühikut energiat. Liida kokku missioonis 11 leitud 3 aku laeng.",
    },
    hints: {
      en: [
        "Use the ids of the 3 batteries from mission 11. Their energy is in the charge column.",
        "SUM(column) adds up the values of a column. IN picks the items.",
        "SELECT SUM(charge) FROM items WHERE id IN (…);",
      ],
      et: [
        "Kasuta missioonis 11 leitud 3 aku id-sid. Nende energia on veerus charge.",
        "SUM(veerg) liidab kokku veeru väärtused. IN valib esemed.",
        "SELECT SUM(charge) FROM items WHERE id IN (…);",
      ],
    },
    check: { match: "value", sql: "SELECT SUM(charge) FROM items WHERE id IN (3, 5, 8)", reads: ["items.charge"] },
  },
  {
    number: 14,
    section: "Storage",
    goal: {
      en: "The batteries power the cargo lift, and it takes you up to deck 2. The Comms door is locked: find its keypad code and open it.",
      et: "Akud annavad kaubaliftile voolu ja lift viib sind tekile 2. Comms'i uks on lukus: leia selle koodiluku kood ja ava uks.",
    },
    hints: {
      en: [
        "The doors table has the name and code of every door.",
        "First find the code with SELECT. Then UPDATE the door's entered_code, as you did in mission 9.",
        "UPDATE doors SET entered_code = '…' WHERE name = 'Comms Door';",
      ],
      et: [
        "Tabelis doors on iga ukse nimi ja kood.",
        "Leia kõigepealt kood SELECT-iga. Siis muuda UPDATE-iga ukse entered_code'i, nagu missioonis 9.",
        "UPDATE doors SET entered_code = '…' WHERE name = 'Comms Door';",
      ],
    },
    check: { match: "state", sql: "SELECT locked = 0 FROM doors WHERE id = 6" },
  },
  {
    number: 15,
    section: "Comms",
    goal: {
      en: "The comms console shows only room numbers. Join the crew to their rooms: show each crew member's name, the name of their room and its oxygen level.",
      et: "Sidepult näitab ainult ruumide numbreid. Ühenda meeskond nende ruumidega: näita iga meeskonnaliikme nime, tema ruumi nime ja ruumi hapnikutaset.",
    },
    hints: {
      en: [
        "crew.room_id points to rooms.id: see the arrow in the schema panel.",
        "INNER JOIN … ON joins the rows of two tables that match. Write table.column when both tables have a column with the same name.",
        "SELECT crew.name, rooms.name, rooms.oxygen_level FROM crew INNER JOIN rooms ON crew.room_id = …;",
      ],
      et: [
        "crew.room_id osutab rooms.id-le: vaata noolt skeemi paneelis.",
        "INNER JOIN … ON ühendab kahe tabeli sobivad read. Kirjuta tabel.veerg, kui mõlemas tabelis on sama nimega veerg.",
        "SELECT crew.name, rooms.name, rooms.oxygen_level FROM crew INNER JOIN rooms ON crew.room_id = …;",
      ],
    },
    check: {
      match: "values",
      sql: "SELECT crew.name, rooms.name, rooms.oxygen_level FROM crew INNER JOIN rooms ON crew.room_id = rooms.id",
      reads: ["crew", "rooms"],
    },
  },
  {
    number: 16,
    section: "Comms",
    goal: {
      en: "You can open only some of the crew modules. Count the locked-in people in each module, and show each module by its name.",
      et: "Saad avada ainult mõned meeskonnamoodulid. Loenda igas moodulis lukus olevad inimesed ja näita iga moodulit tema nimega.",
    },
    hints: {
      en: [
        "Join crew to rooms as in mission 15, and keep only the crew members whose status is 'locked'.",
        "GROUP BY puts the rows with the same value into one group, and COUNT(*) then counts each group.",
        "SELECT rooms.name, COUNT(*) FROM crew INNER JOIN rooms ON crew.room_id = rooms.id WHERE crew.status = 'locked' GROUP BY …;",
      ],
      et: [
        "Ühenda crew ja rooms nagu missioonis 15 ning jäta alles ainult meeskonnaliikmed, kelle status on 'locked'.",
        "GROUP BY paneb sama väärtusega read ühte rühma ja COUNT(*) loendab siis iga rühma.",
        "SELECT rooms.name, COUNT(*) FROM crew INNER JOIN rooms ON crew.room_id = rooms.id WHERE crew.status = 'locked' GROUP BY …;",
      ],
    },
    check: {
      match: "values",
      sql: "SELECT rooms.name, COUNT(*) FROM crew INNER JOIN rooms ON crew.room_id = rooms.id WHERE crew.status = 'locked' GROUP BY rooms.name",
      reads: ["crew", "rooms"],
    },
  },
  {
    number: 17,
    section: "Comms",
    goal: {
      en: "You know where the crew is. Now go up to deck 3: the AI Core door is locked. Find its keypad code and open it.",
      et: "Tead nüüd, kus meeskond on. Mine üles tekile 3: AI Core'i uks on lukus. Leia selle koodiluku kood ja ava uks.",
    },
    hints: {
      en: [
        "The AI Core door is the door of the room called AI Core. The doors table has its code.",
        "Find the code with SELECT, then type it into entered_code with UPDATE.",
        "UPDATE doors SET entered_code = '…' WHERE name = '…';",
      ],
      et: [
        "AI Core'i uks on ruumi AI Core uks. Selle kood on tabelis doors.",
        "Leia kood SELECT-iga ja trüki see siis UPDATE-iga veergu entered_code.",
        "UPDATE doors SET entered_code = '…' WHERE name = '…';",
      ],
    },
    check: { match: "state", sql: "SELECT locked = 0 FROM doors WHERE id = 12" },
  },
  {
    number: 18,
    section: "AI Core",
    goal: {
      en: "You are in the AI Core. VEGA's admin keycard (item 14) lies here: add it to your inventory.",
      et: "Oled AI Core'is. VEGA administraatori võtmekaart (ese 14) on siin: lisa see oma inventari.",
    },
    hints: {
      en: [
        "Your inventory is the inventory table. Its item_id column points to items.id.",
        "INSERT INTO table (column) VALUES (value) adds a new row.",
        "INSERT INTO inventory (item_id) VALUES (…);",
      ],
      et: [
        "Sinu inventar on tabel inventory. Selle veerg item_id osutab items.id-le.",
        "INSERT INTO tabel (veerg) VALUES (väärtus) lisab uue rea.",
        "INSERT INTO inventory (item_id) VALUES (…);",
      ],
    },
    check: { match: "state", sql: "SELECT EXISTS (SELECT 1 FROM inventory WHERE item_id = 14)" },
  },
  {
    number: 19,
    section: "AI Core",
    goal: {
      en: "With the admin keycard you control the doors, but the batteries hold enough energy for only 2 crew modules. Choose 2 crew modules and unlock their doors.",
      et: "Võtmekaardiga juhid sa uksi, kuid akude energiast jätkub ainult 2 meeskonnamoodulile. Vali 2 moodulit ja ava nende uksed.",
    },
    hints: {
      en: [
        "Mission 16 showed how many people are in each module. The door of each module is in the doors table.",
        "UPDATE table SET column = value WHERE … changes rows. locked = 0 unlocks a door.",
        "UPDATE doors SET locked = 0 WHERE id IN (…, …);",
      ],
      et: [
        "Missioon 16 näitas, mitu inimest on igas moodulis. Iga mooduli uks on tabelis doors.",
        "UPDATE tabel SET veerg = väärtus WHERE … muudab ridu. locked = 0 avab ukse.",
        "UPDATE doors SET locked = 0 WHERE id IN (…, …);",
      ],
    },
    check: {
      match: "state",
      sql: "SELECT COUNT(*) = 2 FROM doors WHERE locked = 0 AND room_id IN (SELECT id FROM rooms WHERE type = 'crew_module')",
    },
  },
  {
    number: 20,
    section: "AI Core",
    goal: {
      en: "VEGA tracks the admin keycard. Remove the used keycard from your inventory.",
      et: "VEGA jälgib administraatori võtmekaarti. Eemalda kasutatud võtmekaart oma inventarist.",
    },
    hints: {
      en: [
        "The keycard is the row of the inventory table whose item_id is 14.",
        "DELETE FROM table WHERE … removes the matching rows. Without WHERE it removes all of them.",
        "DELETE FROM inventory WHERE item_id = …;",
      ],
      et: [
        "Võtmekaart on tabeli inventory rida, mille item_id on 14.",
        "DELETE FROM tabel WHERE … kustutab sobivad read. Ilma WHERE-ita kustutab see kõik read.",
        "DELETE FROM inventory WHERE item_id = …;",
      ],
    },
    check: { match: "state", sql: "SELECT NOT EXISTS (SELECT 1 FROM inventory WHERE item_id = 14)" },
  },
  {
    number: 21,
    section: "AI Core",
    goal: {
      en: "One crew member is injured. Move them to the medbay.",
      et: "Üks meeskonnaliige on vigastatud. Vii ta meditsiiniosakonda (medbay).",
    },
    hints: {
      en: [
        "The medbay is a room in the rooms table, and the injured crew member's status is 'injured'.",
        "UPDATE crew SET room_id = … moves a crew member to another room.",
        "UPDATE crew SET room_id = … WHERE status = 'injured';",
      ],
      et: [
        "Meditsiiniosakond on üks tabeli rooms ruum ja vigastatud meeskonnaliikme status on 'injured'.",
        "UPDATE crew SET room_id = … viib meeskonnaliikme teise ruumi.",
        "UPDATE crew SET room_id = … WHERE status = 'injured';",
      ],
    },
    check: {
      match: "state",
      sql: "SELECT EXISTS (SELECT 1 FROM crew INNER JOIN rooms ON crew.room_id = rooms.id WHERE crew.status = 'injured' AND rooms.type = 'medbay')",
    },
  },
  {
    number: 22,
    section: "AI Core",
    goal: {
      en: "Shut VEGA's lockdown down for good: delete its lockdown directives, but keep the life support directives so the crew can breathe.",
      et: "Lõpeta VEGA lukustus jäädavalt: kustuta selle lukustusdirektiivid (lockdown), kuid jäta alles elutagamise direktiivid (life_support), et meeskond saaks hingata.",
    },
    hints: {
      en: [
        "VEGA's rules are in the ai_directives table. Its type column says what each rule is for.",
        "DELETE with WHERE removes only the matching rows. Run a SELECT with the same WHERE first to see what you would delete.",
        "DELETE FROM ai_directives WHERE type = '…';",
      ],
      et: [
        "VEGA reeglid on tabelis ai_directives. Selle veerg type ütleb, milleks iga reegel on.",
        "DELETE koos WHERE-iga kustutab ainult sobivad read. Käivita enne sama WHERE-iga SELECT, et näha, mida kustutaksid.",
        "DELETE FROM ai_directives WHERE type = '…';",
      ],
    },
    check: {
      match: "state",
      sql: "SELECT NOT EXISTS (SELECT 1 FROM ai_directives WHERE type = 'lockdown') AND (SELECT COUNT(*) FROM ai_directives WHERE type = 'life_support') = 2",
    },
  },
];

/**
 * Keeps track of the current mission and checks query outcomes against it.
 * @param {object} db The player's database (sqlite3.oo1.DB).
 */
export function createMissionTracker(db) {
  let index = 0;

  return {
    /** The current mission, or null when every available mission is complete. */
    get current() {
      return MISSIONS[index] ?? null;
    },

    /** The section the player is in: the last one once every mission is complete. */
    get section() {
      return (MISSIONS[index] ?? MISSIONS[MISSIONS.length - 1]).section;
    },

    /** The position of the current mission in MISSIONS, for saving. */
    get index() {
      return index;
    },

    /** Continues a saved game at a mission position. */
    restore(savedIndex) {
      if (Number.isInteger(savedIndex) && savedIndex >= 0 && savedIndex <= MISSIONS.length) {
        index = savedIndex;
      }
    },

    /** Goes back to the first mission of the current section. */
    restartSection() {
      const { section } = this;
      index = MISSIONS.findIndex((mission) => mission.section === section);
    },

    /** Goes back to mission 1. */
    reset() {
      index = 0;
    },

    /**
     * Checks an outcome from the query runner. If it meets the current goal,
     * moves on to the next mission and returns the completed mission.
     * @returns {object|null}
     */
    submit(outcome) {
      const mission = MISSIONS[index];
      if (!mission || !meetsGoal(db, mission.check, outcome) || !readsData(mission.check, outcome)) return null;
      index += 1;
      return mission;
    },

    /**
     * Explains an outcome that did not complete the mission, when the reason is
     * not plain: the result is right, but it was not calculated from the data.
     * @returns {string|null} The key of the feedback text (see i18n.js).
     */
    explain(outcome) {
      const mission = MISSIONS[index];
      if (!mission || !meetsGoal(db, mission.check, outcome) || readsData(mission.check, outcome)) return null;
      return "feedback.notFromData";
    },
  };
}

/** True when the query read every table or column the check names in `reads`. */
function readsData(check, outcome) {
  if (!check.reads) return true;
  const reads = outcome.reads ?? [];
  return check.reads.every((wanted) => {
    const name = wanted.toLowerCase();
    return name.includes(".") ? reads.includes(name) : reads.some((read) => read.startsWith(`${name}.`));
  });
}

function meetsGoal(db, check, outcome) {
  if (!outcome.ok) return false;
  if (check.match === "state") return db.selectValue(check.sql) === 1;
  if (outcome.kind !== "rows") return false;

  const expected = runExpected(db, check.sql);
  const actualColumns = outcome.columns.map(normalizeName);

  if (check.match === "rows") {
    if (outcome.rows.length !== expected.rows.length) return false;
    return expected.columns.some((_, j) =>
      actualColumns.some((_, i) =>
        sameRows(column(outcome.rows, i), column(expected.rows, j), check.ordered)
      )
    );
  }

  if (check.match === "values") {
    if (outcome.rows.length !== expected.rows.length) return false;
    // For each expected column, only the result columns with the same values can match.
    const candidates = expected.columns.map((_, j) =>
      actualColumns
        .map((_, i) => i)
        .filter((i) => sameRows(column(outcome.rows, i), column(expected.rows, j)))
    );
    return someColumnChoice(candidates, (choice) =>
      sameRows(
        outcome.rows.map((row) => choice.map((i) => row[i])),
        expected.rows,
        check.ordered
      )
    );
  }

  if (check.match === "value") {
    return outcome.columns.length === 1 && sameRows(outcome.rows, expected.rows);
  }

  // "exact": same columns in any order, then the same rows in any order.
  const expectedColumns = expected.columns.map(normalizeName);
  if (actualColumns.length !== expectedColumns.length) return false;
  const order = expectedColumns.map((name) => actualColumns.indexOf(name));
  if (order.includes(-1) || new Set(order).size !== order.length) return false;

  const reordered = outcome.rows.map((row) => order.map((i) => row[i]));
  return sameRows(reordered, expected.rows, check.ordered);
}

function runExpected(db, sql) {
  const columns = [];
  const rows = db.exec({ sql, rowMode: "array", returnValue: "resultRows", columnNames: columns });
  return { columns, rows };
}

/**
 * Picks one different result column for each expected column, out of that
 * column's candidates, and returns true as soon as `test` accepts a choice.
 */
function someColumnChoice(candidates, test, choice = []) {
  if (choice.length === candidates.length) return test(choice);
  for (const i of candidates[choice.length]) {
    if (choice.includes(i)) continue;
    if (someColumnChoice(candidates, test, [...choice, i])) return true;
  }
  return false;
}

function column(rows, index) {
  return rows.map((row) => [row[index]]);
}

/** Compares two lists of rows. Unless `ordered`, their order does not matter. */
function sameRows(a, b, ordered = false) {
  if (a.length !== b.length) return false;
  const keysA = a.map((row) => JSON.stringify(row));
  const keysB = b.map((row) => JSON.stringify(row));
  if (!ordered) {
    keysA.sort();
    keysB.sort();
  }
  return keysA.every((value, i) => value === keysB[i]);
}

function normalizeName(name) {
  return String(name).toLowerCase();
}
