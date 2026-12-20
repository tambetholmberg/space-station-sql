# SQLite WebAssembly build

These files are unchanged copies from the official SQLite WebAssembly distribution. Only one file name was changed (see below).

| | |
| --- | --- |
| Version | SQLite 3.55.0 |
| Source | <https://sqlite.org/2026/sqlite-wasm-3550000.zip> |
| SHA3-256 of the zip | `68eef3b3770c4ef772997ebd304d1a2eb0e9a6076118f290675c233877013b6a` |
| Documentation | <https://sqlite.org/wasm> |

Files taken from the zip's `jswasm/` folder:

- `sqlite3.esm.js`: the SQLite JavaScript API as an ES module. In the zip it is called `sqlite3.mjs`. It was renamed because some web servers, including Python's `http.server` on Windows, serve `.mjs` files as `text/plain`, and browsers refuse to load such a module. The file finds `sqlite3.wasm` relative to its own URL, so the new name does not change how it works.
- `sqlite3.wasm`: the compiled SQLite library, loaded by `sqlite3.esm.js`.

## License

SQLite is in the public domain. The Emscripten glue code inside `sqlite3.mjs` is covered by the MIT and University of Illinois/NCSA licenses. The full license text is at the top of `sqlite3.esm.js`.
