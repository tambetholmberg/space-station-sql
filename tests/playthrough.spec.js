// Plays the whole game from the first to the last mission.
const { test, expect, solutions } = require("./game");

const TOTAL = 20;

for (const { doors, saved } of [
  { doors: [7, 9], saved: "4 / 6" },
  { doors: [8, 10], saved: "3 / 6" },
]) {
  test(`all ${TOTAL} missions can be completed with crew module doors ${doors.join(" and ")}`, async ({ game }) => {
    const steps = solutions(doors);
    expect(steps).toHaveLength(TOTAL);
    expect(await game.missionLabel()).toMatch(/^Mission 1 \/ 20 · Cryo Bay$/);

    for (const [index, sql] of steps.entries()) {
      await game.run(sql);
      const number = index + 1;
      expect(await game.feedback(), `mission ${number} should be accepted`).toContain(`Mission ${number} complete.`);
      if (number < TOTAL) {
        expect(await game.missionLabel()).toMatch(new RegExp(`^Mission ${number + 1} / 20 · `));
      }
    }

    expect(await game.missionLabel()).toBe("All missions complete");
    expect((await game.hud()).crew).toBe(saved);
    expect(await game.text("#mission-goal")).toContain("VEGA");
  });
}

test("a wrong answer does not complete the mission", async ({ game }) => {
  await game.run("SELECT name FROM rooms");
  expect(await game.missionLabel()).toMatch(/^Mission 1 \/ 20/);
  expect(await game.feedback()).not.toContain("complete");
});
