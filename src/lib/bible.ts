import library from './library.json';
import deuterocanon from './deuterocanon.json';


/** The books after the 66 (`canon`: who receives them; `about`: the same in a sentence; `v0`: the first verse of a chapter where it is not 1). */
export type Book = { slug: string; name: string; short: string; group: string; ch: number; vv: number[]; i: number; canon?: 'dc' | 'orth' | 'app'; about?: string; part?: string; after?: string; v0?: number[] };
/** What the mark beside a book after the 66 is and means, and whose statement that is. */
export const CANON: Partial<Record<NonNullable<Book['canon']>, { mark: string }>> = {};
/** [English, before, after, original, transliteration, parsing, Strong's, order in the original, state, supplied?, note?]
 *  state 1 = not translated, 2 = carried by a neighbouring phrase, 3 = unresolved */
export type Token = [string, string, string, string, string, string, string, number, number, string?, number?];
export type Ref = [label: string, slug: string, ch: number, v1: number, v2: number];
export type Run = { v: number; n?: 1; t: Token[] };
export type Block = { k: string; t?: string; x?: Ref[]; r?: Run[] };
export type Chapter = { b: string; c: number; n: number; lang: string[]; blocks: Block[]; notes: { v: number; h: string }[]; p: Record<string, string> };

/** `i` is a book's place in the files, which never moves: the 66 first. Reading order is `inOrder`. */
export const books: Book[] = ([...library, ...deuterocanon] as Omit<Book, 'i'>[]).map((b, i) => ({ ...b, i }));
export const inOrder: Book[] = books.slice(0, 66);
// a book may follow one listed after it, so go round until every one has its place
for (let left = books.slice(66); left.length; ) {
	const wait = left.filter((b) => { const i = inOrder.findIndex((x) => x.slug === b.after); if (i >= 0) inOrder.splice(i + 1, 0, b); return i < 0; });
	if (wait.length === left.length) throw new Error(`No book goes before ${wait.map((b) => b.name).join(', ')}`);
	left = wait;
}
const rank = new Map(inOrder.map((b, n) => [b, n]));
export const byOrder = (a: Book, z: Book) => rank.get(a)! - rank.get(z)!;
export const bySlug = new Map(books.map((b) => [b.slug, b]));

export const groups = [
	{ id: 'law', name: 'Law', t: 'ot' },
	{ id: 'history', name: 'History', t: 'ot' },
	{ id: 'wisdom', name: 'Wisdom', t: 'ot' },
	{ id: 'prophets', name: 'Prophets', t: 'ot' },
	{ id: 'gospels', name: 'Gospels and Acts', t: 'nt' },
	{ id: 'paul', name: 'Letters of Paul', t: 'nt' },
	{ id: 'letters', name: 'General letters', t: 'nt' }
].map((g) => ({ ...g, books: inOrder.filter((b) => b.group === g.id) }));

const part = new Map(groups.map((g) => [g.id, g.t]));
export const testament = (b: Book) => part.get(b.group)!;
export const langName = (code: string) => ({ grc: 'Greek', hbo: 'Hebrew', arc: 'Aramaic' })[code] ?? '';
export const htmlLang = (code: string) => ({ grc: 'grc', hbo: 'hbo', arc: 'arc' })[code] ?? 'en';

export const chapterName = (b: Book, c: number) => (b.slug === 'psalms' ? `Psalm ${c}` : b.ch === 1 ? b.name : `${b.name} ${c}`);

/** 1,2,3,7 -> "1–3, 7" */
export function spans(vs: number[]) {
	const out: string[] = [];
	const s = [...vs].sort((a, z) => a - z);
	for (let i = 0; i < s.length; i++) {
		const a = s[i];
		while (s[i + 1] === s[i] + 1) i++;
		out.push(a === s[i] ? `${a}` : `${a}–${s[i]}`);
	}
	return out.join(', ');
}
export const cite = (b: Book, c: number, vs: number[] = []) => `${b.slug === 'psalms' ? 'Psalm' : b.name} ${c}${vs.length ? ':' + spans(vs) : ''}`;
export const href = (slug: string, c: number, v1?: number, v2?: number) => `/bible/${slug}/${c}${v1 ? `#${v1}${v2 && v2 !== v1 ? `-${v2}` : ''}` : ''}`;

export function neighbour(b: Book, c: number, d: 1 | -1): { b: Book; c: number } | null {
	const n = c + d;
	if (n >= 1 && n <= b.ch) return { b, c: n };
	const o = inOrder[rank.get(b)! + d];
	return o ? { b: o, c: d === 1 ? 1 : o.ch } : null;
}

