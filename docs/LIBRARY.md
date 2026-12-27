# Atrium library contract

Scripture keeps the original book numbers used by the concordance, references and search. Shelf order is independent. Each work has a stable identifier, shelf and group. Its work.json records bibliographic details, contents, links and reading editions. Catalog entries with no edition have no reading pages, passage index or exported quotations.

The review build accepts two catalog entries. The original Didache excerpt keeps its existing address and provenance. The Sources page collects Scripture credits, font notices and verification totals. A source checksum identifies the file that was checked. It does not establish editorial accuracy or rights.

## Review and verification

1. Run the data pipeline to check pins, validate the catalog and generate the shelf list, notice files, search data and integrity manifest.
2. Run the tests. The catalog test compares the exact allowed file set and stable Scripture identifiers. The importer tests use synthetic material and mock service responses.
3. Check the built pages, browser navigation, small screens and keyboard access before accepting any change.

The TEI reader, OCR comparison, witness alignment and collation helpers are available for offline editorial work. Keep source copies, proposed corrections and logs separate from public Git history. For each future edition, record the printing, translation, digital provider, checksum, evidence, complete page collation, discrepancies, attribution and permission for each territory and channel. Review redistribution through the web, export and API independently. A status field in a source record cannot grant permission.

## Editions being prepared

An importer may write a work whose editions are all `held` into `data/library/`, with its ledger entries in `data/library/sources/`. Git ignores both, the build never writes a held edition, and `pipeline/review.py` refuses any edition marked `published`. The first is the Didache in Greek, Lake 1912, from First1KGreek: `python3 pipeline/library/importers/didache.py` fetches the transcription, pins it, applies the corrections read on the page scans of pp. 308–332, and records a structure check and a full scan check. Its CC BY-SA 4.0 licence was allowed by the owner on 26 December 2026; it stays held until a second reader has checked the collation.

`python3 pipeline/library/importers/lake.py` prepares the rest of Lake's Greek from First1KGreek the same way, held: 1 and 2 Clement, the seven letters of Ignatius, Polycarp to the Philippians, Barnabas and the Martyrdom of Polycarp. It fixes only what the Didache's collation showed to be systematic (the colon for the raised dot, marks typed for an apostrophe, Greek in the notes typed in Beta Code, the transcriber’s N for Lake’s ℵ in Barnabas, and Polycarp's Latin chapters typed on a Greek keyboard), and records a structure check and the passages read against the scans so far, or a full scan check for a work read on every page (every work it prepares: 1 and 2 Clement, the seven letters of Ignatius, Polycarp to the Philippians and Barnabas against vol. I, and the Martyrdom of Polycarp against a scan of vol. II). Each stays held until it has been read against the printed page.

### Corrections stay private

The corrections read on the page scans are editorial work papers, so they are kept out of Git with the other source copies and logs. Each importer reads the pinned public transcription and applies the corrections from `private/corrections/<work>.json` (ignored by Git), or from the folder named by `ATRIUM_PRIVATE`; `pipeline/library/private.py` describes the format. Without that file an importer still runs: it writes the transcription as it stands, adds a gap that says so, and records no scan check, so the edition cannot pass for one that was read.

The edition records what is needed to show a rebuild is faithful without publishing the corrections: `corrections` gives the private file's sha256 and the number of each kind of correction, `text_sha256` is the hash of the text written, and every check carries the `text_sha256` of the text it was made on.

To rebuild the reader's text:

1. Put the private corrections folder on the machine that builds, and point `ATRIUM_PRIVATE` at it (or place it at `private/`).
2. Run the importers (`python3 pipeline/library/importers/didache.py`, `python3 pipeline/library/importers/lake.py`). `python3 pipeline/library/private.py` lists the files it found and their hashes.
3. Compare the edition's `corrections.sha256` and `text_sha256` with the values recorded when it was checked. Equal hashes mean the same text, byte for byte.

When an edition is released, the build needs its text but not the corrections. There are two ways, and choosing between them is part of releasing: build where the private folder is available (for example a private store read only by the release build), or keep the released text itself as the release file and check it against `text_sha256`. Either way, anyone can compare a released text with the public transcription and see where it differs, so keeping the tables private keeps the work papers private, not the readings themselves. Under CC BY-SA 4.0 the released text goes out under the same licence.

Corrections committed before 27 December 2026 remain in the history of the branches that first carried them; nothing has been removed from that history.

No release is enabled by this change.
