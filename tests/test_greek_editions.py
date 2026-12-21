#!/usr/bin/env python3
"""Unit tests for Greek NT provenance, license gating, edition mismatches, and unmatched words, and for the
notes on where Atrium's Greek differs in wording from Nestle 1904, checked on real verses.

Needs `npm run data` first (the real verses are read from static/data/bible and data/raw/n1904.csv).
Run with:  python3 -B tests/test_greek_editions.py   (or npm test)
"""
from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))

import greek  # noqa: E402
from books import BOOKS  # noqa: E402
from greek_editions import (  # noqa: E402
    EditionMismatchError,
    SourceLayer,
    audit_atrium_sources_json,
    build_greek_concordance,
    build_interlinear_verse,
    check_import_eligibility,
    classify_greek_token_diff,
    compare_editions,
    parse_strongs_id,
    wording_differences,
)

FIXTURE_PATH = ROOT / "data/fixtures/greek_interlinear.json"
N1904 = {b["slug"]: b["n1904"] for b in BOOKS if b["n1904"]}


def real_chapter(slug: str, c: int):
    """A chapter's Greek words by verse and Nestle 1904's words, read from the pinned, built files."""
    path = ROOT / "static/data/bible" / slug / f"{c}.json"
    if not path.exists() or not (ROOT / "data/raw/n1904.csv").exists():
        raise AssertionError("run `npm run data` first: these tests read real verses")
    return greek.verse_words(json.loads(path.read_text(encoding="utf-8"))), greek.nestle()[(N1904[slug], c)]


class GreekEditionsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.fixture = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
        cls.sources_by_id = {
            row["source_id"]: SourceLayer(
                layer=row["layer"],
                source_id=row["source_id"],
                edition_id=row["edition_id"],
                title=row["title"],
                licence=row["licence"],
                proof=row["proof"],
                attribution=row["attribution"],
                commercial_status=row["commercial_status"],
                share_alike=row["share_alike"],
                rights_verified=row["rights_verified"],
                excluded_fields=tuple(row["excluded_fields"]),
                restricted_fields=tuple(row["restricted_fields"]),
                note=row["note"],
            )
            for row in cls.fixture["source_rights_cases"]
        }
        cls.verses_by_name = {v["name"]: v for v in cls.fixture["synthetic_verses"]}

    def test_atrium_sources_json_audit_matches_existing_repo(self) -> None:
        audit = audit_atrium_sources_json(ROOT / "data/sources.json")
        self.assertEqual(audit["missing_expected_ids"], [])
        self.assertIn("bsb", audit["greek_related_ids"])
        self.assertIn("grc", audit["greek_related_ids"])
        self.assertIn("n1904", audit["greek_related_ids"])
        self.assertIn("step", audit["greek_related_ids"])

    def test_license_gate_allows_verified_permissive_sources(self) -> None:
        for sid in ("grc", "sblgnt", "abbott-smith"):
            decision = check_import_eligibility(self.sources_by_id[sid])
            self.assertTrue(decision["eligible"], f"expected {sid} eligible: {decision}")

    def test_license_gate_blocks_restricted_sharealike_and_unverified_subfields(self) -> None:
        ttesv = check_import_eligibility(self.sources_by_id["stepbible-ttesv"])
        self.assertFalse(ttesv["eligible"])
        self.assertTrue(any("restricted/non-commercial" in r for r in ttesv["reasons"]))

        sdgnt_default = check_import_eligibility(self.sources_by_id["ubs-sdgnt"])
        self.assertFalse(sdgnt_default["eligible"])
        self.assertTrue(any("ShareAlike" in r for r in sdgnt_default["reasons"]))

        sdgnt_opt_in = check_import_eligibility(
            self.sources_by_id["ubs-sdgnt"], allow_share_alike=True
        )
        self.assertTrue(sdgnt_opt_in["eligible"])

        # MACULA core annotations allowed if UBS MARBLE @ln/@domain are NOT requested
        macula_safe = check_import_eligibility(
            self.sources_by_id["macula-greek"], requested_fields=("@lemma", "@morph")
        )
        self.assertTrue(macula_safe["eligible"])
        self.assertTrue(macula_safe["warnings"])

        # Requesting @ln or @domain without clearing them must be blocked
        macula_blocked = check_import_eligibility(
            self.sources_by_id["macula-greek"], requested_fields=("@lemma", "@ln", "@domain")
        )
        self.assertFalse(macula_blocked["eligible"])
        self.assertTrue(any("@domain" in r and "@ln" in r for r in macula_blocked["reasons"]))

    def test_synthetic_fixture_cannot_pass_real_import_gate(self) -> None:
        syn = SourceLayer(
            layer="alignment",
            source_id="synthetic-aln",
            edition_id="synthetic-gnt-a",
            title="Synthetic Alignment",
            licence="Synthetic",
            proof="",
            commercial_status="allowed",
            rights_verified=True,
            synthetic=True,
        )
        decision = check_import_eligibility(syn)
        self.assertFalse(decision["eligible"])
        self.assertTrue(any("synthetic" in r for r in decision["reasons"]))

    def test_edition_comparison_on_real_verses(self) -> None:
        """Verse-level comparison of the ledger's `grc` with `n1904`, words read from the pinned files."""
        for case in self.fixture["edition_refs"]:
            if "counts" not in case:
                continue
            with self.subTest(case=case["name"]):
                ours, theirs = real_chapter(case["book"], case["chapter"])
                v = case["verse"]
                r = compare_editions(f"{case['book']} {case['chapter']}:{v}", "grc", ours[v], "n1904", [w for x, w in theirs if x == v])
                self.assertFalse(r["same_edition"])
                self.assertEqual(r["counts"], case["counts"])
                self.assertEqual(wording_differences(r), case["notes"])
        self.assertEqual(classify_greek_token_diff("πολύς.", "πολύς"), "punctuation_only")

    def test_notes_on_real_chapters(self) -> None:
        """Chapter-level notes as the interlinear shows them: spelling and verse numbering are not differences."""
        for case in self.fixture["edition_refs"]:
            with self.subTest(case=case["name"]):
                ours, theirs = real_chapter(case["book"], case["chapter"])
                got = greek.chapter_notes(ours, theirs, f"{case['book']} {case['chapter']}").get(case["verse"], [])
                if "notes" in case:
                    self.assertEqual(got, case["notes"])
                else:
                    self.assertEqual([e[0] for e in got], case["kinds"])
                    self.assertTrue(got[0][4].startswith(case["starts"]))
                    self.assertEqual(got[0][5], case["before"])

    def test_spelling_conventions_are_not_wording(self) -> None:
        for a, b in (("ᾅδην", "Ἅιδην"), ("συμπρεσβύτερος", "συνπρεσβύτερος"), ("Δαυὶδ", "Δαυεὶδ"), ("ἐγκακεῖν", "ἐνκακεῖν"), ("Ἰωάννης", "Ἰωάνης")):
            self.assertEqual(classify_greek_token_diff(a, b), "orthographic", (a, b))
        self.assertEqual(classify_greek_token_diff("αὐτῷ", "αὐτῶ"), "accent_only")
        for a, b in (("γινώσκωμεν", "γινώσκομεν"), ("λέγεται", "λέγετε"), ("διεστείλατο", "ἐπετίμησεν")):
            self.assertEqual(classify_greek_token_diff(a, b), "substitution", (a, b))

    def test_alignment_rejects_mismatched_base_edition(self) -> None:
        v = self.verses_by_name["aligned_with_untranslated_and_many_to_one"]
        with self.assertRaises(EditionMismatchError):
            build_interlinear_verse(
                book_slug=v["book_slug"],
                chapter=v["chapter"],
                verse=v["verse"],
                base_edition="grc",
                target_edition=v["target_edition"],
                alignment_base_edition="sblgnt",
                greek_tokens=v["greek_tokens"],
                english_tokens=v["english_tokens"],
                alignments=v["alignments"],
            )

    def test_unmatched_words_unresolved_carrier_and_missing_lexical_id(self) -> None:
        v = self.verses_by_name["unmatched_words_and_unresolved_carrier"]
        built = build_interlinear_verse(
            book_slug=v["book_slug"],
            chapter=v["chapter"],
            verse=v["verse"],
            base_edition=v["base_edition"],
            target_edition=v["target_edition"],
            alignment_base_edition=v["alignment_base_edition"],
            greek_tokens=v["greek_tokens"],
            english_tokens=v["english_tokens"],
            alignments=v["alignments"],
        )
        statuses = {u["group_id"]: u["status"] for u in built["units"]}
        self.assertEqual(statuses["ma0"], "untranslated")
        self.assertEqual(statuses["ma1"], "aligned")
        self.assertEqual(statuses["ma2"], "unresolved_carrier")
        self.assertEqual(statuses["unmatched-grc-m3"], "unmatched_greek")
        self.assertEqual(statuses["unmatched-eng-me0"], "unmatched_english")
        self.assertEqual(statuses["unmatched-eng-me2"], "unmatched_english")

        self.assertEqual(built["summary"]["unmatched_greek_count"], 1)
        self.assertEqual(built["summary"]["unmatched_english_count"], 2)
        self.assertEqual(built["summary"]["missing_lexical_id_count"], 1)
        self.assertEqual(built["summary"]["unresolved_count"], 4)

        diag_kinds = [d["kind"] for d in built["diagnostics"]]
        self.assertIn("unresolved_carrier", diag_kinds)
        self.assertIn("unmatched_greek", diag_kinds)
        self.assertIn("unmatched_english", diag_kinds)
        self.assertIn("missing_lexical_id", diag_kinds)

    def test_dangling_alignment_reference_recorded_in_diagnostics(self) -> None:
        built = build_interlinear_verse(
            book_slug="john",
            chapter=1,
            verse=1,
            base_edition="synthetic-gnt-a",
            target_edition="synthetic-en",
            alignment_base_edition="synthetic-gnt-a",
            greek_tokens=[{"id": "g0", "surface": "Λόγος", "lemma": "λόγος", "strongs": "G3056"}],
            english_tokens=[{"id": "e0", "text": "Word"}],
            alignments=[{"group_id": "bad", "greek_ids": ["g0", "g999"], "english_ids": ["e0", "e999"]}],
        )
        self.assertTrue(any(d["kind"] == "dangling_alignment_reference" for d in built["diagnostics"]))
        self.assertEqual(built["units"][0]["greek_ids"], ["g0"])
        self.assertEqual(built["units"][0]["english_ids"], ["e0"])

    def test_concordance_preserves_dstrongs_unresolved_tokens_and_rejects_edition_mixing(self) -> None:
        v1 = build_interlinear_verse(
            book_slug=self.verses_by_name["unmatched_words_and_unresolved_carrier"]["book_slug"],
            chapter=self.verses_by_name["unmatched_words_and_unresolved_carrier"]["chapter"],
            verse=self.verses_by_name["unmatched_words_and_unresolved_carrier"]["verse"],
            base_edition="synthetic-gnt-a",
            target_edition="synthetic-en",
            alignment_base_edition="synthetic-gnt-a",
            greek_tokens=self.verses_by_name["unmatched_words_and_unresolved_carrier"]["greek_tokens"],
            english_tokens=self.verses_by_name["unmatched_words_and_unresolved_carrier"]["english_tokens"],
            alignments=self.verses_by_name["unmatched_words_and_unresolved_carrier"]["alignments"],
        )
        v2 = build_interlinear_verse(
            book_slug=self.verses_by_name["disambiguated_strongs_second_herod"]["book_slug"],
            chapter=self.verses_by_name["disambiguated_strongs_second_herod"]["chapter"],
            verse=self.verses_by_name["disambiguated_strongs_second_herod"]["verse"],
            base_edition="synthetic-gnt-a",
            target_edition="synthetic-en",
            alignment_base_edition="synthetic-gnt-a",
            greek_tokens=self.verses_by_name["disambiguated_strongs_second_herod"]["greek_tokens"],
            english_tokens=self.verses_by_name["disambiguated_strongs_second_herod"]["english_tokens"],
            alignments=self.verses_by_name["disambiguated_strongs_second_herod"]["alignments"],
        )
        other_ed = build_interlinear_verse(
            book_slug=self.verses_by_name["second_edition_verse_for_mismatch_guard"]["book_slug"],
            chapter=self.verses_by_name["second_edition_verse_for_mismatch_guard"]["chapter"],
            verse=self.verses_by_name["second_edition_verse_for_mismatch_guard"]["verse"],
            base_edition="synthetic-gnt-b",
            target_edition="synthetic-en",
            alignment_base_edition="synthetic-gnt-b",
            greek_tokens=self.verses_by_name["second_edition_verse_for_mismatch_guard"]["greek_tokens"],
            english_tokens=self.verses_by_name["second_edition_verse_for_mismatch_guard"]["english_tokens"],
            alignments=self.verses_by_name["second_edition_verse_for_mismatch_guard"]["alignments"],
        )

        # Disambiguated Extended Strong's kept distinct while base G2264 aggregates both
        self.assertEqual(parse_strongs_id("G2264G"), ("G2264", "G2264G"))
        # Unpadded, as Atrium writes them, so ids join with tokens, search and word study
        self.assertEqual(parse_strongs_id("G26"), ("G26", "G26"))
        self.assertEqual(parse_strongs_id("G0026"), ("G26", "G26"))
        self.assertEqual(parse_strongs_id("G0746"), ("G746", "G746"))

        conc = build_greek_concordance([v1, v2], expected_base_edition="synthetic-gnt-a")
        self.assertEqual(conc["by_strongs"]["G2264"]["count"], 2)
        self.assertEqual(conc["by_d_strongs"]["G2264G"]["count"], 1)
        self.assertEqual(conc["by_d_strongs"]["G2264H"]["count"], 1)
        self.assertEqual(conc["by_lemma"]["Ἡρῴδης"]["count"], 2)
        self.assertEqual(len(conc["unresolved_tokens"]), 1)
        self.assertEqual(conc["unresolved_tokens"][0]["surface"], "ἰδού")

        # Mixing editions in one concordance must raise EditionMismatchError
        with self.assertRaises(EditionMismatchError):
            build_greek_concordance([v1, other_ed], expected_base_edition="synthetic-gnt-a")


if __name__ == "__main__":
    unittest.main()
