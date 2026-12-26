# Roadmap

What to do next across the whole project, and in what order. [The plan](PLAN.md) keeps the acceptance criteria for each engineering phase; this page decides priorities across product, texts, technical health, adoption, outreach and money. Drafts for the growth work are in [`growth/`](growth/). Nothing in them has been posted or sent.

Reviewed 26 December 2026. Update it when a priority moves, and at least once a week.

## Where Atrium stands

- **Scripture is complete and checked**: the Berean Standard Bible with Hebrew, Aramaic and Greek under every word, 31,102 verses compared with the published text, an interlinear and reverse interlinear, word study across 13,876 lexicon entries, cross-references, search in three languages, and bookmarks, highlights and notes kept on the reader's device.
- **Beyond Scripture there is one section**: Didache I.1 (Lake, 1912), and two catalog notices (Vatican II, the Catechism) with no text, because both are under Holy See copyright.
- **Two lines of code**: `main` is what deploys to the Vercel preview. `integration/atrium-reader` is `main` plus one large review commit (word pages, collection shelves, the API page, the new type and design system, catalog contracts). Vercel deployments are off for it, and `pipeline/review.py` refuses to build it on Vercel.
- **Not public on purpose**: every page says `noindex`, and `static/llms.txt` calls the build a private review copy.
- **No automatic checks** until [#2](https://github.com/estejpg/atrium/pull/2): the tests need the 137 MB source fetch, so nothing ran them unless someone did by hand.
- **Tested in Chromium only**, at emulated sizes. No real phone, tablet, Safari, Firefox or screen reader yet.
- **No licence for the code** in the repository, so nobody may legally reuse or contribute to it yet.

## Who it is for, and why they would choose it

| Reader | What they need | What Atrium gives that others don't |
| --- | --- | --- |
| Students of Greek and Hebrew (seminary, college, self-taught) | The original under the English, parsing, every use of a word | All of it free, with no account and no install. Free tools exist (STEPBible, Blue Letter Bible); Atrium's difference is a quiet reading page and the library beyond Scripture |
| Pastors and Bible study leaders | Fast lookup, cross-references, notes, a clean page to print or project | A quiet reader that opens on any device |
| Readers of the creeds, councils and Fathers | The texts themselves, in one place, with Scripture beside them | Every text sourced, collated against a printed page and named by edition |
| Developers and other projects | Open, checked Bible data | A ledger of licences and checksums, and later an API |

The promise to keep in every decision: **every word on the page can be traced to a named edition, and reading is free.**

## Priorities at a glance

Ordered by what unblocks the most. Each track below says what it means for Atrium and what is done, now, next and later.

| # | Now (two to four weeks) | Track | Why first |
| --- | --- | --- | --- |
| 1 | Review and merge `integration/atrium-reader` into `main` | Shipping | Every other change builds on one line. *Decision for Esteban* |
| 2 | Automatic checks on every pull request ([#2](https://github.com/estejpg/atrium/pull/2)), then browser tests | Shipping | Nothing ran the tests before |
| 3 | A licence for the code, and the privacy note and terms | Legal | Nobody may reuse or contribute without a licence. *Decision for Esteban* |
| 4 | Report-a-word and propose-a-text forms, and an editorial checklist on every pull request | Editorial workflow | Readers will find errors; each needs a path back to the page scan |
| 5 | Public alpha criteria met (below) | Marketing and launch | The one gate between a private review and real readers |
| 6 | The creeds, the whole Didache, the deuterocanon | Texts (separate thread) | Makes the library more than Scripture |
| 7 | Claim the project's handles; a private first round of readers from Esteban's circle | Profiles and social | Free, and finds what a stranger would leave over. *Needs Esteban* |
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

How a change gets from a branch to readers, safely. *Done*: Vercel builds from a clean checkout; the integration branch cannot deploy by accident. Details in [releasing](RELEASING.md) ([#8](https://github.com/estejpg/atrium/pull/8)).

- **Now**: checks on every pull request ([#2](https://github.com/estejpg/atrium/pull/2)); browser tests and accessibility checks in the same run; a written release checklist and a changelog.
- **Next**: preview deployments for pull requests, with `noindex` kept on them after launch; a performance budget (size and time of the first page and of a chapter) checked in the run; dependency updates proposed automatically.
- **Later**: an offline copy as a downloadable bundle for places with poor connections.

### Back-end

Atrium is a static site with no server, and that should stay true for reading. A server is needed only for what one device cannot do alone. Design in [back-end](backend/ARCHITECTURE.md) ([#7](https://github.com/estejpg/atrium/pull/7)).

- **Now**: agree the design: accounts by email link, sync of marks with the newest edit winning (the export format already carries an id and edit time for each mark), deletions kept as tombstones, and nothing about reading sent to the server.
- **Next**: build sync behind a switch, as the first supporter feature; a contact and correction inbox that files reports as issues.
- **Later**: the public API from the same static files (versioned JSON, no database), with keys only for a paid heavy-use tier.

### Editorial workflow

How a text gets in and how an error gets out, so that "every word can be traced to a named edition" stays true as readers arrive. Details in [editorial](EDITORIAL.md) ([#5](https://github.com/estejpg/atrium/pull/5)).

- **Now**: a "report a wrong word" form and a "propose a text" form on GitHub; a checklist on every pull request that changes a text (edition, scan, collation, second copy, licence by territory); a status for each work from candidate to published.
- **Next**: a "report this verse" link on the reading page that opens the form with the passage filled in; a public corrections log.
- **Later**: volunteer collators, with two people agreeing before a correction is published.

### Profiles and social

Atrium's own presence, and later what readers share with each other. Drafts in [profiles](growth/profiles.md).

- **Now**: claim the same handle on Bluesky, X, Mastodon, Instagram, Threads, YouTube and GitHub, before launch, with a shared bio. *Esteban signs up; nothing is created from here.*
- **Next**: a verse card as the standard post (the share-a-verse image); a short screen recording of the interlinear.
- **Later**: reader profiles only if they earn their keep: a public page of a reader's own notes on a book, shared by choice, never by default.

### Cross-posting

One piece of writing, adapted to each place, posted on a schedule. Plan in [cross-posting](growth/cross-posting.md).

- **Now**: decide the three posts a week (a verse with its Greek or Hebrew word, a "how to" with a screen recording, what's new).
- **Next**: a script that writes the week's posts from the reading plan and the data, into a queue file for review; a scheduler (Buffer or similar) once Esteban picks one.
- **Later**: an RSS feed of what's new, which feeds the newsletter and the social queue.

### Email

The one channel Atrium owns outright. Drafts in [email](growth/email.md).

- **Now**: choose a provider (Buttondown, or similar, with no tracking pixels); a signup box on the About page and on each "coming soon" shelf.
- **Next**: a welcome email and a monthly letter of what arrived; "tell me when the councils arrive" per shelf.
- **Later**: a weekly "a word in Greek" letter written from the lexicon.

### Charging

Money in, without ever putting a text behind payment. Wording in [supporters](growth/supporters.md); options in [back-end](backend/ARCHITECTURE.md#charging).

- **Now**: choose a donation service (GitHub Sponsors or Ko-fi; compare current fees). *Decision for Esteban.*
- **Next**: "sponsor a text" on each shelf page, with honest hours and costs; Stripe Checkout for a supporter tier once sync exists, with a customer portal so nobody has to email to cancel.
- **Later**: annual reports of what money paid for.

### SaaS

Paid service around the free reader, for people and institutions.

- **Next**: the supporter tier (sync on every device, print and PDF without limits, early access).
- **Later**: a church and classroom plan (a shared reading plan, a teacher's notes visible to a class); an embeddable verse widget, free with credit and paid without; the API's heavy-use tier; an offline licence for seminaries and mission schools. Only for data whose licences allow it: the BSB is public domain; STEPBible and OpenBible are CC BY and need credit in every paid product.

### Marketing and launch

Drafts in [`growth/`](growth/): the [launch post](growth/launch-post.md), [communities](growth/communities.md), [outreach](growth/outreach.md) and a [launch plan](growth/launch-plan.md).

- **Now**: meet the alpha criteria; a private round with ten to twenty readers.
- **Next**: public alpha on the project's own page, then Hacker News and the language communities, one at a time and inside each one's rules; ask the data projects to list Atrium.
- **Later**: Product Hunt once sharing and offline work; a talk or paper for a digital humanities audience on the collation method.

### Legal

Drafts in [`legal/`](legal/) ([#6](https://github.com/estejpg/atrium/pull/6)). None of it is legal advice; have a lawyer read the terms before charging money.

- **Now**: a licence for the code ([options](legal/LICENCE-OPTIONS.md)); a privacy note that says what the site actually does (no cookies, no tracking, marks in the browser); terms of use; an accessibility statement; credits that meet each source's licence (already on the Sources page).
- **Next**: a trademark search for the chosen name; rights checked by territory before any text is offered outside the United States; a refund policy and the processor's terms before the first payment.
- **Later**: a nonprofit or fiscal host (Open Collective or similar) if donations grow, so gifts can be tax-deductible.

### Measurement

Without it, nobody knows whether outreach works.

- **Now**: decide between privacy-respecting visitor counts (GoatCounter or Plausible, no cookies) and none. *Decision for Esteban.*
- **Next**: one number per week on the roadmap: readers who came back.

## Other work that is easy to forget

- A contributor guide and code of conduct, once there is a licence.
- Who owns the Vercel project and the domain, written down, with a second person able to reach them.
- Rights by territory: the Didache excerpt is stated as US public domain only.
- Backups of anything a server will hold, from the day it holds anything.

## Decisions waiting on Esteban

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
