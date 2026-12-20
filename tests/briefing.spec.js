// The briefing: the story, the goal and the rules, shown in the game.
const base = require("@playwright/test");
const { test, expect, solutions, Game } = require("./game");

base.test.describe("a new game", () => {
  let game;
  base.test.beforeEach(async ({ page }) => {
    game = new Game(page);
    await page.goto("/");
    await game.ready();
  });
  base.test.afterEach(() => expect(game.errors, "the page logged JavaScript errors").toEqual([]));

  base.test("opens the briefing before the player can type", async () => {
    await expect(game.briefing()).toBeVisible();
    // It opens at the top, at the story.
    await expect(game.page.locator("#briefing-title")).toBeFocused();
    await expect(game.page.locator("#briefing-title")).toBeInViewport();
    expect(await game.briefing().evaluate((dialog) => dialog.scrollTop)).toBe(0);
    // The modal dialog keeps the editor out of reach.
    await expect(game.page.locator("#sql-editor")).not.toBeFocused();
  });

  base.test("the briefing tells the story, the goal, how to play, the rules and the end", async () => {
    const text = (await game.briefing().textContent()).replace(/\s+/g, " ");
    for (const part of [
      "woken up from cryosleep on the space station Kalev-7",
      "VEGA",
      "6 crew members",
      "Your goal:",
      "save as many crew members as you can",
      "Run or Ctrl + Enter",
      "schema",
      "station map",
      "Autocomplete",
      "Hint",
      "SELECT is free.",
      "5% of your suit oxygen",
      "only 2 crew modules",
      "keypad",
      "admin keycard",
      "20 missions in 5 sections",
      "The game ends when VEGA is shut down.",
      "The ending depends on how many crew members you saved.",
      "Restart section",
      "Reset game",
      "How to play",
    ]) {
      expect(text).toContain(part);
    }
  });

  base.test("Start closes the briefing and focuses the editor", async () => {
    await game.page.click("#briefing-start");
    await expect(game.briefing()).toBeHidden();
    await expect(game.page.locator("#sql-editor")).toBeFocused();
  });

  base.test("Escape closes the briefing and focuses the editor", async () => {
    await game.page.keyboard.press("Escape");
    await expect(game.briefing()).toBeHidden();
    await expect(game.page.locator("#sql-editor")).toBeFocused();
  });
});

test("How to play opens the briefing again without changing the game", async ({ game }) => {
  for (const sql of solutions().slice(0, 6)) await game.run(sql);
  await game.run("UPDATE rooms SET power = 1 WHERE id = 3");
  const before = { hud: await game.hud(), mission: await game.missionLabel() };

  await game.page.click("#help-button");
  await expect(game.briefing()).toBeVisible();
  await game.closeBriefing();
  await expect(game.page.locator("#sql-editor")).toBeFocused();

  expect({ hud: await game.hud(), mission: await game.missionLabel() }).toEqual(before);
  expect(await game.value("SELECT power FROM rooms WHERE id = 3")).toBe("1");
});

test("a saved game does not open the briefing", async ({ game }) => {
  await game.run(solutions()[0]);
  await game.reload();
  await expect(game.briefing()).toBeHidden();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 700 } });

  test("the whole briefing can be read and Start reached", async ({ page }) => {
    const game = new Game(page);
    await page.goto("/");
    await game.ready();
    await expect(page.locator("#briefing-title")).toBeInViewport();
    const start = page.locator("#briefing-start");
    await start.scrollIntoViewIfNeeded();
    await expect(start).toBeInViewport();
    const box = await game.briefing().boundingBox();
    expect(box.width).toBeLessThanOrEqual(390);
    await start.click();
    await expect(game.briefing()).toBeHidden();
    expect(game.errors).toEqual([]);
  });
});
