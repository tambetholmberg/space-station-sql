// The game's own texts in English and Estonian, and the language switch.
// The database stays in English: the table and column names, the station data
// (room, door and section names) and the database's own error messages are not
// translated. Mission goals and hints are in missions.js, the briefing in
// index.html.

const STORAGE_KEY = "kalev7-language";
export const LANGUAGES = ["en", "et"];

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

const TEXTS = {
  en: {
    "page.title": "Kalev-7: a space station SQL game",
    "language.label": "Language",
    "language.en": "English",
    "language.et": "Estonian",
    "status.booting": "Booting maintenance terminal…",
    "status.ready": ({ version, tables }) => `SQLite ${version} ready. ${tables} tables loaded.`,
    "status.failed": ({ message }) => `The station database failed to start: ${message}`,
    "hud.mission": "Mission",
    "hud.crew": "Crew saved",
    "hud.oxygen": "Oxygen",
    "hud.energy": "Energy",
    "hud.complete": ({ total }) => `${total} / ${total} complete`,
    "hud.low": "low",
    "button.help": "How to play",
    "button.restart": "Restart section",
    "button.reset": "Reset game",
    "button.run": "Run",
    "button.hint": "Hint",
    "button.noMoreHints": "No more hints",
    "button.start": "Start",
    "panel.map": "Station map",
    "panel.terminal": "Maintenance terminal",
    "panel.schema": "Schema",
    "panel.hints": "Hints",
    "briefing.title": "Briefing: station Kalev-7",
    "mission.label": ({ number, total, section }) => `Mission ${number} / ${total} · ${section}`,
    "mission.allComplete": "All missions complete",
    "feedback.missionComplete": ({ number }) => `Mission ${number} complete.`,
    "feedback.sectionComplete": ({ section }) => `${section} section complete.`,
    "feedback.notFromData":
      "The result is right, but you typed it. Let SQL find it in the station data: read the table in your query.",
    "feedback.oxygenOut": ({ section }) =>
      `Your suit ran out of oxygen. You are back at the start of the ${section} section, ` +
      "the data is as it was then, and your suit is full again.",
    "feedback.sectionRestarted": ({ section }) =>
      `Section restarted. The data is back as it was when the ${section} section started.`,
    "feedback.gameReset": "Game reset. The station data is back at its starting state.",
    "feedback.savedLoaded": ({ number }) => `Saved game loaded. You continue at mission ${number}.`,
    "feedback.savedLoadedDone": "Saved game loaded. You have completed every mission.",
    "confirm.restart": "Restart this section? Your changes since the section started will be undone.",
    "confirm.reset": "Reset the whole game? All your progress and changes will be lost.",
    "query.empty": "Type an SQL statement first.",
    "query.oneStatement": "Run one statement at a time.",
    "query.forbidden": "The station terminal does not allow this command.",
    "result.error": ({ message }) => `Error: ${message}`,
    "result.rows": ({ count }) => plural(count, "row", "rows"),
    "result.changed": ({ count }) => `${plural(count, "row", "rows")} changed`,
    "result.bytes": ({ count }) => `[${count} bytes]`,
    "schema.rows": ({ count }) => plural(count, "row", "rows"),
    "map.deck": ({ deck }) => `Deck ${deck}`,
    "map.here": "You are here",
    "map.lowOxygen": "Low O₂",
    "map.doorLocked": "Door locked",
    "map.doorOpen": "Door open",
    "map.crew": ({ crew, injured }) => `${crew} crew` + (injured > 0 ? ` (${injured} injured)` : ""),
    "autocomplete.keyword": "keyword",
    "autocomplete.function": "function",
    "autocomplete.table": "table",
  },
  et: {
    "page.title": "Kalev-7: kosmosejaama SQL-mäng",
    "language.label": "Keel",
    "language.en": "Inglise keel",
    "language.et": "Eesti keel",
    "status.booting": "Hooldusterminal käivitub…",
    "status.ready": ({ version, tables }) => `SQLite ${version} on valmis. Laaditud ${tables} tabelit.`,
    "status.failed": ({ message }) => `Jaama andmebaas ei käivitunud: ${message}`,
    "hud.mission": "Missioon",
    "hud.crew": "Päästetud",
    "hud.oxygen": "Hapnik",
    "hud.energy": "Energia",
    "hud.complete": ({ total }) => `${total} / ${total} tehtud`,
    "hud.low": "madal",
    "button.help": "Kuidas mängida",
    "button.restart": "Alusta osa uuesti",
    "button.reset": "Alusta mängu otsast",
    "button.run": "Käivita",
    "button.hint": "Vihje",
    "button.noMoreHints": "Rohkem vihjeid pole",
    "button.start": "Alusta",
    "panel.map": "Jaama kaart",
    "panel.terminal": "Hooldusterminal",
    "panel.schema": "Skeem",
    "panel.hints": "Vihjed",
    "briefing.title": "Ülevaade: jaam Kalev-7",
    "mission.label": ({ number, total, section }) => `Missioon ${number} / ${total} · ${section}`,
    "mission.allComplete": "Kõik missioonid on tehtud",
    "feedback.missionComplete": ({ number }) => `Missioon ${number} on tehtud.`,
    "feedback.sectionComplete": ({ section }) => `Osa ${section} on läbitud.`,
    "feedback.notFromData":
      "Tulemus on õige, kuid sa trükkisid selle ise. Lase SQL-il see jaama andmetest leida: loe päringus tabelit.",
    "feedback.oxygenOut": ({ section }) =>
      `Skafandri hapnik sai otsa. Oled tagasi osa ${section} alguses, ` +
      "andmed on nagu siis ja skafander on jälle täis.",
    "feedback.sectionRestarted": ({ section }) =>
      `Osa algab uuesti. Andmed on tagasi nagu osa ${section} alguses.`,
    "feedback.gameReset": "Mäng algab otsast. Jaama andmed on tagasi algseisus.",
    "feedback.savedLoaded": ({ number }) => `Salvestatud mäng on laaditud. Jätkad missioonist ${number}.`,
    "feedback.savedLoadedDone": "Salvestatud mäng on laaditud. Oled kõik missioonid teinud.",
    "confirm.restart": "Kas alustad osa uuesti? Sinu muudatused alates osa algusest tühistatakse.",
    "confirm.reset": "Kas alustad kogu mängu otsast? Kogu sinu edenemine ja muudatused lähevad kaotsi.",
    "query.empty": "Kirjuta kõigepealt SQL-lause.",
    "query.oneStatement": "Käivita üks lause korraga.",
    "query.forbidden": "Jaama terminal ei luba seda käsku.",
    "result.error": ({ message }) => `Viga: ${message}`,
    "result.rows": ({ count }) => `${count} rida`,
    "result.changed": ({ count }) => `${count} rida muudetud`,
    "result.bytes": ({ count }) => `[${count} baiti]`,
    "schema.rows": ({ count }) => `${count} rida`,
    "map.deck": ({ deck }) => `Tekk ${deck}`,
    "map.here": "Sina oled siin",
    "map.lowOxygen": "Vähe O₂",
    "map.doorLocked": "Uks lukus",
    "map.doorOpen": "Uks lahti",
    "map.crew": ({ crew, injured }) =>
      plural(crew, "inimene", "inimest") + (injured > 0 ? ` (${injured} vigastatud)` : ""),
    "autocomplete.keyword": "võtmesõna",
    "autocomplete.function": "funktsioon",
    "autocomplete.table": "tabel",
  },
};

