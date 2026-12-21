#!/usr/bin/env python3
"""Provenance, edition comparison, alignment, and concordance helpers for Greek NT data.

Designed to fit Atrium's pipeline conventions (stdlib-only Python 3.9+, deterministic JSON,
explicit source provenance per data/sources.json) without modifying existing build outputs.
Edition ids are the ledger's (`grc` for the Nestle base text in the Berean tables, `n1904` for Nestle 1904),
and Strong's numbers are written as Atrium writes them, unpadded (G26, G2264G).
Used by pipeline/greek.py, which notes where `grc` and `n1904` differ in wording.

Core invariants:
  1. Provenance is tracked separately for base_text, annotations, alignment, and lexicon.
  2. Two Greek base editions are never silently merged; every token comparison classifies
     exact match vs punctuation/accent/orthographic/substantive mismatch.
  3. Cross-edition alignment or concordance mixing fails fast unless explicitly partitioned.
  4. Unmatched Greek words, unmatched English words, unresolved carried phrases, and tokens
     missing Strong's/lemma identifiers are preserved explicitly rather than silently dropped.
"""
from __future__ import annotations

import collections
import dataclasses
import difflib
import json
import re
import unicodedata
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

VALID_LAYERS = ("base_text", "annotations", "alignment", "lexicon")
VALID_COMMERCIAL = ("allowed", "conditional", "restricted", "unknown")

TRAILING_PUNCT = re.compile(r"[.,;·:;׃׀]+$")
WORD_CHAR = re.compile(r"[^\w]")
STRONG_RE = re.compile(r"^G0*(\d{1,5})([A-Za-z]?)$")
JOIN_MARK = "\u203f"  # the Berean tables join some words with ‿
EDGE_BRACKETS = re.compile(r"^[\[(⟦]+|[\])⟧]+$")  # Nestle brackets doubtful text: [[ ]], ( )
SPELLING = {"exact", "punctuation_only", "case_only", "accent_only", "orthographic"}


class EditionMismatchError(ValueError):
    """Raised when an alignment, annotation, or concordance input mixes incompatible editions."""


@dataclasses.dataclass(frozen=True)
class SourceLayer:
    """Provenance and rights metadata for a single data layer."""

    layer: str
    source_id: str
    edition_id: str
    title: str
    licence: str
    proof: str
    attribution: str = ""
    commercial_status: str = "unknown"
    share_alike: bool = False
    rights_verified: bool = False
    excluded_fields: Tuple[str, ...] = ()
    restricted_fields: Tuple[str, ...] = ()
    synthetic: bool = False
    note: str = ""

    def validate(self) -> List[str]:
        issues: List[str] = []
        if self.layer not in VALID_LAYERS:
            issues.append(f"unknown layer: {self.layer!r}")
        if not self.source_id.strip():
            issues.append("missing source_id")
        if not self.edition_id.strip():
            issues.append("missing edition_id")
        if not self.licence.strip():
            issues.append("missing licence")
        if not self.synthetic and not self.proof.strip():
            issues.append(f"{self.source_id}: missing primary license proof URL")
        if self.commercial_status not in VALID_COMMERCIAL:
            issues.append(f"{self.source_id}: invalid commercial_status {self.commercial_status!r}")
        if self.licence.upper().startswith("CC BY") and not self.attribution.strip():
            issues.append(f"{self.source_id}: CC BY licence requires explicit attribution text")
        return issues


