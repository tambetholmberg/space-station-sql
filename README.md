# Kalev-7: a space station SQL game

A browser game in which you save a space station by writing SQL.

You are an engineer who wakes up from cryosleep on the station Kalev-7. The station AI, VEGA, has locked the crew into separate modules. The only system still working is a maintenance terminal connected to the station database. Explore the data, make decisions with what you find, and change the station with SQL. Your goal is to take the station back from VEGA and save as many of the 6 crew members as you can.

> **Status:** complete. All 22 missions can be played from the start to the end. The commit history and the issues show how the game was built, one change at a time.

## Play online

Live link: `https://<domain>/sqlgame`. The link is added here when the game is published (see [Publish](#publish)).

## How to play

- A new game starts with a **briefing**: the story, your goal, how to play, the rules and how the game ends. Press **Start** or Escape to close it. The **How to play** button in the top bar opens it again at any time.
- **EN | ET** in the top bar switches the game between English and Estonian: the briefing, missions, hints, feedback, buttons and endings. The choice is remembered; the first visit uses Estonian if the browser language is Estonian, otherwise English. The database stays in English: table and column names, data, room names and SQLite error messages do not change, so the same SQL works in both languages.
- The screen has the **station map** on the left, the **SQL terminal** in the middle and the **schema panel** on the right. In a narrow window they are stacked.
- The **station map** shows the 3 decks and their rooms. Each room shows its oxygen level, whether its door is locked and how many crew members are inside; rooms below 18% oxygen are marked. **You are here** shows where you are. The map is drawn from the database, so it changes when your SQL changes the station.
- Each mission has a goal shown at the top of the terminal. The **schema panel** lists the tables, their columns and how they relate.
- Write SQL in the editor and press **Run** or **Ctrl + Enter** to run it. You always see the real result or the database error message.
- **Autocomplete** suggests only what fits the SQL syntax at the cursor. A statement starts with `SELECT`, `INSERT INTO`, `UPDATE` or `DELETE FROM`, so `SE` suggests `SELECT` and `FR` suggests nothing. After `FROM` or `JOIN` only tables are suggested; after a table the next clauses (`WHERE`, `INNER JOIN`, `ORDER BY`, …); in a condition the columns of the statement's tables, and after a value the operators (`AND`, `OR`, `LIKE`, …). After `table.` it suggests only that table's columns. Press **Tab** or **Enter** to accept a suggestion, or click it. **Arrow Up** and **Arrow Down** choose another suggestion, and **Escape** closes the list.
- Explore freely: a query that does not meet the goal is never punished.
- The game checks the result of your query, so any correct query passes. The result must come from the station data: a query that only types the answer, such as `SELECT 250;`, is not accepted.
- Stuck? Press **Hint**. Each mission has 3 hints, each one a little more helpful: where the data is, which SQL to use, and finally a query with blanks (`…`) to fill in. Hints are free.
- Use what your queries tell you. Your suit **oxygen** and the station's **battery energy** are limited, so plan your route and choose carefully which crew modules to open first.
- **Doors with a keypad** (a door with a `code`) open only when you type their code in: `UPDATE doors SET entered_code = '…' WHERE id = …;`. A wrong code fails with an error, and so does setting `locked = 0` before the code has been typed in. The codes are in the data: find them with SQL.
- **Crew module doors** can be unlocked only with the admin keycard (item 14) in your inventory. Without it the statement fails with an error. Locking a door again needs no keycard.
- **Battery energy** is 250 units, the charge of the 3 batteries from mission 13. Each open crew module door uses 125, so you can open only 2 crew modules. A statement that would open a third one fails with an error and changes nothing; locking a door again gives its energy back.
- **Suit oxygen** starts at 100%. SELECT is free, but every INSERT, UPDATE or DELETE that runs uses 5%, even when it changes no rows. The suit is refilled when a new section starts. If the oxygen runs out, the current section starts again with its starting data and a full suit.
- The top bar shows your **mission** out of 22, how many of the 6 crew members you have **saved**, your suit **oxygen** and the battery **energy**. A crew member is saved when the door of their crew module is unlocked; the injured crew member counts only once they are in the medbay. The game ends when VEGA is shut down.
- **The ending** depends on how many crew members you saved. The batteries open only 2 crew modules, so the best possible result is 4 of 6: the 2 modules with the most people, and the injured crew member carried to the medbay. The ending tells you whether you reached it, and if not, how many more could have been saved.
- **Your progress is saved** in the browser after every statement, so you can reload or close the page and continue later. **Reset game** deletes the saved game.
- **Restart section** returns to the first mission of the current section and undoes your changes to the data since the section started. Changes from earlier sections are kept.
- **Reset game** restores the starting data and returns to mission 1. Both buttons ask for confirmation first.

## Database

- **System:** SQLite, official WebAssembly build. It runs in your browser, so every player has their own database.
- **Version:** SQLite 3.55.0 (`sqlite-wasm-3550000.zip` from [sqlite.org](https://sqlite.org/download.html)). The game shows the version when it starts, and `SELECT sqlite_version();` returns it too.
- **Game data:** `data/station.sql` creates the station tables and fills them with the starting data. It is separate from the game code. Loading it into an empty database gives the state at the start of the game.
- **Foreign keys** are turned on, so a row cannot point to a room or item that does not exist.
- **Triggers:** `door_keypad_check` refuses a wrong code or a door without a keypad, `door_keypad_open` unlocks a door when its code is typed in, and `door_keypad_lock` refuses to unlock a door with a code before its code has been typed in. `crew_module_door_keycard` refuses an UPDATE that would unlock a crew module door without the admin keycard in the inventory, and `crew_module_door_energy` refuses one that would open more crew module doors than the battery energy allows.

| Table | Rows at start | Describes |
| --- | --- | --- |
| `rooms` | 13 | Rooms and modules on 3 decks, with oxygen level and power |
| `crew` | 6 | Crew members, their role, status and room |
| `systems` | 10 | Station systems and whether they are online |
| `doors` | 13 | Doors, their lock, clearance, keypad code and the code the player typed in |
| `items` | 14 | Tools, batteries and keycards in the rooms |
| `inventory` | 0 | The player's inventory, filled with INSERT |
| `ai_log` | 11 | VEGA's log messages |
| `ai_directives` | 6 | VEGA's rules |

## Missions

| # | Section | Task |
| --- | --- | --- |
| 1 | Cryo Bay | Show the name and status of each system |
| 2 | Cryo Bay | Find out which decks the station has |
| 3 | Cryo Bay | Find the systems that are offline |
| 4 | Cryo Bay | Find the rooms with less than 18% oxygen |
| 5 | Corridors | Find the code of the Storage door: the engineer door on deck 1 |
| 6 | Corridors | Find all medics and engineers |
| 7 | Corridors | Find the tools and batteries |
| 8 | Corridors | Find the lockdown messages in VEGA's log |
| 9 | Corridors | Open the Storage door with the code from mission 5 |
| 10 | Storage | Sort the batteries by charge |
| 11 | Storage | Find the 3 best batteries for the cargo lift |
| 12 | Storage | Count the crew members who are locked in |
| 13 | Storage | Check whether the 3 batteries from mission 11 hold enough energy |
| 14 | Storage | Open the Comms door with its keypad code |
| 15 | Comms | Find each crew member's room and its oxygen level |
| 16 | Comms | Count the locked-in people in each module |
| 17 | Comms | Open the AI Core door with its keypad code |
| 18 | AI Core | Add the admin keycard to your inventory |
| 19 | AI Core | Open the doors of the 2 modules you chose |
| 20 | AI Core | Remove the used keycard from your inventory |
| 21 | AI Core | Move the injured crew member to the medbay |
| 22 | AI Core | Delete VEGA's lockdown directives but keep life support |

## How missions are checked

- The game checks **what your SQL does, never its text**. No regular expression or stored answer text is compared.
- For a **SELECT** mission, the game runs its own query on your database and compares the results. Where the goal names the columns to show (missions 1 and 2), those columns must be in the result, in any order; in the other missions the columns are free as long as the result holds the right rows or values. Row order is free unless the goal asks for an order (mission 10). So every correctly written query passes, for example `GROUP BY deck` in place of `DISTINCT deck`, or the two conditions of an `AND` in another order.
- The result must **come from the station data**: each SELECT mission names the tables or columns the query must read, and SQLite itself reports what a query reads. A query that only types the answer, such as `SELECT 250;`, is not accepted.
- For an **INSERT, UPDATE or DELETE** mission, the game checks the data after the statement, for example that the admin keycard is in the inventory or that both lockdown directives are gone and the life support directives are kept.
- A wrong query gets the real result or the database error, and the player can try again. Nothing is lost.
- **Starting data:** `data/station.sql` is loaded into a new in-memory database when the page opens. The game keeps a copy of the starting data and of the data at the start of each section, so **Reset game** and **Restart section** can put it back.

## Required SQL features

The numbers follow the assignment's list of required SQL features.

| No. | Feature | Missions |
| --- | --- | --- |
| 1 | SELECT | 1, and most later missions |
| 2 | FROM | 1, and every SELECT and DELETE |
| 3 | DISTINCT | 2 |
| 4 | WHERE | 3, 9, 14, 17, 22 |
| 5 | Comparisons (`=`, `<>`, `<`, `>`, `<=`, `>=`) | 4 |
| 6 | AND | 5 |
| 7 | OR | 6 |
| 8 | IN | 7, 13, 19 |
| 9 | LIKE | 8 |
| 10 | ORDER BY | 10, 11 |
| 11 | Limiting rows (`LIMIT`) | 11 |
| 12 | INNER JOIN | 15, 16 |
| 13 | COUNT | 12, 16 |
| 14 | SUM | 13 |
| 15 | GROUP BY | 16 |
| 16 | INSERT | 18 |
| 17 | UPDATE | 9, 14, 17, 19, 21 |
| 18 | DELETE | 20, 22 |

## Project structure

```text
.
├── AGENTS.md        Workflow rules for contributors and AI agents
├── README.md        This file
├── index.html       Game page
├── package.json     Test commands and the test dependency (Playwright)
├── playwright.config.js  Test settings: Chromium and the local server
├── css/
│   └── style.css    Styles
├── data/
│   └── station.sql  Station schema and game data
├── tests/
│   ├── server.js    Small static file server for the tests and `npm start`
│   ├── game.js      Test helpers and the solutions of all missions
│   ├── playthrough.spec.js  Plays all 22 missions
│   ├── briefing.spec.js     The briefing and the How to play button
│   ├── autocomplete.spec.js Syntax-aware autocomplete
│   ├── checks.spec.js       Results must come from the station data
│   ├── rules.spec.js        Allowed statements, keypads, keycard, energy and oxygen
│   ├── progress.spec.js     Restart section, Reset game, saving and hints
│   └── language.spec.js     The English/Estonian switch
├── js/
│   ├── main.js      Game entry point
│   ├── i18n.js      The English and Estonian texts of the game and the language switch
│   ├── db.js        Starts SQLite, creates the player's database and saves or restores its data
│   ├── query.js     Runs the player's SQL: one allowed statement at a time
│   ├── missions.js  The missions and how a query result is checked against a goal
│   ├── schema.js    The schema panel: tables, columns, keys and row counts
│   ├── hud.js       The top bar indicators: mission, saved crew, oxygen and energy
│   ├── map.js       The station map: decks, rooms, doors, oxygen and crew
│   ├── oxygen.js    The suit oxygen rules
│   ├── ending.js    The ending, chosen by how many crew members were saved
│   ├── save.js      Saves the game in the browser and loads it again
│   ├── terminal.js  Shows query results and error messages
│   ├── briefing.js  The briefing dialog with the story and the rules
│   ├── autocomplete.js  Suggests keywords, tables and columns in the editor
│   └── sql-context.js   Works out what fits the SQL syntax at the cursor
└── vendor/
    └── sqlite-wasm/ Official SQLite WebAssembly build (see its README.md)
```

## Run locally

The game is plain static files. Serve the project folder with any static web server, because browsers block ES modules and WebAssembly on `file://` pages. For example, with Python:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

If you have Node.js, `npm start` serves the game on <http://localhost:8765> without Python.

## Publish

The game needs no build step and no server-side code: publish it by copying files to a web server, for example into the folder `sqlgame` of your site, so that it opens at `https://<domain>/sqlgame/`.

Copy these files and folders, and keep their structure:

```text
index.html
css/
js/
data/
vendor/
```

The game loads its files with relative paths, so it works in any folder. The server must send `.wasm` files with the content type `application/wasm`, and open `https://<domain>/sqlgame` as `https://<domain>/sqlgame/` (with the slash at the end); most servers already do both. The other files (`tests/`, `package.json`, `playwright.config.js`, `node_modules/`) are only for development and are not needed on the server.

## Run the tests

The tests play the game in headless Chromium with [Playwright](https://playwright.dev). They need Node.js 18 or newer.

```bash
npm install
npx playwright install chromium   # once, downloads the browser
npm test
```

`npm test` starts the local server by itself, runs every test in `tests/` and fails if a test fails or the page logs a JavaScript error. Run one file with `npx playwright test tests/rules.spec.js`.

When you change a mission, a rule or the station data, update the tests in the same issue.

## Development workflow

Every change starts from a GitHub issue and is merged into `main` as one commit. See [AGENTS.md](AGENTS.md) for the rules.
