# Content plan: every text and dataset Atrium needs

Written 26 December 2026 against `main` (`6230595`) and `integration/atrium-reader` (`4f08785`). It lists what a complete library needs, where an open copy can be had, under what terms, and what is missing. [SOURCES.md](SOURCES.md) keeps the candidates already looked at; `data/sources.json` stays the only record of what is in use. Nothing here grants permission: a source comes in only after its file is pinned, its licence read at the publisher, and its text compared with a second copy or collated with a page scan, as [PLAN.md](PLAN.md) and [LIBRARY.md](LIBRARY.md) require.

**How sure each licence is.** *Ledger*: already recorded in `data/sources.json` or SOURCES.md. *Read*: the licence file or page was read at the source for this plan. *Reported*: stated by another project or a secondary page and not yet read at the source.

## 1. What is in

| Layer | On `main` | Added on `integration/atrium-reader` |
| --- | --- | --- |
| English Scripture | BSB, 66 books, headings, notes, parallels | — |
| Hebrew and Aramaic | Leningrad Codex from the Berean tables; checked against OSHB | TAHOT columns for meanings of shared numbers and verse maps |
| Greek New Testament | Nestle base from the Berean tables; checked against Nestle 1904; 714 verses noted where Nestle differs | TAGNT columns for printed editions of each word |
| Lexicons | STEPBible brief Greek (CC BY); Strong's Hebrew 1890 | BDB, Open Scriptures XML |
| Alignment | Berean tables | Clear alignments to BSB (CC BY) |
| Cross-references | OpenBible.info (kept copy) | — |
| Beyond Scripture | Didache I.1, Lake 1912, collated with p. 309 | Library format and importers (TEI, OCR, witnesses, collation); catalog notices for the Catechism and Vatican II, with no text |

The review gate (`pipeline/review.py`) refuses any library input beyond those two notices and any deuterocanon. Every gap below therefore has to pass that gate as well as the source rules.

## 2. Scripture

| Need | Best open copy | Licence | Format | Status | Priority |
| --- | --- | --- | --- | --- | --- |
| Deuterocanon, English | World English Bible, eBible.org | Public domain; the name is a trademark (ledger) | USFM, USFX, VPL | Fetched before, not in either branch; blocked by the review gate | **P1** |
| Latin, all 73 books | Clementine Vulgate (VulSearch), eBible.org `latVUC` | Public domain (ledger) | USFM, plain text | Not in | **P1** |
| English beside the Vulgate | Douay-Rheims 1899, eBible.org `engDRA` | Public domain (ledger) | USFM | Not in | P2 |
| Septuagint, Greek | Brenton's Greek, eBible.org `grcbrent` | Public domain (ledger) | USFM | Not in | **P1** |
| Septuagint, a critical text | Swete 1909–30 | Print public domain. The only digital copy found (eliranwong/LXX-Swete-1930) is GPL-3.0 and began as a BibleWorks module (reported) | TSV | Not in | Decision |
| Septuagint, Rahlfs | — | Deutsche Bibelgesellschaft copyright; CATSS morphology is restricted | — | Out | — |
| English beside the Septuagint | Brenton 1851, eBible.org | Public domain (ledger) | USFM | Not in | P2 |
| Second English, older | KJV 1769 with Apocrypha | Public domain; Crown letters patent in the UK (ledger) | USFM | Not in | P3 |
| Critical Greek NT | SBLGNT v1.2, LogosBible/SBLGNT | CC BY 4.0 (read) | Plain text, one word per line with apparatus | Its words are used only inside the Clear alignments; the text is not shown | P2 |
| Byzantine Greek NT | Robinson–Pierpont 2018, byztxt/byzantine-majority-text | Public domain (read) | CSV and plain text | Not in | P2 |
| Older printed Greek NTs | Tischendorf 8th, Westcott–Hort 1881, Scrivener 1894 | Public domain (print); TAGNT marks which words each has (CC BY 4.0, ledger) | TAGNT columns | Marks are in TAGNT; no running text | P3 |
| Patriarchal Greek NT 1904 | — | Not confirmed (ledger) | — | Not used | Decision |

## 3. Word study and original languages

