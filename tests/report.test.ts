import assert from 'node:assert/strict';
/* The link from a passage to the "Report a wrong word" form. Run with:  node --test tests/report.test.ts   (or npm test) */
import { readFileSync, existsSync } from 'node:fs';
import { it } from 'node:test';
import { reportUrl } from '../src/lib/report.ts';

it('opens the wrong-word form with the passage filled in', () => {
	const u = new URL(reportUrl({ title: 'John 1:5', where: 'https://example.org/bible/john/1#5 (John 1:5)', shows: 'The Light shines in the darkness' }));
	assert.equal(u.origin + u.pathname, 'https://github.com/estejpg/atrium/issues/new');
	assert.equal(u.searchParams.get('template'), 'wrong-word.yml');
	assert.equal(u.searchParams.get('title'), 'Wrong word: John 1:5');
	assert.equal(u.searchParams.get('where'), 'https://example.org/bible/john/1#5 (John 1:5)');
	assert.equal(u.searchParams.get('shows'), 'The Light shines in the darkness');
});
it('cuts a long passage so that the address stays short enough for GitHub', () => {
	const u = reportUrl({ title: 'Psalm 119', where: 'x', shows: 'word '.repeat(2000) });
	assert.ok(u.length < 8000, String(u.length));
	assert.ok(new URL(u).searchParams.get('shows')!.endsWith('…'));
});
it('names fields that the form has, once the form is in the repository', (t) => {
	const form = '.github/ISSUE_TEMPLATE/wrong-word.yml';
	if (!existsSync(form)) return t.skip('the form arrives with the editorial workflow (#5)');
	const ids = [...readFileSync(form, 'utf8').matchAll(/^\s+id:\s*(\S+)/gm)].map((m) => m[1]);
	for (const id of ['where', 'shows']) assert.ok(ids.includes(id), `${form} has no field "${id}"`);
});