def check_import_eligibility(
    source: SourceLayer,
    *,
    allow_commercial: bool = True,
    allow_share_alike: bool = False,
    requested_fields: Sequence[str] = (),
) -> Dict[str, Any]:
    """Evaluate whether a source layer can be imported as real data under the requested policy.

    Returns a structured decision dict with `eligible`, `reasons`, and `warnings`.
    """
    reasons = list(source.validate())
    warnings: List[str] = []

    if source.synthetic:
        return {
            "source_id": source.source_id,
            "edition_id": source.edition_id,
            "layer": source.layer,
            "eligible": False,
            "reasons": ["synthetic fixture only; not a real upstream edition"],
            "warnings": warnings,
        }

    if not source.rights_verified:
        reasons.append(f"{source.source_id}: rights not verified against primary source")

    if allow_commercial and source.commercial_status == "restricted":
        reasons.append(f"{source.source_id}: restricted/non-commercial licence blocks commercial use")
    elif allow_commercial and source.commercial_status == "unknown":
        reasons.append(f"{source.source_id}: commercial rights status is unknown")
    elif allow_commercial and source.commercial_status == "conditional":
        warnings.append(
            f"{source.source_id}: conditional commercial terms require review ({source.note or source.proof})"
        )

    if source.share_alike and not allow_share_alike:
        reasons.append(f"{source.source_id}: ShareAlike licence requires explicit opt-in and isolation")

    restricted_requested = sorted(
        set(requested_fields).intersection(source.restricted_fields) - set(source.excluded_fields)
    )
    if restricted_requested:
        reasons.append(
            f"{source.source_id}: requested fields have separate/unverified rights: {', '.join(restricted_requested)}"
        )

    return {
        "source_id": source.source_id,
        "edition_id": source.edition_id,
        "layer": source.layer,
        "eligible": len(reasons) == 0,
        "reasons": reasons,
        "warnings": warnings,
    }


def nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text or "")


def strip_trailing_punct(text: str) -> str:
    return TRAILING_PUNCT.sub("", nfc(text).strip())


def bare_greek_letters(text: str) -> str:
    """Lowercase Greek letters stripped of accents, breathings, punctuation, and final sigma."""
    decomposed = unicodedata.normalize("NFD", text or "")
    letters = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return WORD_CHAR.sub("", letters).lower().replace("ς", "σ")


ASSIMILATION = (("μβ", "νβ"), ("μπ", "νπ"), ("μφ", "νφ"), ("μψ", "νψ"), ("μμ", "νμ"), ("λλ", "νλ"),
                ("γκ", "νκ"), ("γγ", "νγ"), ("γχ", "νχ"), ("γξ", "νξ"))


def spelling_key(bare: str) -> str:
    """Bare letters with spelling conventions levelled, for telling spelling from wording."""
    s = bare.replace("ει", "ι")
    for said, built in ASSIMILATION:
        s = s.replace(said, built)
    return s.replace("νν", "ν")


def adscript_letters(text: str) -> str:
    """Like bare_greek_letters, but with iota subscript written out as a letter."""
    return bare_greek_letters(unicodedata.normalize("NFD", text or "").replace("\u0345", "ι"))


def classify_greek_token_diff(primary_surface: str, reference_surface: str) -> str:
    """Classify the exact relationship between two Greek token surfaces."""
    p_nfc = nfc(primary_surface).strip()
    r_nfc = nfc(reference_surface).strip()
    if p_nfc == r_nfc:
        return "exact"

    p_no_punct = strip_trailing_punct(p_nfc)
    r_no_punct = strip_trailing_punct(r_nfc)
    if p_no_punct == r_no_punct:
        return "punctuation_only"
    if p_no_punct.lower() == r_no_punct.lower():
        return "case_only"

    p_bare = bare_greek_letters(p_no_punct)
    r_bare = bare_greek_letters(r_no_punct)
    if p_bare == r_bare:
        return "accent_only"

    # Common Koine orthographic shifts (e.g. ει/ι, ν/νν in proper names), a nasal written as it is said or as it
    # is built (συμ-/συν-, ἐγ-/ἐν-, συλ-/συν-), and iota written under or beside its vowel (ᾅδην/Ἅιδην)
    if spelling_key(p_bare) == spelling_key(r_bare) or spelling_key(adscript_letters(p_no_punct)) == spelling_key(adscript_letters(r_no_punct)):
        return "orthographic"

    return "substitution"


