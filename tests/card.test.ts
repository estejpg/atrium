import assert from 'node:assert/strict';
/* Setting a verse on its picture. Run with:  node --test tests/card.test.ts   (or npm test) */
import { it } from 'node:test';
import { wrap, fit } from '../src/lib/card.ts';

const mono = (size: number) => (s: string) => s.length * size * 0.5; // every letter half the type size wide

it('breaks lines between words, never inside one', () => {
	const lines = wrap('In the beginning was the Word, and the Word was with God', mono(20), 200);
	assert.ok(lines.length > 1);
	assert.ok(lines.every((l) => mono(20)(l) <= 200 || !l.includes(' ')), JSON.stringify(lines));
	assert.equal(lines.join(' '), 'In the beginning was the Word, and the Word was with God');
});
it('lets a word too long for the line stand alone', () => {
	assert.deepEqual(wrap('a Mahershalalhashbaz b', mono(20), 60), ['a', 'Mahershalalhashbaz', 'b']);
});
it('uses the largest type at which the text fits', () => {
	const r = fit('Jesus wept.', mono, 900, 600, [64, 48, 32]);
	assert.equal(r.size, 64); assert.equal(r.cut, false); assert.deepEqual(r.lines, ['Jesus wept.']);
});
it('steps down the sizes for a long passage', () => {
	const text = 'word '.repeat(120).trim();
	const r = fit(text, mono, 900, 700, [64, 48, 32]);
	assert.ok(r.size < 64 && !r.cut, String(r.size));
	assert.ok(r.lines.length * r.size * 1.4 <= 700);
});
it('cuts a passage too long for the smallest type, with an ellipsis', () => {
	const r = fit('word '.repeat(2000).trim(), mono, 900, 700, [64, 32]);
	assert.equal(r.cut, true); assert.equal(r.size, 32);
	assert.ok(r.lines.at(-1)!.endsWith('…'));
	assert.ok(r.lines.length * 32 * 1.4 <= 700);
	assert.ok(mono(32)(r.lines.at(-1)!) <= 900);
});
