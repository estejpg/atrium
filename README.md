# Atrium

Atrium is a library and reader for classic Christian texts. The reader combines the Berean Standard Bible with Hebrew, Aramaic and Greek, a lexicon, word evidence, search and personal notes stored in the browser.

## Source review

This change combines the Scripture and collections work on the original application. It includes the existing Didache I.1 excerpt and catalog notices for two works. The notices have no reading editions. Research transcriptions, scans and alternate Scripture inputs stay outside this change. The [library contract](docs/LIBRARY.md) describes the checks.

This revision is for local testing. Automatic deployment is disabled for the integration ref. Hosted builds stop before data generation or rendering. Complete editorial and redistribution review before any release.

```bash
npm install
```
```bash
npm run data
```
```bash
npm run dev
```

`npm run data` fetches the sources, checks them against pinned checksums, builds the reader's files and verifies them. `npm test` then runs the unit tests and the checks on the built data. `npm run build` writes the finished site to `build/`: plain files, no server.

| Where | What |
| --- | --- |
| `pipeline/` | Fetch, build and verify the texts; note where the Greek differs in wording from Nestle 1904; write the search files; draw the initials and borders |
| `data/sources.json` | Every edition: licence, proof of licence, files, checksums |
| `src/routes/` | Home, reader, search, your notes, sources, and the first excerpt beyond Scripture (Didache I.1) |
| `src/lib/ui/` | Tree, study panel, go-to, reading settings, previews |
| `tests/` | `pages.py` compares every finished page with the published text; `search.py` counts a fixed set of searches a second way, and `search.js` checks the search page against it; `didache.py` checks the Didache excerpt against its two copies and the collated printed page; `greek.py` rebuilds Nestle 1904 from the Greek and its notes, word by word; `test_greek_editions.py` and `greek_interlinear.test.ts` test the Greek edition helpers, on made-up and real verses; `reader.js`, `marks.js`, `didache.js`, `nestle.js` and `access.js` run in the browser (`marks-seed.js` puts every kind of mark on John 1 for `access.js`) |
| `data/fixtures/` | Greek helper tests and the pinned Scripture exception inventory |
| `docs/` | [Roadmap](docs/ROADMAP.md), [plan](docs/PLAN.md), [audit](docs/AUDIT.md), [references](docs/REFERENCES.md), [sources](docs/SOURCES.md), [content plan](docs/CONTENT_SOURCES.md), [Greek editions](docs/GREEK_INTERLINEAR_INTEGRATION.md) |
| `archive/v1/` | The first version, kept for reference; nothing uses it |
| `archive/cairn/` | The Cairn page that was first on this repository's `main`, unchanged |
| `archive/codex-library/` | Codex's separate version of Atrium (`bb742f9` on `codex/atrium-reading-library`), unchanged except that its generated `data/` is left out: that includes the Hebrew definitions this project does not use without permission ([sources](docs/SOURCES.md)). Its texts outside Scripture have not been checked; nothing uses it |

Generate the data before the first build. Run `npm run check` and `npm test`, then `npm run build`, `python3 tests/pages.py` and `python3 -I pipeline/library/audit.py --links build`. With Playwright available, serve the finished build using `PORT=5396 node tests/serve.mjs` and run `npm run test:browser` in another terminal.

The local API page describes the same-origin data used by the application. It grants no permission to redistribute editions. The [service registry](data/services.json) records research leads. Its optional probe contacts external services only when explicitly invoked. Normal reading and tests use no external API keys.