def compare_editions(
    ref: str,
    primary_edition: str,
    primary_tokens: Sequence[str],
    reference_edition: str,
    reference_tokens: Sequence[str],
) -> Dict[str, Any]:
    """Compare two Greek base-text editions for a verse without silently conflating them.

    Returns aligned per-token comparison entries plus summary counts and mismatch flags.
    """
    if not primary_edition or not reference_edition:
        raise ValueError("both primary_edition and reference_edition must be non-empty")

    p_keys = [bare_greek_letters(t) for t in primary_tokens]
    r_keys = [bare_greek_letters(t) for t in reference_tokens]
    matcher = difflib.SequenceMatcher(None, p_keys, r_keys, autojunk=False)

    comparisons: List[Dict[str, Any]] = []
    counts: collections.Counter[str] = collections.Counter()

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for offset in range(i2 - i1):
                p_tok = primary_tokens[i1 + offset]
                r_tok = reference_tokens[j1 + offset]
                status = classify_greek_token_diff(p_tok, r_tok)
                counts[status] += 1
                comparisons.append(
                    {
                        "primary_index": i1 + offset,
                        "reference_index": j1 + offset,
                        "primary": nfc(p_tok),
                        "reference": nfc(r_tok),
                        "status": status,
                    }
                )
        elif tag == "replace":
            span = max(i2 - i1, j2 - j1)
            for offset in range(span):
                has_p = i1 + offset < i2
                has_r = j1 + offset < j2
                if has_p and has_r:
                    p_tok = primary_tokens[i1 + offset]
                    r_tok = reference_tokens[j1 + offset]
                    status = classify_greek_token_diff(p_tok, r_tok)
                    counts[status] += 1
                    comparisons.append(
                        {
                            "primary_index": i1 + offset,
                            "reference_index": j1 + offset,
                            "primary": nfc(p_tok),
                            "reference": nfc(r_tok),
                            "status": status,
                        }
                    )
                elif has_p:
                    counts["only_in_primary"] += 1
                    comparisons.append(
                        {
                            "primary_index": i1 + offset,
                            "reference_index": None,
                            "primary": nfc(primary_tokens[i1 + offset]),
                            "reference": None,
                            "status": "only_in_primary",
                        }
                    )
                else:
                    counts["only_in_reference"] += 1
                    comparisons.append(
                        {
                            "primary_index": None,
                            "reference_index": j1 + offset,
                            "primary": None,
                            "reference": nfc(reference_tokens[j1 + offset]),
                            "status": "only_in_reference",
                        }
                    )
        elif tag == "delete":
            for i in range(i1, i2):
                counts["only_in_primary"] += 1
                comparisons.append(
                    {
                        "primary_index": i,
                        "reference_index": None,
                        "primary": nfc(primary_tokens[i]),
                        "reference": None,
                        "status": "only_in_primary",
                    }
                )
        elif tag == "insert":
            for j in range(j1, j2):
                counts["only_in_reference"] += 1
                comparisons.append(
                    {
                        "primary_index": None,
                        "reference_index": j,
                        "primary": None,
                        "reference": nfc(reference_tokens[j]),
                        "status": "only_in_reference",
                    }
                )

    substantive_statuses = {"substitution", "only_in_primary", "only_in_reference"}
    substantive_mismatches = sum(counts[k] for k in substantive_statuses)
    orthographic_diffs = counts["orthographic"] + counts["accent_only"] + counts["case_only"]

    return {
        "ref": ref,
        "primary_edition": primary_edition,
        "reference_edition": reference_edition,
        "same_edition": primary_edition == reference_edition,
        "has_substantive_mismatch": substantive_mismatches > 0,
        "substantive_mismatch_count": substantive_mismatches,
        "orthographic_diff_count": orthographic_diffs,
        "punctuation_only_count": counts["punctuation_only"],
        "counts": dict(counts),
        "comparisons": comparisons,
    }


def parse_strongs_id(raw: str) -> Tuple[str, str]:
    """Return `(base_strongs, disambiguated_strongs)` for Greek Strong's or Extended Strong's, unpadded as in
    Atrium's tokens, search and word study (G26, G2264G). Padded forms such as STEPBible's G0026 are unpadded,
    so that every id joins with Atrium's own."""
    cleaned = (raw or "").strip()
    if not cleaned:
        return "", ""
    m = STRONG_RE.match(cleaned)
    if m:
        base, suffix = f"G{int(m.group(1))}", m.group(2).upper()
        return base, f"{base}{suffix}"
    return cleaned, cleaned


def display_word(surface: str) -> str:
    """A word as a reader should see it in a note: NFC, without trailing punctuation or the joining mark."""
    return strip_trailing_punct(EDGE_BRACKETS.sub("", strip_trailing_punct(nfc(surface).replace(JOIN_MARK, ""))))


