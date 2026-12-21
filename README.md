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

`npm run data` fetches the sources (137 MB), checks them against pinned checksums, builds the reader's files and verifies them. `npm run build` writes the finished site to `build/`: plain files, no server.

| Where | What |
| --- | --- |
| `pipeline/` | Fetch, build and verify the texts; write the search files; draw the initials and borders |
| `data/sources.json` | Every edition: licence, proof of licence, files, checksums |
| `src/routes/` | Home, reader, search, your notes, sources, and the first excerpt beyond Scripture (Didache I.1) |
| `src/lib/ui/` | Tree, study panel, go-to, reading settings, previews |
| `tests/` | `pages.py` compares every finished page with the published text; `search.py` counts a fixed set of searches a second way, and `search.js` checks the search page against it; `didache.py` checks the Didache excerpt against its two copies and the collated printed page; `reader.js`, `marks.js`, `didache.js` and `access.js` run in the browser (`marks-seed.js` puts every kind of mark on John 1 for `access.js`) |
| `docs/` | [Plan](docs/PLAN.md), [audit](docs/AUDIT.md), [references](docs/REFERENCES.md), [sources](docs/SOURCES.md) |
| `archive/v1/` | The first version, kept for reference; nothing uses it |
| `archive/cairn/` | The Cairn page that was first on this repository's `main`, unchanged |
