// Syntax-aware autocomplete: only what fits the SQL at the cursor is suggested.
const { test, expect } = require("./game");

/**
 * Puts `text` in the editor with the cursor at "|" (or at the end), as if the
 * player had just typed there, and returns the suggestions.
 */
async function suggestions(game, text) {
  const caret = text.includes("|") ? text.indexOf("|") : text.length;
  const value = text.replace("|", "");
  await game.page.evaluate(
    ([value, caret]) => {
      const editor = document.querySelector("#sql-editor");
      editor.focus();
      editor.value = value;
      editor.setSelectionRange(caret, caret);
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    },
    [value, caret]
  );
  const list = game.page.locator("#sql-editor-suggestions");
  if (await list.isHidden()) return [];
  return list.locator(".autocomplete-text").allTextContents();
}

/** Like suggestions(), with each suggestion's detail: "SELECT (keyword)". */
async function detailed(game, text) {
  await suggestions(game, text);
  const list = game.page.locator("#sql-editor-suggestions");
  if (await list.isHidden()) return [];
  return list.locator("li").evaluateAll((items) =>
    items.map((li) => `${li.querySelector(".autocomplete-text").textContent} (${li.querySelector(".autocomplete-detail").textContent})`)
  );
}

test("a statement starts only with SELECT, INSERT INTO, UPDATE or DELETE FROM", async ({ game }) => {
  expect(await suggestions(game, "SE")).toEqual(["SELECT"]);
  expect(await suggestions(game, "FR")).toEqual([]);
  expect(await suggestions(game, "IN")).toEqual(["INSERT INTO"]);
  expect(await suggestions(game, "U")).toEqual(["UPDATE"]);
  expect(await suggestions(game, "D")).toEqual(["DELETE FROM"]);
  expect(await suggestions(game, "cr")).toEqual([]);
  // A new statement after ";" starts again.
  expect(await suggestions(game, "SELECT 1; FR")).toEqual([]);
});

test("after the select list comes FROM, and DISTINCT right after SELECT", async ({ game }) => {
  expect(await suggestions(game, "SELECT name FR")).toEqual(["FROM"]);
  expect(await detailed(game, "SELECT DI")).toEqual(["directive (ai_directives)", "DISTINCT (keyword)"]);
  expect(await suggestions(game, "SELECT name, DI")).toEqual(["directive"]);
});

test("only tables come after FROM, JOIN, UPDATE, INSERT INTO and DELETE FROM", async ({ game }) => {
  expect(await detailed(game, "SELECT * FROM c")).toEqual(["crew (table)"]);
  expect(await suggestions(game, "SELECT * FROM crew INNER JOIN r")).toEqual(["rooms"]);
  expect(await suggestions(game, "UPDATE d")).toEqual(["doors"]);
  expect(await suggestions(game, "INSERT INTO i")).toEqual(["items", "inventory"]);
  expect(await suggestions(game, "DELETE FROM a")).toEqual(["ai_log", "ai_directives"]);
});

test("after a table come the next clauses", async ({ game }) => {
  expect(await suggestions(game, "SELECT * FROM crew W")).toEqual(["WHERE"]);
  expect(await suggestions(game, "SELECT * FROM crew O")).toEqual(["ORDER BY"]);
  expect(await suggestions(game, "SELECT * FROM crew IN")).toEqual(["INNER JOIN"]);
  expect(await suggestions(game, "SELECT * FROM crew G")).toEqual(["GROUP BY"]);
  expect(await suggestions(game, "SELECT * FROM crew INNER JOIN rooms O")).toEqual(["ON"]);
  expect(await suggestions(game, "UPDATE doors S")).toEqual(["SET"]);
  expect(await suggestions(game, "DELETE FROM inventory W")).toEqual(["WHERE"]);
  expect(await suggestions(game, "INSERT INTO inventory (item_id) V")).toEqual(["VALUES"]);
});

test("WHERE suggests columns after an operator and operators after a value", async ({ game }) => {
  expect(await suggestions(game, "SELECT * FROM crew WHERE st")).toEqual(["status"]);
  expect(await suggestions(game, "SELECT * FROM crew WHERE status = 'locked' A")).toEqual(["AND"]);
  expect(await suggestions(game, "SELECT * FROM crew WHERE status = 'locked' O")).toEqual(["OR", "ORDER BY"]);
  expect(await suggestions(game, "SELECT * FROM items WHERE type L")).toEqual(["LIKE", "LIMIT"]);
  expect(await suggestions(game, "SELECT * FROM crew WHERE room_id I")).toEqual(["IN", "IS"]);
});

test("the columns suggested are those of the statement's tables", async ({ game }) => {
  expect(await detailed(game, "SELECT na| FROM crew")).toEqual(["name (crew)"]);
  expect(await suggestions(game, "SELECT * FROM crew WHERE ox")).toEqual([]);
  expect(await suggestions(game, "SELECT * FROM crew INNER JOIN rooms ON crew.room_id = rooms.id WHERE ox")).toEqual([
    "oxygen_level",
  ]);
  // Without a table yet, every column fits.
  expect(await suggestions(game, "SELECT ox")).toEqual(["oxygen_level"]);
  expect(await suggestions(game, "UPDATE doors SET lo")).toEqual(["locked"]);
  expect(await suggestions(game, "UPDATE doors SET locked = 0, co")).toEqual(["code"]);
  expect(await suggestions(game, "UPDATE doors SET locked = LO")).toEqual(["locked", "LOWER"]);
  expect(await suggestions(game, "INSERT INTO inventory (it")).toEqual(["item_id"]);
});

test("ORDER BY suggests ASC and DESC, and LIMIT after them", async ({ game }) => {
  expect(await suggestions(game, "SELECT * FROM items ORDER BY charge D")).toEqual(["DESC"]);
  expect(await suggestions(game, "SELECT * FROM items ORDER BY charge DESC L")).toEqual(["LIMIT"]);
  expect(await suggestions(game, "SELECT * FROM items ORDER BY ch")).toEqual(["charge"]);
});

test("a subquery is understood", async ({ game }) => {
  expect(await suggestions(game, "SELECT * FROM crew WHERE room_id IN (SE")).toEqual(["SELECT"]);
  expect(await suggestions(game, "SELECT * FROM crew WHERE room_id IN (SELECT id FR")).toEqual(["FROM"]);
  expect(await suggestions(game, "SELECT * FROM crew WHERE room_id IN (SELECT id FROM r")).toEqual(["rooms"]);
  expect(await suggestions(game, "SELECT * FROM crew WHERE room_id IN (SELECT id FROM rooms) O")).toEqual([
    "OR",
    "ORDER BY",
  ]);
});

test("table. suggests that table's columns, and strings and comments get nothing", async ({ game }) => {
  expect(await suggestions(game, "SELECT crew.r")).toEqual(["role", "room_id"]);
  expect(await suggestions(game, "SELECT * FROM crew WHERE name = 'SE")).toEqual([]);
  expect(await suggestions(game, "-- SE")).toEqual([]);
});

test("accepting a suggestion writes it into the editor", async ({ game }) => {
  await game.page.fill("#sql-editor", "");
  await game.page.type("#sql-editor", "SE");
  await game.page.keyboard.press("Tab");
  await game.page.type("#sql-editor", " * FR");
  await game.page.keyboard.press("Enter");
  await game.page.type("#sql-editor", " sy");
  await game.page.keyboard.press("Tab");
  await expect(game.page.locator("#sql-editor")).toHaveValue("SELECT * FROM systems");
});
