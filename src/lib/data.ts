import { resource } from './edition.ts';

const kept = new Map<string, Promise<any>>();
/** One request a file, however many places ask for it. A failure is forgotten so it can be tried again. */
export function get<T>(path: string): Promise<T> {
	let p = kept.get(path);
	if (!p) {
		p = resource(path.slice('/data/'.length)).then(t => JSON.parse(t));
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
	l: string; t: string; pos: string; gloss: string; def: string[]; n: number;
	f: string[]; r: [string, number][];
	/** book, chapter, verse, order in the verse, form, rendering (-1: none of its own), parsing, meaning (-1: not told apart),
	 *  where its English begins in the verse (-1: none) */
	u: [number, number, number, number, number, number, number, number, number][];
	/** the parsing codes its uses have, commonest first */
	p: string[];
	/** the meanings or people one number stands for, when there is more than one */
	x?: [id: string, l: string, t: string, pos: string, gloss: string, n: number][];
	/** Brown, Driver and Briggs in outline: the entry's letter, then its lines, each with a depth and a label */
	bdb?: [letter: string, lines: [depth: number, label: string, text: string][]][];
};

/** What separate work says of each word (pipeline/words.py). A row stops at its last cell that says something. */
export type Row = [
	sense?: string | 0,
	/** the word with its parts divided by strokes, and each part's number and parsing */
	pieces?: [text: string, lemma: string, morph: string] | 0,
	/** a source that numbers the word otherwise, and its number */
	numbers?: Partial<Record<'n1904' | 'step' | 'oshb', string>> | 0,
	/** 0 not compared, 1 nothing in conflict, else how far apart (2 broader, 3 in conflict) and the other source's code */
	parsing?: 0 | 1 | [2 | 3, string],
	/** one bit an edition, in the order of Evidence.editions */
	editions?: number,
	/** the English it is tied to, and which of the verse's words those are */
	english?: [text: string, tokens: number[]] | 0,
	written?: [written: string, read: string] | 0
];
export type Evidence = { book: string; chapter: number; editions?: string[]; parsing: Record<string, string>; words: Record<string, Row[]> };
export const evidence = (slug: string, c: number) => get<Evidence>(`/data/evidence/${slug}/${c}.json`);
export const parsingWords = () => get<Record<string, string>>('/data/parsing.json');
/** Nothing for a number the lexicon does not use. Strong's leaves gaps, and a gap can be a whole file. */
export async function word(s: string): Promise<Word | undefined> {
	const path = `/data/word/${s[0]}${Math.floor(+s.slice(1).replace(/\D/g, '') / 10)}.json`;
	const shards = await get<string[]>('/data/word-shards.json');
    if (!shards.includes(path.split('/').at(-1)!)) return undefined;
    return (await get<Record<string, Word>>(path))[s];
}
export async function passage(slug: string, c: number, v1: number, v2 = v1) {
	const t = (await bookText(slug))[c] ?? {};
	const out: { v: number; t: string }[] = [];
	for (let v = v1; v <= v2; v++) if (t[v]) out.push({ v, t: t[v] });
	return out;
}
