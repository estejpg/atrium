/* One round of sync: push what changed here, then pull what the server saw since last time.
   It does not touch the marks itself: it returns what came in, and the marks store merges
   that with whatever the reader has done meanwhile, by the same newest-edit rule as always.

   What to push is worked out by comparing each mark with `known`, the edit time of the copy
   the server is known to hold. So a mark brought in from a file with an old time is still
   sent, and nothing depends on the device's clock beyond the newest-edit rule itself.
   A copy the server refuses for a clock too far ahead is not counted as held, so it is sent
   again every round: it goes through once the clocks agree, or once the reader re-stamps it. */
import type { SyncBackend, WireMark } from './types.ts';
import { fromWire, toWire } from './wire.ts';

/** `account` is whose server copies `known` describes; `v` is this shape's version. */
export type SyncState = { v: 2; account: string | null; cursor: string | null; known: Record<string, number> };
export const fresh = (account: string | null = null): SyncState => ({ v: 2, account, cursor: null, known: {} });

/** The saved state, if it was saved by this version for this account; otherwise start again from
 *  nothing, so the next sync sends every mark and pulls the whole account. That covers signing in
 *  to another account, an account deleted and made again, and a state saved before refused marks
 *  were tracked (which may count a refused mark as held). Sending again is safe: the server keeps
 *  the newer copy of each. */
export function stateFor(saved: unknown, account: string | null): SyncState {
	const s = saved as Partial<SyncState> | null;
	return s && s.v === 2 && s.account === account && typeof s.known === 'object' && s.known ? (s as SyncState) : fresh(account);
}

type Flat = { id: string; kind: WireMark['kind']; made: number; edited: number } & Record<string, unknown>;

/** The marks and tombstones the server does not yet hold as they are here. */
export const outgoing = (local: { live: Flat[]; gone: Flat[] }, known: SyncState['known']) =>
	[...local.live, ...local.gone].filter((m) => known[m.id] !== m.edited);

export async function syncOnce(backend: SyncBackend, local: { live: Flat[]; gone: Flat[] }, state: SyncState) {
	const out = outgoing(local, state.known).map((m) => toWire(m));
	const answer = out.length ? (await backend.push(out)).refused : [];
	const refused = new Set(answer ?? []);
	const known = { ...state.known };
	// only a server that says what it refused is believed about the rest; otherwise the pull decides
	if (answer) for (const m of out) if (!refused.has(m.id)) known[m.id] = m.edited;
	const rows: WireMark[] = [];
	let cursor = state.cursor;
	// a page at a time, until a pull brings nothing new; the first one looks back a little
	for (let i = 0; i < 100; i++) {
		const page = await backend.pull(cursor, i === 0);
		rows.push(...page.rows);
		// the looked-back first page may end at the old cursor, so only a later page that stays put means the end
		if (!page.rows.length || (i > 0 && page.cursor === cursor)) break;
		cursor = page.cursor;
	}
	// pulled after the push, so these are the copies the server holds now
	for (const r of rows) if (!refused.has(r.id)) known[r.id] = r.edited;
	// forget ids that are neither here nor arriving
	const here = new Set([...local.live, ...local.gone, ...rows].map((m) => m.id));
	for (const id of Object.keys(known)) if (!here.has(id)) delete known[id];
	return { incoming: fromWire(rows), state: { ...state, cursor, known }, sent: out.length - refused.size, got: rows.length, ahead: [...refused] };
}
