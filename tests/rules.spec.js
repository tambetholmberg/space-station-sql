// The rules of the station: allowed statements, the keycard, battery energy
// and suit oxygen.
const { test, expect } = require("./game");

const FORBIDDEN = "The station terminal does not allow this command.";

test.describe("the terminal", () => {
  for (const sql of [
    "DROP TABLE crew",
    "CREATE TABLE notes (text TEXT)",
    "ALTER TABLE crew ADD COLUMN age INTEGER",
    "PRAGMA foreign_keys = OFF",
    "ATTACH DATABASE ':memory:' AS other",
  ]) {
    test(`refuses: ${sql}`, async ({ game }) => {
      expect(await game.run(sql)).toContain(FORBIDDEN);
      expect(await game.value("SELECT COUNT(*) FROM crew")).toBe("6");
    });
  }

  test("runs one statement at a time", async ({ game }) => {
    expect(await game.run("SELECT 1; DELETE FROM crew")).toContain("Run one statement at a time.");
    expect(await game.value("SELECT COUNT(*) FROM crew")).toBe("6");
  });

  test("allows SELECT, INSERT, UPDATE and DELETE", async ({ game }) => {
    expect(await game.run("SELECT * FROM rooms")).toContain("Cryo Bay");
    expect(await game.run("INSERT INTO inventory (item_id) VALUES (1)")).toContain("1 row changed");
    expect(await game.run("UPDATE rooms SET power = 1 WHERE id = 3")).toContain("1 row changed");
    expect(await game.run("DELETE FROM inventory WHERE item_id = 1")).toContain("1 row changed");
  });
});

test.describe("crew module doors", () => {
  const KEYCARD = "needs the admin keycard (item 14)";
  const ENERGY = "Not enough battery energy";

  test("need the admin keycard to unlock", async ({ game }) => {
    expect(await game.run("UPDATE doors SET locked = 0 WHERE id = 7")).toContain(KEYCARD);
    expect(await game.door("Crew Module A")).toBe("Door locked");

    await game.run("INSERT INTO inventory (item_id) VALUES (14)");
    expect(await game.run("UPDATE doors SET locked = 0 WHERE id = 7")).toContain("1 row changed");
    expect(await game.door("Crew Module A")).toBe("Door open");
  });

  test("other doors open without the keycard", async ({ game }) => {
    expect(await game.run("UPDATE doors SET entered_code = '5821' WHERE id = 3")).toContain("1 row changed");
    expect(await game.door("Storage")).toBe("Door open");
  });

  test("can be locked again without the keycard, but not unlocked", async ({ game }) => {
    await game.run("INSERT INTO inventory (item_id) VALUES (14)");
    await game.run("UPDATE doors SET locked = 0 WHERE id = 7");
    await game.run("DELETE FROM inventory WHERE item_id = 14");
    expect(await game.run("UPDATE doors SET locked = 1 WHERE id = 7")).toContain("1 row changed");
    expect(await game.run("UPDATE doors SET locked = 0 WHERE id = 7")).toContain(KEYCARD);
    expect(await game.door("Crew Module A")).toBe("Door locked");
  });

  test("only two can be open with the battery energy", async ({ game }) => {
    await game.run("INSERT INTO inventory (item_id) VALUES (14)");
    expect((await game.hud()).energy).toBe("250");
    await game.run("UPDATE doors SET locked = 0 WHERE id = 7");
    expect((await game.hud()).energy).toBe("125");
    await game.run("UPDATE doors SET locked = 0 WHERE id = 9");
    expect((await game.hud()).energy).toBe("0");

    expect(await game.run("UPDATE doors SET locked = 0 WHERE id = 8")).toContain(ENERGY);
    expect(await game.door("Crew Module B")).toBe("Door locked");

    await game.run("UPDATE doors SET locked = 1 WHERE id = 9");
    expect(await game.run("UPDATE doors SET locked = 0 WHERE id = 8")).toContain("1 row changed");
  });
});

