// Saves the game in the browser (localStorage) and loads it again, so that
// reloading the page keeps the player's progress. If the browser does not allow
// saving, the game still works, only without saving.

const SAVE_KEY = "kalev7-save";
const SAVE_VERSION = 1;

/**
 * Identifies the database schema, so a save made for other tables is ignored.
 * @param {object} db
 */
export function schemaFingerprint(db) {
  return db.selectValues("SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type, name").join("\n");
}

/**
 * @param {object} state Plain data: mission index, oxygen, snapshots and ending.
 * @param {string} fingerprint
 */
export function saveGame(state, fingerprint) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, fingerprint, ...state }));
  } catch (error) {
    // Saving is refused (for example in private browsing) or storage is full.
    console.warn("The game could not be saved:", error);
  }
}

/**
 * Returns the saved state, or null if there is none or it cannot be used.
 * @param {string} fingerprint
 */
export function loadGame(fingerprint) {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved?.version !== SAVE_VERSION || saved.fingerprint !== fingerprint) return null;
    return saved;
  } catch {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Nothing was saved.
  }
}
