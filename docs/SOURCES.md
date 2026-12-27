# Sources ledger

Editions in use are listed, with proof and checksums, in `data/sources.json` and on the site's Sources page. This page records what was looked at for later phases. A candidate comes in only after its file is fetched, pinned and compared with a second copy.

## Tidings' sources, checked at their publishers

| Edition | Publisher's statement | Use in Atrium |
| --- | --- | --- |
| World English Bible (with deuterocanon) | "in the Public Domain"; the name is a trademark, so an altered text may not carry it ([eBible.org](https://ebible.org/eng-web/copyright.htm)) | Deuterocanon in English. File fetched |
| Clementine Vulgate | Public domain ([eBible.org](https://ebible.org/latVUC/copyright.htm)) | Parallel Latin. File fetched |
| Douay-Rheims 1899 | Public domain ([eBible.org](https://ebible.org/engDRA/copyright.htm)) | English beside the Vulgate. File fetched |
| Brenton Septuagint, Greek | Public domain ([eBible.org](https://ebible.org/grcbrent/copyright.htm)) | Greek Old Testament and deuterocanon |
| Brenton Septuagint, English 1851 | Public domain ([eBible.org](https://ebible.org/eng-Brenton/copyright.htm)) | English beside the Septuagint |
| LXX2012 | Public domain ([eBible.org](https://ebible.org/eng-lxx2012/copyright.htm)) | Not needed: a revision of Brenton |
| King James Version | Public domain, but printing in the United Kingdom is under letters patent ([eBible.org](https://ebible.org/eng-kjv/copyright.htm)) | A second English version |
| Patriarchal Greek New Testament, 1904 | **Not confirmed**: the publisher's page was not found | Not used |
| STEPBible lexicons | CC BY 4.0, stated in the files | In use, except the Hebrew definitions (below) |
| OpenBible.info cross-references | CC BY, stated in the file | In use |
| Historical Christian Faith commentaries | Mostly public domain; a minority are under copyright and included as fair use | Fathers' excerpts, leaving out everything marked fair use |

**Left out on purpose:** the Hebrew definitions in STEPBible's brief lexicon. Its header says they rest on Online Bible's abridged lexicon and that permission should be asked first. Atrium uses Strong's own definitions (1890) instead.

## Didache I.1 · Kirsopp Lake, English (1912)

Only chapter I, section 1 (`/early/didache/lake-1912/1#s1`) is available in this edition.
The [Wikisource revision](https://en.wikisource.org/wiki/Special:PermanentLink/14662157)
identifies the ancient work and the US public-domain translation separately. The page credits and links
Wikisource contributors for the digital text; Atrium places no licence of its own on the excerpt, which keeps
the wording and moves the marginal heading into its own field. The rights are stated for the United States only.
Check other territories before distribution.

**Collated with the printed page.** I.1 and its marginal heading were read word for word against
[page 309 of the first printing](https://archive.org/details/apostolicfathers0001kirs/page/309/mode/1up)
(London: Heinemann; New York: Macmillan, MCMXII; no reprint notice) on 21 December 2026. They match. The print sets
the first word in small capitals and heads the chapter "I"; "Chapter I" is Wikisource's heading. The ledger records
the collated text's checksum, and `pipeline/didache.py` refuses to publish any other form of it.

The data build compares the section and heading with [Early Christian Writings](https://www.earlychristianwritings.com/text/didache-lake.html).
The visible credit and page title name Lake. A conflicting description tag names Lightfoot.
Only whitespace in the comparison passage is collapsed. The two web copies agree here, but
their transcription history is unclear, so each new section is collated with the printed page before it is linked.
Keep the planned Lightfoot translation separate.

Run `python3 tests/didache.py` after `npm run data` and run `tests/didache.js` on the home page
of a test build. The source ledger pins both files. Review any upstream change before updating a pin.

## Candidates for the other collections

Publication dates make these public domain in the United States. The digital files still have to be chosen, and their own terms read.

| Collection | Candidate | Open question |
| --- | --- | --- |
| Creeds; Reformed and Protestant confessions | Schaff, *Creeds of Christendom*, 1877, with Greek, Latin and German | Which digital copy; none is fully proofread |
| Seven ecumenical councils | Percival, NPNF II.14, 1900 | As above |
| Lateran IV, Lyons II, Florence, Vatican I | None settled | The usual modern English (Tanner, 1990) is under copyright. Older translations cover only parts |
| Trent | Waterworth, 1848 | Which digital copy |
| Vatican II | None open | **Blocked:** Holy See copyright |
| Catechism of the Catholic Church | None open | **Blocked:** Holy See copyright |
| *Summa Theologiae*, English | English Dominican Province, 1911–25 | Which digital copy |
| *Summa Contra Gentiles*, English | English Dominican Fathers, 1923–29 | Which digital copy |
| Both Summas, Latin | Leonine text | The text is old; the best digital copy (Corpus Thomisticum) has its own terms, to be cleared |
| *Didache* | Lightfoot, *Apostolic Fathers*, 1891, Greek and English | Which digital copy |
| *Didache*, Greek | Lake 1912, vol. I, pp. 308–332, from First1KGreek (`tlg1311.tlg001.1st1K-grc1`) | Prepared and held: collated with the page scans, about seventy slips corrected; the corrections are kept privately (docs/LIBRARY.md). The transcription is CC BY-SA 4.0, allowed by the owner on 26 December 2026; it goes out under that licence with credit |
| Other Apostolic Fathers, Greek | Lake 1912–17 from First1KGreek: 1 and 2 Clement, Ignatius, Polycarp, Barnabas, Martyrdom of Polycarp | Prepared and held, CC BY-SA 4.0 with credit. Polycarp to the Philippians, 2 Clement, Barnabas and Ignatius read in full against the scans (corrections kept privately); two passages of each other vol. I work read; full reading of the rest to do. Hermas, Diognetus and Papias not yet in |
