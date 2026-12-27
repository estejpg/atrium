import assert from 'node:assert/strict';
/* Accounts and sync, against the pretend server and against a mocked Supabase. Needs nothing built
   and no network. Run with:  node --test tests/sync.test.ts   (or npm test) */
import { describe, it } from 'node:test';
import { merge, prune, restamp, tombstone, type Removed, type Stamped } from '../src/lib/marks-core.ts';
import { syncOnce, fresh, outgoing, stateFor, type SyncState } from '../src/lib/sync/engine.ts';
import { MemoryBackend, MemoryServer } from '../src/lib/sync/memory.ts';
import { SupabaseBackend, type KV } from '../src/lib/sync/supabase.ts';
import { fromWire, toWire } from '../src/lib/sync/wire.ts';
import { syncMode } from '../src/lib/flags.ts';

type M = Stamped & Record<string, unknown>;
const note = (id: string, edited: number, text = 'words'): M => ({ id, kind: 'note', slug: 'john', c: 3, vs: [16], note: text, made: 1, edited });
const lib = (id: string, edited: number): M => ({ id, kind: 'highlight', work: 'didache', page: 'i', at: 'p1', name: 'Didache 1.1', hue: 'gold', made: 1, edited });

/** A device: its marks, its sync state, its connection. Merging what comes in works as the marks store does. */
class Device {
	live: M[] = []; gone: Removed[] = []; state: SyncState = fresh(); backend: MemoryBackend;
	constructor(server: MemoryServer) { this.backend = new MemoryBackend(server, 3); }
	async sync() {
		const r = await syncOnce(this.backend, { live: this.live, gone: this.gone }, this.state);
		const m = merge<M>({ live: this.live, gone: this.gone }, { live: r.incoming.live as M[], gone: r.incoming.gone as Removed[] }, { ties: 'incoming' });
		this.live = m.live; this.gone = m.gone; this.state = r.state;
		return r;
	}
	remove(id: string, at: number) { const m = this.live.find((x) => x.id === id)!; this.live = this.live.filter((x) => x !== m); this.gone.push(tombstone(m, at)); }
	notes() { return this.live.map((m) => `${m.id}:${m.note ?? m.hue}`).sort(); }
}
const two = async () => { const s = new MemoryServer(); const a = new Device(s), b = new Device(s); await a.backend.sendLink('reader@example.com'); await b.backend.sendLink('reader@example.com'); return { s, a, b }; };

/** The older push_marks: stores the same way, but answers with a bare count, so nothing is named as refused. */
class OldSqlBackend extends MemoryBackend { async push(rows: Parameters<MemoryBackend['push']>[0]) { await super.push(rows); return { refused: null }; } }

