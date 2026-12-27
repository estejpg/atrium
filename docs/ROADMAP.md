# Roadmap

What to do next across the whole project, and in what order. [The plan](PLAN.md) keeps the acceptance criteria for each engineering phase; this page decides priorities across product, texts, technical health, adoption, outreach and money. Drafts for outreach and marketing are kept outside the repository.

Reviewed 27 December 2026. Update it when a priority moves, and at least once a week.

## Where Atrium stands

- **Scripture is complete and checked against its source files**: the Berean Standard Bible with the Hebrew, Aramaic and Greek beneath it, an interlinear and reverse interlinear, word study across 13,876 lexicon entries, cross-references, search in three languages, and bookmarks, highlights and notes kept on the reader's device. The English matches the publisher's plain-text release in all 31,102 verse references; 31,086 of them have text, and the 16 the BSB leaves blank are blank here too. The Greek and Hebrew are compared with independent editions to stated thresholds, not word for word. See [what these statements rest on](#what-these-statements-rest-on).
- **Beyond Scripture there is one section**: Didache I.1 (Lake, 1912), and two catalog notices (Vatican II, the Catechism) with no text, because both are under Holy See copyright.
- **Two lines of code**: `main` is what deploys to the Vercel preview. `integration/atrium-reader` is `main` plus one large review commit (word pages, collection shelves, the API page, the new type and design system, catalog contracts). Vercel deployments are off for it, and `pipeline/review.py` refuses to build it on Vercel.
- **Not public on purpose**: every page says `noindex`, and `static/llms.txt` calls the build a private review copy.
- **Automatic checks on the review line, not yet on `main`** (as of 27 December 2026): the Check workflow from [#2](https://github.com/estejpg/atrium/pull/2) runs the data build, tests, type check and site build on every push to `integration/atrium-reader` and on pull requests against it; its first run there passed. `main` does not carry it yet. The browser and accessibility tests come with [#8](https://github.com/estejpg/atrium/pull/8).
- **Tested in Chromium only**, at emulated sizes. No real phone, tablet, Safari, Firefox or screen reader yet.
- **No licence for the code** in the repository, so nobody else has permission to copy, change or redistribute it, and contributions have no stated terms.

## Who it is for, and why they would choose it

| Reader | What they need | What Atrium gives that others don't |
| --- | --- | --- |
| Students of Greek and Hebrew (seminary, college, self-taught) | The original under the English, parsing, every use of a word | All of it free, with no account and no install. Free tools exist (STEPBible, Blue Letter Bible); Atrium's difference is a quiet reading page and the library beyond Scripture |
| Pastors and Bible study leaders | Fast lookup, cross-references, notes, a clean page to print or project | A quiet reader that opens on any device |
| Readers of the creeds, councils and Fathers | The texts themselves, in one place, with Scripture beside them | The rule for every text after Scripture: named by edition and collated against a scan of a printed page before it is linked. One section (Didache I.1) meets it today; the rest are planned |
| Developers and other projects | Open, checked Bible data | A ledger of licences and checksums, and later an API |

The promise to keep in every decision: **every word of a reading text comes from a pinned file of a named edition, and reading is free.** Today that holds for Scripture and Didache I.1. A checksum shows which file was used, not that the edition is free of error, and the study layers (glosses, parsing, lexicon) have small recorded gaps.

## Priorities at a glance

Ordered by what unblocks the most. Each track below says what it means for Atrium and what is done, now, next and later.

| # | Now (two to four weeks) | Track | Why first |
| --- | --- | --- | --- |
| 1 | Review and merge `integration/atrium-reader` into `main` | Shipping | Every other change builds on one line. *Maintainer's decision* |
| 2 | Browser and accessibility tests in the checks ([#8](https://github.com/estejpg/atrium/pull/8)); the checks themselves are on the review line ([#2](https://github.com/estejpg/atrium/pull/2)) | Shipping | The reader's behaviour and accessibility are checked only by hand until then |
| 3 | A licence for the code, and the privacy note and terms | Legal | Nobody may reuse or contribute without a licence. *Maintainer's decision* |
| 4 | Report-a-word and propose-a-text forms, and an editorial checklist on every pull request | Editorial workflow | Readers will find errors; each needs a path back to the page scan |
| 5 | Public alpha criteria met (below) | Marketing and launch | The one gate between a private review and real readers |
| 6 | The creeds, the whole Didache, the deuterocanon | Texts (separate thread) | Makes the library more than Scripture |
| 7 | Claim the project's handles; a private first round with invited readers | Profiles and social | Free, and finds what a stranger would leave over. *Needs the maintainer* |
| 8 | Back-end design for accounts and sync, ready to build | Back-end | The first thing worth paying for |

**Public alpha criteria**: the integration line merged and checks green; the phase 2 hand checks on a real phone, a tablet, Safari, Firefox and VoiceOver; a name and domain chosen (check the domain and a trademark search for "Atrium", a common product name); an About page, the privacy note and terms; a way to report a wrong word; then `noindex` removed and `review.py` relaxed only for what has editorial clearance.

## Tracks

### Product

The reader itself. *Done*: phases 2, 4 and 5 of [the plan](PLAN.md).

- **Now**: nothing new before the alpha beyond fixing what the hand checks find.
- **Next**: choose a word from the keyboard in the English page (the largest accessibility gap left); an initial for chapters that open with a quotation mark; share a verse (link preview per chapter and verse, and a verse as an image); print and PDF of a chapter; offline reading of a saved book, installable on a phone; a daily reading plan from an open table (M'Cheyne, 1842); Latin and Septuagint Greek beside the English.
- **Later**: audio where an open recording of the same edition exists; the interface in Spanish with the Reina-Valera 1909; reading groups that share notes on a passage (see Profiles and social).

### Texts

Owned by the separate texts work ([content plan, #4](https://github.com/estejpg/atrium/pull/4)); listed here for priority only. *Done*: Scripture; Didache I.1.

- **Now**: the whole Didache; the Apostles', Nicene, Chalcedonian and Athanasian creeds (Schaff, 1877); the deuterocanon in English (World English Bible) and Latin (Clementine Vulgate), already fetched.
- **Next**: the seven ecumenical councils (Percival, 1900); the Reformation confessions in Schaff; Trent (Waterworth, 1848); the *Summa Theologiae* in English (1911–25); Fathers' excerpts on the verse they discuss.
- **Never without permission**: the Catechism and Vatican II stay catalog notices that link to the Holy See's own text.

### Shipping

How a change gets from a branch to readers, safely. *Done*: Vercel builds from a clean checkout; the integration branch cannot deploy by accident. Release process proposed in [#8](https://github.com/estejpg/atrium/pull/8).

- **Now**: browser tests and accessibility checks in the same run as the checks from [#2](https://github.com/estejpg/atrium/pull/2), which are on the review line; a written release checklist and a changelog ([#8](https://github.com/estejpg/atrium/pull/8)).
- **Next**: preview deployments for pull requests, with `noindex` kept on them after launch; a performance budget (size and time of the first page and of a chapter) checked in the run; dependency updates proposed automatically.
- **Later**: an offline copy as a downloadable bundle for places with poor connections.

### Back-end

Atrium is a static site with no server, and that should stay true for reading. A server is needed only for what one device cannot do alone. Design proposed in [#7](https://github.com/estejpg/atrium/pull/7).

- **Now**: agree the design: accounts by email link, sync of marks with the newest edit winning (the export format already carries an id and edit time for each mark), deletions kept as tombstones, and nothing about reading sent to the server.
- **Next**: build sync behind a switch, as the first supporter feature; a contact and correction inbox that files reports as issues.
- **Later**: the public API from the same static files (versioned JSON, no database), with keys only for a paid heavy-use tier.

### Editorial workflow

How a text gets in and how an error gets out, so that "every word of a reading text comes from a named edition" stays true as readers arrive. Workflow proposed in [#5](https://github.com/estejpg/atrium/pull/5).

- **Now**: a "report a wrong word" form and a "propose a text" form on GitHub; a checklist on every pull request that changes a text (edition, scan, collation, second copy, licence by territory); a status for each work from candidate to published.
- **Next**: a "report this verse" link on the reading page that opens the form with the passage filled in; a public corrections log.
- **Later**: volunteer collators, with two people agreeing before a correction is published.

### Profiles and social

Atrium's own presence, and later what readers share with each other.

- **Now**: claim the same handle on Bluesky, X, Mastodon, Instagram, Threads, YouTube and GitHub, before launch, with a shared bio. *The maintainer signs up; nothing is created from here.*
- **Next**: a verse card as the standard post (the share-a-verse image); a short screen recording of the interlinear.
- **Later**: reader profiles only if they earn their keep: a public page of a reader's own notes on a book, shared by choice, never by default.

### Cross-posting

One piece of writing, adapted to each place, posted on a schedule.

- **Now**: decide the three posts a week (a verse with its Greek or Hebrew word, a "how to" with a screen recording, what's new).
- **Next**: a script that writes the week's posts from the reading plan and the data, into a queue file for review; a scheduler (Buffer or similar) once the maintainer picks one.
- **Later**: an RSS feed of what's new, which feeds the newsletter and the social queue.

### Email

The one channel Atrium owns outright.

- **Now**: choose a provider (Buttondown, or similar, with no tracking pixels); a signup box on the About page and on each "coming soon" shelf.
- **Next**: a welcome email and a monthly letter of what arrived; "tell me when the councils arrive" per shelf.
- **Later**: a weekly "a word in Greek" letter written from the lexicon.

### Charging

Money in, without ever putting a text behind payment. Options in the back-end design ([#7](https://github.com/estejpg/atrium/pull/7)).

- **Now**: choose a donation service (GitHub Sponsors or Ko-fi; compare current fees). *Maintainer's decision.*
- **Next**: "sponsor a text" on each shelf page, with honest hours and costs; Stripe Checkout for a supporter tier once sync exists, with a customer portal so nobody has to email to cancel.
- **Later**: annual reports of what money paid for.

### SaaS

Paid service around the free reader, for people and institutions.

- **Next**: the supporter tier (sync on every device, print and PDF without limits, early access).
- **Later**: a church and classroom plan (a shared reading plan, a teacher's notes visible to a class); an embeddable verse widget, free with credit and paid without; the API's heavy-use tier; an offline licence for seminaries and mission schools. Only for data whose licences allow it. The BSB and the Greek and Hebrew texts are recorded as public domain; STEPBible's lexicons and tagged texts, the Clear Bible alignments and the Open Scriptures markup and tagging are CC BY 4.0, and the OpenBible.info cross-references are CC BY (version not recorded). Every paid product must carry their credits. Parsing that upstream marks non-commercial or share-alike is not used, and any share-alike text added later brings its own conditions.

### Marketing and launch

- **Now**: meet the alpha criteria; a private round with ten to twenty readers.
- **Next**: public alpha on the project's own page, then Hacker News and the language communities, one at a time and inside each one's rules; ask the data projects to list Atrium.
- **Later**: Product Hunt once sharing and offline work; a talk or paper for a digital humanities audience on the collation method.

### Legal

Drafts proposed in [#6](https://github.com/estejpg/atrium/pull/6). None of it is legal advice; have a lawyer read the terms before charging money.

- **Now**: a licence for the code (options in [#6](https://github.com/estejpg/atrium/pull/6)); a privacy note that says what the site actually does (no cookies, no tracking, marks in the browser); terms of use; an accessibility statement; credits that meet each source's licence (already on the Sources page).
- **Next**: a trademark search for the chosen name; rights checked by territory before any text is offered outside the United States; a refund policy and the processor's terms before the first payment.
- **Later**: a nonprofit or fiscal host (Open Collective or similar) if donations grow, so gifts can be tax-deductible.

### Measurement

Without it, nobody knows whether outreach works.

- **Now**: decide between privacy-respecting visitor counts (GoatCounter or Plausible, no cookies) and none. *Maintainer's decision.*
- **Next**: one number per week on the roadmap: readers who came back.

## Other work that is easy to forget

- A contributor guide and code of conduct, once there is a licence.
- Who owns the Vercel project and the domain, written down, with a second person able to reach them.
- Rights by territory: the Didache excerpt is stated as US public domain only.
- Backups of anything a server will hold, from the day it holds anything.

## Decisions waiting on the maintainer

| Decision | Why it matters | Suggested |
| --- | --- | --- |
| Merge `integration/atrium-reader` into `main`? | Everything builds on one line | Review, then merge |
| Licence for the code | Nobody may reuse or contribute without one | MIT or Apache-2.0 |
| Name and domain for the public alpha | Printed on everything after launch | Check "Atrium" first |
| When to go public | Removes `noindex` | After the alpha criteria above |
| Donations: which service | Money and a public page in his name | GitHub Sponsors |
| Privacy-respecting visitor counts, or none | Needed to know whether outreach works | GoatCounter or none |
| Handles to claim on social sites | Names go fast; sign-ups are his | Claim before launch |
| Email provider | A public signup in his name | Buttondown or similar |
| Back-end host for sync | Cost and lock-in | See the back-end design |

## What these statements rest on

Checked on 27 December 2026 against the repository's own records. Figures are from the latest data build (`docs/verification.json`, written by `pipeline/verify.py` on every data build, which the Check run repeats on the review line).

### Verification scope

| Statement | Evidence | Scope and limits |
| --- | --- | --- |
| English matches the publisher's text | `pipeline/verify.py`: 31,102 of 31,102 verse references identical to the BSB plain-text release, whitespace aside | 31,102 counts reference slots. 31,086 have English; 16 New Testament verses are blank in the BSB and blank here. Both files come from the same publisher, so this checks Atrium's assembly of the text, not the translation itself |
| Pages show that text | `tests/pages.py`: 31,102 of 31,102, recorded in [the plan](PLAN.md) on 21 December 2026 | Compares each built page with Atrium's own text files. Run by hand after a build; not part of `npm test` or the Check run yet |
| Greek compared | 136,612 of 138,299 words (98.78%) match Nestle 1904 in letters; the build needs 98.5% | Accents and punctuation set aside. The Greek in the BSB tables differs from Nestle 1904 in places; where the wording differs, a note stands under the verse (714 verses) |
| Hebrew and Aramaic compared | 305,394 of 305,508 words (99.963%) match the Open Scriptures Leningrad Codex in letters; 99.547% with vowel points | Nehemiah 7:68 has no Hebrew in the edition |
| Study layers | Lexicon entry, transliteration and parsing for 437,293 of 437,587 numbered words (99.933%); 6,038 original words have no Strong's number in the source; 2,503 have no stated rendering | Recorded gaps, not errors found |
| Collated against a printed page | Didache I.1 only: read by eye against page 309 of the 1912 printing on 21 December 2026 (`data/sources.json`, [sources](SOURCES.md)) | Scripture is checked against digital files, not printed pages. Every other text is planned |

### What is shipped and what is planned

- **Shipped**: the 66 books of the BSB with the Greek and Hebrew beneath; Didache I.1 in Lake's 1912 English.
- **Catalog notices only**: the Catechism of the Catholic Church and Vatican II, under Holy See copyright, with no text.
- **Planned**: everything else on the shelves, including the deuterocanon, the creeds, councils and confessions, and the Fathers.

### Rights by source and territory

As recorded in `data/sources.json` from the publishers' own statements, 20–25 December 2026. Those pages were not reopened for this check.

| Source | Used for | Rights as recorded | Territory and open questions |
| --- | --- | --- | --- |
| Berean Standard Bible | English text, notes, Greek and Hebrew tables | Public domain, dedicated on 30 April 2023 | The dedication names no territory; whether it holds where public-domain dedications are not recognised has not been checked |
| Westminster Leningrad Codex (via the BSB tables and Open Scriptures) | Hebrew and Aramaic | Text public domain; Open Scriptures tagging CC BY 4.0 | Credit needed for the tagging |
| Nestle 1904 (biblicalhumanities.org) | Checking the Greek, notes where it differs | CC0 | CC0 has a worldwide fallback licence |
| STEPBible lexicons and tagged texts | Glosses, Greek definitions, word senses | CC BY 4.0, credit "STEP Bible" with a link | Hebrew definitions left out (permission needed); parsing columns left out (upstream non-commercial or share-alike) |
| Strong's and BDB (Open Scriptures XML) | Hebrew definitions and senses | Text public domain; markup CC BY 4.0 | Credit needed for the markup |
| Clear Bible alignments | English for words the tables leave to a neighbour | CC BY 4.0 | Credit needed |
| OpenBible.info cross-references | Cross-references | CC BY | Licence version not recorded in the ledger |
| Didache I.1, Kirsopp Lake (1912), via Wikisource | Reading text | US public domain | Stated for the United States only; other territories not checked |
