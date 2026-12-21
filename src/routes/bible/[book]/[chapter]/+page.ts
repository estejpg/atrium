import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { books, bySlug, type Chapter } from '#lib/bible.ts';

export const entries = () => books.flatMap((b) => Array.from({ length: b.ch }, (_, i) => ({ book: b.slug, chapter: String(i + 1) })));

export const load: PageLoad = async ({ params, fetch }) => {
	const book = bySlug.get(params.book);
	const c = Number(params.chapter);
	if (!book || !Number.isInteger(c) || c < 1 || c > book.ch) error(404, 'There is no such chapter.');
	const r = await fetch(`/data/bible/${book.slug}/${c}.json`);
	if (!r.ok) error(r.status, 'This chapter could not be loaded.');
	return { book, ch: (await r.json()) as Chapter };
};
