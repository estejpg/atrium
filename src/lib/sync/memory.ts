/* A pretend server, kept in memory, that follows the same rules as the real one in
   docs/backend/sync.sql: each person sees only their own rows; for each id the later edit
   wins; an edit more than a day in the future is refused; every stored row gets the next
   number, which is what a pull's cursor counts. Used by the tests, and by
   VITE_ATRIUM_SYNC=memory to try the screens without a server. */
import type { Account, SyncBackend, WireMark } from './types.ts';
import { SyncError } from './types.ts';

const DAY = 24 * 60 * 60 * 1000;
type Row = WireMark & { seen: number };

export class MemoryServer {
	private rows = new Map<string, Map<string, Row>>();
	/** What the payment webhook would write: user id to supporter-until. */
	readonly supporters = new Map<string, string>();
	private seq = 0;
	now = () => Date.now();
	push(user: string, rows: WireMark[]) {
		const mine = this.rows.get(user) ?? this.rows.set(user, new Map()).get(user)!;
		for (const r of rows) {
			if (r.edited >= this.now() + DAY) continue;
			const had = mine.get(r.id);
			if (had && r.edited <= had.edited) continue;
			mine.set(r.id, { ...structuredClone(r), seen: ++this.seq });
		}
	}
	pull(user: string, after: number, limit: number) {
		const mine = [...(this.rows.get(user)?.values() ?? [])].filter((r) => r.seen > after).sort((a, z) => a.seen - z.seen).slice(0, limit);
		return mine;
	}
}

export class MemoryBackend implements SyncBackend {
	readonly name = 'memory';
	private who: Account | null = null;
	readonly server: MemoryServer;
	readonly pageSize: number;
	constructor(server = new MemoryServer(), pageSize = 500) { this.server = server; this.pageSize = pageSize; }
	async sendLink(email: string) {
		if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new SyncError('That does not look like an email address.', 'refused');
		this.who = { id: email.toLowerCase(), email };
	}
	async takeLink() { return false; }
	async account() { return this.who; }
	async signOut() { this.who = null; }
	private user() { if (!this.who) throw new SyncError('Not signed in.', 'signed-out'); return this.who.id; }
	async push(rows: WireMark[]) { this.server.push(this.user(), rows); }
	async pull(cursor: string | null) {
		const got = this.server.pull(this.user(), cursor ? +cursor : 0, this.pageSize);
		return { rows: got.map(({ seen: _s, ...r }) => r), cursor: got.length ? String(got.at(-1)!.seen) : cursor };
	}
	async entitlement() { return { supporterUntil: this.server.supporters.get(this.user()) ?? null }; }
}
