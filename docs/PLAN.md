# Plan

Priorities across product, texts, growth and money are in the [roadmap](ROADMAP.md); this page keeps the acceptance criteria for each engineering phase.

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
  - [x] Didache I.1 in Lake's translation (1912), from Codex: collated word for word with page 309 of the first printing, credited to Wikisource contributors with no licence claim of Atrium's own, stated as US public domain only. It has its own address, a place in the tree and the go-to box, and a link from the home page
  - Rule for every text after Scripture: it is linked only once its text has been collated against a page scan of its edition, cited in `data/sources.json`; the build refuses any other form of it
- [ ] A second copy compared for every text, and every page naming its edition

## 4. Search and the reader's own notes: done

Search
- [x] Words (all must be present), an exact "phrase", a prefix (`lov*`) and an excluded `-word`, in English, Greek, and Hebrew and Aramaic
- [x] Greek and Hebrew match without accents or vowel points, and can be typed in transliteration; a Strong's number (`G26`, `H430`) finds every verse with that word
- [x] Counts for a fixed set of searches agree with an independent count from the published files (`tests/search.py`)
- [x] Filters for language, testament, section and book, and a count by book that is itself a filter
- [x] The address holds the search and its filters, so a search can be shared, and Back returns to it
- [x] Each result names its verse, marks what matched, and opens the passage with the verse chosen
- [x] Reachable from the go-to box (`/`, ⌘K) and the library; results in under a second once the text is loaded
- [x] Your own notes are searched too

Bookmarks, highlights and notes
- [x] Chosen verses can be bookmarked, highlighted in one of five colours, and given a note, from the panel or with `b` and `n`
- [x] They show in every view: colour behind the verse, a ribbon at its number, a note marker that opens the note
- [x] They survive a reload, appear in other open tabs, and the page says plainly that they are kept on this device only
- [x] A notes page lists them by book or by date, filters by kind and text, opens each passage, and can undo a removal
- [x] Export to a file and bring it back (a merge: the newer edit wins, damaged entries are skipped and counted); notes also export as plain Markdown

Both
- [x] No axe findings on the new pages or on highlighted text, in every theme, at phone, tablet and desktop sizes; everything works from the keyboard
- [x] The reader's existing 31 behaviour checks and the text checks still pass

What the checks showed (21 December 2026, on the built site unless noted)
- Search, `tests/search.js` against `tests/search.py`: 35 of 35. The 20 fixed searches give the same count both ways, among them love 331, `lov*` 661, "in the beginning" 5, "son of man" 186, `grace -law` 120, λογος 65 (with accents, without, and as `logos`), אלהים and `elohim` 634 each, G26 106, H430 2,247. The scan itself takes 2–40 ms; a result is on screen 180–380 ms after the last keystroke, counting the 140 ms pause that waits for typing to stop.
- Found by those checks and fixed: the Leningrad Codex files put a zero-width joiner inside 77 Hebrew words (37 in the Psalms) to place a meteg, and search took it for a break between words, so אלהים missed 12 verses that `elohim` found. Folding now drops it with the marks. The reader still shows each word exactly as published.
- Also fixed: a search answered after more typing showed the newer query's label; results could be drawn in the wrong script while the language was changing.
- Not searchable, because the edition has no text there: 16 New Testament verses the BSB leaves blank (in English) and Nehemiah 7:68 (in Hebrew). `pipeline/verify.py` checks that the search files hold every other verse, word for word: 31,086, 7,941 and 23,144.
- Bookmarks, highlights and notes, `tests/marks.js`: 32 of 32, and both checks after a reload. These include five views, painting inside a coloured range (it splits), the keys, another tab's change, the notes page, export, Markdown, remove and undo, and a merge with damaged entries.
- Accessibility, `tests/access.js` with `tests/marks-seed.js` (development server): no findings in 92 reader states with all five colours, a bookmark and notes, or on the search page (English, Greek, Hebrew, empty) and the notes page in three themes at 375, 768 and 1440 wide. One finding was fixed on the way: in the interlinear, transliteration on a rose (light) or gold (dark) highlight fell to 4.49:1 and 4.04:1, so quieter text inside a highlight now moves part way to the ink.
- Verse 1, which opens with an initial and has no number, now shows its bookmark and says it in its label.
- Unchanged: `tests/reader.js` 31 of 31; `tests/pages.py` 31,102 of 31,102 verses as published; svelte-check no errors.

Not covered yet
- The keyboard paths were checked by script: `b`, `n`, Escape, `/` and ⌘K, the arrow keys in the go-to box, and its Enter (which a script can only send as the form's submit). Nobody has yet tabbed through every page by hand, or read them with VoiceOver.
- Marks stay in one browser. Moving them between devices means the export file until accounts and sync come.

## 5. Word by word: done early, because the data carried it

- [x] Interlinear and reverse interlinear for every chapter, with transliteration, gloss, parsing and Strong's
- [x] Word study: form, parsing, lexical form, part of speech, gloss, definition, concordance by translation
- [x] Following a use opens its passage and keeps the word study
- [x] Cross-references with previews, standard and expanded
- [x] Where the Greek differs in wording from Nestle 1904, a note under the verse in the interlinear and reverse interlinear: 714 verses, from Neon's edition helpers (`pipeline/greek.py`). Each chapter is compared as one run of words, so verses numbered differently are not mistaken for differences; spelling, accents and punctuation are left out. `tests/greek.py` rebuilds all 137,746 words of Nestle 1904 from the Greek and the notes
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
