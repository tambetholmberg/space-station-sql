// Game entry point.

import { openStationDatabase, listTables, snapshotDatabase, restoreDatabase } from "./db.js";
import { createQueryRunner } from "./query.js";
import { renderOutcome } from "./terminal.js";
import { createMissionTracker, TOTAL_MISSIONS, SECTION_ROOMS } from "./missions.js";
import { readSchema, renderSchema } from "./schema.js";
import { attachAutocomplete } from "./autocomplete.js";
import { createHud } from "./hud.js";
import { renderMap } from "./map.js";

const status = document.querySelector("#status");
const editor = document.querySelector("#sql-editor");
const runButton = document.querySelector("#run-button");
const result = document.querySelector("#result");
const missionPanel = document.querySelector("#mission");
const missionLabel = document.querySelector("#mission-label");
const missionGoal = document.querySelector("#mission-goal");
const missionFeedback = document.querySelector("#mission-feedback");
const restartButton = document.querySelector("#restart-button");
const resetButton = document.querySelector("#reset-button");
const schemaPanel = document.querySelector("#schema");
const mapPanel = document.querySelector("#map");
const hudElements = {
  mission: document.querySelector("#hud-mission"),
  crew: document.querySelector("#hud-crew"),
};

function showMission(missions) {
  const mission = missions.current;
  if (mission) {
    missionLabel.textContent = `Mission ${mission.number} / ${TOTAL_MISSIONS} · ${mission.section}`;
    missionGoal.textContent = mission.goal;
  } else {
    missionLabel.textContent = "All missions complete";
    missionGoal.textContent =
      "VEGA's lockdown is over: its lockdown directives are gone and Kalev-7 is yours again.";
  }
  missionPanel.hidden = false;
}

/** @param {"success" | "info"} kind */
function showFeedback(text, kind = "success") {
  missionFeedback.textContent = text ?? "";
  missionFeedback.dataset.kind = kind;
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
  const hud = createHud(hudElements, db);

  // The top bar and the map show the current data and section.
  const showStation = () => {
    hud.update(missions);
    renderMap(mapPanel, db, SECTION_ROOMS[missions.section]);
  };

  // The data at the start of the game and at the start of the current section.
  const gameStart = snapshotDatabase(db);
  let sectionStart = gameStart;

  const run = () => {
    const outcome = runQuery(editor.value);
    renderOutcome(result, outcome);
    if (outcome.ok && outcome.kind === "changes") renderSchema(schemaPanel, db);

    const completed = missions.submit(outcome);
    showStation();
    if (!completed) {
      showFeedback(null);
      return;
    }

    let message = `Mission ${completed.number} complete.`;
    if (missions.current?.section !== completed.section) {
      message += ` ${completed.section} section complete.`;
      if (missions.current) sectionStart = snapshotDatabase(db);
    }
    showFeedback(message);
    showMission(missions);
  };

  const restartSection = () => {
    if (!confirm("Restart this section? Your changes since the section started will be undone.")) return;
    restoreDatabase(db, sectionStart);
    missions.restartSection();
    renderSchema(schemaPanel, db);
    showStation();
    result.replaceChildren();
    showMission(missions);
    showFeedback(`Section restarted. The data is back as it was when the ${missions.current.section} section started.`, "info");
  };

  const resetGame = () => {
    if (!confirm("Reset the whole game? All your progress and changes will be lost.")) return;
    restoreDatabase(db, gameStart);
    sectionStart = gameStart;
    missions.reset();
    renderSchema(schemaPanel, db);
    showStation();
    result.replaceChildren();
    showMission(missions);
    showFeedback("Game reset. The station data is back at its starting state.", "info");
  };

  attachAutocomplete(editor, readSchema(db));

  runButton.addEventListener("click", run);
  restartButton.addEventListener("click", restartSection);
  resetButton.addEventListener("click", resetGame);
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      run();
    }
  });

  showMission(missions);
  renderSchema(schemaPanel, db);
  showStation();
  editor.disabled = false;
  runButton.disabled = false;
  restartButton.disabled = false;
  resetButton.disabled = false;
  editor.focus();

  const tables = listTables(db);
  showStatus(`SQLite ${version} ready. ${tables.length} tables loaded.`, "ready");
} catch (error) {
  console.error(error);
  showStatus(`The station database failed to start: ${error.message}`, "error");
}
