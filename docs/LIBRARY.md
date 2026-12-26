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

`python3 pipeline/library/importers/lake.py` prepares the rest of Lake's Greek from First1KGreek the same way, held: 1 and 2 Clement, the seven letters of Ignatius, Polycarp to the Philippians, Barnabas and the Martyrdom of Polycarp. It fixes only what the Didache's collation showed to be systematic (the colon for the raised dot, marks typed for an apostrophe, Greek in the notes typed in Beta Code, and Polycarp's Latin chapters typed on a Greek keyboard), and records a structure check and the passages read against the scans so far. Each stays held until it has been read against the printed page.

No release is enabled by this change.
