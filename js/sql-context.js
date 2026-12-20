// Works out what can come next at the cursor in an SQL statement, so that
// autocomplete suggests only what fits the syntax there. It reads the words
// before the cursor: the clause they are in, and whether the last one ends a
// value (a column, a number, a string or a closing bracket).

const STARTERS = ["SELECT", "INSERT INTO", "UPDATE", "DELETE FROM"];
const OPERATORS = ["AND", "OR", "NOT", "IN", "LIKE", "IS", "BETWEEN"];
const CASE_WORDS = ["WHEN", "THEN", "ELSE", "END"];
/** Keywords that can start a value, besides columns and functions. */
const VALUE_STARTERS = ["NOT", "NULL", "CASE", "EXISTS"];

/** What may follow a finished value, a table or a column, in each clause. */
const AFTER_VALUE = {
  SELECT: ["FROM", "AS", ...OPERATORS],
  FROM: ["WHERE", "INNER JOIN", "LEFT JOIN", "JOIN", "GROUP BY", "ORDER BY", "LIMIT", "AS"],
  JOIN: ["ON", "AS"],
  ON: [...OPERATORS, "INNER JOIN", "LEFT JOIN", "JOIN", "WHERE", "GROUP BY", "ORDER BY", "LIMIT"],
  WHERE: [...OPERATORS, "GROUP BY", "ORDER BY", "LIMIT"],
  "GROUP BY": ["HAVING", "ORDER BY", "LIMIT"],
  HAVING: [...OPERATORS, "ORDER BY", "LIMIT"],
  "ORDER BY": ["ASC", "DESC", "LIMIT"],
  LIMIT: ["OFFSET"],
  OFFSET: [],
  "INSERT INTO": ["VALUES", "SELECT"],
  VALUES: [],
  UPDATE: ["SET"],
  SET: [...OPERATORS, "WHERE"],
  "DELETE FROM": ["WHERE"],
};

/** Clauses where a table name comes next. */
const TABLE_CLAUSES = new Set(["FROM", "JOIN", "INSERT INTO", "UPDATE", "DELETE FROM"]);
/** Clauses where nothing is suggested until a value is finished. */
const NUMBER_CLAUSES = new Set(["LIMIT", "OFFSET"]);

/** Every word the tokenizer treats as a keyword rather than a name. */
const KEYWORD_WORDS = new Set(
  [
    "SELECT", "DISTINCT", "FROM", "WHERE", "AND", "OR", "NOT", "IN", "LIKE", "BETWEEN", "IS", "NULL",
    "AS", "ON", "INNER", "LEFT", "OUTER", "CROSS", "JOIN", "GROUP", "BY", "HAVING", "ORDER", "ASC", "DESC",
    "LIMIT", "OFFSET", "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "EXISTS", "CASE", "WHEN",
    "THEN", "ELSE", "END", "UNION", "ALL",
  ]
);
/** Keywords that end a value, like a column or a number does. */
const VALUE_KEYWORDS = new Set(["NULL", "END", "ASC", "DESC"]);

/**
 * @param {string} before The statement text before the word being typed.
 * @returns {{keywords: string[], columns: boolean, functions: boolean, tables: boolean}}
 *   What to suggest: these keywords, and whether columns, functions and tables fit.
 */
export function whatFitsNext(before) {
  const none = { keywords: [], columns: false, functions: false, tables: false };
  const value = (extra = []) => ({
    keywords: [...extra, ...VALUE_STARTERS],
    columns: true,
    functions: true,
    tables: true, // a table name starts "table.column"
  });

  const state = readState(before);
  const { clause, previous, afterValue, insideBracket, caseDepth } = state;

  if (previous === "AS") return none; // the player names an alias
  if (clause === null) return { ...none, keywords: STARTERS };

  if (afterValue) {
    let keywords = AFTER_VALUE[clause] ?? [];
    if (clause === "ORDER BY" && (previous === "ASC" || previous === "DESC")) keywords = ["LIMIT"];
    if (insideBracket) keywords = keywords.filter((word) => OPERATORS.includes(word) || word === "AS");
    if (caseDepth > 0) keywords = [...CASE_WORDS, ...keywords];
    return { ...none, keywords };
  }

  // A value, a table or a column is expected.
  if (TABLE_CLAUSES.has(clause)) {
    // INSERT INTO table (…) lists the table's columns.
    if (clause === "INSERT INTO" && insideBracket) return { ...none, columns: true };
    return { ...none, tables: true };
  }
  if (NUMBER_CLAUSES.has(clause)) return none;
  if (previous === "IS") return { ...none, keywords: ["NOT", "NULL"] };
  // UPDATE … SET column = value, column = value: a column comes first.
  if (clause === "SET" && (previous === "SET" || previous === ",")) return { ...none, columns: true };

  const extra = [];
  if (previous === "SELECT") extra.push("DISTINCT");
  if (previous === "(") extra.push("SELECT"); // a subquery
  if (previous === "NOT") extra.push("IN", "LIKE", "BETWEEN");
  if (clause === "VALUES") return { ...value(extra), columns: false, tables: false };
  return value(extra);
}

