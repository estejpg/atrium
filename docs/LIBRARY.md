# Atrium library contract

Scripture keeps the original book numbers used by the concordance, references and search. Shelf order is independent. Each work has a stable identifier, shelf and group. Its work.json records bibliographic details, contents, links and reading editions. Catalog entries with no edition have no reading pages, passage index or exported quotations.

The review build accepts two catalog entries. The original Didache excerpt keeps its existing address and provenance. The Sources page collects Scripture credits, font notices and verification totals. A source checksum identifies the file that was checked. It does not establish editorial accuracy or rights.

## Review and verification

1. Run the data pipeline to check pins, validate the catalog and generate the shelf list, notice files, search data and integrity manifest.
2. Run the tests. The catalog test compares the exact allowed file set and stable Scripture identifiers. The importer tests use synthetic material and mock service responses.
3. Check the built pages, browser navigation, small screens and keyboard access before accepting any change.

The TEI reader, OCR comparison, witness alignment and collation helpers are available for offline editorial work. Keep source copies, proposed corrections and logs separate from public Git history. For each future edition, record the printing, translation, digital provider, checksum, evidence, complete page collation, discrepancies, attribution and permission for each territory and channel. Review redistribution through the web, export and API independently. A status field in a source record cannot grant permission.

No release is enabled by this change.
