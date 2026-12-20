// Game entry point.

import { openStationDatabase, listTables } from "./db.js";
import { createQueryRunner } from "./query.js";
import { renderOutcome } from "./terminal.js";
import { createMissionTracker, TOTAL_MISSIONS } from "./missions.js";

const status = document.querySelector("#status");
const editor = document.querySelector("#sql-editor");
const runButton = document.querySelector("#run-button");
const result = document.querySelector("#result");
const missionPanel = document.querySelector("#mission");
const missionLabel = document.querySelector("#mission-label");
const missionGoal = document.querySelector("#mission-goal");
const missionFeedback = document.querySelector("#mission-feedback");

function showMission(missions) {
  const mission = missions.current;
  if (mission) {
    missionLabel.textContent = `Mission ${mission.number} / ${TOTAL_MISSIONS} · ${mission.section}`;
    missionGoal.textContent = mission.goal;
  } else {
    missionLabel.textContent = `${missions.lastSection} complete`;
    missionGoal.textContent = `You have completed the ${missions.lastSection} section. The next section is coming soon.`;
  }
  missionPanel.hidden = false;
}

function showFeedback(text) {
  missionFeedback.textContent = text ?? "";
  missionFeedback.hidden = !text;
}

function showStatus(text, state) {
  status.textContent = text;
  status.dataset.state = state;
}

try {
  const { sqlite3, db, version } = await openStationDatabase();
  const runQuery = createQueryRunner(sqlite3, db);
  const missions = createMissionTracker(db);

  const run = () => {
    const outcome = runQuery(editor.value);
    renderOutcome(result, outcome);

    const completed = missions.submit(outcome);
    if (!completed) {
      showFeedback(null);
      return;
    }

    let message = `Mission ${completed.number} complete.`;
    if (missions.current?.section !== completed.section) {
      message += ` ${completed.section} section complete.`;
    }
    showFeedback(message);
    showMission(missions);
  };

  runButton.addEventListener("click", run);
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      run();
    }
  });

  showMission(missions);
  editor.disabled = false;
  runButton.disabled = false;
  editor.focus();

  const tables = listTables(db);
  showStatus(`SQLite ${version} ready. ${tables.length} tables loaded.`, "ready");
} catch (error) {
  console.error(error);
  showStatus(`The station database failed to start: ${error.message}`, "error");
}
