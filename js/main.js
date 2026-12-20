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
import { t, localized, applyPageTexts, setLanguage, onLanguageChange } from "./i18n.js";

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
// What the status line, the feedback and the result panel show, kept so that a
// language change can draw them again in the new language.
let lastStatus = null;
let lastFeedback = null;
let lastOutcome = null;
// Draws the game's panels again; set once the database has started.
let redrawGame = () => {};

applyPageTexts();
showStatus(() => t("status.booting"));
for (const button of document.querySelectorAll("[data-language]")) {
  button.addEventListener("click", () => setLanguage(button.dataset.language));
}
onLanguageChange(() => {
  applyPageTexts();
  if (lastStatus) showStatus(lastStatus.render, lastStatus.state);
  if (lastFeedback) showFeedback(lastFeedback.render, lastFeedback.kind);
  redrawGame();
});

/** Shows the hints asked for so far, and whether the Hint button can give more. */
function showHints(mission) {
  const hints = localized(mission?.hints) ?? [];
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
  hintButton.textContent = t(mission && noMore ? "button.noMoreHints" : "button.hint");
}

/**
 * @param {ReturnType<typeof createMissionTracker>} missions
 * @param {ReturnType<typeof describeEnding> | null} ending Shown once every mission is complete.
 */
function showMission(missions, ending = null) {
  hintsShown = 0;
  drawMission(missions, ending);
}

/** Draws the current mission and the hints shown so far, in the current language. */
function drawMission(missions, ending = null) {
  const mission = missions.current;
  showHints(mission);
  if (mission) {
    missionLabel.textContent = t("mission.label", {
      number: mission.number,
      total: TOTAL_MISSIONS,
      section: mission.section,
    });
    missionGoal.textContent = localized(mission.goal);
    delete missionPanel.dataset.ending;
  } else {
    missionLabel.textContent = t("mission.allComplete");
    missionGoal.textContent = localized(ending.text);
    missionPanel.dataset.ending = ending.kind;
  }
  missionPanel.hidden = false;
}

/**
 * @param {(() => string) | null} render Gives the text in the current language, or null for none.
 * @param {"success" | "info" | "warning"} kind
 */
function showFeedback(render, kind = "success") {
  lastFeedback = render ? { render, kind } : null;
  const text = render ? render() : "";
  missionFeedback.textContent = text;
  missionFeedback.dataset.kind = kind;
  missionFeedback.hidden = !text;
}

/** @param {() => string} render Gives the text in the current language. */
function showStatus(render, state) {
  lastStatus = { render, state };
  status.textContent = render();
  if (state) status.dataset.state = state;
}

/** Shows a query outcome in the result panel, or clears the panel. */
function showResult(outcome) {
  lastOutcome = outcome;
  if (outcome) renderOutcome(result, outcome);
  else result.replaceChildren();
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
    showResult(null);
    showMission(missions);
    save();
  };

  const run = () => {
    const outcome = runQuery(editor.value);
    showResult(outcome);
    if (outcome.ok && outcome.kind === "changes") {
      renderSchema(schemaPanel, db);
      oxygen.spend();
    }

    const note = missions.explain(outcome);
    const completed = missions.submit(outcome);
    let message = note ? () => t(note) : null;
    const kind = note ? "warning" : "success";
    if (completed) {
      const { number, section } = completed;
      const sectionDone = missions.current?.section !== section;
      message = () =>
        t("feedback.missionComplete", { number }) + (sectionDone ? ` ${t("feedback.sectionComplete", { section })}` : "");
      if (sectionDone) {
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
      const { section } = missions.current;
      showFeedback(() => t("feedback.oxygenOut", { section }), "warning");
      return;
    }

    showStation();
    showFeedback(message, kind);
    save();
  };

  const restartSection = () => {
    if (!confirm(t("confirm.restart"))) return;
    restoreSection();
    const { section } = missions.current;
    showFeedback(() => t("feedback.sectionRestarted", { section }), "info");
  };

  const resetGame = () => {
    if (!confirm(t("confirm.reset"))) return;
    restoreDatabase(db, gameStart);
    sectionStart = gameStart;
    missions.reset();
    oxygen.refill();
    ending = null;
    clearSave();
    renderSchema(schemaPanel, db);
    showStation();
    showResult(null);
    showMission(missions);
    showFeedback(() => t("feedback.gameReset"), "info");
    briefing.open();
  };

  attachAutocomplete(editor, readSchema(db));

  redrawGame = () => {
    drawMission(missions, ending);
    renderSchema(schemaPanel, db);
    showStation();
    if (lastOutcome) renderOutcome(result, lastOutcome);
  };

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
    const number = missions.current?.number;
    showFeedback(() => (number ? t("feedback.savedLoaded", { number }) : t("feedback.savedLoadedDone")), "info");
  }
  editor.disabled = false;
  runButton.disabled = false;
  restartButton.disabled = false;
  resetButton.disabled = false;
  helpButton.disabled = false;
  editor.focus();

  const tables = listTables(db);
  showStatus(() => t("status.ready", { version, tables: tables.length }), "ready");
  // A new game starts with the briefing; a saved game continues straight away.
  if (!loaded) briefing.open();
} catch (error) {
  console.error(error);
  showStatus(() => t("status.failed", { message: error.message }), "error");
}
