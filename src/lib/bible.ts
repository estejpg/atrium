import library from './library.json';

export type Book = { slug: string; name: string; short: string; group: string; ch: number; vv: number[]; i: number };
/** [English, before, after, original, transliteration, parsing, Strong's, order in the original, state, supplied?, note?]
 *  state 1 = not translated, 2 = carried by a neighbouring phrase */
export type Token = [string, string, string, string, string, string, string, number, number, string?, number?];
export type Ref = [label: string, slug: string, ch: number, v1: number, v2: number];
export type Run = { v: number; n?: 1; t: Token[] };
export type Block = { k: string; t?: string; x?: Ref[]; r?: Run[] };
export type Chapter = { b: string; c: number; n: number; lang: string[]; blocks: Block[]; notes: { v: number; h: string }[]; p: Record<string, string> };

export const books: Book[] = (library as Omit<Book, 'i'>[]).map((b, i) => ({ ...b, i }));
export const bySlug = new Map(books.map((b) => [b.slug, b]));

export const groups = [
	{ id: 'law', name: 'Law', t: 'ot' },
	{ id: 'history', name: 'History', t: 'ot' },
	{ id: 'wisdom', name: 'Wisdom', t: 'ot' },
	{ id: 'prophets', name: 'Prophets', t: 'ot' },
	{ id: 'gospels', name: 'Gospels and Acts', t: 'nt' },
	{ id: 'paul', name: 'Letters of Paul', t: 'nt' },
	{ id: 'letters', name: 'General letters', t: 'nt' }
].map((g) => ({ ...g, books: books.filter((b) => b.group === g.id) }));

export const testament = (b: Book) => (b.i < 39 ? 'ot' : 'nt');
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
	const o = books[b.i + d];
	return o ? { b: o, c: d === 1 ? 1 : o.ch } : null;
}

/* --- typed references ---------------------------------------------------- */
const ALIAS: Record<string, string> = {
	jn: 'john', jhn: 'john', mt: 'matthew', mk: 'mark', mrk: 'mark', lk: 'luke', ro: 'romans', rm: 'romans', gn: 'genesis', ex: 'exodus', lv: 'leviticus', nm: 'numbers', dt: 'deuteronomy',
	jgs: 'judges', jdg: 'judges', ps: 'psalms', psalm: 'psalms', pss: 'psalms', prv: 'proverbs', qoh: 'ecclesiastes', sg: 'song-of-solomon', song: 'song-of-solomon', sos: 'song-of-solomon', canticles: 'song-of-solomon',
	songofsongs: 'song-of-solomon', ez: 'ezekiel', ezk: 'ezekiel', dn: 'daniel', jas: 'james', jms: 'james', phil: 'philippians', php: 'philippians', phlm: 'philemon', phm: 'philemon', heb: 'hebrews', rv: 'revelation', apocalypse: 'revelation',
	'1cor': '1-corinthians', '2cor': '2-corinthians', '1jn': '1-john', '2jn': '2-john', '3jn': '3-john', '1kgs': '1-kings', '2kgs': '2-kings', '1sm': '1-samuel', '2sm': '2-samuel', '1pt': '1-peter', '2pt': '2-peter', '1thes': '1-thessalonians', '2thes': '2-thessalonians', '1tm': '1-timothy', '2tm': '2-timothy', ti: 'titus'
};
const flat = (s: string) => s.toLowerCase().replace(/^(i{1,3})\s+(?=[a-z])/, (_, x) => x.length + ' ').replace(/[\s.\-]+/g, '');
const KEYS = books.map((b) => ({ b, full: flat(b.name), short: flat(b.short) }));

export function findBooks(q: string): Book[] {
	const k = flat(q);
	if (!k) return [];
	const exact = ALIAS[k] ?? KEYS.find((x) => x.short === k || x.full === k)?.b.slug;
	const rest = KEYS.filter((x) => x.full.startsWith(k) || x.short.startsWith(k)).concat(k.length > 2 ? KEYS.filter((x) => !x.full.startsWith(k) && x.full.includes(k)) : []);
	const list = [...new Set([...(exact ? [bySlug.get(exact)!] : []), ...rest.map((x) => x.b)])];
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
