import assert from 'node:assert/strict';
/* The rules for keeping marks, removals included. Needs nothing built.
   Run with:  node --test tests/marks-core.test.ts   (or npm test) */
import { describe, it } from 'node:test';
import { KEEP_REMOVED, decode, encode, merge, prune, restamp, tombstone, type Removed, type Stamped } from '../src/lib/marks-core.ts';

type M = Stamped & { slug: string; c: number; vs: number[]; hue?: string; note?: string };
const mark = (id: string, edited: number, more: Partial<M> = {}): M => ({ id, kind: 'note', slug: 'john', c: 1, vs: [1], note: 'words', made: 1, edited, ...more });
const ids = (xs: { id: string }[]) => xs.map((x) => x.id).sort();

describe('tombstones', () => {
	it('keep the place and the time, not the colour or the words', () => {
		const t = tombstone(mark('a', 10, { hue: 'gold' }), 20);
		assert.deepEqual(t, { id: 'a', kind: 'note', slug: 'john', c: 1, vs: [1], made: 1, edited: 20, deleted: 20 });
	});
	it('are never older than the edit they remove', () => {
		const t = tombstone(mark('a', 50), 20);
		assert.equal(t.edited, 50);
		assert.equal(t.deleted, 50);
	});
	it('are let go after the keeping time', () => {
		const now = KEEP_REMOVED * 3;
		const kept = prune([tombstone(mark('old', 1), now - KEEP_REMOVED - 1), tombstone(mark('new', 1), now - 5)], now);
		assert.deepEqual(ids(kept), ['new']);
	});
});

describe('prune and restamp', () => {
	it('keeps old tombstones that the hold names, and lets the rest go', () => {
		const now = KEEP_REMOVED * 3, old = now - KEEP_REMOVED - 1;
		const gone = [tombstone(mark('sent', 1), old), tombstone(mark('unsent', 1), old)];
		assert.deepEqual(ids(prune(gone, now, undefined, (g) => g.id === 'unsent')), ['unsent']);
	});
	it('restamps only the named marks and tombstones', () => {
		const r = restamp({ live: [mark('a', 5), mark('b', 5)], gone: [tombstone(mark('c', 1), 9)] }, ['a', 'c'], 100);
		assert.deepEqual(r.live.map((m) => m.edited), [100, 5]);
		assert.deepEqual([r.gone[0].edited, r.gone[0].deleted], [100, 100]);
	});
});