describe('mixed versions and accounts', () => {
	const NOW = 1_900_000_000_000, DAY = 86_400_000;
	it('a new device against the older push_marks still retries a refused mark, and nothing else loops', async () => {
		const s = new MemoryServer(); s.now = () => NOW;
		const a = new Device(s), b = new Device(s);
		a.backend = new OldSqlBackend(s, 3);
		await a.backend.sendLink('reader@example.com'); await b.backend.sendLink('reader@example.com');
		a.live.push(note('ok', NOW), note('ahead', NOW + 2 * DAY));
		const r1 = await a.sync();
		assert.deepEqual(r1.ahead, [], 'the older server can’t name it');
		assert.deepEqual(outgoing(a, a.state.known).map((m) => m.id), ['ahead'], 'but the stored one came back in the pull, and the refused one did not');
		s.now = () => NOW + 1.5 * DAY;
		await a.sync(); await b.sync();
		assert.deepEqual(b.notes(), ['ahead:words', 'ok:words']);
		assert.deepEqual(outgoing(a, a.state.known), []);
	});
	it('a state saved before this change, or for another account, starts again from nothing', () => {
		const older = { cursor: 'c', known: { ahead: 5 } };
		assert.deepEqual(stateFor(older, 'u1'), fresh('u1'));
		assert.deepEqual(stateFor({ ...fresh('u1'), cursor: 'c' }, 'u2'), fresh('u2'));
		const mine = { ...fresh('u1'), cursor: 'c', known: { x: 1 } };
		assert.equal(stateFor(mine, 'u1'), mine);
		assert.deepEqual(stateFor(null, null), fresh(null));
	});
	it('a refused mark that an older version counted as held is sent once the new version starts', async () => {
		const s = new MemoryServer(); s.now = () => NOW;
		const a = new Device(s), b = new Device(s);
		for (const d of [a, b]) await d.backend.sendLink('reader@example.com');
		a.live.push(note('ahead', NOW + 2 * DAY));
		a.state = { cursor: null, known: { ahead: NOW + 2 * DAY } } as unknown as SyncState; // what the old version saved
		s.now = () => NOW + 1.5 * DAY;
		a.state = stateFor(a.state, MemoryBackend.idFor('reader@example.com'));
		await a.sync(); await b.sync();
		assert.deepEqual(b.notes(), ['ahead:words']);
	});
	it('signed out, a removal is kept, and sent on signing in again however much later', async () => {
		const s = new MemoryServer(); let now = NOW; s.now = () => now;
		const a = new Device(s), b = new Device(s);
		for (const d of [a, b]) await d.backend.sendLink('reader@example.com');
		a.live.push(note('X', now)); await a.sync(); await b.sync();
		await a.backend.signOut(); a.state = stateFor(a.state, null);
		a.remove('X', now + DAY);
		now += 300 * DAY;
		const known = a.state.known; // signed out: the state is fresh, so every tombstone is held
		a.gone = prune(a.gone, now, undefined, (g) => known[g.id] !== g.edited);
		assert.equal(a.gone.length, 1);
		await a.backend.sendLink('reader@example.com'); a.state = stateFor(a.state, MemoryBackend.idFor('reader@example.com'));
		await a.sync(); await b.sync();
		assert.deepEqual(b.notes(), []);
	});
	it('signing in to another account copies this device’s marks into it (a decision to make)', async () => {
		const s = new MemoryServer(), a = new Device(s);
		await a.backend.sendLink('first@example.com'); a.state = stateFor(a.state, MemoryBackend.idFor('first@example.com'));
		a.live.push(note('mine', 10)); await a.sync();
		await a.backend.signOut(); await a.backend.sendLink('second@example.com'); a.state = stateFor(a.state, MemoryBackend.idFor('second@example.com'));
		await a.sync();
		assert.deepEqual(s.pull(MemoryBackend.idFor('second@example.com'), 0, 9).map((r) => r.id), ['mine']);
	});
	it('an account deleted and made again: the stale state would have left marks unsent; now they are sent', async () => {
		const s = new MemoryServer(), a = new Device(s);
		await a.backend.sendLink('reader@example.com'); a.state = stateFor(a.state, MemoryBackend.idFor('reader@example.com'));
		a.live.push(note('kept', 10)); a.gone.push(tombstone(note('removed', 5), 20)); await a.sync();
		s.deleteAccount(MemoryBackend.idFor('reader@example.com'));
		// a real host gives the new account a new id; the pretend one keys on the address, so use another
		await a.backend.sendLink('again@example.com');
		const stale = { ...a.state, account: MemoryBackend.idFor('again@example.com') };
		assert.deepEqual(outgoing(a, stale.known), [], 'with the old state nothing would be sent');
		a.state = stateFor(a.state, MemoryBackend.idFor('again@example.com'));
		await a.sync();
		const rows = s.pull(MemoryBackend.idFor('again@example.com'), 0, 9).map((r) => r.id + (r.deleted ? '†' : '')).sort();
		// the live mark is back, and so is the tombstone the device still held (a decision to make)
		assert.deepEqual(rows, ['kept', 'removed†']);
	});
});

