import assert from 'node:assert/strict';
/* The text of a link preview. Run with:  node --test tests/preview.test.ts   (or npm test) */
import { it } from 'node:test';
import { clip } from '../src/lib/preview.ts';

it('keeps a short text whole, with its spaces tidied', () => {
	assert.equal(clip('  In the beginning\nwas the Word. '), 'In the beginning was the Word.');
});
it('cuts a long text at a word and closes it with an ellipsis', () => {
	const t = clip('In the beginning was the Word, and the Word was with God, and the Word was God.', 40);
	assert.ok(t.length <= 40, t);
	assert.equal(t, 'In the beginning was the Word, and the…');
});
it('cuts inside a word only when the text has no space to cut at', () => {
	assert.equal(clip('x'.repeat(50), 10), 'x'.repeat(9) + '…');
});
it('leaves no stray punctuation before the ellipsis', () => {
	assert.equal(clip('Comfort, comfort My people, says your God.', 29), 'Comfort, comfort My people…');
});