let language = startLanguage();
const listeners = new Set();

/** The saved choice, or Estonian for a browser set to Estonian, or English. */
function startLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGUAGES.includes(saved)) return saved;
  } catch {
    // Without storage the browser's language decides.
  }
  const browser = navigator.languages?.[0] ?? navigator.language ?? "";
  return browser.toLowerCase().startsWith("et") ? "et" : "en";
}

export function getLanguage() {
  return language;
}

/** Changes the language, remembers it and tells every listener. */
export function setLanguage(next) {
  if (!LANGUAGES.includes(next) || next === language) return;
  language = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // The game still works, only without remembering the choice.
  }
  for (const listener of listeners) listener(language);
}

/** Calls `listener` every time the language changes. */
export function onLanguageChange(listener) {
  listeners.add(listener);
}

/** The text of `key` in the current language, with `params` filled in. */
export function t(key, params = {}) {
  const text = TEXTS[language][key] ?? TEXTS.en[key];
  if (text === undefined) throw new Error(`No text for "${key}"`);
  return typeof text === "function" ? text(params) : text;
}

/**
 * Picks the current language from a value that holds both, such as a mission
 * goal `{en: "…", et: "…"}`. Any other value is returned as it is.
 */
export function localized(value) {
  if (value && typeof value === "object" && !Array.isArray(value) && "en" in value) {
    return value[language] ?? value.en;
  }
  return value;
}

/**
 * Sets the page's fixed texts: elements with data-i18n get their text,
 * data-i18n-aria-label their aria-label, and elements with data-lang are shown
 * only in their language.
 */
export function applyPageTexts(root = document) {
  document.documentElement.lang = language;
  document.title = t("page.title");
  for (const node of root.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
  for (const node of root.querySelectorAll("[data-i18n-aria-label]")) {
    node.setAttribute("aria-label", t(node.dataset.i18nAriaLabel));
  }
  for (const node of root.querySelectorAll("[data-lang]")) node.hidden = node.dataset.lang !== language;
  for (const button of root.querySelectorAll("[data-language]")) {
    button.setAttribute("aria-pressed", String(button.dataset.language === language));
  }
}
