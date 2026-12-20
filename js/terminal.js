// Draws the outcome of a query in the terminal. Values are always set as text,
// never as HTML, so data cannot inject markup into the page.

/**
 * @param {HTMLElement} container
 * @param {ReturnType<ReturnType<typeof import("./query.js").createQueryRunner>>} outcome
 */
export function renderOutcome(container, outcome) {
  container.replaceChildren();

  if (!outcome.ok) {
    container.append(element("p", "result-error", `Error: ${outcome.error}`));
    return;
  }

  if (outcome.kind === "changes") {
    container.append(element("p", "result-summary", plural(outcome.changes, "row") + " changed"));
    return;
  }

  container.append(element("p", "result-summary", plural(outcome.rows.length, "row")));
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
  if (value instanceof Uint8Array) return element("td", "null", `[${value.length} bytes]`);
  return element("td", null, String(value));
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
