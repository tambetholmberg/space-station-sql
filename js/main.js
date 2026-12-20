// Game entry point.

import { openStationDatabase, listTables, snapshotDatabase, restoreDatabase } from "./db.js";
import { createQueryRunner } from "./query.js";
import { renderOutcome } from "./terminal.js";
import { createMissionTracker, TOTAL_MISSIONS, SECTION_ROOMS } from "./missions.js";
import { readSchema, renderSchema } from "./schema.js";
import { attachAutocomplete } from "./autocomplete.js";
import { createHud, countSavedCrew } from "./hud.js";
import { renderMap } from "./map.js";
import { createOxygen } from "./oxygen.js";
import { planEndings, describeEnding } from "./ending.js";
import { schemaFingerprint, saveGame, loadGame, clearSave } from "./save.js";
import { createBriefing } from "./briefing.js";

const status = document.querySelector("#status");
const editor = document.querySelector("#sql-editor");
const runButton = document.querySelector("#run-button");
const result = document.querySelector("#result");
const missionPanel = document.querySelector("#mission");
const missionLabel = document.querySelector("#mission-label");
const missionGoal = document.querySelector("#mission-goal");
const missionFeedback = document.querySelector("#mission-feedback");
const missionHints = document.querySelector("#mission-hints");
const hintButton = document.querySelector("#hint-button");
const restartButton = document.querySelector("#restart-button");
const resetButton = document.querySelector("#reset-button");
const helpButton = document.querySelector("#help-button");
const briefing = createBriefing(document.querySelector("#briefing"), editor);
const schemaPanel = document.querySelector("#schema");
const mapPanel = document.querySelector("#map");
const hudElements = {
  mission: document.querySelector("#hud-mission"),
  crew: document.querySelector("#hud-crew"),
  oxygen: document.querySelector("#hud-oxygen"),
  energy: document.querySelector("#hud-energy"),
};

// How many hints of the current mission the player has asked for.
let hintsShown = 0;

/** Shows the hints asked for so far, and whether the Hint button can give more. */
function showHints(mission) {
  const hints = mission?.hints ?? [];
  missionHints.replaceChildren(
    ...hints.slice(0, hintsShown).map((hint, i) => {
      const item = document.createElement("li");
      // The last hint is a query with blanks, shown as code.
      if (i === hints.length - 1) {
        const code = document.createElement("code");
        code.textContent = hint;
        item.append(code);
      } else {
        item.textContent = hint;
      }
      return item;
    })
  );
  missionHints.hidden = hintsShown === 0;
  const noMore = hintsShown >= hints.length;
  hintButton.disabled = !mission || noMore;
  hintButton.textContent = mission && noMore ? "No more hints" : "Hint";
}

/**
 * @param {ReturnType<typeof createMissionTracker>} missions
 * @param {ReturnType<typeof describeEnding> | null} ending Shown once every mission is complete.
 */
function showMission(missions, ending = null) {
  const mission = missions.current;
  hintsShown = 0;
  showHints(mission);
  if (mission) {
    missionLabel.textContent = `Mission ${mission.number} / ${TOTAL_MISSIONS} · ${mission.section}`;
    missionGoal.textContent = mission.goal;
    delete missionPanel.dataset.ending;
  } else {
    missionLabel.textContent = "All missions complete";
    missionGoal.textContent = ending.text;
    missionPanel.dataset.ending = ending.kind;
  }
  missionPanel.hidden = false;
}

