// Draws the outcome of a query in the terminal. Values are always set as text,
// never as HTML, so data cannot inject markup into the page.

import { t } from "./i18n.js";

/**
 * @param {HTMLElement} container
 * @param {ReturnType<ReturnType<typeof import("./query.js").createQueryRunner>>} outcome
 */
export function renderOutcome(container, outcome) {
  container.replaceChildren();

  if (!outcome.ok) {
    // The game's own messages are translated; the database's own errors stay in English.
    const message = outcome.message ? t(outcome.message) : outcome.error;
    container.append(element("p", "result-error", t("result.error", { message })));
    return;
  }

  if (outcome.kind === "changes") {
    container.append(element("p", "result-summary", t("result.changed", { count: outcome.changes })));
    return;
  }

  container.append(element("p", "result-summary", t("result.rows", { count: outcome.rows.length })));
  container.append(resultTable(outcome.columns, outcome.rows));
}

function resultTable(columns, rows) {
  const table = element("table", "result-table");

  const headRow = document.createElement("tr");
  for (const name of columns) {
    const th = element("th", null, name);
    th.scope = "col";
    headRow.append(th);
  }
  table.createTHead().append(headRow);

  const body = table.createTBody();
  for (const row of rows) {
    const tr = document.createElement("tr");
    for (const value of row) tr.append(valueCell(value));
    body.append(tr);
  }

  const wrap = element("div", "table-wrap");
  wrap.append(table);
  return wrap;
}

function valueCell(value) {
  if (value === null) return element("td", "null", "NULL");
  if (value instanceof Uint8Array) return element("td", "null", t("result.bytes", { count: value.length }));
  return element("td", null, String(value));
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
