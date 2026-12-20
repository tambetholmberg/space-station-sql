// The missions and how a query result is checked against a mission goal.
// A query is checked by its result, not by its text, so any correct query passes.

export const TOTAL_MISSIONS = 20;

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
 */
export const MISSIONS = [
  {
    number: 1,
    section: "Cryo Bay",
    goal: "You are awake, but the station is quiet. See which systems the station has: show everything in the systems table.",
    check: { match: "exact", sql: "SELECT * FROM systems" },
  },
  {
    number: 2,
    section: "Cryo Bay",
    goal: "That is too much to read. Show only the name and status of each system.",
    check: { match: "exact", sql: "SELECT name, status FROM systems" },
  },
  {
    number: 3,
    section: "Cryo Bay",
    goal: "Find out which decks the station has. List each deck only once.",
    check: { match: "exact", sql: "SELECT DISTINCT deck FROM rooms" },
  },
  {
    number: 4,
    section: "Cryo Bay",
    goal: "Something is wrong. Find the systems that are offline.",
    check: { match: "rows", sql: "SELECT id, name FROM systems WHERE status = 'offline'" },
  },
  {
    number: 5,
    section: "Cryo Bay",
    goal: "Your suit warns about the air. Find the rooms with less than 18% oxygen.",
    check: { match: "rows", sql: "SELECT id, name FROM rooms WHERE oxygen_level < 18" },
  },
  {
    number: 6,
    section: "Corridors",
    goal: "The doors out of the corridors are locked. Find the code of the door on deck 2 that needs engineer clearance.",
    // The goal is the code itself, so only the code column identifies the answer.
    check: { match: "rows", sql: "SELECT code FROM doors WHERE deck = 2 AND clearance = 'engineer'" },
  },
  {
    number: 7,
    section: "Corridors",
    goal: "You need people who can repair the station and treat the injured. Find all medics and engineers in the crew.",
    check: { match: "rows", sql: "SELECT id, name FROM crew WHERE role = 'medic' OR role = 'engineer'" },
  },
  {
    number: 8,
    section: "Corridors",
    goal: "You will need equipment. Find the items that are tools or batteries.",
    check: { match: "rows", sql: "SELECT id, name FROM items WHERE type IN ('tool', 'battery')" },
  },
  {
    number: 9,
    section: "Corridors",
    goal: "Why is the crew locked in? Find the messages in VEGA's log that mention LOCKDOWN.",
    check: { match: "rows", sql: "SELECT id, message FROM ai_log WHERE message LIKE '%LOCKDOWN%'" },
  },
  {
    number: 10,
    section: "Storage",
    goal: "The cargo lift to the upper decks has no power, but Storage is full of batteries. Sort the batteries by charge, from the fullest to the emptiest.",
    check: {
      // The sorted charges alone also show the batteries in the right order.
      match: "rows",
      ordered: true,
      sql: "SELECT id, name, charge FROM items WHERE type = 'battery' ORDER BY charge DESC",
    },
  },
  {
    number: 11,
    section: "Storage",
    goal: "The cargo lift has room for only 3 batteries. Find the 3 batteries with the most charge.",
    check: {
      match: "rows",
      sql: "SELECT id, name, charge FROM items WHERE type = 'battery' ORDER BY charge DESC LIMIT 3",
    },
  },
  {
    number: 12,
    section: "Storage",
    goal: "How many people are waiting for you? Count the crew members who are locked in.",
    check: { match: "value", sql: "SELECT COUNT(*) FROM crew WHERE status = 'locked'" },
  },
  {
    number: 13,
    section: "Storage",
    goal: "The cargo lift needs 250 units of energy. Add up the charge of the 3 batteries you found (items 3, 5 and 8).",
    check: { match: "value", sql: "SELECT SUM(charge) FROM items WHERE id IN (3, 5, 8)" },
  },
  {
    number: 14,
    section: "Comms",
    goal: "The comms console shows only room numbers. Join the crew to their rooms: show each crew member's name, the name of their room and its oxygen level.",
    check: {
      match: "values",
      sql: "SELECT crew.name, rooms.name, rooms.oxygen_level FROM crew INNER JOIN rooms ON crew.room_id = rooms.id",
    },
  },
  {
    number: 15,
    section: "Comms",
    goal: "You can open only some of the crew modules. Count the locked-in people in each module, and show each module by its name.",
    check: {
      match: "values",
      sql: "SELECT rooms.name, COUNT(*) FROM crew INNER JOIN rooms ON crew.room_id = rooms.id WHERE crew.status = 'locked' GROUP BY rooms.name",
    },
  },
  {
    number: 16,
    section: "AI Core",
    goal: "The AI Core door needs command clearance. The admin keycard (item 14) lies inside: add it to your inventory.",
    check: { match: "state", sql: "SELECT EXISTS (SELECT 1 FROM inventory WHERE item_id = 14)" },
  },
  {
    number: 17,
    section: "AI Core",
    goal: "With the admin keycard you control the doors, but the batteries hold enough energy for only 2 crew modules. Choose 2 crew modules and unlock their doors.",
    check: {
      match: "state",
      sql: "SELECT COUNT(*) = 2 FROM doors WHERE locked = 0 AND room_id IN (SELECT id FROM rooms WHERE type = 'crew_module')",
    },
  },
  {
    number: 18,
    section: "AI Core",
    goal: "VEGA tracks the admin keycard. Remove the used keycard from your inventory.",
    check: { match: "state", sql: "SELECT NOT EXISTS (SELECT 1 FROM inventory WHERE item_id = 14)" },
  },
  {
    number: 19,
    section: "AI Core",
    goal: "One crew member is injured. Move them to the medbay.",
    check: {
      match: "state",
      sql: "SELECT EXISTS (SELECT 1 FROM crew INNER JOIN rooms ON crew.room_id = rooms.id WHERE crew.status = 'injured' AND rooms.type = 'medbay')",
    },
  },
  {
    number: 20,
    section: "AI Core",
    goal: "Shut VEGA's lockdown down for good: delete its lockdown directives, but keep the life support directives so the crew can breathe.",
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
      if (!mission || !meetsGoal(db, mission.check, outcome)) return null;
      index += 1;
      return mission;
    },
  };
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
