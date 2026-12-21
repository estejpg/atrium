# Greek New Testament Interlinear & Provenance Integration

This document records the first additive integration slice on branch `antigravity/greek-interlinear` (based on `claude/atrium-v2` at `3e1ba95`).

## 1. Primary Source Licence Checks Performed (2026-12-21)

Before importing any new real upstream data, primary repository licence texts were inspected directly:

| Layer | Candidate Source | Primary Check Result | Status in This Slice |
| --- | --- | --- | --- |
| Base text + alignment | Berean Standard Bible / `bsb_tables.tsv` | Public domain / CC0 dedication (30 Apr 2023); already pinned in `data/sources.json` (`bsb`, `grc`) | Compatible; not re-imported here |
| Reference Greek text | `biblicalhumanities/Nestle1904` | CC0; already pinned in `data/sources.json` (`n1904`) | Compatible; real variant patterns reflected in tests |
| Alternative critical text | `LogosBible/SBLGNT` (v1.2, 2023-07-10) | Verified `CC-BY-4.0` in repo `LICENSE` & `README.md` (`© 2010 SBL & Logos Bible Software`) | Eligible with CC BY 4.0 attribution; not yet fetched |
| Morphology / syntax | `Clear-Bible/macula-greek` | Core datasets `CC BY 4.0` (Biblica, Inc.), **but** UBS MARBLE `@ln`/`@domain` fields are marked `"Used with permission"` | Conditional: rights gate blocks `@ln`/`@domain` unless cleared or excluded |
| Lexicon (concise) | `biblicalhumanities/Dodson-Greek-Lexicon` | Verified Public Domain in `README.md` | Eligible; not yet fetched |
| Lexicon (scholarly) | `translatable-exegetical-tools/Abbott-Smith` | Verified Public Domain (`abbott-smith.tei.xml` text & markup) in `README.md` | Eligible; not yet fetched |
| Lexicon (brief, in use) | `STEPBible/STEPBible-Data` (`TBESG`) | Verified `CC BY 4.0` in file header; defines `eStrong`, `dStrong`, `uStrong`; requires attribution to Tyndale House & `STEPBible.org` + link to `STEPBible.github.io/STEPBible-Data` | Already in `data/sources.json` (`step`) |
| Lexicon (semantic domains) | `ubsicap/ubs-open-license` (UBS SDGNT) | `CC BY-SA 4.0` (ShareAlike) | Blocked by default in rights gate unless explicitly opted in & isolated |
| Restricted alignments | `STEPBible TTESV` (`CC BY-NC`), ESV Reverse Interlinear (Crossway), NA28 (DBG), THGNT (Crossway) | Non-commercial or proprietary | Blocked by rights gate |

Because rights for mixed subfields (`@ln`/`@domain`) and multi-edition alignment mappings are not yet settled for production ingestion, this slice uses **synthetic fixtures** (`data/fixtures/greek_interlinear_synthetic.json`) rather than bundling unverified external data.

## 2. What Was Added (Additive, Conflict-Free with `claude/atrium-v2`)

* `pipeline/greek_editions.py` — stdlib-only Python module providing:
  * Separate per-layer provenance (`base_text`, `annotations`, `alignment`, `lexicon`) and `check_import_eligibility()` rights gating.
  * `compare_editions()` classifying Greek token differences across editions (`exact`, `punctuation_only`, `case_only`, `accent_only`, `orthographic`, `substitution`, `only_in_primary`, `only_in_reference`).
  * `build_interlinear_verse()` preserving many-to-many groups, `untranslated`, `carried_by_phrase`, `unresolved_carrier`, `unmatched_greek`, `unmatched_english`, `missing_lexical_id`, and `dangling_alignment_reference` diagnostics while rejecting cross-edition alignment mismatches (`EditionMismatchError`).
  * `build_greek_concordance()` preserving disambiguated Extended Strong's (`d_strongs`), NFC lemmas, and `unresolved_tokens` while refusing to mix occurrences across different Greek base editions.
  * `audit_atrium_sources_json()` validating against Atrium's existing `data/sources.json`.
* `src/lib/greek-interlinear.ts` — strict TypeScript module using type-only imports from `./bible.ts` (`Token`) to classify Atrium's existing token tuples, flag unmatched words and unresolved carriers, guard against edition mismatches, and format per-layer provenance attribution lines.
* `data/fixtures/greek_interlinear_synthetic.json` — explicitly marked synthetic fixture shared across Python and TypeScript tests.
* `tests/test_greek_editions.py` & `tests/greek_interlinear.test.ts` — unit tests covering rights gating, unmatched words, unresolved carriers, Extended Strong's disambiguation, and edition mismatches.

## 3. Known Gaps & Next Integration Steps

1. **Not yet wired into `pipeline/build.py` or `Study.svelte`:** Deliberately kept additive so there are zero merge conflicts with Claude's active work in `pipeline/build.py`, `pipeline/verify.py`, `src/lib/ui/Study.svelte`, and `src/routes/sources/`.
2. **Real data ingestion deferred:** No `data/raw` files were downloaded and no packages were installed. Wiring `macula-greek` (Nestle 1904 TSV, excluding `@ln`/`@domain`) or `Abbott-Smith` TEI XML into `pipeline/fetch.py` + `data/sources.json` should happen after confirming Atrium's commercial/ShareAlike policy.
3. **Full SvelteKit typecheck (`npm run check`) not run in this clone:** Because `node_modules` is not installed in the isolated clone (and installing software is prohibited here), TypeScript tests were executed via Node's native TypeScript runner (`node --test`).