describe('wire', () => {
	it('round-trips Scripture and library marks, and tombstones without words', () => {
		const rows = [toWire(note('a', 5)), toWire(lib('b', 6)), toWire(tombstone(note('c', 5), 9))];
		assert.deepEqual(rows[0], { id: 'a', kind: 'note', target: { slug: 'john', c: 3, vs: [16] }, hue: null, note: 'words', made: 1, edited: 5, deleted: null });
		assert.equal(rows[2].note, null);
		assert.equal(rows[2].deleted, 9);
		const back = fromWire(rows);
		assert.deepEqual(back.live, [note('a', 5), lib('b', 6)]);
		assert.deepEqual(back.gone, [{ slug: 'john', c: 3, vs: [16], id: 'c', kind: 'note', made: 1, edited: 9, deleted: 9 }]);
	});
	it('takes only the place’s own keys from a target', () => {
		const back = fromWire([{ id: 'a', kind: 'bookmark', target: { slug: 'john', c: 1, vs: [1], id: 'other', edited: 9e15 }, hue: null, note: null, made: 1, edited: 2, deleted: null }, null, { id: 'x' }]);
		assert.equal(back.live.length, 1);
		assert.equal(back.live[0].id, 'a');
		assert.equal(back.live[0].edited, 2);
	});
});