| Need | Best open copy | Licence | Status | Priority |
| --- | --- | --- | --- | --- |
| Greek morphology and syntax for a second text | MACULA Greek, Clear-Bible | CC BY 4.0, except the UBS MARBLE sense fields, "used with permission" (read) | Not in. Leave out `@ln`/`@domain` | P2 |
| Hebrew syntax | MACULA Hebrew | CC BY 4.0 (read); same MARBLE exception to confirm | Not in | P3 |
| Hebrew parsing | OSHB (in use); ETCBC | ETCBC is non-commercial (ledger) | OSHB in | — |
| Full Greek lexicon | Abbott-Smith 1922 (TEI by James Tauber); Thayer 1889; Dodson | Print public domain; Tauber's TEI is CC BY-SA (reported) | Brief entries only (TBESG, after Abbott-Smith) | P2 |
| Classical Greek, for the Fathers | LSJ, Perseus | CC BY-SA 4.0 (reported) | Not in | P3 |
| Latin dictionary, for the Vulgate and Aquinas | Lewis and Short 1879, Perseus | Print public domain; Perseus XML CC BY-SA (reported) | Not in | P2 once Latin is in |
| Latin and Greek parsing of untagged texts | Morpheus service (Perseids) | Open engine; word lists to check (services.json) | Not in | P3 |
| Septuagint morphology | — | No open tagged LXX found; CATSS is restricted | Gap | Decision |

## 4. Beyond Scripture

Each needs a printed edition, a page scan to collate with, and a digital copy whose own terms allow reuse. The editions named are public domain in the United States by date.

| Collection | Edition | Digital copy | Its terms | Status | Priority |
| --- | --- | --- | --- | --- | --- |
| Didache, rest of Lake's English | Lake 1912, vol. I | Wikisource rev. 14662157 (pinned) | US public domain; credit Wikisource (ledger) | I.1 only; the rest of chapter I and chapters II–XVI await collation with pp. 309–333 | **P1** |
| Didache, Greek | Lake 1912, vol. I | First1KGreek `tlg1311.tlg001.1st1K-grc1` | TEI under CC BY-SA 4.0 (read); the 1912 Greek is public domain | Draft import, held | **P1** |
| Other Apostolic Fathers, Greek and English | Lake 1912–13, vols. I–II; Lightfoot 1891 | First1KGreek for Greek; Wikisource, CCEL for English | As above; CCEL asks for permission to republish (read) | Not in | P2 |
| Early creeds: Apostles', Nicene 325 and 381, Chalcedon, Athanasian | Schaff, *Creeds of Christendom*, vol. II, 1877 (Greek, Latin, English) | Internet Archive scans; CCEL | CCEL: permission to republish (read) | Not in | **P1** |
| Reformation confessions and catechisms | Schaff vol. III, 1877; Westminster Standards 1647; *Concordia Triglotta* 1921 | Internet Archive scans; Creeds.json (NonlinearFruit) as a second witness | Creeds.json: Unlicense except 8 documents it names as copyrighted; which printed translation each document follows is not recorded (read) | Not in | P2 |
| Seven councils | Percival, NPNF II.14, 1900 | Internet Archive scans; CCEL; New Advent | CCEL as above; New Advent claims copyright on its digital text (reported) | Not in | P2 |
| Trent | Waterworth 1848 | Internet Archive scans | Print public domain | Not in | P3 |
| Later councils (Lateran IV, Lyons II, Florence, Vatican I) | Older partial translations; Schaff vol. II for Vatican I | Internet Archive | Tanner 1990 is under copyright | Not in | P3 |
| *Summa Theologiae*, English | English Dominican Province, 2nd ed. 1920–22 | Project Gutenberg; New Advent | Gutenberg: US public domain, under its own licence and trademark terms (reported); New Advent as above | Not in | P2 |
| *Summa Contra Gentiles*, English | English Dominican Fathers 1923–29 | Internet Archive | Published before 1931, so public domain in the United States by date | Not in | P3 |
| Both Summas, Latin | Leonine text | Corpus Thomisticum | Terms not found; site could not be reached for this plan | Not in | Decision |
| Catholic catechisms | Roman Catechism (Donovan 1829; McHugh and Callan 1923); Baltimore Catechism 1885 | Internet Archive; Gutenberg | Print public domain | Not in | P3 |
| Orthodox catechism and confession | Philaret's Longer Catechism (Blackmore 1845); Dositheus 1672 (Robertson 1899) | Internet Archive | Print public domain | Not in | P3 |
| Fathers on each verse | Historical Christian Faith commentaries; Aquinas, *Catena Aurea* (Newman 1841) | HCF GitHub data | Mostly public domain, a minority marked fair use (ledger) | Not in | P2 |
| Ante-Nicene and Nicene Fathers | Roberts–Donaldson and Schaff–Wace, 1885–1900 | Wikisource, CCEL, Internet Archive OCR | As above | Not in | P4 |
| Greek and Latin originals of the Fathers | Migne, Lake, Funk | First1KGreek, Open Greek and Latin, Perseus | CC BY-SA 4.0 (read) | Not in | P4 |
| Catechism of the Catholic Church, Vatican II | — | — | Holy See copyright; its terms forbid links without permission (`check.py`) | Notices only | Blocked |

