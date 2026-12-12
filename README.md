# Atrium

A static reading library of Scripture and Christian texts. Open `index.html` directly, or serve this directory with `python3 -m http.server 3000`. The site has no build step, remote fonts, runtime dependencies or API keys.

## Reading

- Start at the Gospel of John or open `#library`. The original `#john`, `#summa`, `#nicene` and `#wcf` links still work.
- Search titles, sections and non-biblical selections with Ctrl/⌘ K. Enter references like `Gen 1:1`, `Ps 23`, `1 John 4:8` or `G3056` to go straight to a passage or lexicon entry.
- Choose English, the original language, parallel columns or interlinear glosses. Select a Greek or Hebrew word for the dictionary. Select a verse number for related passages, a bookmark or a link.
- Bookmarks, recent passages, type size and theme use local browser storage. Motion follows the system reduced-motion setting.

## Texts and rights

The 66-book KJV canon is available in English, with the Hebrew Old Testament and Greek New Testament. The reader follows English chapter and verse numbers. Interlinear glosses follow the original word order and can differ from KJV wording. Each book and each dictionary loads on demand.

| Material | Source and terms |
| --- | --- |
| English | [CrossWire Bible Society](https://wiki.crosswire.org/CrossWire_KJV), King James Version, 1769. General public license for distribution for any purpose. Public domain in the US. Crown rights apply in the UK. |
| Hebrew and Greek | Hebrew word tagging from TAHOT and Scripture morphological tagging from TAGNT (Textus Receptus) by [STEPBible.org](https://www.stepbible.org/), based on work at Tyndale House, Cambridge. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). |
| Strong’s numbers and lexicon | TBESH and TBESG lexicon data from [STEPBible.org](https://www.stepbible.org/) by Tyndale House, Cambridge. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Derived from Brown–Driver–Briggs and Abbott-Smith. |
| Other works | Public-domain editions identified in each work and in `#sources`. Most are selections with editorial headings and adapted spelling or punctuation. The Catechism of the Catholic Church and Vatican II are Atrium reading guides that link to the Holy See. Neither modern edition is reproduced. |
| Artwork and type | Arch and Bible illustrations generated for Atrium with OpenAI. [Lucide](assets/LICENSE-Lucide) icons, [Source Serif 4](assets/fonts/LICENSE-SourceSerif) and [Noto Serif Hebrew](assets/fonts/LICENSE-Noto). The original Cairn design and illustration generator remain in `design/` and `tools/render.py`. |

The [upstream STEP data](https://github.com/STEPBible/STEPBible-Data) comes through the npm packages below. The importer selects fields, strips formatting, normalizes word separators and groups words by KJV reference. It includes main, qere and restored Hebrew readings, excludes empty markers and omits separately numbered superscriptions. The lexicon offers related entries for numbers without an exact subentry.

**Coverage.** The collection pages and non-biblical texts are a UI draft, not a critical edition. Check adapted passages against the cited editions before publication. Some excerpts are Latin. The curated cross-references in `js/study.js` cover selected passages. “Shared wording” separately suggests up to three passages outside the current chapter that share at least two less-common English words. These matches are ranked by inverse document frequency and can be incidental.

## Development

`js/library.js` contains the catalog and selections. `js/app.js` renders the shell, overviews and catalogs. `js/study.js` implements the reader, search, reference links and dictionary. `js/events.js` handles navigation and dialogs.

Run `node tools/check.cjs` to check the catalog, routing, chapter and verse counts, dictionary coverage and reference targets without installing anything.

To rebuild the checked-in Scripture data with Node 24, install the source packages in a temporary directory. From the repository root run

```sh
sources=$(mktemp -d)
npm install --prefix "$sources" --ignore-scripts \
  @metaxia/scriptures-source-crosswire-kjv@2.1.0 \
  @metaxia/scriptures-source-stepbible-tagnt-tr@2.0.4 \
  @metaxia/scriptures-source-stepbible-tahot@1.0.0 \
  @metaxia/scriptures-source-stepbible-lexicon@2.2.0
node tools/scripture.cjs "$sources/node_modules"
node tools/check.cjs
```

The generated files are classic scripts so the reader also works under `file://`. For hosting, enable HTTP compression for JavaScript.
