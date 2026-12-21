import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

type Reading = {
	work: 'didache'; language: 'en'; excerpt: true;
	editionId: string; edition: string; proof: string; licence: string; checkedAgainst: string;
	printed: { url: string; page: number; edition: string };
	chapter: { number: number; heading: string; sections: { number: number; text: string; marginalHeading: string }[] };
};

export const load: PageLoad = async ({ fetch }) => {
	const r = await fetch('/data/early/didache/lake-1912/1.json');
	if (!r.ok) error(r.status, 'The Didache excerpt could not be loaded.');
	return { reading: (await r.json()) as Reading };
};
