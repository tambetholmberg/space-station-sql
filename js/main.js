// Game entry point.

import { openStationDatabase, listTables } from "./db.js";

const status = document.querySelector("#status");

function showStatus(text, state) {
  status.textContent = text;
  status.dataset.state = state;
}

try {
  const { db, version } = await openStationDatabase();
  const tables = listTables(db);
  showStatus(`SQLite ${version} ready. ${tables.length} tables loaded.`, "ready");
} catch (error) {
  console.error(error);
  showStatus(`The station database failed to start: ${error.message}`, "error");
}