## 5. Commentary, cross-references, reading and listening

| Need | Copy | Terms | Priority |
| --- | --- | --- | --- |
| Treasury of Scripture Knowledge (whole) | Free Use Bible API dataset | Public domain text; per-item licence in the API metadata (read) | P3: OpenBible already carries its references |
| Classic commentaries (Matthew Henry, Gill, Keil–Delitzsch) | Free Use Bible API | Public domain; check each record | P4 |
| Tyndale Open Study Notes | Free Use Bible API | CC BY-SA 4.0 (reported) | Decision (ShareAlike) |
| BSB audio | Free Use Bible API | Per its record | P4, phase 7 |
| Daily reading plan | An open plan; a modern lectionary's table may be under copyright (PLAN) | — | P4 |

## 6. Bible APIs

`data/services.json` (integration) already gives a verdict on each. In short: the **Free Use Bible API** (no key, code MIT, each text's licence in its metadata) is the best second source for public-domain translations, and should be pinned, not called live. **API.Bible**, **Bible Brain** and the **ESV API** need the owner's own key and agreement. **Bolls** is not used: rights unclear. **bible-api.com** and **GetBible** add nothing Atrium lacks, though GetBible's checksums make it a fair second copy.

## 7. Gaps in order

1. **Finish what is begun.** The Didache: collate the rest of Lake's English (pp. 309–333) and bring in his Greek beside them. The early creeds from Schaff vol. II. Both are phase 3 of the plan and small.
2. **Scripture as the churches read it.** Deuterocanon in English (WEB), the Clementine Vulgate, Brenton's Greek Septuagint. Phase 3 and 5. Each needs the reader to take books beyond the 66, and the review gate to admit them.
3. **Second Greek editions.** SBLGNT and Robinson–Pierpont as notes beside the Greek, as Nestle 1904 is now. Small, both open, the pattern already built.
4. **Collections.** Confessions and catechisms (Schaff vol. III, Westminster, Triglotta), the seven councils (NPNF II.14), the Summa in English, Trent.
5. **Language tools for those collections.** Lewis and Short, Abbott-Smith in full, MACULA Greek.
6. **The Fathers at large**, and commentary on each verse.

## 8. Decisions for the owner

- **ShareAlike.** First1KGreek, Perseus, Abbott-Smith's TEI, LSJ and Tyndale's notes are CC BY-SA. Using them means that file, and what is made from it, goes out under CC BY-SA. Keeping them apart, with their own notice, is possible; the Greek editions doc already lists this as open.
- **CCEL.** Its editions may be used for personal, educational or non-profit purposes; republishing needs its permission. Atrium can work from page scans and other copies instead, or ask.
- **Swete's Septuagint.** The digital copy is GPL-3.0. Either accept that for one file, or keep Brenton's Greek.
- **Corpus Thomisticum.** Its terms could not be read here. The Latin Summas wait until they are.
- **Keyed APIs.** API.Bible, Bible Brain and ESV need an application and agreement in the owner's name.
- **Creeds.json.** Useful as a second witness for confessions; not an edition of record until each document's printed source is known.

## 9. Limits of the session that wrote this

From the working environment only GitHub could be fetched. eBible.org, CCEL, New Advent, Corpus Thomisticum, Wikisource, Early Christian Writings and bereanbible.com were refused by its network settings, so `npm run data` could not run there and nothing that depends on the built Bible was tested. Licences of sites it could not reach were read through a web reader or are marked as reported.
