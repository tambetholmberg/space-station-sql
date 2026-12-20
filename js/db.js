// Starts SQLite (WebAssembly build) and creates the player's own database.

const SQLITE_URL = new URL("../vendor/sqlite-wasm/sqlite3.esm.js", import.meta.url);
const STATION_SQL_URL = new URL("../data/station.sql", import.meta.url);

let sqlite3Promise;

/**
 * Loads and starts SQLite once per page. Starting it a second time does not finish,
 * so every later call reuses the first one.
 * @returns {Promise<object>}
 */
function loadSqlite() {
  // A dynamic import lets the caller show an error if the SQLite files are missing.
  sqlite3Promise ??= import(SQLITE_URL.href)
    .then(({ default: sqlite3InitModule }) =>
      sqlite3InitModule({
        print: () => {},
        printErr: (message) => console.error(message),
      })
    )
    .catch((error) => {
      sqlite3Promise = undefined; // Allow a retry after a failed load.
      throw error;
    });
  return sqlite3Promise;
}

/**
 * Creates a new in-memory database for the player and runs data/station.sql in it.
 * @returns {Promise<{sqlite3: object, db: object, version: string}>}
 */
export async function openStationDatabase() {
  const sqlite3 = await loadSqlite();

  const db = new sqlite3.oo1.DB(":memory:", "c");
  db.exec("PRAGMA foreign_keys = ON;");

  const response = await fetch(STATION_SQL_URL);
  if (!response.ok) {
    throw new Error(`Could not load the station data (HTTP ${response.status}).`);
  }
  db.exec(await response.text());

  return { sqlite3, db, version: sqlite3.version.libVersion };
}

/**
 * Returns the names of the game tables, without SQLite's internal tables.
 * @param {object} db
 * @returns {string[]}
 */
export function listTables(db) {
  return db.selectValues(
    "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
  );
}

/**
 * Copies the rows of every game table. The player can change only data, never
 * the schema, so the rows are the whole state of the game.
 * @param {object} db
 * @returns {{name: string, columns: string[], rows: unknown[][]}[]}
 */
export function snapshotDatabase(db) {
  return listTables(db).map((name) => {
    const columns = [];
    const rows = db.exec({
      sql: `SELECT * FROM ${quoteName(name)}`,
      rowMode: "array",
      returnValue: "resultRows",
      columnNames: columns,
    });
    return { name, columns, rows };
  });
}

/**
 * Puts the rows of a snapshot back into the database, in one transaction.
 * Foreign keys are checked only at the end, so the table order does not matter.
 * @param {object} db
 * @param {ReturnType<typeof snapshotDatabase>} snapshot
 */
export function restoreDatabase(db, snapshot) {
  db.transaction((tx) => {
    tx.exec("PRAGMA defer_foreign_keys = ON;");
    for (const table of snapshot) tx.exec(`DELETE FROM ${quoteName(table.name)}`);

    for (const { name, columns, rows } of snapshot) {
      if (rows.length === 0) continue;
      const columnList = columns.map(quoteName).join(", ");
      const placeholders = columns.map(() => "?").join(", ");
      const stmt = tx.prepare(`INSERT INTO ${quoteName(name)} (${columnList}) VALUES (${placeholders})`);
      try {
        for (const row of rows) stmt.bind(row).stepReset();
      } finally {
        stmt.finalize();
      }
    }
  });
}

function quoteName(name) {
  return `"${String(name).replaceAll('"', '""')}"`;
}