describe('sync between two devices', () => {
	it('copies a mark from one device to the other', async () => {
		const { a, b } = await two();
		a.live.push(note('n1', 10));
		assert.equal((await a.sync()).sent, 1);
		await b.sync();
		assert.deepEqual(b.notes(), ['n1:words']);
	});
	it('a removal on one device reaches the other and is not undone by it', async () => {
		const { a, b } = await two();
		a.live.push(note('n1', 10), note('n2', 10)); await a.sync(); await b.sync();
		b.remove('n1', 20); await b.sync();
		await a.sync();
		assert.deepEqual(a.notes(), ['n2:words']);
		// and a's next round does not push the old copy back
		await a.sync(); await b.sync();
		assert.deepEqual(b.notes(), ['n2:words']);
	});
	it('the newer edit wins whichever device syncs first', async () => {
		const { a, b } = await two();
		a.live.push(note('n1', 10)); await a.sync(); await b.sync();
		a.live = [note('n1', 30, 'from a')];
		b.live = [note('n1', 20, 'from b')];
		await b.sync(); await a.sync(); await b.sync();
		assert.deepEqual(a.notes(), ['n1:from a']);
		assert.deepEqual(b.notes(), ['n1:from a']);
	});
	it('two edits in the same millisecond end the same on both devices', async () => {
		const { a, b } = await two();
		a.live.push(note('n1', 10)); await a.sync(); await b.sync();
		a.live = [note('n1', 30, 'from a')];
		b.live = [note('n1', 30, 'from b')];
		await a.sync(); await b.sync(); await a.sync(); await b.sync();
		// the server kept the first copy it got, and both devices took it
		assert.deepEqual(a.notes(), ['n1:from a']);
		assert.deepEqual(b.notes(), ['n1:from a']);
		// and neither keeps pushing its own: nothing is left to send
		assert.equal(outgoing(b, b.state.known).length, 0);
	});
	it('a removal and an edit in the same millisecond also end the same', async () => {
		const { a, b } = await two();
		a.live.push(note('n1', 10)); await a.sync(); await b.sync();
		b.remove('n1', 30);
		a.live = [note('n1', 30, 'edited')];
		await b.sync(); await a.sync(); await b.sync();
		assert.deepEqual(a.notes(), b.notes());
		assert.deepEqual(a.notes(), []);
	});
	it('a row saved by a slow transaction is not missed', async () => {
		const { s, a, b } = await two();
		const c = new Device(s); await c.backend.sendLink('reader@example.com');
		a.live.push(note('slow', 10));
		s.hold = true; await a.sync(); s.hold = false;     // a's row has its number but isn't visible yet
		b.live.push(note('quick', 10)); await b.sync();   // b's row is numbered after it and visible at once
		await c.sync();
		assert.deepEqual(c.notes(), ['quick:words']);       // c's cursor is now past a's row
		s.commit();
		await c.sync();
		assert.deepEqual(c.notes(), ['quick:words', 'slow:words']);
	});
	it('without looking back, that row would have been missed', async () => {
		const s = new MemoryServer(), a = new Device(s), b = new Device(s);
		const c = new Device(s); c.backend = new MemoryBackend(s, 3, 0);
		for (const d of [a, b, c]) await d.backend.sendLink('reader@example.com');
		a.live.push(note('slow', 10)); s.hold = true; await a.sync(); s.hold = false;
		b.live.push(note('quick', 10)); await b.sync();
		await c.sync(); s.commit(); await c.sync();
		assert.deepEqual(c.notes(), ['quick:words']);
	});
	it('a mark stamped by a clock running ahead is refused, kept, and sent again until it goes through', async () => {
		const { s, a, b } = await two();
		const now = 1_900_000_000_000, DAY = 86_400_000;
		s.now = () => now;
		a.live.push(note('ok', now), note('ahead', now + 2 * DAY));
		const r = await a.sync();
		assert.deepEqual(r.ahead, ['ahead']);
		assert.equal(r.sent, 1, 'the good mark in the same batch is stored');
		assert.equal(a.state.known.ahead, undefined, 'the refused one is not counted as held');
		assert.deepEqual(outgoing(a, a.state.known).map((m) => m.id), ['ahead']);
		await b.sync();
		assert.deepEqual(b.notes(), ['ok:words']);
		assert.deepEqual((await a.sync()).ahead, ['ahead'], 'still refused while the clocks disagree');
		// time passes until the server's clock is within a day: it goes through by itself
		s.now = () => now + 1.5 * DAY;
		const r3 = await a.sync();
		assert.deepEqual([r3.ahead, r3.sent], [[], 1]);
		await b.sync();
		assert.deepEqual(b.notes(), ['ahead:words', 'ok:words']);
	});
	it('the reader can send a refused mark as edited now, once the clock is right', async () => {
		const { s, a, b } = await two();
		const now = 1_900_000_000_000, DAY = 86_400_000;
		s.now = () => now;
		a.live.push(note('n', now + 2 * DAY, 'from a'));
		assert.deepEqual((await a.sync()).ahead, ['n']);
		Object.assign(a, restamp(a, ['n'], now));
		const r = await a.sync();
		assert.deepEqual(r.ahead, []);
		await b.sync();
		assert.deepEqual(b.notes(), ['n:from a']);
	});
	it('a refused removal is also sent again', async () => {
		const { s, a, b } = await two();
		const now = 1_900_000_000_000, DAY = 86_400_000;
		s.now = () => now;
		a.live.push(note('n', now)); await a.sync(); await b.sync();
		a.live = []; a.gone = [tombstone(note('n', now), now + 2 * DAY)];
		assert.deepEqual((await a.sync()).ahead, ['n']);
		s.now = () => now + 1.5 * DAY; await a.sync(); await b.sync();
		assert.deepEqual(b.notes(), []);
	});
	it('a device back after more than a year does not bring a removed mark back', async () => {
		const { s, a, b } = await two();
		let now = 1_900_000_000_000; const DAY = 86_400_000;
		s.now = () => now;
		a.live.push(note('X', now), note('Y', now)); await a.sync(); await b.sync();
		now += DAY; b.remove('X', now); await b.sync();
		now += 401 * DAY;
		b.gone = prune(b.gone, now); // b has long since let go of its own copy of the tombstone
		await a.sync();
		assert.deepEqual(a.notes(), ['Y:words'], 'the server still has the tombstone, so a learns of the removal');
		// and if a's sync state is cleared (signed out and in again), its old copy is still refused
		a.live.push(note('X', 1)); a.state = fresh(); await a.sync(); await b.sync();
		assert.deepEqual([a.notes(), b.notes()], [['Y:words'], ['Y:words']]);
	});
	it('with tombstones deleted after 400 days, as before, the removed mark came back', async () => {
		const { s, a, b } = await two();
		let now = 1_900_000_000_000; const DAY = 86_400_000;
		s.now = () => now;
		a.live.push(note('X', now)); await a.sync(); await b.sync();
		now += DAY; b.remove('X', now); await b.sync();
		now += 401 * DAY; s.pruneTombstones(400);
		b.gone = prune(b.gone, now);
		a.state = fresh(); await a.sync(); await b.sync();
		assert.deepEqual(b.notes(), ['X:words']);
	});
	it('a removal made offline is kept until sent, however long that takes', async () => {
		const { s, a, b } = await two();
		const now = 1_900_000_000_000, DAY = 86_400_000;
		s.now = () => now + 200 * DAY;
		a.live.push(note('X', now)); await a.sync(); await b.sync();
		b.remove('X', now + DAY);
		const later = now + 200 * DAY;
		// what the marks store does with sync on: let go only tombstones the server already holds
		const known = b.state.known;
		b.gone = prune(b.gone, later, undefined, (g) => known[g.id] !== g.edited);
		assert.equal(b.gone.length, 1);
		await b.sync(); await a.sync();
		assert.deepEqual([a.notes(), b.notes()], [[], []]);
		// once sent, the next prune lets it go
		const sent = b.state.known;
		assert.equal(prune(b.gone, later, undefined, (g) => sent[g.id] !== g.edited).length, 0);
	});
	it('without that hold, the offline removal was forgotten and the mark came back', async () => {
		const { s, a, b } = await two();
		const now = 1_900_000_000_000, DAY = 86_400_000;
		s.now = () => now + 200 * DAY;
		a.live.push(note('X', now)); await a.sync(); await b.sync();
		b.remove('X', now + DAY);
		b.gone = prune(b.gone, now + 200 * DAY);
		await b.sync();
		assert.deepEqual(b.notes(), ['X:words']);
	});
	it('known limit: a save that commits after more than the look-back is still missed', async () => {
		// on the pretend server the look-back is 50 rows; on Supabase it is 30 seconds, which a
		// signed-in reader's save can't reach while the default 8-second statement limit stands
		const s = new MemoryServer(), a = new Device(s), b = new Device(s), c = new Device(s);
		for (const d of [a, b, c]) await d.backend.sendLink('reader@example.com');
		a.live.push(note('slow', 10)); s.hold = true; await a.sync(); s.hold = false;
		for (let i = 0; i < 60; i++) b.live.push(note('b' + i, 10));
		await b.sync(); await c.sync(); s.commit(); await c.sync();
		assert.equal(c.live.some((m) => m.id === 'slow'), false);
	});
	it('edits made offline on both devices all arrive', async () => {
		const { a, b } = await two();
		for (let i = 0; i < 7; i++) a.live.push(note('a' + i, 10 + i));
		b.live.push(lib('b0', 10));
		await a.sync(); await b.sync(); await a.sync();
		assert.equal(a.live.length, 8);
		assert.equal(b.live.length, 8);
	});
	it('pushes only what the server does not hold as it is here', async () => {
		const { a } = await two();
		a.live.push(note('n1', 10), note('n2', 10)); await a.sync();
		assert.equal(outgoing(a, a.state.known).length, 0);
		a.live[0] = note('n1', 11, 'changed');
		assert.deepEqual(outgoing(a, a.state.known).map((m) => m.id), ['n1']);
		// a mark brought in from a file with an old time is still sent
		a.live.push(note('old', 1));
		assert.equal((await a.sync()).sent, 2);
	});
	it('an edit stamped more than a day ahead is refused by the server', async () => {
		const { s, a, b } = await two();
		s.now = () => 1000;
		a.live.push(note('n1', 1000 + 2 * 24 * 3600 * 1000)); await a.sync(); await b.sync();
		assert.deepEqual(b.notes(), []);
	});
	it('one reader never sees another’s marks, and signed out nothing is sent', async () => {
		const s = new MemoryServer(); const a = new Device(s), c = new Device(s);
		await a.backend.sendLink('a@example.com'); await c.backend.sendLink('c@example.com');
		a.live.push(note('n1', 10)); await a.sync(); await c.sync();
		assert.deepEqual(c.notes(), []);
		await c.backend.signOut();
		await assert.rejects(c.sync(), { kind: 'signed-out' });
	});
});