/**
 * Finds the tables a statement uses: the names after FROM, JOIN, UPDATE and INTO.
 * @param {string} statement The whole statement, also the text after the cursor.
 * @returns {string[]} The names in lower case. They may not all be tables.
 */
export function tablesInStatement(statement) {
  const tokens = tokenize(lastStatement(statement));
  const names = [];
  for (let i = 1; i < tokens.length; i += 1) {
    const previous = tokens[i - 1].word;
    if (["FROM", "JOIN", "UPDATE", "INTO"].includes(previous) && tokens[i].type === "name") {
      names.push(tokens[i].text.toLowerCase());
    }
  }
  return names;
}

/** The text of the last statement, after the last ";" outside strings and comments. */
export function lastStatement(text) {
  let start = 0;
  for (const token of tokenize(text)) {
    if (token.text === ";") start = token.end;
  }
  return text.slice(start);
}

function readState(before) {
  // One frame for the statement, and one more for every open bracket.
  const frames = [{ clause: null, bracket: false }];
  let previous = null;
  let afterValue = false;
  let caseDepth = 0;

  for (const token of tokenize(before)) {
    const frame = frames[frames.length - 1];
    const { word, text, type } = token;

    if (text === ";") {
      frames.splice(0, frames.length, { clause: null, bracket: false });
      caseDepth = 0;
      previous = null;
      afterValue = false;
      continue;
    }
    if (text === "(") {
      frames.push({ clause: frame.clause, bracket: true });
      previous = "(";
      afterValue = false;
      continue;
    }
    if (text === ")") {
      if (frames.length > 1) frames.pop();
      previous = ")";
      afterValue = true;
      continue;
    }

    if (word) {
      const clause = clauseOf(word, previous);
      if (clause) {
        frame.clause = clause;
        // A clause keyword inside brackets starts a subquery, not a list.
        if (word === "SELECT" && frame.bracket) frame.bracket = false;
      }
      if (word === "CASE") caseDepth += 1;
      if (word === "END" && caseDepth > 0) caseDepth -= 1;
      previous = word;
      afterValue = VALUE_KEYWORDS.has(word);
      continue;
    }

    previous = text;
    // Names, numbers, strings and "*" end a value; "." joins "table.column".
    if (text === ".") continue;
    afterValue = type === "name" || type === "number" || type === "string" || text === "*";
  }

  const frame = frames[frames.length - 1];
  return { clause: frame.clause, previous, afterValue, insideBracket: frame.bracket, caseDepth };
}

/** The clause a keyword starts, if it starts one. */
function clauseOf(word, previous) {
  switch (word) {
    case "SELECT":
      return "SELECT";
    case "FROM":
      return previous === "DELETE" ? "DELETE FROM" : "FROM";
    case "JOIN":
      return "JOIN";
    case "ON":
    case "WHERE":
    case "HAVING":
    case "LIMIT":
    case "OFFSET":
    case "VALUES":
    case "UPDATE":
    case "SET":
      return word;
    case "BY":
      return previous === "GROUP" ? "GROUP BY" : previous === "ORDER" ? "ORDER BY" : null;
    case "INTO":
      return previous === "INSERT" ? "INSERT INTO" : null;
    case "DELETE":
    case "INSERT":
      return word; // completed by FROM or INTO
    default:
      return null;
  }
}

/**
 * Splits SQL into tokens: keywords (with `word` in upper case), names, numbers,
 * strings and single symbols. Comments and white space are skipped.
 */
function tokenize(text) {
  const tokens = [];
  const pattern =
    /\s+|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:[^']|'')*'?|"(?:[^"]|"")*"?|\d+(?:\.\d+)?|[A-Za-z_]\w*|[<>!=]=|<>|\|\||./g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const part = match[0];
    const end = match.index + part.length;
    if (/^\s/.test(part) || part.startsWith("--") || part.startsWith("/*")) continue;
    if (part.startsWith("'")) tokens.push({ type: "string", text: part, end });
    else if (part.startsWith('"')) tokens.push({ type: "name", text: part, end });
    else if (/^\d/.test(part)) tokens.push({ type: "number", text: part, end });
    else if (/^[A-Za-z_]/.test(part)) {
      const upper = part.toUpperCase();
      if (KEYWORD_WORDS.has(upper)) tokens.push({ type: "keyword", word: upper, text: part, end });
      else tokens.push({ type: "name", text: part, end });
    } else tokens.push({ type: "symbol", text: part, end });
  }
  return tokens;
}
