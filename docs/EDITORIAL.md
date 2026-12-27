# Editorial workflow

How a text gets into Atrium and how an error gets out. The rule behind both: every word on a page can be traced to a named, printed edition, and nobody's say-so replaces the page scan.

## A text's status

Each work in the catalog moves through these in order. The catalog shows readers only the last two.

| Status | Means | What moves it on |
| --- | --- | --- |
| Candidate | Someone proposed it ([form](../.github/ISSUE_TEMPLATE/propose-text.yml)) | An edition chosen, and its rights checked |
| Edition chosen | Printing, translator and year named; public domain where Atrium is offered, with the reason | A page scan found and cited |
| Collating | A digital copy is being read word for word against the scan | Every section collated and a second copy compared |
| Review | A pull request with the editorial checklist ticked | A second person reads a sample against the scan |
| Published | Linked from the library and searchable | — |
| Notice only | Under copyright: the catalog names it and links to the owner's text | Permission in writing |

The Catechism of the Catholic Church and the documents of Vatican II are notice only.

## Bringing in a text

1. **Choose the edition.** Prefer the edition a reader would cite. Record printing, translator or editor, year and place, and the reason it is public domain. Public domain in the United States is not public domain everywhere: state the territory.
2. **Cite a scan.** The Internet Archive and HathiTrust hold most nineteenth-century printings. Record the item and page addresses in `data/sources.json`.
3. **Take a digital copy.** Wikisource, CCEL, Early Christian Writings, New Advent and Project Gutenberg have many; read each one's own terms. A copy's transcription history is often unknown, which is why the scan decides.
4. **Collate.** Read the copy against the scan word for word, section by section. Keep the edition's spelling and punctuation. Record every difference and how it was settled. The helpers in `pipeline/library/importers/` (TEI reading, OCR comparison, witness alignment, collation) help, but a person signs off each section.
5. **Compare a second copy.** Differences between two copies point to places worth a second look at the scan.
6. **Pin it.** Record the checksum of the collated text; the build refuses any other form, as `pipeline/didache.py` does for the Didache.
7. **Open a pull request** with the checklist in the template ticked, and the collation notes kept outside public history if they hold research material.

## Taking an error out

1. A reader opens a [wrong-word report](../.github/ISSUE_TEMPLATE/wrong-word.yml), or writes in.
2. Check the passage against the scan named on the Sources page. For Scripture, check the published file the ledger pins.
3. If Atrium differs from the edition: fix it in the pipeline (never by hand in the built files), add a test that would have caught it, and link the issue. If the edition itself has the error, leave the text as printed and say so in the issue; a note on the page may follow.
4. Close the issue with what was found, and thank the reader.
5. Each month, list the corrections in the changelog.

## Roles

- **Editor** (now Esteban): chooses editions, signs off collations, decides disputed readings.
- **Collator**: reads a section against the scan and records differences. Later, volunteers; two must agree before a correction from a volunteer is published.
- **Claude**: prepares imports, runs comparisons, drafts pull requests and triages reports. Does not decide a reading or publish.

## Labels

- `text-report`: a reader's report of a wrong word
- `text-candidate`: a proposed text
- `collating`, `review`: a text's status, on its tracking issue
