# Back-end, charging and the paid tier: design

*Proposal for review. Nothing here is built, and no account or service has been created.*

## Principles

1. **Reading never needs a server.** Every page stays a finished static file, so Atrium keeps working if every service below is down, and costs almost nothing to serve.
2. **A server only for what one device can't do alone**: an account, sync between devices, payment, and an inbox for reports.
3. **Nothing about reading is sent.** Sync carries the reader's own marks; it never records what was opened or searched.
4. **Anyone can leave.** Export works with or without an account, in the format that exists today (`atrium-marks`, version 1).

## What the server does

| Need | When | How |
| --- | --- | --- |
| Accounts | With sync | Sign-in by an emailed link; no passwords |
| Sync of marks | First paid feature | Push and pull changes; newest edit wins |
| Entitlements | With payment | A row per account saying what it has paid for, set only by the payment processor's webhook |
| Report inbox | Next | A form on the site files a GitHub issue, without the reader needing a GitHub account |
| API keys | Later, heavy-use tier | Keys and counts only; the data itself stays static files |

## Where it runs: options

| Option | For | Against |
| --- | --- | --- |
| **Supabase** (Postgres, email-link sign-in, row-level security, edge functions) | Sign-in, database and functions in one; rules on each row keep one reader's notes from another | Free projects are paused after a stretch without activity (about a week under the free plan's terms at the time of writing; check them before choosing), so a live sync service needs a paid plan or regular activity |
| Cloudflare Workers with D1 | Fast, cheap at small scale, no pausing | Sign-in must be built or added; a second platform beside Vercel |
| Vercel functions with a hosted Postgres (Neon) | Same host as the site | Sign-in must be added; functions have cold starts |

**Suggested: Supabase on a paid plan once sync is offered to supporters**, built and tested first on a free project. Compare current prices before choosing. *Maintainer's decision.*

## Sync

Each mark already carries an `id`, `made` and `edited` time, and the import merge already keeps the newer edit. Sync uses the same rule.

**One change is needed on the device first:** a removal today deletes the mark outright, so another device can't learn that it was removed and would bring it back. Removals must leave a tombstone (`deleted: <time>`) that is kept until it has synced, and the export format moves to version 2 with tombstones (version 1 files still import). This can be built and tested now, with no server.

The exchange:

1. The device keeps `cursor`, the server time of its last sync.
2. **Push**: it sends every mark edited since its last push. The server keeps, for each `id`, whichever copy has the later `edited`, and stamps `server_seen`.
3. **Pull**: it asks for every mark with `server_seen` after `cursor`, applies the same rule locally, and stores the new cursor.
4. It syncs when the page opens, after an edit (debounced), and when the tab regains focus. Offline edits wait in local storage.

Clocks on devices differ. `edited` is the device's time, so a device with a wrong clock can win a conflict; the server rejects `edited` more than a day in the future. That is enough for one person's notes.

The schema is in [schema.sql](schema.sql).

## Charging

| What | Tool | Why |
| --- | --- | --- |
| Donations | GitHub Sponsors or Ko-fi, linked from the About page | No server, no code; the maintainer sets it up in the project's own account |
| Sponsor a text | A Stripe Payment Link per collection, or the donation service's goals | No server |
| Supporter tier | Stripe Checkout for the subscription, the Stripe customer portal to change or cancel, a webhook that writes `entitlements` | Atrium never sees a card; readers can cancel without writing in |

The webhook is a Supabase edge function that checks Stripe's signature, then sets `entitlements.supporter_until` for the account. The site shows sync only where that date is in the future. Prices, taxes (Stripe Tax or a merchant of record such as Paddle or Lemon Squeezy, which handle sales tax and VAT for you) and refund terms are the maintainer's decisions, and the terms of use must cover them first.

## The paid tier and later plans

| Plan | Who | What they get | Built on |
| --- | --- | --- | --- |
| Free | Everyone | All texts, search, word study, notes on one device, export | Static site |
| Supporter | Readers | Sync on every device, print and PDF without limits, early access | Accounts, sync, entitlements |
| Classroom or church | Teachers, pastors | A shared reading plan; the leader's notes visible to the group | Groups table, shared marks |
| API heavy use | Developers | Higher limits, a key | Keys and counts; data stays static |
| Offline licence | Seminaries, mission schools | A dated copy to run without the internet | The static build as a bundle |

Every paid product must carry the credits that CC BY sources require: STEPBible, the Clear Bible alignments, the Open Scriptures markup and tagging (CC BY 4.0), and OpenBible.info (CC BY, version not recorded). The BSB and the Greek and Hebrew texts are recorded as public domain. Any share-alike text added later brings its own conditions.

## Order of work

1. Tombstones and export version 2, on the device only (no server).
2. A free Supabase project, the schema, sign-in by email link, and sync behind a switch that only the maintainer can turn on.
3. Stripe in test mode, the webhook, and the entitlement check.
4. Terms, privacy note and refund policy updated; the maintainer's approval to go live.
