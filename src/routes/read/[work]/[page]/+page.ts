import { error } from '@sveltejs/kit';
import { browser } from '$app/env';
import type { PageLoad } from './$types';
import { byId, type Edition, type Full, type Page } from '#lib/works.ts';
import { get } from '#lib/data.ts';
import { choice } from '#lib/prefs.svelte.ts';
import { ui } from '#lib/study.svelte.ts';

/** The page in the edition that opens first; once the reader's own choice is known, in that. */
export const load: PageLoad = async ({ params, url, fetch, depends }) => {
	const w = byId.get(params.work);
	if (!w?.first) error(404, 'There is no such work.');
	depends('atrium:editions');
	const live = browser && ui.ready;
	const read = async <T>(path: string): Promise<T> => {
		if (live) return get<T>(path).catch(() => error(404, 'There is no such page.'));
		const r = await fetch(path);
		if (!r.ok) error(r.status, 'This page could not be loaded.');
		return r.json();
	};
	const full = await read<Full>(`/data/lib/${w.id}/work.json`);
	const has = (e?: Edition) => !!e && !e.lacks?.includes(params.page);
	const texts = full.editions.filter((e) => e.kind !== 'notes');
	let ed = texts.find(has), beside: Edition | undefined, missing: Edition | undefined;
	if (live) {
		const [a, b] = choice(w.id, url.searchParams), want = texts.find((e) => e.id === a), other = full.editions.find((e) => e.id === b);
		if (want && !has(want)) missing = want;
		if (has(want)) ed = want;
		if (other && other !== ed) if (has(other)) beside = other; else missing = other;
	}
	if (!ed) error(404, 'There is no such page.');
	const text = (e: Edition) => read<Page>(`/data/lib/${w.id}/${e.id}/${params.page}.json`);
	const [main, side] = await Promise.all([text(ed), beside && text(beside)]);
	return { w, full, ed, beside, missing, main, side };
};
