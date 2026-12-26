import { resource } from '#lib/edition.ts';
import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

type Reading = {
	work: 'didache'; language: 'en'; excerpt: true;
	editionId: string; edition: string; proof: string; licence: string; checkedAgainst: string;
	printed: { url: string; page: number; edition: string };
	chapter: { number: number; heading: string; sections: { number: number; text: string; marginalHeading: string }[] };
};

export const load: PageLoad = async ({ fetch }) => {
	try {
		const reading = JSON.parse(await resource('early/didache/lake-1912/1.json', fetch)) as Reading;
		return { reading };
	} catch { error(503, 'This excerpt could not be verified. Please reload.'); }
};