/** A fake fetch that answers like Supabase, keeps a log, and can be told to fail. */
function fakeSupabase() {
	const log: { method: string; url: URL; headers: Record<string, string>; body: any }[] = [];
	const rows: any[] = [];
	let fail: number | null = null, n = 0;
	const reply = (status: number, body: unknown) => new Response(body === undefined ? '' : JSON.stringify(body), { status });
	const f = (async (input: string, init: RequestInit = {}) => {
		const url = new URL(input), body = init.body ? JSON.parse(init.body as string) : null;
		log.push({ method: init.method ?? 'GET', url, headers: init.headers as Record<string, string>, body });
		if (fail) return reply(fail, { msg: 'no' });
		if (url.pathname === '/auth/v1/otp') return reply(200, {});
		if (url.pathname === '/auth/v1/user') return reply(200, { id: 'u1', email: 'reader@example.com' });
		if (url.pathname === '/auth/v1/token') return reply(200, { access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600, user: { id: 'u1', email: 'reader@example.com' } });
		if (url.pathname === '/auth/v1/logout') return reply(204, undefined);
		if (url.pathname === '/rest/v1/rpc/push_marks') { for (const r of body.ms) rows.push({ ...r, server_seen: `2026-12-26T10:00:00.${String(++n).padStart(6, '0')}+00:00` }); return reply(200, body.ms.length); }
		if (url.pathname === '/rest/v1/marks') {
			const limit = +url.searchParams.get('limit')!, or = url.searchParams.get('or'), gte = url.searchParams.get('server_seen');
			let after: [string, string] | null = null, from: number | null = null;
			if (or) { const m = /^\(server_seen\.gt\."([^"]+)",and\(server_seen\.eq\."([^"]+)",id\.gt\."([^"]+)"\)\)$/.exec(or)!; after = [m[1], m[3]]; }
			if (gte) from = Date.parse(/^gte\."([^"]+)"$/.exec(gte)![1]);
			const sorted = [...rows].sort((x, z) => x.server_seen.localeCompare(z.server_seen) || x.id.localeCompare(z.id));
			return reply(200, sorted.filter((r) => (!after || r.server_seen > after[0] || (r.server_seen === after[0] && r.id > after[1])) && (from === null || Date.parse(r.server_seen) >= from)).slice(0, limit));
		}
		return reply(404, {});
	}) as typeof fetch;
	return { f, log, rows, fail: (s: number | null) => { fail = s; } };
}
const memoryKV = (): KV & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }; };

