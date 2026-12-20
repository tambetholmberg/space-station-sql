// Mission checks that need the answer to come from the station data, not typed in.
const { test, expect, solutions } = require("./game");

const steps = solutions();
const NOT_FROM_DATA = "The result is right, but you typed it.";

const cases = [
  {
    mission: 2,
    typed: ["SELECT 1 AS deck UNION SELECT 2 UNION SELECT 3"],
    calculated: ["SELECT DISTINCT deck FROM rooms", "SELECT deck FROM rooms GROUP BY deck"],
    wrong: "SELECT deck FROM rooms",
  },
  {
    mission: 5,
    typed: ["SELECT '5821'", "SELECT '5821' AS code FROM doors LIMIT 1"],
    calculated: [
      "SELECT code FROM doors WHERE deck = 1 AND clearance = 'engineer'",
      "SELECT * FROM doors WHERE clearance = 'engineer' AND deck = 1",
    ],
    wrong: "SELECT code FROM doors WHERE clearance = 'engineer'",
  },
  {
    mission: 12,
    typed: ["SELECT 5", "SELECT 5 FROM crew LIMIT 1"],
    calculated: [
      "SELECT COUNT(*) FROM crew WHERE status = 'locked'",
      "SELECT COUNT(id) FROM crew WHERE status <> 'injured'",
    ],
    wrong: "SELECT 4",
  },
  {
    mission: 13,
    typed: ["SELECT 250", "SELECT 250 FROM items LIMIT 1"],
    calculated: [
      "SELECT SUM(charge) FROM items WHERE id IN (3, 5, 8)",
      "SELECT SUM(charge) AS total FROM items WHERE id = 3 OR id = 5 OR id = 8",
      "SELECT SUM(charge) FROM items WHERE type = 'battery' AND charge >= 77",
    ],
    wrong: "SELECT 251",
  },
];

for (const { mission, typed, calculated, wrong } of cases) {
  test.describe(`mission ${mission}`, () => {
    test.beforeEach(async ({ game }) => {
      for (const sql of steps.slice(0, mission - 1)) await game.run(sql);
      expect(await game.missionLabel()).toMatch(new RegExp(`^Mission ${mission} / 20`));
    });

    for (const sql of typed) {
      test(`refuses a typed answer: ${sql}`, async ({ game }) => {
        await game.run(sql);
        expect(await game.missionLabel()).toMatch(new RegExp(`^Mission ${mission} / 20`));
        expect(await game.feedback()).toContain(NOT_FROM_DATA);
      });
    }

    for (const sql of calculated) {
      test(`accepts: ${sql}`, async ({ game }) => {
        await game.run(sql);
        expect(await game.feedback()).toContain(`Mission ${mission} complete.`);
      });
    }

    test(`gives no such feedback to a wrong value: ${wrong}`, async ({ game }) => {
      await game.run(wrong);
      expect(await game.missionLabel()).toMatch(new RegExp(`^Mission ${mission} / 20`));
      expect(await game.feedback()).not.toContain(NOT_FROM_DATA);
    });
  });
}
