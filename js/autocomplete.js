// Autocomplete for the SQL editor: suggests keywords, tables and columns for the
// word at the cursor. It is syntax-aware: it suggests only what fits the SQL at
// the cursor (see sql-context.js). Tab or Enter accepts, the arrow keys move,
// Escape closes.

import { whatFitsNext, tablesInStatement, lastStatement } from "./sql-context.js";
import { t } from "./i18n.js";

const FUNCTIONS = ["COUNT", "SUM", "AVG", "MIN", "MAX", "ROUND", "LENGTH", "UPPER", "LOWER"];
const MAX_SUGGESTIONS = 8;

/**
 * @param {HTMLTextAreaElement} editor
 * @param {ReturnType<typeof import("./schema.js").readSchema>} schema
 */
export function attachAutocomplete(editor, schema) {
  const tables = schema.map((table) => table.name);
  const tableNames = new Map(tables.map((name) => [name.toLowerCase(), name]));
  const columnsByTable = new Map(
    schema.map((table) => [table.name.toLowerCase(), table.columns.map((column) => column.name)])
  );
  const tablesByColumn = new Map();
  for (const table of schema) {
    for (const { name } of table.columns) {
      tablesByColumn.set(name, [...(tablesByColumn.get(name) ?? []), table.name]);
    }
  }

  const list = document.createElement("ul");
  list.id = `${editor.id}-suggestions`;
  list.className = "autocomplete";
  list.setAttribute("role", "listbox");
  list.hidden = true;
  editor.parentElement.append(list);

  editor.setAttribute("role", "combobox");
  editor.setAttribute("aria-autocomplete", "list");
  editor.setAttribute("aria-controls", list.id);
  editor.setAttribute("aria-expanded", "false");

  let items = [];
  let active = 0;
  let word = null;
  let inserting = false;

  function suggest(context) {
    const prefix = context.prefix.toLowerCase();
    const matches = (text) => text.toLowerCase().startsWith(prefix) && text.toLowerCase() !== prefix;

    if (context.qualifier !== null) {
      // After "table." only that table's columns; after an alias, every column.
      const own = columnsByTable.get(context.qualifier.toLowerCase());
      const names = own ?? [...tablesByColumn.keys()];
      return names.filter(matches).map((name) => ({
        text: name,
        detail: own ? context.qualifier : tablesByColumn.get(name).join(", "),
      }));
    }

    const statement = lastStatement(context.before);
    const fits = whatFitsNext(statement);
    const rest = editor.value.slice(context.end).split(";")[0];
    const used = tablesInStatement(statement + context.prefix + rest).filter((name) => columnsByTable.has(name));

    const keywords = fits.keywords.filter(matches).map((text) => ({ text, detail: t("autocomplete.keyword") }));
    const functions = fits.functions ? FUNCTIONS.filter(matches).map((text) => ({ text, detail: t("autocomplete.function") })) : [];
    const tableItems = fits.tables ? tables.filter(matches).map((text) => ({ text, detail: t("autocomplete.table") })) : [];
    let columnItems = [];
    if (fits.columns && used.length > 0) {
      // Only the columns of the tables this statement uses.
      columnItems = [...new Set(used)].flatMap((table) =>
        columnsByTable
          .get(table)
          .filter(matches)
          .map((text) => ({ text, detail: tableNames.get(table) }))
      );
    } else if (fits.columns) {
      columnItems = [...tablesByColumn.keys()]
        .filter(matches)
        .map((text) => ({ text, detail: tablesByColumn.get(text).join(", ") }));
    }

    return [...columnItems, ...functions, ...keywords, ...tableItems];
  }

  function update() {
    if (inserting) return;
    const context =
      editor.selectionStart === editor.selectionEnd ? wordAt(editor.value, editor.selectionStart) : null;
    items = context ? suggest(context).slice(0, MAX_SUGGESTIONS) : [];
    if (items.length === 0) {
      close();
      return;
    }
    word = context;
    active = 0;
    render();
    place();
  }

  function render() {
    list.replaceChildren(
      ...items.map((item, i) => {
        const option = document.createElement("li");
        option.id = `${list.id}-${i}`;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", String(i === active));
        option.className = i === active ? "active" : "";
        const text = document.createElement("span");
        text.className = "autocomplete-text";
        text.textContent = item.text;
        const detail = document.createElement("span");
        detail.className = "autocomplete-detail";
        detail.textContent = item.detail;
        option.append(text, detail);
        // Keep the focus in the editor, so the click does not close the list first.
        option.addEventListener("mousedown", (event) => {
          event.preventDefault();
          accept(i);
        });
        return option;
      })
    );
    list.hidden = false;
    editor.setAttribute("aria-expanded", "true");
    editor.setAttribute("aria-activedescendant", `${list.id}-${active}`);
  }

  function place() {
    const caret = caretCoordinates(editor, word.start);
    const top = editor.offsetTop + caret.top + caret.height - editor.scrollTop;
    const maxLeft = editor.offsetLeft + editor.offsetWidth - list.offsetWidth;
    const left = Math.min(editor.offsetLeft + caret.left - editor.scrollLeft, maxLeft);
    list.style.top = `${top}px`;
    list.style.left = `${Math.max(editor.offsetLeft, left)}px`;
  }

  function move(step) {
    active = (active + step + items.length) % items.length;
    render();
    list.children[active].scrollIntoView({ block: "nearest" });
  }

  function accept(i) {
    const { start, end } = word;
    const text = items[i].text;
    close();
    editor.focus();
    editor.setSelectionRange(start, end);
    inserting = true;
    // insertText keeps the browser's undo history; setRangeText is the fallback.
    if (!document.execCommand("insertText", false, text)) {
      editor.setRangeText(text, start, end, "end");
    }
    inserting = false;
  }

  function close() {
    items = [];
    word = null;
    list.hidden = true;
    list.replaceChildren();
    editor.setAttribute("aria-expanded", "false");
    editor.removeAttribute("aria-activedescendant");
  }

  editor.addEventListener("input", update);
  editor.addEventListener("blur", close);
  editor.addEventListener("click", close);
  editor.addEventListener("keydown", (event) => {
    if (list.hidden) return;
    const plainEnter = event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.shiftKey;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Tab" || plainEnter) {
      event.preventDefault();
      accept(active);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (["Enter", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(event.key)) {
      // Ctrl + Enter still runs the query; moving the cursor leaves the word.
      close();
    }
  });
}

/**
 * Finds the word at the cursor, and the table name before it after "table.".
 * Returns null inside a string or a comment, or where no word is being typed.
 */
function wordAt(text, caret) {
  const before = text.slice(0, caret);
  if (insideStringOrComment(before)) return null;

  const match = /(?:([A-Za-z_]\w*)\.)?([A-Za-z_]\w*)?$/.exec(before);
  const qualifier = match[1] ?? null;
  const prefix = match[2] ?? "";
  if (prefix === "" && qualifier === null) return null;

  const start = caret - prefix.length;
  const end = caret + /^\w*/.exec(text.slice(caret))[0].length;
  return { qualifier, prefix, start, end, before: before.slice(0, match.index) };
}

function insideStringOrComment(before) {
  let quote = null;
  for (let i = 0; i < before.length; i += 1) {
    const ch = before[i];
    if (quote) {
      if (ch === quote) quote = null; // '' inside a string closes and opens again.
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (ch === "-" && before[i + 1] === "-") {
      const lineEnd = before.indexOf("\n", i);
      if (lineEnd === -1) return true;
      i = lineEnd;
    }
  }
  return quote !== null;
}

const MIRRORED_STYLES = [
  "boxSizing", "width", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "fontFamily", "fontSize",
  "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "wordSpacing", "tabSize", "textIndent",
];

/**
 * Measures where a character of the textarea is drawn, relative to the
 * textarea's top-left corner, by copying its text into a hidden element.
 */
function caretCoordinates(textarea, position) {
  const style = getComputedStyle(textarea);
  const mirror = document.createElement("div");
  for (const name of MIRRORED_STYLES) mirror.style[name] = style[name];
  Object.assign(mirror.style, {
    position: "absolute",
    top: "0",
    left: "0",
    visibility: "hidden",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    overflow: "hidden",
  });
  mirror.textContent = textarea.value.slice(0, position);
  const marker = document.createElement("span");
  marker.textContent = textarea.value.slice(position) || ".";
  mirror.append(marker);
  document.body.append(mirror);

  const coordinates = {
    top: marker.offsetTop + parseFloat(style.borderTopWidth),
    left: marker.offsetLeft + parseFloat(style.borderLeftWidth),
    height: parseFloat(style.lineHeight),
  };
  mirror.remove();
  return coordinates;
}