describe('Supabase back-end', () => {
	const make = (now = () => 1_000_000) => { const api = fakeSupabase(), store = memoryKV(); return { api, store, be: new SupabaseBackend({ url: 'https://example.supabase.co/', key: 'public-key', redirect: 'https://atrium.example/notes', store, fetch: api.f, now, pageSize: 2 }) }; };

	it('emails a link that comes back to the notes page', async () => {
		const { api, be } = make();
		await be.sendLink(' reader@example.com ');
		const r = api.log[0];
		assert.equal(r.url.pathname, '/auth/v1/otp');
		assert.equal(r.url.searchParams.get('redirect_to'), 'https://atrium.example/notes');
		assert.deepEqual(r.body, { email: 'reader@example.com', create_user: true });
		assert.equal(r.headers.apikey, 'public-key');
		await assert.rejects(be.sendLink('not an address'), { kind: 'refused' });
	});
	it('finishes sign-in from the link’s address and keeps the session', async () => {
		const { be, store } = make();
		assert.equal(await be.takeLink('https://atrium.example/notes'), false);
		assert.equal(await be.takeLink('https://atrium.example/notes#access_token=acc&refresh_token=ref&expires_in=3600&type=magiclink'), true);
		assert.deepEqual(await be.account(), { id: 'u1', email: 'reader@example.com' });
		assert.equal(JSON.parse(store.get('atrium.account')!).refresh, 'ref');
		await assert.rejects(be.takeLink('https://atrium.example/notes#error=access_denied&error_code=otp_expired'), { kind: 'refused' });
	});
	it('refreshes a session about to run out, and signs out when the refresh is refused', async () => {
		let now = 1_000_000;
		const { api, be, store } = make(() => now);
		await be.takeLink('https://atrium.example/#access_token=acc&refresh_token=ref&expires_in=3600');
		now += 3600_000;
		assert.ok(await be.account());
		assert.equal(api.log.at(-1)!.url.pathname, '/auth/v1/token');
		assert.equal(JSON.parse(store.get('atrium.account')!).access, 'new-access');
		now += 3600_000; api.fail(400);
		assert.equal(await be.account(), null);
		assert.equal(store.get('atrium.account'), null);
	});
	it('pushes in batches and pulls a page at a time with the user’s token', async () => {
		const { api, be } = make();
		await be.takeLink('https://atrium.example/#access_token=acc&refresh_token=ref&expires_in=3600');
		const local = { live: [note('a', 1), note('b', 2), lib('c', 3)], gone: [tombstone(note('d', 1), 4)] };
		const r = await syncOnce(be, local, fresh());
		assert.deepEqual(r.ahead, []);
		const pushes = api.log.filter((x) => x.url.pathname.endsWith('push_marks'));
		assert.deepEqual(pushes.map((p) => p.body.ms.length), [2, 2]);
		assert.equal(pushes[0].headers.authorization, 'Bearer acc');
		assert.equal(r.got, 4);
		assert.equal(r.incoming.gone.length, 1);
		assert.match(r.state.cursor!, /\|d$/);
		// next round: nothing to push; the first page looks back 30 seconds, then pages go on from the cursor
		const before = api.log.length;
		const again = await syncOnce(be, local, r.state);
		assert.equal(again.sent, 0);
		const pulls = api.log.slice(before).filter((x) => x.url.pathname === '/rest/v1/marks');
		assert.match(pulls[0].url.searchParams.get('server_seen')!, /^gte\."2026-12-26T09:59:30/);
		assert.equal(pulls[0].url.searchParams.get('or'), null);
		assert.ok(pulls.slice(1).every((p) => p.url.searchParams.get('or') && !p.url.searchParams.get('server_seen')));
		// the rows read again are the same ones, so merging them changes nothing
		const m = merge<M>({ live: local.live, gone: local.gone }, { live: again.incoming.live as M[], gone: again.incoming.gone as Removed[] }, { ties: 'incoming' });
		assert.deepEqual([m.added, m.updated, m.removed], [0, 0, 0]);
	});
	it('reads which ids the server refused, from every batch', async () => {
		const answers = [{ stored: 1, refused: ['b'] }, { stored: 0, refused: ['c', 7] }];
		const f = (async (input: string) => new Response(JSON.stringify(new URL(input).pathname.endsWith('push_marks') ? answers.shift() : []), { status: 200 })) as typeof fetch;
		const store = memoryKV();
		const be = new SupabaseBackend({ url: 'https://x', key: 'k', redirect: 'https://r', store, fetch: f, pageSize: 2, now: () => 0 });
		store.set('atrium.account', JSON.stringify({ access: 'a', refresh: 'r', expires: 9e15, user: null }));
		assert.deepEqual(await be.push([toWire(note('a', 1)), toWire(note('b', 1)), toWire(note('c', 1))]), { refused: ['b', 'c'] });
		// an older push_marks answers with a bare count: it can't say what it kept
		const old = new SupabaseBackend({ url: 'https://x', key: 'k', redirect: 'https://r', store, fetch: (async () => new Response('3', { status: 200 })) as typeof fetch, now: () => 0 });
		assert.deepEqual(await old.push([toWire(note('a', 1))]), { refused: null });
	});
	it('a refused token reads as signed out; a lost connection as offline', async () => {
		const { api, be } = make();
		await be.takeLink('https://atrium.example/#access_token=acc&refresh_token=ref&expires_in=3600');
		api.fail(401);
		await assert.rejects(be.pull(null), { kind: 'signed-out' });
		const off = new SupabaseBackend({ url: 'https://x', key: 'k', redirect: 'https://r', store: memoryKV(), fetch: (async () => { throw new TypeError('offline'); }) as typeof fetch });
		await assert.rejects(off.sendLink('a@b.co'), { kind: 'network' });
	});
	it('signing out forgets the session even if the server cannot be told', async () => {
		const { api, be, store } = make();
		await be.takeLink('https://atrium.example/#access_token=acc&refresh_token=ref&expires_in=3600');
		api.fail(500);
		await be.signOut();
		assert.equal(store.get('atrium.account'), null);
	});
});

describe('switch', () => {
	it('is off unless set, and Supabase needs its address and key', () => {
		assert.equal(syncMode({}), null);
		assert.equal(syncMode({ VITE_ATRIUM_SYNC: 'yes' }), null);
		assert.equal(syncMode({ VITE_ATRIUM_SYNC: 'memory' }), 'memory');
		assert.equal(syncMode({ VITE_ATRIUM_SYNC: 'supabase' }), null);
		assert.equal(syncMode({ VITE_ATRIUM_SYNC: 'supabase', VITE_SUPABASE_URL: 'https://x', VITE_SUPABASE_KEY: 'k' }), 'supabase');
	});
});
