// Restart section, Reset game, saving and hints.
const { test, expect, solutions } = require("./game");

const steps = solutions();

test("Restart section undoes the changes of the section", async ({ game }) => {
  for (const sql of steps.slice(0, 6)) await game.run(sql); // Cryo Bay done, mission 7 in Corridors
  await game.run("UPDATE rooms SET power = 1 WHERE id = 3");
  expect((await game.hud()).oxygen).toBe("95%");

  await game.page.click("#restart-button");
  expect(await game.missionLabel()).toMatch(/^Mission 5 \/ 22 · Corridors$/);
  expect(await game.value("SELECT power FROM rooms WHERE id = 3")).toBe("0");
  expect((await game.hud()).oxygen).toBe("100%");
});

test("Reset game goes back to the first mission and the starting data", async ({ game }) => {
  for (const sql of steps.slice(0, 7)) await game.run(sql);
  await game.run("DELETE FROM inventory");
  await game.run("UPDATE rooms SET power = 1 WHERE id = 3");

  await game.page.click("#reset-button");
  await expect(game.briefing()).toBeVisible();
  await game.closeBriefing();
  expect(await game.missionLabel()).toMatch(/^Mission 1 \/ 22 · Cryo Bay$/);
  expect(await game.value("SELECT power FROM rooms WHERE id = 3")).toBe("0");
  expect((await game.hud()).oxygen).toBe("100%");

  await game.reload();
  expect(await game.missionLabel()).toMatch(/^Mission 1 \/ 22/);
});

test("progress survives a page reload", async ({ game }) => {
  for (const sql of steps.slice(0, 7)) await game.run(sql);
  await game.run("UPDATE rooms SET power = 1 WHERE id = 3");
  const before = await game.hud();

  await game.reload();
  expect(await game.missionLabel()).toMatch(/^Mission 8 \/ 22 · Corridors$/);
  expect(await game.feedback()).toContain("Saved game loaded");
  expect(await game.hud()).toEqual(before);
  expect(await game.value("SELECT power FROM rooms WHERE id = 3")).toBe("1");
});

test("hints are shown one at a time and do not change the game", async ({ game }) => {
  const before = await game.hud();
  expect(await game.hints()).toEqual([]);

  for (let shown = 1; shown <= 3; shown++) {
    await game.page.click("#hint-button");
    expect(await game.hints()).toHaveLength(shown);
  }
  await expect(game.page.locator("#hint-button")).toBeDisabled();
  await expect(game.page.locator("#hint-button")).toHaveText("No more hints");
  expect(await game.hud()).toEqual(before);

  await game.run(steps[0]);
  expect(await game.hints()).toEqual([]);
  await expect(game.page.locator("#hint-button")).toBeEnabled();
});

test("a game saved by an older version of the game is not loaded", async ({ game }) => {
  for (const sql of steps.slice(0, 7)) await game.run(sql);
  // Turn the save into one from version 1, which had 20 missions.
  await game.page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("kalev7-save"));
    localStorage.setItem("kalev7-save", JSON.stringify({ ...save, version: 1 }));
  });
  await game.reload();
  await expect(game.briefing()).toBeVisible();
  await game.closeBriefing();
  expect(await game.missionLabel()).toBe("Mission 1 / 22 · Cryo Bay");
});