def difference_runs(comparison: Dict[str, Any]) -> List[Tuple[int, List[Dict[str, Any]]]]:
    """Neighbouring differences of wording in a compare_editions() result, as `(index, entries)`.

    Spelling, accents, breathings, capitals and punctuation separate runs and are left out. `index` is where the
    run sits among the primary edition's words: its first word, or for a pure addition the word it comes before.
    """
    runs: List[Tuple[int, List[Dict[str, Any]]]] = []
    run: List[Dict[str, Any]] = []
    start = next_primary = 0
    for x in comparison["comparisons"]:
        if x["status"] in SPELLING:
            if run:
                runs.append((start, run))
                run = []
        else:
            if not run:
                start = next_primary
            run.append(x)
        if x["primary_index"] is not None:
            next_primary = x["primary_index"] + 1
    if run:
        runs.append((start, run))
    return runs


def describe_run(index: int, run: List[Dict[str, Any]], primary_words: Dict[int, str]) -> List[Any]:
    """`[kind, index, count, primary words, reference words, word before]` for one run of differences:
      'r'  the reference edition reads other words in place of these `count` words
      'o'  the reference edition omits these
      'a'  the reference edition adds words at `index`, after `word before` ('' at the start)
    """
    ours = [x["primary"] for x in run if x["primary_index"] is not None]
    theirs = [x["reference"] for x in run if x["reference_index"] is not None]
    kind = "r" if ours and theirs else "o" if ours else "a"
    before = display_word(primary_words[index - 1]) if kind == "a" and index > 0 else ""
    return [kind, index, len(ours), " ".join(display_word(w) for w in ours), " ".join(display_word(w) for w in theirs), before]


def wording_differences(comparison: Dict[str, Any]) -> List[List[Any]]:
    """The differences of wording a reader needs to see, one entry per run (see describe_run)."""
    words = {x["primary_index"]: x["primary"] for x in comparison["comparisons"] if x["primary_index"] is not None}
    return [describe_run(i, run, words) for i, run in difference_runs(comparison)]


