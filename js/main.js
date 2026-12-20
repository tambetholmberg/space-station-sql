// Game entry point.

import { openStationDatabase, listTables } from "./db.js";
import { createQueryRunner } from "./query.js";
import { renderOutcome } from "./terminal.js";

const status = document.querySelector("#status");
const editor = document.querySelector("#sql-editor");
const runButton = document.querySelector("#run-button");
const result = document.querySelector("#result");

function showStatus(text, state) {
  status.textContent = text;
  status.dataset.state = state;
}

try {
  const { sqlite3, db, version } = await openStationDatabase();
  const runQuery = createQueryRunner(sqlite3, db);

  const run = () => {
    renderOutcome(result, runQuery(editor.value));
  };

  runButton.addEventListener("click", run);
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      run();
    }
  });

  editor.disabled = false;
  runButton.disabled = false;
  editor.focus();

  const tables = listTables(db);
  showStatus(`SQLite ${version} ready. ${tables.length} tables loaded.`, "ready");
} catch (error) {
  console.error(error);
  showStatus(`The station database failed to start: ${error.message}`, "error");
}
