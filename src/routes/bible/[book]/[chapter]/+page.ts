import { resource, Incompatible } from '#lib/edition.ts';
import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { books, bySlug, type Chapter } from '#lib/bible.ts';
import { differencesFor, type Difference, type EditionDifferences } from '#lib/greek-interlinear.ts';

export const entries = () => books.flatMap((b) => Array.from({ length: b.ch }, (_, i) => ({ book: b.slug, chapter: String(i + 1) })));

export const load: PageLoad = async ({ params, fetch }) => {
	const book = bySlug.get(params.book);
	const c = Number(params.chapter);
	if (!book || !Number.isInteger(c) || c < 1 || c > book.ch) error(404, 'There is no such chapter.');
	let ch: Chapter;
	try {
		ch = JSON.parse(await resource(`bible/${book.slug}/${c}.json`,fetch));
		if (ch.b !== book.slug || ch.c !== c) throw new Incompatible();
	} catch { error(503, 'This chapter could not be verified. Please reload.'); }
	let nestle: Record<string, Difference[]> = {};
	let comparison = 'not applicable';
	if (!book.canon && ch.lang.includes('grc')) {
		try {
			const file = JSON.parse(await resource(`nestle/${book.slug}/${c}.json`, fetch)) as EditionDifferences;
			const differences = differencesFor(file, 'grc');
			if (!differences || file.reference !== 'n1904') throw new Incompatible();
			nestle = differences;
			comparison = 'verified';
		} catch (e) {
			comparison = e instanceof Incompatible ? 'incompatible' : 'unavailable';
		}
	}
	return { book, ch, nestle, comparison };
};
