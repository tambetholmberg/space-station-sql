// The English/Estonian language switch. The database stays in English.
const { test, expect, solutions, Game } = require("./game");

const steps = solutions();

async function switchTo(game, language) {
  await game.page.click(`[data-language="${language}"]`);
  await expect(game.page.locator(`[data-language="${language}"]`)).toHaveAttribute("aria-pressed", "true");
}

test("the switch shows the game's texts in Estonian and back in English", async ({ game }) => {
  await expect(game.page.locator('[data-language="en"]')).toHaveAttribute("aria-pressed", "true");
  await switchTo(game, "et");
  await expect(game.page.locator('[data-language="en"]')).toHaveAttribute("aria-pressed", "false");
  await expect(game.page.locator("html")).toHaveAttribute("lang", "et");

  const page = game.page;
  await expect(page.locator(".top-bar")).toContainText("Missioon");
  await expect(page.locator(".top-bar")).toContainText("Päästetud");
  await expect(page.locator(".top-bar")).toContainText("Hapnik");
  await expect(page.locator("#help-button")).toHaveText("Kuidas mängida");
  await expect(page.locator("#restart-button")).toHaveText("Alusta osa uuesti");
  await expect(page.locator("#reset-button")).toHaveText("Alusta mängu otsast");
  await expect(page.locator("#run-button")).toHaveText("Käivita");
  await expect(page.locator("#hint-button")).toHaveText("Vihje");
  await expect(page.locator("#map-title")).toHaveText("Jaama kaart");
  await expect(page.locator("#terminal-title")).toHaveText("Hooldusterminal");
  await expect(page.locator("#schema-title")).toHaveText("Skeem");
  await expect(page.locator("#status")).toHaveText("SQLite 3.55.0 on valmis. Laaditud 8 tabelit.");
  expect(await game.missionLabel()).toBe("Missioon 1 / 22 · Cryo Bay");
  expect(await game.text("#mission-goal")).toContain("näita iga süsteemi nime ja olekut");
  expect(await game.door("Storage")).toBe("Uks lukus");
  await expect(page.locator('[data-room="Cryo Bay"] .room-here')).toHaveText("Sina oled siin");
  await expect(page.locator(".deck-name").first()).toHaveText("Tekk 1");
  await expect(page.locator('[data-table="crew"] .schema-row-count')).toHaveText("6 rida");

  await switchTo(game, "en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await game.missionLabel()).toBe("Mission 1 / 22 · Cryo Bay");
  await expect(page.locator("#run-button")).toHaveText("Run");
});

test("results, feedback and hints are in Estonian, and the database stays in English", async ({ game }) => {
  await switchTo(game, "et");
  expect(await game.run("SELECT name FROM rooms WHERE deck = 1")).toContain("3 rida");
  await expect(game.page.locator("#result th")).toHaveText("name");
  await expect(game.page.locator("#result td").first()).toHaveText("Cryo Bay");

  await game.run(steps[0]);
  expect(await game.feedback()).toBe("Missioon 1 on tehtud.");

  await game.page.click("#hint-button");
  await game.page.click("#hint-button");
  await game.page.click("#hint-button");
  const hints = await game.hints();
  expect(hints[0]).toBe("Tekk on tabeli rooms veerg deck.");
  expect(hints[2]).toBe("SELECT DISTINCT … FROM rooms;");
  await expect(game.page.locator("#hint-button")).toHaveText("Rohkem vihjeid pole");

  // The terminal's own messages are translated; the database's errors are not.
  expect(await game.run("DROP TABLE crew")).toBe("Viga: Jaama terminal ei luba seda käsku.");
  expect(await game.run("SELECT * FORM rooms")).toBe('Viga: near "FORM": syntax error');
  expect(await game.run("UPDATE doors SET entered_code = '1234' WHERE id = 3")).toContain(
    "Wrong code: the keypad does not accept it"
  );
  expect(await game.run("UPDATE rooms SET power = 1 WHERE id = 3")).toBe("1 rida muudetud");
  expect((await game.hud()).oxygen).toBe("95%");
});

test("switching keeps the mission, the hints, the oxygen, the data and the result", async ({ game }) => {
  for (const sql of steps.slice(0, 2)) await game.run(sql);
  await game.run("UPDATE rooms SET power = 1 WHERE id = 3");
  await game.page.click("#hint-button");
  await game.run("SELECT name, power FROM rooms WHERE id = 3");
  const before = await game.hud();

  await switchTo(game, "et");
  expect(await game.missionLabel()).toBe("Missioon 3 / 22 · Cryo Bay");
  expect(await game.hints()).toEqual(["Tabeli systems veerg status ütleb, kas süsteem on online või offline."]);
  expect(await game.hud()).toEqual(before);
  await expect(game.page.locator("#result .result-summary")).toHaveText("1 rida");
  await expect(game.page.locator("#result td").nth(1)).toHaveText("1");

  await switchTo(game, "en");
  expect(await game.hints()).toEqual(["The status column of the systems table says online or offline."]);
  await expect(game.page.locator("#result .result-summary")).toHaveText("1 row");
});

test("the briefing, the endings and the feedback have Estonian texts", async ({ game }) => {
  await switchTo(game, "et");
  await game.page.click("#help-button");
  const briefing = game.briefing();
  await expect(briefing.locator("#briefing-title")).toHaveText("Ülevaade: jaam Kalev-7");
  await expect(briefing.locator('[data-lang="et"]')).toBeVisible();
  await expect(briefing.locator('[data-lang="en"]')).toBeHidden();
  await expect(briefing.locator('[data-lang="et"]')).toContainText("Sinu eesmärk:");
  await expect(briefing.locator('[data-lang="et"]')).toContainText("22 missiooni");
  await expect(game.page.locator("#briefing-start")).toHaveText("Alusta");
  await game.closeBriefing();

  for (const sql of steps) await game.run(sql);
  expect(await game.missionLabel()).toBe("Kõik missioonid on tehtud");
  expect(await game.text("#mission-goal")).toContain("päästetud on 4 meeskonnaliiget 6-st");
  expect((await game.hud()).mission).toBe("22 / 22 tehtud");
  expect(await game.feedback()).toBe("Missioon 22 on tehtud. Osa AI Core on läbitud.");

  await switchTo(game, "en");
  expect(await game.text("#mission-goal")).toContain("4 of 6 crew members saved");
  expect(await game.feedback()).toBe("Mission 22 complete. AI Core section complete.");
});

test("every mission has an Estonian goal and 3 Estonian hints with the same SQL", async ({ game }) => {
  const missions = await game.page.evaluate(async () => (await import("./js/missions.js")).MISSIONS);
  expect(missions).toHaveLength(22);
  for (const mission of missions) {
    expect(mission.goal.et, `mission ${mission.number}`).toBeTruthy();
    expect(mission.goal.et).not.toBe(mission.goal.en);
    expect(mission.hints.et).toHaveLength(3);
    expect(mission.hints.et[2]).toBe(mission.hints.en[2]);
  }
});

test("the choice is remembered after a reload", async ({ game }) => {
  await switchTo(game, "et");
  await game.reload();
  await game.closeBriefing();
  await expect(game.page.locator('[data-language="et"]')).toHaveAttribute("aria-pressed", "true");
  expect(await game.missionLabel()).toBe("Missioon 1 / 22 · Cryo Bay");
});

test.describe("a browser set to Estonian", () => {
  test.use({ locale: "et-EE" });

  test("starts in Estonian", async ({ page }) => {
    const game = new Game(page);
    await page.goto("/");
    await game.ready();
    await expect(page.locator("html")).toHaveAttribute("lang", "et");
    await expect(page.locator("#briefing-title")).toHaveText("Ülevaade: jaam Kalev-7");
    await game.closeBriefing();
    expect(await game.missionLabel()).toBe("Missioon 1 / 22 · Cryo Bay");
    expect(game.errors).toEqual([]);
  });
});
