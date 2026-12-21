# Greek New Testament: editions, provenance and interlinear helpers

Contributed by Neon on branch `antigravity/greek-interlinear` (on `claude/atrium-v2` at `3e1ba95`), reviewed and
integrated on `claude/greek-interlinear` on 21 December 2026.

## 1. What it adds

* `pipeline/greek_editions.py`: per-layer provenance (`base_text`, `annotations`, `alignment`, `lexicon`) and a
  rights gate, `check_import_eligibility()`; `compare_editions()`, which tells exact, punctuation, capitals,
  accents and spelling apart from differences of wording; `build_interlinear_verse()` and
  `build_greek_concordance()`, which keep unmatched words, unresolved carried phrases and missing lexical ids
  explicit and refuse to mix editions; `audit_atrium_sources_json()`.
* `src/lib/greek-interlinear.ts`: reads Atrium's word tuple (`classifyAtriumToken`, `inspectVerseInterlinear`),
  guards against mixing editions (`checkEditionCompatibility`), formats per-layer provenance lines.

Edition ids are the ledger's: `grc` (the Nestle base text as printed in the Berean translation tables) and
`n1904` (Nestle 1904). Strong's numbers are unpadded, as in Atrium's tokens, search and word study (G26, G2264G);
padded input such as STEPBible's G0026 is unpadded on the way in.

## 2. First use: where the Greek differs from Nestle 1904

`pipeline/greek.py` (run by `npm run data`, after `build.py`) compares each New Testament chapter's Greek with
Nestle 1904 and writes `static/data/nestle/<book>/<chapter>.json`. The interlinear and reverse interlinear show
each difference under its verse ("Nestle 1904 omits τοῦ θεοῦ"), while Footnotes are on in the reading settings,
and the colophon names Nestle 1904. The reader refuses a file built against another base text
(`differencesFor`, through `checkEditionCompatibility`).

* Each chapter is compared as one run of words, then each difference is filed under the verse it touches. So
  3 John 1:14 and Revelation 12:17 (two verses in Nestle 1904) and Acts 19:40–41 and 2 Corinthians 13:13–14
  (numbered as one in Nestle 1904) are not reported, nor is a word placed across a verse boundary.
* Left out as spelling: punctuation, capitals, accents and breathings, ει/ι, νν/ν, a nasal written as said or as
  built (συμ-/συν-, ἐγ-/ἐν-), iota under or beside its vowel (ᾅδην/Ἅιδην). Other forms of a word are reported
  (γινώσκωμεν/γινώσκομεν), and so are names spelled with other letters (Ματθάν/Μαθθάν).
* Mark's shorter ending, which the Nestle file numbers 16:99, is noted after 16:20 as printed there.
* Result: 714 of 7,941 verses differ in wording: 380 runs of other words, 377 omissions, 14 additions
  (among them John 5:3b–4 and words in John 8:9–10), and the shorter ending.
* `tests/greek.py` applies the notes to Atrium's Greek and rebuilds all 137,746 words of Nestle 1904, up to
  spelling by its own written-out rules, and checks every note quotes the words at the place it names.

## 3. Licence findings reported by Neon (not re-checked)

Neon reported these on 21 December 2026 from each project's licence files. Atrium has not re-checked them, and
none of these sources is fetched or used. `data/sources.json` remains the only rights record; the rights cases
in `data/fixtures/greek_interlinear.json` are test inputs for the gate.

| Layer | Candidate | Reported by Neon |
| --- | --- | --- |
| Base text + alignment | Berean tables (`bsb`, `grc`) | Public domain; already in the ledger |
| Reference text | Nestle 1904 (`n1904`) | CC0; already in the ledger |
| Critical text | LogosBible/SBLGNT v1.2 | CC BY 4.0 |
| Morphology, syntax | Clear-Bible/macula-greek | CC BY 4.0, except UBS MARBLE `@ln`/`@domain` "used with permission" |
| Lexicon | Dodson Greek Lexicon; Abbott-Smith (TEI) | Public domain |
| Lexicon (in use) | STEPBible TBESG (`step`) | CC BY 4.0; already in the ledger |
| Semantic domains | UBS SDGNT | CC BY-SA 4.0 |
| Alignments | STEPBible TTESV, ESV, NA28, THGNT | Non-commercial or proprietary |

## 4. Not done yet

* The rights gate, `build_interlinear_verse()` and `build_greek_concordance()` have no use in Atrium yet; they
  are tested on made-up verses (`synthetic_verses` in the fixture).
* Before any of the candidates above is fetched: confirm its licence at the source, and decide whether
  commercial use matters (the gate assumes it does) and whether ShareAlike data may be used if kept apart.
* Six Greek words carry blank English without being marked untranslated (Mark 2:25, Luke 11:14, Luke 17:31,
  Acts 4:25, Romans 3:25, 2 Corinthians 12:4); the interlinear shows a blank gloss there. A small fix in
  `pipeline/build.py` would mark them; the TypeScript test lists them until then.