def build_interlinear_verse(
    *,
    book_slug: str,
    chapter: int,
    verse: int,
    base_edition: str,
    target_edition: str,
    alignment_base_edition: str,
    greek_tokens: Sequence[Dict[str, Any]],
    english_tokens: Sequence[Dict[str, Any]],
    alignments: Sequence[Dict[str, Any]],
    provenance: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Build a normalized interlinear verse with explicit unmatched and unresolved tracking.

    Raises EditionMismatchError if `alignment_base_edition != base_edition`.
    """
    if alignment_base_edition != base_edition:
        raise EditionMismatchError(
            f"Alignment expects base edition {alignment_base_edition!r}, "
            f"but verse {book_slug} {chapter}:{verse} uses {base_edition!r}"
        )

    greek_by_id: Dict[str, Dict[str, Any]] = {}
    ordered_greek: List[Dict[str, Any]] = []
    for idx, tok in enumerate(greek_tokens):
        tid = tok.get("id") or f"{base_edition}:{book_slug}.{chapter}.{verse}.{idx}"
        base_s, d_s = parse_strongs_id(tok.get("d_strongs") or tok.get("strongs") or "")
        lemma = nfc(tok.get("lemma") or "")
        record = {
            "id": tid,
            "order": tok.get("order", idx),
            "surface": nfc(tok.get("surface", "")),
            "bare": strip_trailing_punct(tok.get("surface", "")),
            "translit": nfc(tok.get("translit", "")),
            "lemma_nfc": lemma,
            "strongs": base_s,
            "d_strongs": d_s,
            "morph": (tok.get("morph") or "").strip(),
            "parse_label": (tok.get("parse_label") or "").strip(),
            "missing_lexical_id": not (base_s or lemma),
        }
        greek_by_id[tid] = record
        ordered_greek.append(record)

    english_by_id: Dict[str, Dict[str, Any]] = {}
    ordered_english: List[Dict[str, Any]] = []
    for idx, tok in enumerate(english_tokens):
        eid = tok.get("id") or f"{target_edition}:{book_slug}.{chapter}.{verse}.{idx}"
        record = {
            "id": eid,
            "order": tok.get("order", idx),
            "text": tok.get("text", ""),
            "supplied": bool(tok.get("supplied", False)),
        }
        english_by_id[eid] = record
        ordered_english.append(record)

    seen_greek: set[str] = set()
    seen_english: set[str] = set()
    units: List[Dict[str, Any]] = []
    diagnostics: List[Dict[str, Any]] = []

    for idx, aln in enumerate(alignments):
        g_ids = list(aln.get("greek_ids") or [])
        e_ids = list(aln.get("english_ids") or [])
        declared_status = aln.get("status")

        missing_g = [gid for gid in g_ids if gid not in greek_by_id]
        missing_e = [eid for eid in e_ids if eid not in english_by_id]
        if missing_g or missing_e:
            diagnostics.append(
                {
                    "kind": "dangling_alignment_reference",
                    "alignment_index": idx,
                    "missing_greek_ids": missing_g,
                    "missing_english_ids": missing_e,
                }
            )
            g_ids = [gid for gid in g_ids if gid in greek_by_id]
            e_ids = [eid for eid in e_ids if eid in english_by_id]

        seen_greek.update(g_ids)
        seen_english.update(e_ids)

        if declared_status == "untranslated":
            status = "untranslated"
        elif declared_status == "carried_by_phrase":
            carrier_id = aln.get("carrier_group_id")
            status = "carried_by_phrase" if carrier_id else "unresolved_carrier"
            if not carrier_id:
                diagnostics.append(
                    {
                        "kind": "unresolved_carrier",
                        "alignment_index": idx,
                        "greek_ids": g_ids,
                    }
                )
        elif g_ids and e_ids:
            if len(g_ids) == 1 and len(e_ids) == 1:
                status = "aligned"
            elif len(g_ids) > 1 and len(e_ids) == 1:
                status = "many_to_one"
            elif len(g_ids) == 1 and len(e_ids) > 1:
                status = "one_to_many"
            else:
                status = "many_to_many"
        elif g_ids and not e_ids:
            status = "unmatched_greek"
        elif e_ids and not g_ids:
            status = "unmatched_english"
        else:
            status = "unresolved"

        units.append(
            {
                "group_id": aln.get("group_id") or f"g{idx}",
                "status": status,
                "greek_ids": g_ids,
                "english_ids": e_ids,
                "carrier_group_id": aln.get("carrier_group_id"),
            }
        )

    # Explicitly emit unmatched tokens not covered by any alignment entry
    unmatched_greek_ids = [g["id"] for g in ordered_greek if g["id"] not in seen_greek]
    for gid in unmatched_greek_ids:
        units.append(
            {
                "group_id": f"unmatched-grc-{gid}",
                "status": "unmatched_greek",
                "greek_ids": [gid],
                "english_ids": [],
                "carrier_group_id": None,
            }
        )
        diagnostics.append({"kind": "unmatched_greek", "greek_id": gid})

    unmatched_english_ids = [e["id"] for e in ordered_english if e["id"] not in seen_english]
    for eid in unmatched_english_ids:
        units.append(
            {
                "group_id": f"unmatched-eng-{eid}",
                "status": "unmatched_english",
                "greek_ids": [],
                "english_ids": [eid],
                "carrier_group_id": None,
            }
        )
        diagnostics.append(
            {
                "kind": "unmatched_english",
                "english_id": eid,
                "supplied": english_by_id[eid]["supplied"],
            }
        )

    missing_lex_ids = [g["id"] for g in ordered_greek if g["missing_lexical_id"]]
    for gid in missing_lex_ids:
        diagnostics.append({"kind": "missing_lexical_id", "greek_id": gid})

    return {
        "ref": f"{book_slug} {chapter}:{verse}",
        "book": book_slug,
        "chapter": chapter,
        "verse": verse,
        "base_edition": base_edition,
        "target_edition": target_edition,
        "provenance": provenance or {},
        "greek_tokens": ordered_greek,
        "english_tokens": ordered_english,
        "units": units,
        "summary": {
            "greek_token_count": len(ordered_greek),
            "english_token_count": len(ordered_english),
            "unmatched_greek_count": len(unmatched_greek_ids),
            "unmatched_english_count": len(unmatched_english_ids),
            "missing_lexical_id_count": len(missing_lex_ids),
            "unresolved_count": sum(
                1
                for u in units
                if u["status"] in ("unmatched_greek", "unmatched_english", "unresolved_carrier", "unresolved")
            ),
        },
        "diagnostics": diagnostics,
    }


def build_greek_concordance(
    verses: Iterable[Dict[str, Any]],
    *,
    expected_base_edition: str,
) -> Dict[str, Any]:
    """Build an edition-safe concordance keyed by lemma, Extended Strong's, and base Strong's.

    Raises EditionMismatchError if any verse belongs to a different Greek base edition.
    Preserves tokens without lexical IDs in `unresolved_tokens` instead of dropping them.
    """
    by_lemma: Dict[str, List[Dict[str, Any]]] = collections.defaultdict(list)
    by_d_strongs: Dict[str, List[Dict[str, Any]]] = collections.defaultdict(list)
    by_strongs: Dict[str, List[Dict[str, Any]]] = collections.defaultdict(list)
    unresolved_tokens: List[Dict[str, Any]] = []

    for verse in verses:
        edition = verse.get("base_edition")
        if edition != expected_base_edition:
            raise EditionMismatchError(
                f"Concordance expects base edition {expected_base_edition!r}, "
                f"got {edition!r} at {verse.get('ref')}"
            )

        eng_by_id = {e["id"]: e for e in verse.get("english_tokens", [])}
        greek_rendering: Dict[str, Tuple[str, str]] = {}
        for unit in verse.get("units", []):
            eng_phrase = " ".join(
                eng_by_id[eid]["text"] for eid in unit.get("english_ids", []) if eid in eng_by_id
            ).strip()
            for gid in unit.get("greek_ids", []):
                greek_rendering[gid] = (eng_phrase, unit["status"])

        for tok in verse.get("greek_tokens", []):
            rendering, status = greek_rendering.get(tok["id"], ("", "unmatched_greek"))
            occ = {
                "ref": verse["ref"],
                "book": verse["book"],
                "chapter": verse["chapter"],
                "verse": verse["verse"],
                "token_id": tok["id"],
                "surface": tok["bare"],
                "lemma_nfc": tok["lemma_nfc"],
                "strongs": tok["strongs"],
                "d_strongs": tok["d_strongs"],
                "morph": tok["morph"],
                "rendering": rendering,
                "alignment_status": status,
            }
            if tok.get("missing_lexical_id"):
                unresolved_tokens.append(occ)
                continue
            if tok["lemma_nfc"]:
                by_lemma[tok["lemma_nfc"]].append(occ)
            if tok["d_strongs"]:
                by_d_strongs[tok["d_strongs"]].append(occ)
            if tok["strongs"]:
                by_strongs[tok["strongs"]].append(occ)

    def summarize(groups: Dict[str, List[Dict[str, Any]]]) -> Dict[str, Any]:
        out: Dict[str, Any] = {}
        for key, occs in sorted(groups.items()):
            renderings = collections.Counter(o["rendering"].lower() for o in occs if o["rendering"])
            out[key] = {
                "count": len(occs),
                "renderings": [[r, n] for r, n in renderings.most_common()],
                "unmatched_count": sum(1 for o in occs if o["alignment_status"] == "unmatched_greek"),
                "occurrences": occs,
            }
        return out

    return {
        "base_edition": expected_base_edition,
        "by_lemma": summarize(by_lemma),
        "by_d_strongs": summarize(by_d_strongs),
        "by_strongs": summarize(by_strongs),
        "unresolved_tokens": unresolved_tokens,
    }


def audit_atrium_sources_json(path: Path) -> Dict[str, Any]:
    """Inspect Atrium's data/sources.json for Greek-related provenance completeness."""
    entries = json.loads(path.read_text(encoding="utf-8"))
    greek_ids = {"bsb", "grc", "step", "n1904"}
    found = {e["id"]: e for e in entries if e.get("id") in greek_ids}
    notes: List[str] = []

    grc = found.get("grc")
    if grc and not grc.get("files"):
        notes.append(
            "grc source delegates physical files to bsb/n1904 (files=[]); "
            "per-layer provenance should still reference the pinned source_ids explicitly"
        )
    step = found.get("step")
    if step and "CC BY" in step.get("licence", ""):
        notes.append("step lexicon is CC BY 4.0; retain STEP Bible attribution and link")

    return {
        "path": str(path),
        "total_sources": len(entries),
        "greek_related_ids": sorted(found.keys()),
        "missing_expected_ids": sorted(greek_ids - set(found.keys())),
        "notes": notes,
    }
