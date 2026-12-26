import type { PageLoad } from './$types';
type End = { path: string; returns?: string; about: string; licence: string; example?: string };
type Part = { description?: string; type?: string | string[] };
export const load: PageLoad = async ({ fetch }) => {
	const [index, spec] = await Promise.all(['index', 'openapi'].map((n) => fetch(`/data/${n}.json`).then((r) => r.json())));
	// the shape of a word, told once here and once in the description programs read: the same text
	const word: Part[] = spec.components.schemas.Chapter.properties.blocks.items.properties.r.items.properties.t.items.prefixItems;
	return { ends: index.endpoints as End[], credit: index.credit as string, changes: index.changes as string, word: word.map((w) => w.description ?? '') };
};