/** @param {"success" | "info" | "warning"} kind */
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
  const oxygen = createOxygen();
  const endings = planEndings(db);

  // The top bar and the map show the current data and section.
  const showStation = () => {
    hud.update(missions, oxygen);
    renderMap(mapPanel, db, SECTION_ROOMS[missions.section]);
  };

  // The data at the start of the game and at the start of the current section.
  const gameStart = snapshotDatabase(db);
  let sectionStart = gameStart;
  // The ending, once every mission is complete.
  let ending = null;

  const fingerprint = schemaFingerprint(db);
  const save = () =>
    saveGame(
      {
        mission: missions.index,
        oxygen: oxygen.level,
        data: snapshotDatabase(db),
        sectionStart,
        ending,
      },
      fingerprint
    );

  /** Goes back to the start of the current section, with its data and a full suit. */
  const restoreSection = () => {
    restoreDatabase(db, sectionStart);
    missions.restartSection();
    oxygen.refill();
    ending = null;
    renderSchema(schemaPanel, db);
    showStation();
    result.replaceChildren();
    showMission(missions);
    save();
  };

  const run = () => {
    const outcome = runQuery(editor.value);
    renderOutcome(result, outcome);
    if (outcome.ok && outcome.kind === "changes") {
      renderSchema(schemaPanel, db);
      oxygen.spend();
    }

    const note = missions.explain(outcome);
    const completed = missions.submit(outcome);
    let message = note;
    const kind = note ? "warning" : "success";
    if (completed) {
      message = `Mission ${completed.number} complete.`;
      if (missions.current?.section !== completed.section) {
        message += ` ${completed.section} section complete.`;
        if (missions.current) {
          sectionStart = snapshotDatabase(db);
          oxygen.refill();
        }
      }
      // The ending is decided when the last mission is complete, and then stays.
      if (!missions.current) ending = describeEnding(endings, countSavedCrew(db));
      showMission(missions, ending);
    }

    // Out of oxygen: the section starts again. Completing the last mission ends the game instead.
    if (oxygen.empty && missions.current) {
      restoreSection();
      showFeedback(
        `Your suit ran out of oxygen. You are back at the start of the ${missions.current.section} section, ` +
          "the data is as it was then, and your suit is full again.",
        "warning"
      );
      return;
    }

    showStation();
    showFeedback(message, kind);
    save();
  };

  const restartSection = () => {
    if (!confirm("Restart this section? Your changes since the section started will be undone.")) return;
    restoreSection();
    showFeedback(`Section restarted. The data is back as it was when the ${missions.current.section} section started.`, "info");
  };

  const resetGame = () => {
    if (!confirm("Reset the whole game? All your progress and changes will be lost.")) return;
    restoreDatabase(db, gameStart);
    sectionStart = gameStart;
    missions.reset();
    oxygen.refill();
    ending = null;
    clearSave();
    renderSchema(schemaPanel, db);
    showStation();
    result.replaceChildren();
    showMission(missions);
    showFeedback("Game reset. The station data is back at its starting state.", "info");
    briefing.open();
  };

  attachAutocomplete(editor, readSchema(db));

  runButton.addEventListener("click", run);
  hintButton.addEventListener("click", () => {
    hintsShown += 1;
    showHints(missions.current);
  });
  restartButton.addEventListener("click", restartSection);
  resetButton.addEventListener("click", resetGame);
  helpButton.addEventListener("click", () => briefing.open());
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      run();
    }
  });

  // Continue a saved game, if there is one that fits this database.
  const saved = loadGame(fingerprint);
  let loaded = false;
  if (saved) {
    try {
      restoreDatabase(db, saved.data);
      sectionStart = saved.sectionStart;
      missions.restore(saved.mission);
      oxygen.restore(saved.oxygen);
      ending = saved.ending ?? null;
      if (!missions.current && !ending) ending = describeEnding(endings, countSavedCrew(db));
      loaded = true;
    } catch (error) {
      // A save that does not fit the tables is dropped, and the game starts over.
      console.warn("The saved game could not be loaded:", error);
      restoreDatabase(db, gameStart);
      sectionStart = gameStart;
      missions.reset();
      oxygen.refill();
      ending = null;
      clearSave();
    }
  }

  showMission(missions, ending);
  renderSchema(schemaPanel, db);
  showStation();
  if (loaded) {
    showFeedback(
      missions.current
        ? `Saved game loaded. You continue at mission ${missions.current.number}.`
        : "Saved game loaded. You have completed every mission.",
      "info"
    );
  }
  editor.disabled = false;
  runButton.disabled = false;
  restartButton.disabled = false;
  resetButton.disabled = false;
  helpButton.disabled = false;
  editor.focus();

  const tables = listTables(db);
  showStatus(`SQLite ${version} ready. ${tables.length} tables loaded.`, "ready");
  // A new game starts with the briefing; a saved game continues straight away.
  if (!loaded) briefing.open();
} catch (error) {
  console.error(error);
  showStatus(`The station database failed to start: ${error.message}`, "error");
}
