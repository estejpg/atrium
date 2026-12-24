# Atrium

A library and reader for classic Christian texts. The whole Bible is in: English (Berean Standard Bible) with the Hebrew, Aramaic and Greek under every word, searchable in all three languages, with bookmarks, highlights and notes kept on the reader's own device.

```bash
npm install
```
```bash
npm run data
```
```bash
npm run dev
```

`npm run data` fetches the sources (137 MB), checks them against pinned checksums, builds the reader's files and verifies them. `npm test` then runs the unit tests and the checks on the built data. `npm run build` writes the finished site to `build/`: plain files, no server.

| Where | What |
| --- | --- |
| `pipeline/` | Fetch, build and verify the texts; note where the Greek differs in wording from Nestle 1904; write the search files; draw the initials and borders |
| `data/sources.json` | Every edition: licence, proof of licence, files, checksums |
| `src/routes/` | Home, reader, search, your notes, sources, and the first excerpt beyond Scripture (Didache I.1) |
| `src/lib/ui/` | Tree, study panel, go-to, reading settings, previews |
| `tests/` | `pages.py` compares every finished page with the published text; `search.py` counts a fixed set of searches a second way, and `search.js` checks the search page against it; `didache.py` checks the Didache excerpt against its two copies and the collated printed page; `greek.py` rebuilds Nestle 1904 from the Greek and its notes, word by word; `test_greek_editions.py` and `greek_interlinear.test.ts` test the Greek edition helpers, on made-up and real verses; `reader.js`, `marks.js`, `didache.js`, `nestle.js` and `access.js` run in the browser (`marks-seed.js` puts every kind of mark on John 1 for `access.js`) |
| `data/fixtures/` | Test inputs for the Greek helpers; not records |
| `docs/` | [Plan](docs/PLAN.md), [audit](docs/AUDIT.md), [references](docs/REFERENCES.md), [sources](docs/SOURCES.md), [Greek editions](docs/GREEK_INTERLINEAR_INTEGRATION.md) |
| `archive/v1/` | The first version, kept for reference; nothing uses it |
| `archive/cairn/` | The Cairn page that was first on this repository's `main`, unchanged |
| `archive/codex-library/` | Codex's separate version of Atrium (`bb742f9` on `codex/atrium-reading-library`), unchanged except that its generated `data/` is left out: that includes the Hebrew definitions this project does not use without permission ([sources](docs/SOURCES.md)). Its texts outside Scripture have not been checked; nothing uses it |

The Bible files are not in the repository, so a fresh copy needs `npm run data` before `npm run build`. `vercel.json` has Vercel do both.
