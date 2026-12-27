# Accounts and sync: what is built

*Built and tested, switched off. No hosted project exists; nothing here is live.*

This is step 2 of the order of work in the back-end design (`docs/backend/ARCHITECTURE.md`, pull request #7). Step 1, tombstones, is pull request #11, which this builds on.

## The switch

Sync is off unless the site is built with `VITE_ATRIUM_SYNC` set. Off, the account box is not on the notes page, and the sync code is not even downloaded (it is a separate chunk loaded only when the switch is on). Only whoever builds and deploys the site can turn it on.

| `VITE_ATRIUM_SYNC` | What happens |
| --- | --- |
| unset (default) | No accounts, no sync. Marks stay on the device, as today. |
| `memory` | A pretend server inside the page: try sign-in and sync screens with no server. Nothing leaves the browser; reloading forgets the account. |
| `supabase` | The real service. Also needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the project's public key, never the service key). Without both it stays off. |

To try it locally: `VITE_ATRIUM_SYNC=memory npm run dev`, open `/notes`, and enter any email address.

## How it is built

| File | Does |
| --- | --- |
| `src/lib/flags.ts` | Reads the switch at build time. |
| `src/lib/sync/types.ts` | `SyncBackend`: what any host must do (send a sign-in link, finish it, say who is signed in, sign out, push, pull). The page talks only to this. |
| `src/lib/sync/wire.ts` | Device marks (flat) to server rows (`target` column) and back. |
| `src/lib/sync/engine.ts` | One round: push what the server doesn't hold as it is here, then pull what it saw since the cursor, a page at a time. Returns what came in; it never touches marks itself. |
| `src/lib/sync/memory.ts` | The pretend server, following the same rules as the SQL. Used by the tests and by `memory` mode. |
| `src/lib/sync/supabase.ts` | Supabase over plain HTTP (sign-in and rows), so no new package is needed. |
| `src/lib/sync/sync.svelte.ts` | In the page: starts after marks load, syncs when the page opens, two seconds after an edit, when the tab comes back into view and when the connection returns. |
| `src/lib/ui/SyncPanel.svelte` | The account box on the notes page. |
| `docs/backend/sync.sql` | Table, row-level security, `push_marks` and tombstone clean-up for Supabase. |
| `tests/sync.test.ts` | Two or three devices against the pretend server (copy, removal, conflicts, same-millisecond ties, a slow transaction, offline edits, clock limit, separation of readers) and the Supabase adapter against a fake server. |
| `tests/sync-on.js`, `tests/switched-on.cjs` | In a browser, in a build with `VITE_ATRIUM_SYNC=memory` (the `switched-on` CI job): sign-in, sync, a second device's highlight and note arriving, highlights tidied, a removal sent without its words, another reader's marks kept out, sign-out keeping the marks, and no request leaving the test server. |

What comes back from a server is checked mark by mark exactly as an imported file is, so a bad or hostile server can't put anything into the page that a file couldn't.

### Rules

- **Newest edit wins**, for each mark id, and a removal is an edit. The same rule runs on the device (`marks-core.ts`) and on the server (`push_marks`).
- **Ties:** two copies edited in the same millisecond. The server keeps the first one it receives and refuses the later one; a device takes the server's copy on a tie when it pulls. So every device ends with the same copy, and none keeps pushing its own.
- **What to push** is every mark or tombstone whose edit time differs from the copy the server is known to hold, so a mark brought in from a file with an old time is still sent.
- **The cursor** is the time and id of the last row pulled. Rows are stored with `clock_timestamp()`, and paging is by both, so a large batch isn't split wrongly.
- **Looking back:** a row saved by a transaction that finished late can carry an earlier time than rows already pulled. So the first page of each sync starts 30 seconds before the cursor (on the pretend server, 50 rows). Rows read twice change nothing. This is not a guarantee. It holds only while every `push_marks` call commits within 30 seconds of stamping its rows. Supabase stops a signed-in reader's statement after 8 seconds by default, which keeps a save well inside that, but a raised statement limit, the database clock stepping backwards, or pulls served by a replica that lags could still let a row be missed. None of this has been tried against a real database. The exact alternative, not built, is a pull function that hands out the oldest still-running transaction (`pg_snapshot_xmin(pg_current_snapshot())`) as the cursor, so nothing can be missed however long a save takes.

## Rolling out a change to push_marks

- **Order:** change the database first, then the site. Pages already open keep the old client until they reload (Atrium has no service worker), and an old client ignores the new answer, so nothing breaks; it just keeps the old behaviour for a refused mark. Once it reloads, its saved state is from the older version, so it sends everything once and anything stuck goes through.
- **A new site against the old database** still works: it can't name refused marks, so the account box says only that some changes haven't reached the account yet, and it keeps sending them.
- **The change itself** drops and recreates `push_marks` (its answer changes type). Run it in one transaction so no call lands between the two.
- **What counts as held:** a mark is counted as on the server once the server says it stored it (`push_marks` names only what it refused) or once a pull brings it back. A server that can't say (the older `push_marks`, which answers with a bare count) is believed only through the pull, so nothing is counted as held that wasn't.
- **Whose state:** the sync state names the account it describes. Signing in to another account, an account deleted and made again, or a state saved by an older version starts again from nothing: the next sync sends every mark and pulls the whole account. That is always safe, because the server keeps the newer copy of each.
- **Clocks:** the server refuses an edit stamped more than a day ahead of its own clock and says which. The device keeps sending those marks every sync, so they go through by themselves once the clocks agree, and the account box says how many are waiting, that the device's date or time is probably wrong, and offers **Send as edited now** once it's right. That choice replaces any newer change to those marks from other devices, so it is the reader's.
- **Tombstones** are kept on the server for as long as the account exists. On a device they are let go after 180 days, but with sync switched on only once the server has received them (while signed out, none are let go), so a removal made offline is never forgotten unsent. The reason is in the tests: with a 400-day server limit, a device back after 401 days kept the removed mark, and editing it, or signing out and back in, brought it back on every device.
  - **The cost:** one small row per removal. It holds no colour or words, but it does say which passage was marked and when it was marked and removed, kept until the account is deleted. The privacy note must say so.
  - **What it guarantees:** an older copy of a removed mark, on any device and after any time offline, can't bring it back. These still can: an edit stamped after the removal (the newest edit wins, and a device clock up to a day fast counts as later); bringing marks back from an exported file, which is what that is for; a device still running a version from before this change, whose 180-day limit drops unsent removals; and a database restored from a backup older than the removal.
- **Deleting an account** (not built yet) deletes every row of it, tombstones included. The device keeps its own marks and the tombstones it still holds, and signing in again, to any account, copies both up (see the tests). Whether deleting an account should also clear them from the device, or ask, is a decision.
- **Signing in to another account on the same device** copies this device's marks into it. Whether to ask first is a decision.
- **Highlights** made on two devices that cover the same verse are tidied after a sync the same way painting does: the later one keeps the verse.
- **Sign-out** leaves the marks on the device and the copy in the account.

## Before it goes live

1. Esteban picks the host (Supabase suggested in #7) and creates the project himself.
2. Run `sync.sql`. In Supabase's auth settings: allow only the site's address as a redirect, turn on email links, set the email sender (see the email track in the roadmap), and keep the link lifetime short.
3. Build a preview with `VITE_ATRIUM_SYNC=supabase` and the project's address and public key, and test on two browsers.
4. Update the privacy note (`docs/legal`, pull request #6): an account stores an email address and the reader's marks, nothing about what was read or searched.
5. Decide who gets sync: everyone, or supporters only (the checkout pull request adds the entitlement check).

## Not built yet

- Deleting an account and its rows from the page (needed before launch; a database function plus a button).
- Merging marks made while signed out with an account that already has marks from another device: it works by the same rule, but the screen doesn't say what happened.