describe('merge', () => {
	const none = { live: [] as M[], gone: [] as Removed[] };
	it('adds, updates and keeps the newer edit', () => {
		const r = merge({ live: [mark('a', 10), mark('b', 10)], gone: [] }, { live: [mark('a', 20, { note: 'newer' }), mark('b', 5), mark('c', 1)], gone: [] });
		assert.deepEqual([r.added, r.updated, r.removed, r.same], [1, 1, 0, 1]);
		assert.equal((r.live.find((m) => m.id === 'a') as M).note, 'newer');
		assert.equal((r.live.find((m) => m.id === 'b') as M).edited, 10);
	});
	it('a newer removal takes a mark away', () => {
		const r = merge({ live: [mark('a', 10)], gone: [] }, { live: [], gone: [tombstone(mark('a', 10), 30)] });
		assert.deepEqual(ids(r.live), []);
		assert.deepEqual(ids(r.gone), ['a']);
		assert.equal(r.removed, 1);
	});
	it('an older copy does not bring a removed mark back', () => {
		// the case tombstones exist for: removed here, still on another device as it was
		const r = merge({ live: [], gone: [tombstone(mark('a', 10), 30)] }, { live: [mark('a', 10)], gone: [] });
		assert.deepEqual(ids(r.live), []);
		assert.deepEqual([r.added, r.updated, r.removed, r.same], [0, 0, 0, 0]);
	});
	it('an edit made after the removal wins over it', () => {
		const r = merge({ live: [], gone: [tombstone(mark('a', 10), 30)] }, { live: [mark('a', 40, { note: 'kept' })], gone: [] });
		assert.deepEqual(ids(r.live), ['a']);
		assert.deepEqual(ids(r.gone), []);
		assert.equal(r.added, 1);
	});
	it('an older removal does not take away a newer edit', () => {
		const r = merge({ live: [mark('a', 40)], gone: [] }, { live: [], gone: [tombstone(mark('a', 10), 30)] });
		assert.deepEqual(ids(r.live), ['a']);
		assert.equal(r.removed, 0);
	});
	it('a file brings back marks removed here, stamped as edited now', () => {
		const r = merge({ live: [], gone: [tombstone(mark('a', 10), 30)] }, { live: [mark('a', 10)], gone: [] }, { revive: true, now: 100 });
		assert.deepEqual(ids(r.live), ['a']);
		assert.equal(r.live[0].edited, 100);
		assert.equal(r.added, 1);
		// and the revived copy then wins over the tombstone on another device
		const there = merge({ live: [], gone: [tombstone(mark('a', 10), 30)] }, { live: r.live, gone: [] });
		assert.deepEqual(ids(there.live), ['a']);
	});
	it('reviving still beats a tombstone stamped in the future', () => {
		const r = merge({ live: [], gone: [tombstone(mark('a', 10), 500)] }, { live: [mark('a', 10)], gone: [] }, { revive: true, now: 100 });
		assert.equal(r.live[0].edited, 501);
	});
	it('gives the same result whichever side merges first', () => {
		const one = { live: [mark('a', 10), mark('b', 50)], gone: [tombstone(mark('c', 1), 20)] };
		const two = { live: [mark('b', 40), mark('c', 10)], gone: [tombstone(mark('a', 10), 30)] };
		const x = merge(one, two), y = merge(two, one);
		assert.deepEqual(ids(x.live), ids(y.live));
		assert.deepEqual(ids(x.gone), ids(y.gone));
		assert.deepEqual(ids(x.live), ['b']);
		assert.deepEqual(ids(x.gone), ['a', 'c']);
	});
	it('on a tie keeps the copy here, unless told to take the incoming one', () => {
		const here = { live: [mark('a', 10, { note: 'here' })], gone: [] as Removed[] };
		const there = { live: [mark('a', 10, { note: 'there' })], gone: [] as Removed[] };
		assert.equal((merge(here, there).live[0] as M).note, 'here');
		const r = merge(here, there, { ties: 'incoming' });
		assert.equal((r.live[0] as M).note, 'there');
		assert.equal(r.updated, 1);
		// the same copy again, keys in another order, is not an update
		const again = merge(r, { live: [{ ...structuredClone(r.live[0]) }].map((m) => Object.fromEntries(Object.entries(m).reverse()) as M), gone: [] }, { ties: 'incoming' });
		assert.deepEqual([again.updated, again.same], [0, 1]);
		// a removal at the same time as an edit: the incoming one wins too
		assert.deepEqual(ids(merge(here, { live: [], gone: [tombstone(mark('a', 10), 10)] }, { ties: 'incoming' }).gone), ['a']);
	});
	it('changes nothing it was given', () => {
		const here = { live: [mark('a', 10)], gone: [] as Removed[] };
		const copy = structuredClone(here);
		merge(here, { live: [], gone: [tombstone(mark('a', 10), 30)] });
		assert.deepEqual(here, copy);
		assert.deepEqual(merge(none, none), { live: [], gone: [], added: 0, updated: 0, removed: 0, same: 0 });
	});
});

describe('file format', () => {
	it('writes version 2 with tombstones', () => {
		const out = encode([mark('a', 1)], [tombstone(mark('b', 1), 2)], { exported: 'x' });
		assert.equal(out.version, 2);
		assert.equal(out.removed.length, 1);
		assert.deepEqual(decode(JSON.parse(JSON.stringify(out))).removed.length, 1);
	});
	it('still reads version 1, which has no tombstones', () => {
		const r = decode({ format: 'atrium-marks', version: 1, marks: [mark('a', 1)] });
		assert.equal(r.marks.length, 1);
		assert.deepEqual(r.removed, []);
	});
	it('refuses other files and later versions', () => {
		assert.throws(() => decode({ format: 'other', version: 1, marks: [] }), /not-atrium/);
		assert.throws(() => decode({ format: 'atrium-marks', version: 3, marks: [] }), /version/);
		assert.throws(() => decode({ format: 'atrium-marks', version: 2, marks: [], removed: 'x' }), /not-atrium/);
		assert.throws(() => decode(null), /not-atrium/);
	});
});
