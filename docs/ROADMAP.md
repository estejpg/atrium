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

## Now: the next two to four weeks

Ordered by what unblocks the most.

1. **Settle the line of code.** Review `integration/atrium-reader` and merge it into `main`, or say what has to change first. Every other piece of work builds on one of the two, and pull requests from here target the integration branch. *Decision for Esteban.*
2. **Automatic checks on every pull request** ([#2](https://github.com/estejpg/atrium/pull/2)). Then add the browser tests (`npm run test:browser`) as a second job, with Playwright on the runner.
3. **Choose a licence for the code.** MIT or Apache-2.0 keeps the door open to contributors and to a hosted paid tier; AGPL-3.0 stops anyone running a closed copy. The texts keep their own licences. *Decision for Esteban.*
4. **Define the public alpha**, the one gate between a private review and real readers. Proposed criteria:
   - the integration line merged, checks green, and the phase 2 hand checks done on a real phone, a tablet, Safari, Firefox and VoiceOver;
   - a name and domain chosen ("Atrium" is a common product name; check the domain and a trademark search before printing it anywhere);
   - a short About page, a privacy note (no tracking, notes stay on the device), and a way to report a wrong word;
   - `noindex` removed and `review.py` relaxed only for what has editorial clearance.
5. **Texts that make the library feel real** (owned by the texts thread, listed here for priority): the whole Didache; the Apostles', Nicene, Chalcedonian and Athanasian creeds (short, central, and collatable against Schaff, 1877); the deuterocanon in English (World English Bible) and Latin (Clementine Vulgate), whose files are already fetched.
6. **A warm first audience.** Invite ten to twenty readers from Esteban's own circle (the Anecdode Discord, the Bible study and church group) to try the review copy privately and say what confused them. A private link costs nothing and finds the problems a stranger would leave over. *Needs Esteban to send the invitations.*

## Next: one to three months

**Product**
- Choosing a word from the keyboard in the English page (now only by pointer). The biggest accessibility gap left.
- An initial for chapters that open with a quotation mark.
- Share a verse: a clean link preview for every chapter and verse (title, description, an image card), and a verse as an image.
- Print and PDF of a chapter, without the interface.
- Offline: a saved book opens with no connection (installable as an app on a phone).
- A daily reading plan from an open table (M'Cheyne's 1842 plan is public domain).
- Latin and Septuagint Greek beside the English.

**Texts** (texts thread): the seven ecumenical councils (Percival, 1900); the Reformation confessions in Schaff (Augsburg, Heidelberg, Belgic, Dort, Westminster, Thirty-Nine Articles); Trent (Waterworth, 1848); the *Summa Theologiae* in English (1911–25); Fathers' excerpts on the verse they discuss.

**Technical health**
- Browser tests in the checks; a performance budget for the first page and a chapter (size and time); dependency updates by pull request.
- Search engines, only after the public alpha: titles and descriptions for every chapter, a sitemap, canonical addresses, and structured data for books and chapters.

**Adoption and marketing** (drafts in [`growth/`](growth/))
- Public alpha announcement on the project's own page, then in the communities listed in [communities](growth/communities.md), one at a time and inside each one's rules.
- "Show HN" and similar developer posts lean on what is unusual here: a source ledger with checksums, text collated against page scans, and a static site with no server.
- A changelog page and a short note each month on what arrived, which doubles as the newsletter.

**Outreach and leads** (drafts in [outreach](growth/outreach.md))
- The projects whose data Atrium uses (STEPBible, OpenBible.info, the Berean Bible) list apps built on their work: ask to be listed once public.
- Greek and Hebrew instructors: a free classroom tool, with a link per verse and the interlinear.
- An email list for "tell me when the creeds and councils arrive", once a provider is chosen.

**Money** (drafts in [supporters](growth/supporters.md))
- Donations first: GitHub Sponsors or Ko-fi (compare their current fees first), linked from the About page. *Decision for Esteban; nothing is set up yet.*
- Sponsor a text: a page per collection saying what it costs to collate it (scans, hours), so a reader can fund the councils or the *Summa*. This suits the project better than ads.

## Later

- Accounts and sync across devices, as the first paid **supporter tier**, with reading and notes on one device always free.
- A public API and embeddable verse widget, free for churches and schools, with a paid tier for heavy use. Only for data whose licences allow it (the BSB is public domain; STEPBible and OpenBible are CC BY and need credit).
- Audio where an open recording of the same edition exists.
- The interface in Spanish, with the Reina-Valera 1909 (public domain).
- A way for readers to propose corrections, reviewed against the page scan before anything changes.
- Institutional licensing: an offline copy for seminaries, prisons and mission schools with poor connections.

## Other work that is easy to forget

- A contributor guide and code of conduct, once there is a licence.
- An accessibility statement that says what was and wasn't tested.
- Who owns the Vercel project and the domain, written down, with a second person able to reach them.
- Keep Atrium honest about rights by territory: the Didache excerpt is stated as US public domain only.

## Decisions waiting on Esteban

| Decision | Why it matters | Suggested |
| --- | --- | --- |
| Merge `integration/atrium-reader` into `main`? | Everything builds on one line | Review, then merge |
| Licence for the code | Nobody may reuse or contribute without one | MIT or Apache-2.0 |
| Name and domain for the public alpha | Printed on everything after launch | Check "Atrium" first |
| When to go public | Removes `noindex` | After the alpha criteria above |
| Donations: which service | Money and a public page in his name | GitHub Sponsors |
| Privacy-respecting visitor counts, or none | Needed to know whether outreach works | GoatCounter or none |
