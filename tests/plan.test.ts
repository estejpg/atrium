import assert from 'node:assert/strict';
/* The daily reading plan: every reading in M'Cheyne's calendar opens a real passage, and every day maps to a date.
   Run with:  node --test tests/plan.test.ts   (or npm test) */
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { parse, dayOf, dateOf, key, fromKey } from '../src/lib/plan.ts';

const books: { slug: string; name: string; ch: number; vv: number[] }[] = JSON.parse(readFileSync('src/lib/library.json', 'utf8'));
const byName = new Map(books.map((b) => [b.name, b]));
const slugOf = (n: string) => byName.get(n)?.slug;
const plan: { days: string[][] } = JSON.parse(readFileSync('src/lib/mcheyne.json', 'utf8'));

it('has 365 days of four readings', () => {
	assert.equal(plan.days.length, 365);
	assert.ok(plan.days.every((d) => d.length === 4));
});
it('reads every kind of reading the calendar has', () => {
	assert.deepEqual(parse('Genesis 9-10', slugOf), [{ label: 'Genesis 9-10', slug: 'genesis', c: 9, c2: 10 }]);
	assert.deepEqual(parse('Psalms 119:1-24', slugOf), [{ label: 'Psalms 119:1-24', slug: 'psalms', c: 119, v1: 1, v2: 24 }]);
	assert.deepEqual(parse('Exodus 11:1-12:21', slugOf), [{ label: 'Exodus 11:1-12:21', slug: 'exodus', c: 11, v1: 1, c2: 12, v2: 21 }]);
	assert.deepEqual(parse('Jeremiah 36,45', slugOf)?.map((r) => r.c), [36, 45]);
	assert.equal(parse('Song of Songs 8', slugOf)?.[0].slug, 'song-of-solomon');
	assert.equal(parse('Nowhere 1', slugOf), null);
});
it('opens a real chapter and verse for every reading of the year', () => {
	const bad: string[] = [];
	for (const [d, day] of plan.days.entries()) for (const label of day) {
		const rs = parse(label, slugOf);
		if (!rs) { bad.push(`${key(d)} ${label}: cannot be read`); continue; }
		for (const r of rs) {
			const b = books.find((x) => x.slug === r.slug)!;
			const last = r.c2 ?? r.c;
			if (r.c < 1 || last > b.ch || last < r.c) bad.push(`${key(d)} ${label}: no such chapter`);
			if (r.v1 && r.v1 > b.vv[r.c - 1]) bad.push(`${key(d)} ${label}: no verse ${r.v1}`);
			if (r.v2 && r.v2 > b.vv[last - 1]) bad.push(`${key(d)} ${label}: no verse ${r.v2}`);
		}
	}
	assert.deepEqual(bad, []);
});
it('reads the Old Testament once and the Psalms twice', () => {
	const psalms = new Set<number>(), genesis = new Set<number>();
	let twice = 0;
	for (const day of plan.days) for (const label of day) for (const r of parse(label, slugOf) ?? []) {
		for (let c = r.c; c <= (r.c2 ?? r.c); c++) {
			if (r.slug === 'genesis') { if (genesis.has(c)) twice++; genesis.add(c); }
			if (r.slug === 'psalms') psalms.add(c);
		}
	}
	assert.equal(genesis.size, 50); assert.equal(twice, 0);
	assert.equal(psalms.size, 150);
});
it('maps days to dates and back, with 29 February repeating the 28th', () => {
	assert.equal(dayOf(1, 1), 0); assert.equal(dayOf(12, 31), 364); assert.equal(dayOf(3, 1), 59);
	assert.equal(dayOf(2, 29), dayOf(2, 28));
	for (let n = 0; n < 365; n++) { const { month, day } = dateOf(n); assert.equal(dayOf(month, day), n); }
	assert.equal(key(359), '12-26'); assert.equal(fromKey('12-26'), 359); assert.equal(fromKey('02-29'), 58);
	assert.equal(fromKey('13-01'), null); assert.equal(fromKey('02-30'), null); assert.equal(fromKey(null), null);
});
