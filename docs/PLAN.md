# Plan

Each phase ends at a review. A phase is done when every one of its criteria passes; the check that decides it is named beside it.

## 1. Audit and baseline: done

- [x] The first version is kept whole and nothing depends on it (`archive/v1/`, [audit](AUDIT.md))
- [x] Every reference was fetched, and opened where it depends on rendering ([references](REFERENCES.md))
- [x] The project installs, type-checks and builds from nothing (`npm run check`, `npm run build`)

## 2. Shell and reading page: done, awaiting review

- [x] Library tree: nested, indented, expand and collapse all, search, and it follows where you are
- [x] Both sides fold away separately (`[`, `]`) or together (`\`); on phones they are a drawer and a sheet
- [x] John 1 in pages or as a scroll, with initial, borders, verse numbers, headings, footnotes
- [x] The study panel shows the chapter, then the verse, then the word, and nothing without a use
- [x] Type, size, line height, light, sepia, dark, headings, numbers, notes, references and ornament can be changed, and are remembered
- [x] What a reader sees is the published text, verse by verse, in all 1,189 chapters (`tests/pages.py`)
- [x] 31 behaviours pass in the finished build (`tests/reader.js`)
- [x] No WCAG 2.2 A or AA finding from axe in any view or theme, at desktop, tablet and phone sizes; no sideways overflow (`tests/access.js`)
- [ ] A person has read with VoiceOver, and used a real phone and tablet. Only emulated sizes were used

**Known limits.** In the English page a word opens its study by pointer; from the keyboard, choose the verse and then the word in the panel. A chapter that opens with a quotation mark has no initial. No artwork beside the text yet.

## 3. Texts: Scripture done, the rest next

- [x] English, Hebrew, Aramaic and Greek for 66 books, each source with licence, proof and checksum (`pipeline/fetch.py`, `data/sources.json`)
- [x] Compared with independent copies (`pipeline/verify.py`)
- [ ] Deuterocanon in English (World English Bible) and Latin (Clementine Vulgate), in the same reader
- [ ] The Didache and the early creeds, with their own divisions in the tree and an address for each
- [ ] A second copy compared for every text, and every page naming its edition

## 4. Search and the reader's own notes: in progress

Search
- [ ] Words (all must be present), an exact "phrase", a prefix (`lov*`) and an excluded `-word`, in English, Greek, and Hebrew and Aramaic
- [ ] Greek and Hebrew match without accents or vowel points, and can be typed in transliteration; a Strong's number (`G26`, `H430`) finds every verse with that word
- [ ] Counts for a fixed set of searches agree with an independent count from the published files (`tests/search.py`)
- [ ] Filters for language, testament, section and book, and a count by book that is itself a filter
- [ ] The address holds the search and its filters, so a search can be shared, and Back returns to it
- [ ] Each result names its verse, marks what matched, and opens the passage with the verse chosen
- [ ] Reachable from the go-to box (`/`, ⌘K) and the library; results in under a second once the text is loaded
- [ ] Your own notes are searched too

Bookmarks, highlights and notes
- [ ] Chosen verses can be bookmarked, highlighted in one of five colours, and given a note, from the panel or with `b` and `n`
- [ ] They show in every view: colour behind the verse, a ribbon at its number, a note marker that opens the note
- [ ] They survive a reload, appear in other open tabs, and the page says plainly that they are kept on this device only
- [ ] A notes page lists them by book or by date, filters by kind and text, opens each passage, and can undo a removal
- [ ] Export to a file and bring it back (a merge: the newer edit wins, damaged entries are skipped and counted); notes also export as plain Markdown

Both
- [ ] No axe findings on the new pages or on highlighted text, in every theme, at phone, tablet and desktop sizes; everything works from the keyboard
- [ ] The reader's existing 31 behaviour checks and the text checks still pass

## 5. Word by word: done early, because the data carried it

- [x] Interlinear and reverse interlinear for every chapter, with transliteration, gloss, parsing and Strong's
- [x] Word study: form, parsing, lexical form, part of speech, gloss, definition, concordance by translation
- [x] Following a use opens its passage and keeps the word study
- [x] Cross-references with previews, standard and expanded
- [ ] Latin and Septuagint Greek as parallel texts

## 6. Collections and the Fathers

- [ ] The remaining creeds, councils, confessions and both Summas, each keeping its own parts
- [ ] Latin beside English for Aquinas and Trent, aligned by article or chapter
- [ ] Fathers' excerpts on the verse they discuss, each with author, work and source; none under copyright
- [ ] The Catechism and Vatican II as numbered links to the official text, unless permission is given

## 7. Offline, export, daily reading, listening

- [ ] Any book, once saved, opens with no connection
- [ ] A verse as an image; a chapter as a clean print or PDF
- [ ] A daily reading from an open plan (a modern lectionary's table may itself be under copyright)
- [ ] Audio only where an open recording of the same edition exists

## Before any deployment

- [ ] All checks above rerun on the build being deployed, plus the hand checks from phase 2
