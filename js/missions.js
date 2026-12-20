// The missions and how a query result is checked against a mission goal.
// A query is checked by its result, not by its text, so any correct query passes.

export const TOTAL_MISSIONS = 20;

/**
 * How a mission is checked:
 * - "exact": the result has the same columns (in any order) and the same rows
 *   (in any order) as the expected query.
 * - "key": the result has the `key` column, and its values are the same as the
 *   expected query's values (in any order). Other columns are free.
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
    check: { match: "key", key: "name", sql: "SELECT name FROM systems WHERE status = 'offline'" },
  },
  {
    number: 5,
    section: "Cryo Bay",
    goal: "Your suit warns about the air. Find the rooms with less than 18% oxygen.",
    check: { match: "key", key: "name", sql: "SELECT name FROM rooms WHERE oxygen_level < 18" },
  },
  {
    number: 6,
    section: "Corridors",
    goal: "The doors out of the corridors are locked. Find the code of the door on deck 2 that needs engineer clearance.",
    check: { match: "key", key: "code", sql: "SELECT code FROM doors WHERE deck = 2 AND clearance = 'engineer'" },
  },
  {
    number: 7,
    section: "Corridors",
    goal: "You need people who can repair the station and treat the injured. Find all medics and engineers in the crew.",
    check: { match: "key", key: "name", sql: "SELECT name FROM crew WHERE role = 'medic' OR role = 'engineer'" },
  },
  {
    number: 8,
    section: "Corridors",
    goal: "You will need equipment. Find the items that are tools or batteries.",
    check: { match: "key", key: "name", sql: "SELECT name FROM items WHERE type IN ('tool', 'battery')" },
  },
  {
    number: 9,
    section: "Corridors",
    goal: "Why is the crew locked in? Find the messages in VEGA's log that mention LOCKDOWN.",
    check: { match: "key", key: "message", sql: "SELECT message FROM ai_log WHERE message LIKE '%LOCKDOWN%'" },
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

    /** The section of the last available mission, shown when all are complete. */
    get lastSection() {
      return MISSIONS[MISSIONS.length - 1].section;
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
  if (!outcome.ok || outcome.kind !== "rows") return false;

  const expected = runExpected(db, check.sql);
  const actualColumns = outcome.columns.map(normalizeName);

  if (check.match === "key") {
    const position = actualColumns.indexOf(normalizeName(check.key));
    if (position === -1) return false;
    const actualValues = outcome.rows.map((row) => [row[position]]);
    return sameRows(actualValues, expected.rows);
  }

  // "exact": same columns in any order, then the same rows in any order.
  const expectedColumns = expected.columns.map(normalizeName);
  if (actualColumns.length !== expectedColumns.length) return false;
  const order = expectedColumns.map((name) => actualColumns.indexOf(name));
  if (order.includes(-1) || new Set(order).size !== order.length) return false;

  const reordered = outcome.rows.map((row) => order.map((i) => row[i]));
  return sameRows(reordered, expected.rows);
}

function runExpected(db, sql) {
  const columns = [];
  const rows = db.exec({ sql, rowMode: "array", returnValue: "resultRows", columnNames: columns });
  return { columns, rows };
}

/** Compares two lists of rows as multisets, ignoring their order. */
function sameRows(a, b) {
  if (a.length !== b.length) return false;
  const key = (row) => JSON.stringify(row);
  const sortedA = a.map(key).sort();
  const sortedB = b.map(key).sort();
  return sortedA.every((value, i) => value === sortedB[i]);
}

function normalizeName(name) {
  return String(name).toLowerCase();
}