/* --- typed references ---------------------------------------------------- */
const ALIAS: Record<string, string> = {
	jn: 'john', jhn: 'john', mt: 'matthew', mk: 'mark', mrk: 'mark', lk: 'luke', ro: 'romans', rm: 'romans', gn: 'genesis', ex: 'exodus', lv: 'leviticus', nm: 'numbers', dt: 'deuteronomy',
	jgs: 'judges', jdg: 'judges', ps: 'psalms', psalm: 'psalms', pss: 'psalms', prv: 'proverbs', qoh: 'ecclesiastes', sg: 'song-of-solomon', song: 'song-of-solomon', sos: 'song-of-solomon', canticles: 'song-of-solomon',
	songofsongs: 'song-of-solomon', ez: 'ezekiel', ezk: 'ezekiel', dn: 'daniel', jas: 'james', jms: 'james', phil: 'philippians', php: 'philippians', phlm: 'philemon', phm: 'philemon', heb: 'hebrews', rv: 'revelation', apocalypse: 'revelation',
	'1cor': '1-corinthians', '2cor': '2-corinthians', '1jn': '1-john', '2jn': '2-john', '3jn': '3-john', '1kgs': '1-kings', '2kgs': '2-kings', '1sm': '1-samuel', '2sm': '2-samuel', '1pt': '1-peter', '2pt': '2-peter', '1thes': '1-thessalonians', '2thes': '2-thessalonians', '1tm': '1-timothy', '2tm': '2-timothy', ti: 'titus',
	tb: 'tobit', tob: 'tobit', jdt: 'judith', jth: 'judith', wis: 'wisdom', ws: 'wisdom', wisdomofsolomon: 'wisdom', sir: 'sirach', ecclus: 'sirach', ecclesiasticus: 'sirach', bar: 'baruch', '1mc': '1-maccabees', '2mc': '2-maccabees', '3mc': '3-maccabees', '4mc': '4-maccabees',
	'1mac': '1-maccabees', '2mac': '2-maccabees', greekesther: 'esther-greek', azariah: 'song-of-the-three', prayerofazariah: 'song-of-the-three', belandthedragon: 'bel', letterofjeremiah: 'baruch'
};
const flat = (s: string) => s.toLowerCase().replace(/^(i{1,3})\s+(?=[a-z])/, (_, x) => x.length + ' ').replace(/[\s.\-]+/g, '');
const KEYS = books.map((b) => ({ b, full: flat(b.name), short: flat(b.short) }));

export function findBooks(q: string): Book[] {
	const k = flat(q);
	if (!k) return [];
	const exact = bySlug.get(ALIAS[k]) ?? KEYS.find((x) => x.short === k || x.full === k)?.b;
	const rest = KEYS.filter((x) => x.full.startsWith(k) || x.short.startsWith(k)).concat(k.length > 2 ? KEYS.filter((x) => !x.full.startsWith(k) && x.full.includes(k)) : []);
	const list = [...new Set([...(exact ? [exact] : []), ...rest.map((x) => x.b)])];
	return list;
}

export function parse(q: string): { b: Book; c?: number; v1?: number; v2?: number } | null {
	const m = q.trim().match(/^((?:[1-3]|i{1,3})?\s*[a-z][a-z .\-]*?)\s*\.?\s*(\d+)?(?:\s*[:.,\s]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/i);
	if (!m) return null;
	const b = findBooks(m[1])[0];
	if (!b) return null;
	let c = m[2] ? +m[2] : undefined, v1 = m[3] ? +m[3] : undefined, v2 = m[4] ? +m[4] : undefined;
	if (b.ch === 1 && c && !v1) [c, v1] = [1, c];
	if (c && (c < 1 || c > b.ch)) return null;
	if (c && v1 && v1 > b.vv[c - 1]) v1 = v2 = undefined;
	if (c && v2) v2 = Math.min(v2, b.vv[c - 1]);
	return { b, c, v1, v2 };
}

/* --- setting words -------------------------------------------------------- */
/** Whether a space goes between what is already set and the next piece. */
export const spaced = (prev: string, next: string) => !!prev && !/[—“‘(]$/.test(prev) && !/^[—,.;:!?”’)]/.test(next);
export const english = (t: Token) => t[1] + t[0] + t[2];

/** The verses of a chapter with every word, whichever paragraph it sits in. */
export function verseTokens(ch: Chapter): Map<number, Token[]> {
	const m = new Map<number, Token[]>();
	for (const k of ch.blocks) for (const r of k.r ?? []) m.set(r.v, [...(m.get(r.v) ?? []), ...r.t]);
	return m;
}
export const inOriginal = (ts: Token[]) => ts.filter((t) => t[3]).sort((a, z) => a[7] - z[7]);
export const verseText = (ts: Token[]) => {
	let s = '';
	for (const t of ts) {
		const p = english(t);
		if (p) s += (spaced(s, p) ? ' ' : '') + p;
	}
	return s;
};
export const bareWord = (g: string) => g.replace(/(?<=[׃\s])\s*[פס]$/, '').replace(/[׃׀.,;·:\s]+$/, '').trim();

export const kwic = (text: string, at: number, length: number): string[] => (at < 0 ? [text] : [text.slice(0, at), text.slice(at, at + length), text.slice(at + length)]);
