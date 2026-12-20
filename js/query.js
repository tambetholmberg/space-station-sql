// Runs the player's SQL in their database: one statement at a time, and only
// SELECT, INSERT, UPDATE and DELETE.

/** The terminal's own messages. The game shows them in the player's language (see i18n.js). */
export const MESSAGES = {
  empty: "Type an SQL statement first.",
  oneStatement: "Run one statement at a time.",
  forbidden: "The station terminal does not allow this command.",
};

/**
 * Creates a function that runs one player statement and describes the outcome.
 * @param {object} sqlite3 The started SQLite module.
 * @param {object} db The player's database (sqlite3.oo1.DB).
 */
export function createQueryRunner(sqlite3, db) {
  const { capi } = sqlite3;

  // Authorizer action codes the player may use. SQLite asks the authorizer
  // while it compiles a statement, so a denied statement never runs.
  const allowedActions = new Set([
    capi.SQLITE_SELECT,
    capi.SQLITE_READ,
    capi.SQLITE_INSERT,
    capi.SQLITE_UPDATE,
    capi.SQLITE_DELETE,
    capi.SQLITE_FUNCTION,
    capi.SQLITE_RECURSIVE,
  ]);
  let deniedAction = false;
  // The table columns the statement reads, as "table.column", while it is compiled.
  let reads = null;

  function authorize(_userData, action, table, column, _dbName, trigger) {
    if (action === capi.SQLITE_READ && reads && !trigger && table && column) {
      reads.add(`${table}.${column}`.toLowerCase());
    }
    if (allowedActions.has(action)) return capi.SQLITE_OK;
    deniedAction = true;
    return capi.SQLITE_DENY;
  }

  /**
   * @param {string} sql
   * @returns {{ok: true, kind: "rows", columns: string[], rows: unknown[][], reads: string[]}
   *         | {ok: true, kind: "changes", changes: number}
   *         | {ok: false, error: string, message?: string}}
   *   `message` is the key of the game's own message; without it `error` is the database's own error.
   */
  return function runQuery(sql) {
    if (!sql.trim()) return { ok: false, error: MESSAGES.empty, message: "query.empty" };

    deniedAction = false;
    capi.sqlite3_set_authorizer(db.pointer, authorize, 0);
    let stmt;
    try {
      if (countStatements(sqlite3, db, sql) > 1) {
        return { ok: false, error: MESSAGES.oneStatement, message: "query.oneStatement" };
      }

      reads = new Set();
      stmt = db.prepare(sql);
      const columnsRead = [...reads];
      reads = null;
      if (stmt.columnCount > 0) {
        const columns = stmt.getColumnNames();
        const rows = [];
        while (stmt.step()) rows.push(stmt.get([]));
        return { ok: true, kind: "rows", columns, rows, reads: columnsRead };
      }

      stmt.step();
      return { ok: true, kind: "changes", changes: db.changes() };
    } catch (error) {
      if (deniedAction) return { ok: false, error: MESSAGES.forbidden, message: "query.forbidden" };
      return { ok: false, error: cleanErrorMessage(error) };
    } finally {
      reads = null;
      stmt?.finalize();
      capi.sqlite3_set_authorizer(db.pointer, null, 0);
    }
  };
}

/**
 * Compiles every statement in the text without running any of them and returns
 * how many there are. Comments and empty statements (";;") are not counted.
 * Throws the SQLite error if a statement does not compile.
 */
function countStatements(sqlite3, db, sql) {
  const { capi, wasm } = sqlite3;
  const stack = wasm.scopedAllocPush();
  try {
    let byteLength = wasm.jstrlen(sql);
    const ppStmt = wasm.scopedAlloc(2 * wasm.ptr.size + byteLength + 1);
    const pzTail = wasm.ptr.add(ppStmt, wasm.ptr.size);
    let pSql = wasm.ptr.add(pzTail, wasm.ptr.size);
    const pSqlEnd = wasm.ptr.add(pSql, byteLength);
    wasm.jstrcpy(sql, wasm.heap8(), pSql, byteLength, false);
    wasm.poke8(pSqlEnd, 0);

    let count = 0;
    while (pSql && wasm.peek8(pSql)) {
      wasm.pokePtr([ppStmt, pzTail], 0);
      const rc = capi.sqlite3_prepare_v3(db.pointer, pSql, byteLength, 0, ppStmt, pzTail);
      if (rc !== capi.SQLITE_OK) {
        throw new Error(capi.sqlite3_errmsg(db.pointer));
      }
      const pStmt = wasm.peekPtr(ppStmt);
      pSql = wasm.peekPtr(pzTail);
      byteLength = Number(wasm.ptr.add(pSqlEnd, -pSql));
      if (pStmt) {
        count += 1;
        capi.sqlite3_finalize(pStmt);
      }
    }
    return count;
  } finally {
    wasm.scopedAllocPop(stack);
  }
}

/** Turns "SQLITE_ERROR: sqlite3 result code 1: near ..." into "near ...". */
function cleanErrorMessage(error) {
  const message = String(error?.message ?? error);
  return message.replace(/^SQLITE_[A-Z_]+: sqlite3 result code \d+: /, "");
}