test.describe("suit oxygen", () => {
  test("drops 5% with every change and not with SELECT", async ({ game }) => {
    expect((await game.hud()).oxygen).toBe("100%");
    await game.run("SELECT * FROM crew");
    expect((await game.hud()).oxygen).toBe("100%");
    await game.run("UPDATE rooms SET power = 1 WHERE id = 3");
    expect((await game.hud()).oxygen).toBe("95%");
    await game.run("UPDATE doors SET locked = 0 WHERE id = 7"); // fails: no keycard
    expect((await game.hud()).oxygen).toBe("95%");
  });

  test("running out restarts the section", async ({ game }) => {
    await game.run("SELECT name, status FROM systems"); // mission 1
    for (let i = 0; i < 15; i++) await game.run("UPDATE rooms SET power = 1 WHERE id = 3");
    expect((await game.hud()).oxygen).toBe("25% low");
    for (let i = 0; i < 5; i++) await game.run("UPDATE rooms SET power = 1 WHERE id = 3");

    expect(await game.feedback()).toContain("Your suit ran out of oxygen");
    expect(await game.missionLabel()).toMatch(/^Mission 1 \/ 22 · Cryo Bay$/);
    expect((await game.hud()).oxygen).toBe("100%");
    expect(await game.value("SELECT power FROM rooms WHERE id = 3")).toBe("0");
  });
});

test.describe("doors with a keypad", () => {
  test("open only with their code", async ({ game }) => {
    expect(await game.run("UPDATE doors SET locked = 0 WHERE id = 3")).toContain("This door has a keypad");
    expect(await game.run("UPDATE doors SET entered_code = '1234' WHERE id = 3")).toContain("Wrong code");
    expect(await game.door("Storage")).toBe("Door locked");
    expect(await game.value("SELECT entered_code IS NULL FROM doors WHERE id = 3")).toBe("1");

    expect(await game.run("UPDATE doors SET entered_code = '5821' WHERE id = 3")).toContain("1 row changed");
    expect(await game.door("Storage")).toBe("Door open");
  });

  test("can be locked and opened again once the code is typed in", async ({ game }) => {
    await game.run("UPDATE doors SET entered_code = '5821' WHERE id = 3");
    expect(await game.run("UPDATE doors SET locked = 1 WHERE id = 3")).toContain("1 row changed");
    expect(await game.door("Storage")).toBe("Door locked");
    expect(await game.run("UPDATE doors SET locked = 0 WHERE id = 3")).toContain("1 row changed");
    expect(await game.door("Storage")).toBe("Door open");
  });

  test("doors without a keypad refuse a code", async ({ game }) => {
    expect(await game.run("UPDATE doors SET entered_code = '5821' WHERE id = 7")).toContain("This door has no keypad.");
  });

  test("mission 9 is complete when the Storage door opens with its code", async ({ game }) => {
    const steps = require("./game").solutions();
    for (const sql of steps.slice(0, 8)) await game.run(sql);
    expect(await game.missionLabel()).toMatch(/^Mission 9 \/ 22 · Corridors$/);
    expect(await game.text("#mission-goal")).not.toContain("5821");

    await game.run("UPDATE doors SET entered_code = '1234' WHERE id = 3");
    expect(await game.missionLabel()).toMatch(/^Mission 9 \/ 22/);

    await game.run("UPDATE doors SET entered_code = '5821' WHERE name = 'Storage Door'");
    expect(await game.feedback()).toContain("Mission 9 complete. Corridors section complete.");
    expect(await game.missionLabel()).toMatch(/^Mission 10 \/ 22 · Storage$/);
  });
});

for (const { mission, door, room, code, section, next } of [
  { mission: 14, door: 6, room: "Comms", code: "9043", section: "Storage", next: "Comms" },
  { mission: 17, door: 12, room: "AI Core", code: "6608", section: "Comms", next: "AI Core" },
]) {
  test(`mission ${mission} is complete when the ${room} door opens with its code`, async ({ game }) => {
    const steps = require("./game").solutions();
    for (const sql of steps.slice(0, mission - 1)) await game.run(sql);
    expect(await game.missionLabel()).toBe(`Mission ${mission} / 22 · ${section}`);
    expect(await game.text("#mission-goal")).not.toContain(code);
    expect(await game.door(room)).toBe("Door locked");

    await game.run(`UPDATE doors SET entered_code = '0000' WHERE id = ${door}`);
    expect(await game.missionLabel()).toBe(`Mission ${mission} / 22 · ${section}`);

    await game.run(`UPDATE doors SET entered_code = '${code}' WHERE id = ${door}`);
    expect(await game.feedback()).toContain(`Mission ${mission} complete. ${section} section complete.`);
    expect(await game.missionLabel()).toBe(`Mission ${mission + 1} / 22 · ${next}`);
    expect(await game.door(room)).toBe("Door open");
  });
}
