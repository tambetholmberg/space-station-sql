// The schema panel: every table with its columns, keys and current row count.
// It reads the schema from the database itself, so it always matches station.sql.

import { t } from "./i18n.js";

/**
 * @param {object} db The player's database (sqlite3.oo1.DB).
 * @returns {{name: string, rowCount: number, columns: {name: string, type: string, pk: boolean, ref: string|null}[]}[]}
 */
export function readSchema(db) {
  // sqlite_schema keeps the tables in the order they were created.
  const tables = db.selectValues(
    "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid"
  );

  return tables.map((name) => {
    const refs = new Map(
      db
        .selectObjects('SELECT "from", "table", "to" FROM pragma_foreign_key_list(?)', [name])
        .map((key) => [key.from, `${key.table}.${key.to}`])
    );
    const columns = db
      .selectObjects("SELECT name, type, pk FROM pragma_table_info(?) ORDER BY cid", [name])
      .map((column) => ({
        name: column.name,
        type: column.type,
        pk: column.pk > 0,
        ref: refs.get(column.name) ?? null,
      }));
    const rowCount = db.selectValue(`SELECT COUNT(*) FROM "${name.replaceAll('"', '""')}"`);
    return { name, rowCount, columns };
  });
}

/**
 * Draws the schema in the panel. Names are set as text, never as HTML.
 * @param {HTMLElement} container
 * @param {object} db
 */
export function renderSchema(container, db) {
  container.replaceChildren(
    ...readSchema(db).map((table) => {
      const section = element("section", "schema-table");
      section.dataset.table = table.name;

      const heading = element("h3", "schema-table-name");
      heading.append(
        element("code", null, table.name),
        element("span", "schema-row-count", t("schema.rows", { count: table.rowCount }))
      );

      const list = element("ul", "schema-columns");
      for (const column of table.columns) {
        const item = element("li", "schema-column");
        item.dataset.column = column.name;
        item.append(element("code", "schema-column-name", column.name), element("span", "schema-type", column.type));
        if (column.pk) item.append(element("span", "schema-pk", "PK"));
        if (column.ref) item.append(element("span", "schema-ref", `→ ${column.ref}`));
        list.append(item);
      }

      section.append(heading, list);
      return section;
    })
  );
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
