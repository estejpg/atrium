import { asset } from '$app/paths';

const kept = new Map<string, Promise<any>>();
/** One request a file, however many places ask for it. A failure is forgotten so it can be tried again. */
export function get<T>(path: string): Promise<T> {
	let p = kept.get(path);
	if (!p) {
		p = fetch(asset(path as any)).then((r) => { if (!r.ok) throw new Error(`${r.status} ${path}`); return r.json(); });
		p.catch(() => kept.delete(path));
		kept.set(path, p);
	}
	return p;
}
export type BookText = Record<string, Record<string, string>>;
export const bookText = (slug: string) => get<BookText>(`/data/text/${slug}.json`);
export type Cross = [book: number, ch: number, v1: number, v2: number, votes: number];
export const crossRefs = (slug: string) => get<Record<string, Cross[]>>(`/data/xref/${slug}.json`);

export type Word = {
	s: string; l: string; t: string; pos: string; gloss: string; def: string[]; n: number;
	f: string[]; r: [string, number][];
	/** book, chapter, verse, order in the verse, form, rendering (-1: none of its own) */
	u: [number, number, number, number, number, number][];
};
export async function word(s: string): Promise<Word | undefined> {
	const shard = s[0] + Math.floor(+s.slice(1).replace(/\D/g, '') / 10);
	return (await get<Record<string, Word>>(`/data/word/${shard}.json`))[s];
}
export async function passage(slug: string, c: number, v1: number, v2 = v1) {
	const t = (await bookText(slug))[c] ?? {};
	const out: { v: number; t: string }[] = [];
	for (let v = v1; v <= v2; v++) if (t[v]) out.push({ v, t: t[v] });
	return out;
}
