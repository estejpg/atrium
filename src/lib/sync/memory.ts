/* A pretend server, kept in memory, that follows the same rules as the real one in
   docs/backend/sync.sql: each person sees only their own rows; for each id the later edit
   wins; an edit more than a day in the future is refused; every stored row gets the next
   number, which is what a pull's cursor counts. `hold` imitates a slow transaction: its rows
   take their numbers when pushed but are seen only after `commit`, as with Postgres. Used by the tests, and by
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
	private held: (() => void)[] = [];
	/** Only for slow transactions: hold the next push until `commit`. */
	hold = false;
	now = () => Date.now();
	push(user: string, rows: WireMark[]) {
		const mine = this.rows.get(user) ?? this.rows.set(user, new Map()).get(user)!;
		const store: (() => void)[] = [], refused: string[] = [];
		for (const r of rows) {
			if (r.edited >= this.now() + DAY) { refused.push(r.id); continue; }
			const had = mine.get(r.id);
			if (had && r.edited <= had.edited) continue;
			const row = { ...structuredClone(r), seen: ++this.seq };
			store.push(() => mine.set(r.id, row));
		}
		if (this.hold) this.held.push(...store); else store.forEach((f) => f());
		return refused;
	}
	/** Only for tests of the old design: what a server that deletes tombstones after `days` would do. */
	pruneTombstones(days: number) {
		for (const mine of this.rows.values()) for (const [id, r] of mine) if (r.deleted !== null && r.deleted < this.now() - days * DAY) mine.delete(id);
	}
	commit() { this.held.splice(0).forEach((f) => f()); }
	/** What deleting an account does: every row of it goes, tombstones included. */
	deleteAccount(user: string) { this.rows.delete(user); }
	pull(user: string, after: number, limit: number) {
		return [...(this.rows.get(user)?.values() ?? [])].filter((r) => r.seen > after).sort((a, z) => a.seen - z.seen).slice(0, limit);
	}
}

export class MemoryBackend implements SyncBackend {
	readonly name = 'memory';
	private who: Account | null = null;
	readonly server: MemoryServer;
	readonly pageSize: number;
	/** How far a rewound pull looks back, in rows. */
	readonly rewind: number;
	constructor(server = new MemoryServer(), pageSize = 500, rewind = 50) { this.server = server; this.pageSize = pageSize; this.rewind = rewind; }
	async sendLink(email: string) {
		if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new SyncError('That does not look like an email address.', 'refused');
		this.who = { id: MemoryBackend.idFor(email), email };
	}
	/** A pretend account id from an email, safe in an address like a real one (reader@example.com: reader-example-com). */
	static idFor(email: string) { return email.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
	async takeLink() { return false; }
	async account() { return this.who; }
	async signOut() { this.who = null; }
	private user() { if (!this.who) throw new SyncError('Not signed in.', 'signed-out'); return this.who.id; }
	async push(rows: WireMark[]) { return { refused: this.server.push(this.user(), rows) }; }
	async pull(cursor: string | null, rewind = false) {
		const from = cursor ? Math.max(0, +cursor - (rewind ? this.rewind : 0)) : 0;
		const got = this.server.pull(this.user(), from, this.pageSize);
		return { rows: got.map(({ seen: _s, ...r }) => r), cursor: got.length ? String(got.at(-1)!.seen) : cursor };
	}
	async entitlement() { return { supporterUntil: this.server.supporters.get(this.user()) ?? null }; }
}
