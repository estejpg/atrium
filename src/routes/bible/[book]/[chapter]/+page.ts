import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { books, bySlug, type Chapter } from '#lib/bible.ts';
import { differencesFor, type Difference, type EditionDifferences } from '#lib/greek-interlinear.ts';

export const entries = () => books.flatMap((b) => Array.from({ length: b.ch }, (_, i) => ({ book: b.slug, chapter: String(i + 1) })));

export const load: PageLoad = async ({ params, fetch }) => {
	const book = bySlug.get(params.book);
	const c = Number(params.chapter);
	if (!book || !Number.isInteger(c) || c < 1 || c > book.ch) error(404, 'There is no such chapter.');
	const r = await fetch(`/data/bible/${book.slug}/${c}.json`);
	if (!r.ok) error(r.status, 'This chapter could not be loaded.');
	const ch = (await r.json()) as Chapter;
	// Where the Greek differs in wording from Nestle 1904 (pipeline/greek.py); only kept if built against this text.
	// The chapter still opens without them (tests/greek.py and the Greek tests check every chapter has its file).
	let nestle: Record<string, Difference[]> = {};
	if (ch.lang.includes('grc')) {
		try {
			const n = await fetch(`/data/nestle/${book.slug}/${c}.json`);
			if (n.ok) nestle = differencesFor((await n.json()) as EditionDifferences, 'grc') ?? {};
		} catch {
			// The development server throws, rather than answering 404, for a file removed since it started.
		}
	}
	return { book, ch, nestle };
};
