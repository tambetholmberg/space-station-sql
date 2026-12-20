// Shared test helpers: a `game` fixture that opens a fresh game, and the
// solutions of all 22 missions.
const base = require("@playwright/test");

/**
 * One correct statement for every mission, in order. `doors` are the two crew
 * module doors the player opens in mission 19.
 */
function solutions(doors = [7, 9]) {
  return [
    // Cryo Bay
    "SELECT name, status FROM systems",
    "SELECT DISTINCT deck FROM rooms",
    "SELECT * FROM systems WHERE status = 'offline'",
    "SELECT * FROM rooms WHERE oxygen_level < 18",
    // Corridors
    "SELECT * FROM doors WHERE deck = 1 AND clearance = 'engineer'",
    "SELECT * FROM crew WHERE role = 'medic' OR role = 'engineer'",
    "SELECT * FROM items WHERE type IN ('tool', 'battery')",
    "SELECT * FROM ai_log WHERE message LIKE '%LOCKDOWN%'",
    "UPDATE doors SET entered_code = '5821' WHERE id = 3",
    // Storage
    "SELECT * FROM items WHERE type = 'battery' ORDER BY charge DESC",
    "SELECT * FROM items WHERE type = 'battery' ORDER BY charge DESC LIMIT 3",
    "SELECT COUNT(*) FROM crew WHERE status = 'locked'",
    "SELECT SUM(charge) FROM items WHERE id IN (3, 5, 8)",
    "UPDATE doors SET entered_code = '9043' WHERE id = 6",
    // Comms
    "SELECT crew.name, rooms.name, rooms.oxygen_level FROM crew INNER JOIN rooms ON crew.room_id = rooms.id",
    "SELECT rooms.name, COUNT(*) FROM crew INNER JOIN rooms ON crew.room_id = rooms.id " +
      "WHERE crew.status = 'locked' GROUP BY rooms.name",
    "UPDATE doors SET entered_code = '6608' WHERE id = 12",
    // AI Core
    "INSERT INTO inventory (item_id) VALUES (14)",
    `UPDATE doors SET locked = 0 WHERE id IN (${doors.join(", ")})`,
    "DELETE FROM inventory WHERE item_id = 14",
    "UPDATE crew SET room_id = 4 WHERE status = 'injured'",
    "DELETE FROM ai_directives WHERE type = 'lockdown'",
  ];
}

/** Drives the game page: runs SQL and reads the parts of the screen. */
class Game {
  constructor(page) {
    this.page = page;
    this.errors = [];
    page.on("pageerror", (error) => this.errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") this.errors.push(message.text());
    });
    // Accept the confirm dialogs of Restart section and Reset game.
    page.on("dialog", (dialog) => dialog.accept());
  }

  /** Opens the game and closes the briefing that a new game starts with. */
  async open() {
    await this.page.goto("/");
    await this.ready();
    await this.closeBriefing();
  }

  briefing() {
    return this.page.locator("#briefing");
  }

  async closeBriefing() {
    if (await this.briefing().isVisible()) await this.page.click("#briefing-start");
    await base.expect(this.briefing()).toBeHidden();
  }

  async ready() {
    await this.page.locator('#status[data-state="ready"]').waitFor();
  }

  async reload() {
    await this.page.reload();
    await this.ready();
  }

  /** Runs one SQL statement and returns the text of the result panel. */
  async run(sql) {
    await this.page.fill("#sql-editor", sql);
    await this.page.click("#run-button");
    return this.text("#result");
  }

  /** Runs a query and returns its first value. */
  async value(sql) {
    await this.run(sql);
    return this.text("#result td");
  }

  async text(selector) {
    return (await this.page.locator(selector).first().textContent()).trim();
  }

  missionLabel() {
    return this.text("#mission-label");
  }

  feedback() {
    return this.text("#mission-feedback");
  }

  hud() {
    return Promise.all(["#hud-mission", "#hud-crew", "#hud-oxygen", "#hud-energy"].map((s) => this.text(s))).then(
      ([mission, crew, oxygen, energy]) => ({ mission, crew, oxygen, energy })
    );
  }

  door(room) {
    return this.text(`[data-room="${room}"] .room-door`);
  }

  hints() {
    return this.page.locator("#mission-hints li").allTextContents();
  }
}

// Every test gets a fresh browser context, so it starts without a saved game.
const test = base.test.extend({
  game: async ({ page }, use) => {
    const game = new Game(page);
    await game.open();
    await use(game);
    base.expect(game.errors, "the page logged JavaScript errors").toEqual([]);
  },
});

module.exports = { test, expect: base.expect, solutions, Game };
