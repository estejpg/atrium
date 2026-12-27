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
- **Looking back:** a row saved by a transaction that finished late can carry an earlier time than rows already pulled. So the first page of each sync starts 30 seconds before the cursor (on the pretend server, 50 rows). Rows read twice change nothing. This holds only while no `push_marks` call takes longer than 30 seconds to commit. Supabase stops a signed-in reader's statement after 8 seconds by default, which keeps it well inside that; raising that limit would weaken it. The exact alternative, not built, is a pull function that hands out the oldest still-running transaction (`pg_snapshot_xmin(pg_current_snapshot())`) as the cursor, so nothing can be missed however long a save takes.
- **Clocks:** the server refuses an edit stamped more than a day ahead of its own clock and says which. The device keeps sending those marks every sync, so they go through by themselves once the clocks agree, and the account box says how many are waiting, that the device's date or time is probably wrong, and offers **Send as edited now** once it's right. That choice replaces any newer change to those marks from other devices, so it is the reader's.
- **Tombstones** are kept on the server for as long as the account exists: they hold no colour or words. On a device they are let go after 180 days, but with sync switched on only once the server has received them, so a removal made offline is never forgotten unsent. The cost is a small row per removal on the server; the reason is in the tests: with a 400-day server limit, a device back after 401 days kept the removed mark, and editing it, or signing out and back in, brought it back on every device.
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
