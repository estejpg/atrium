# Atrium

A library and reader for classic Christian texts. The whole Bible is in: English (Berean Standard Bible) with the Hebrew, Aramaic and Greek under every word.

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
| `pipeline/` | Fetch, build and verify the texts; draw the initials and borders |
| `data/sources.json` | Every edition: licence, proof of licence, files, checksums |
| `src/routes/` | Home, reader, sources |
| `src/lib/ui/` | Tree, study panel, go-to, reading settings, previews |
| `tests/` | `pages.py` compares every finished page with the published text; `reader.js` and `access.js` run in the browser |
| `docs/` | [Plan](docs/PLAN.md), [audit](docs/AUDIT.md), [references](docs/REFERENCES.md), [sources](docs/SOURCES.md) |
| `archive/v1/` | The first version, kept for reference; nothing uses it |
