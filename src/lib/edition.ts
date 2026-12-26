import revision from './revision.json';
import type { Token } from './bible.ts';

export { revision };
type Fetcher = typeof globalThis.fetch;
type Pins = Record<string,string>;
const cache = new Map<string,Promise<Pins>>();
export class Incompatible extends Error {}

async function checked(fetcher: Fetcher, path: string, pin: string) {
	if (!pin) throw new Incompatible('Unknown data resource');
	const res = await fetcher('/data/' + path);
	if (!res.ok) throw new Error('Source unavailable');
	const text = await res.text();
	await verify(text, pin);
	return text;
}

async function verify(text: string, pin: string) {
	const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	if (Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('') !== pin)
		throw new Incompatible('Edition changed. Reload to use the new edition.');
}

/** A build pins every group. Even an old tab cannot silently mix editions. */
export async function resource(path: string, fetcher: Fetcher = fetch) {
	const group = path.split('/')[0];
	const pin = (revision.groups as Pins)[group];
	let task = cache.get(group);
	if (!task) {
		// Fetch the group outside the browser's SSR payload when prerendering.
		if (import.meta.env.SSR) {
			const { readFile } = await import('node:fs/promises');
			const index = await readFile('static/data/integrity/' + group + '.json', 'utf8');
			await verify(index, pin);
			task = Promise.resolve(JSON.parse(index) as Pins);
		} else {
			task = checked(fetcher, 'integrity/' + group + '.json', pin).then(t => JSON.parse(t) as Pins);
		}
		cache.set(group,task);
		task.catch(() => cache.delete(group));
	}
	return checked(fetcher, path, (await task)[path]);
}

export function tokenRecord(t: Token, book: string, chapter: number, verse: number) {
	const [english,,, original, transliteration, parsing, number, order, state] = t;
	return {
		edition: 'bsb', build: revision.build, book, chapter, verse, order,
		original, english, transliteration: transliteration || null, parsing: parsing || null,
		number: number || null, glossSource: number ? 'step' : null,
		alignment: state === 3 ? 'unresolved' : state === 1 ? 'untranslated' : state === 2 ? 'carried' : !original ? 'supplied' : english ? 'aligned' : 'unresolved'
	};
}
