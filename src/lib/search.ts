/* Search over the text as published: one file a language (pipeline/search.py), read once,
   scanned in full for every search. 31,000 verses take a few milliseconds, every count is
   exact, and the same files will serve offline reading. */
import { resource } from './edition.ts';
import { books, groups, testament, type Book } from './bible.ts';
import { word, type Word } from './data.ts';

export type Lang = 'en' | 'grc' | 'hbo';
export const LANGS: [Lang, string][] = [['en', 'English'], ['grc', 'Greek'], ['hbo', 'Hebrew and Aramaic']];

export type Verse = {
	b: number; c: number; v: number; text: string;
	/** every word folded, with a space either side, so a word is ' word ' */
	keys: string;
	/** the original only: its words, and each word's transliteration, folded */
	words?: string[]; trs?: string[]; tr?: string;
};

const FINAL: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
/** A word as a reader would type it: no accents, vowel points or capitals, final letters as any other. */
export function fold(s: string) {
	return s.normalize('NFD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase() // Cf: a joiner inside 77 Hebrew words is not a break
		.replace(/[·ʾʿ’'ʼ]/g, '').replace(/ς/g, 'σ').replace(/[ךםןףץ]/g, (c) => FINAL[c]).replace(/ə/g, 'e')
		.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

async function lines(name: string) {
	return (await resource(`search/${name}.tsv`)).split('\n').filter(Boolean);
}
const kept = new Map<Lang, Promise<Verse[]>>();
export function load(lang: Lang): Promise<Verse[]> {
	let p = kept.get(lang);
	if (!p) {
		p = lines(lang).then((all) => {
			const out: Verse[] = [];
			for (const line of all) {
				const [b, c, v, text, tr] = line.split('\t');
				const x: Verse = { b: +b, c: +c, v: +v, text, keys: ` ${fold(text)} ` };
				if (tr !== undefined) { x.words = text.split(' '); x.trs = tr.split(' '); x.tr = ` ${tr} `; }
				out.push(x);
			}
			return out;
		});
		p.catch(() => kept.delete(lang));
		kept.set(lang, p);
	}
	return p;
}

/* --- what was asked ---------------------------------------------------------- */
export type Term = { w: string; pre: boolean; not: boolean; tr: boolean; phrase: boolean };
export type Query = { terms: Term[]; strongs: string[] };
const STRONG = /^([GH])0*(\d{1,4})([a-z]?)$/i;

/** Words, "a phrase", pre*, -not, and Strong's numbers; Latin letters in Greek or Hebrew search the transliteration. */
export function parse(q: string, lang: Lang): Query {
	const terms: Term[] = [], strongs: string[] = [];
	for (const m of q.matchAll(/(-?)(?:"([^"]*)"?|“([^”]*)”?|(\S+))/g)) {
		const not = !!m[1], quoted = m[2] ?? m[3];
		const raw = quoted ?? m[4] ?? '';
		const s = !not && quoted === undefined && raw.match(STRONG);
		if (s) { const n = s[1].toUpperCase() + s[2] + s[3].toLowerCase(); if (!strongs.includes(n)) strongs.push(n); continue; }
		const pre = quoted === undefined && raw.endsWith('*');
		const w = fold(raw);
		if (!w) continue;
		terms.push({ w, pre, not, tr: lang !== 'en' && /^[a-z0-9 ]+$/.test(w), phrase: w.includes(' ') });
	}
	return { terms, strongs };
}
/** The script a search is typed in, when it is not Latin. */
export function scriptOf(q: string): Lang | null {
	if (/[\u0590-\u05ff]/.test(q)) return 'hbo';
	if (/[\u0370-\u03ff\u1f00-\u1fff]/.test(q)) return 'grc';
	return null;
}

const has = (s: string, t: Term) => s.includes(t.pre ? ' ' + t.w : ` ${t.w} `);
const matches = (x: Verse, terms: Term[]) => terms.every((t) => has(t.tr ? x.tr! : x.keys, t) !== t.not);

/* --- the lexicon --------------------------------------------------------------- */
/** A line of the lexicon. `keys` holds its forms, transliterations and glosses, folded, two spaces between each. */
export type Entry = { s: string; l: string; t: string; gloss: string; n: number; keys: string };
let entriesKept: Promise<Entry[]> | null = null;
function entries() {
	entriesKept ??= lines('lex').then((all) => all.map((line) => {
		const [s, l, t, gloss, n] = line.split('\t');
		const names = [...l.split(','), ...t.replace(/[.\-]/g, '').split(','), ...gloss.split(/[:;,/]/)].map(fold);
		return { s, l, t, gloss, n: +n, keys: `  ${names.join('  ')}  ` };
	}));
	entriesKept.catch(() => (entriesKept = null));
	return entriesKept;
}
/** Every entry by its number, for the interlinear's dictionary forms and meanings. */
export const byNumber = () => entries().then((all) => new Map(all.map((e) => [e.s, e])));
/** The most used words of a language. */
export const commonest = (letter: 'G' | 'H', n: number) => entries().then((all) => all.filter((e) => e.s[0] === letter).sort((a, z) => z.n - a.n).slice(0, n));
/** Entries that have every word asked for: in Greek or Hebrew, in Latin letters, or as an English gloss.
 *  Those that are just what was typed come first (“love” finds “to love” so), then the most used. */
export async function lookup(terms: Term[], lang: Lang): Promise<Entry[]> {
	if (!terms.some((t) => !t.not)) return [];
	const whole = terms.map((t) => t.w).join(' ');
	const exact = (e: Entry) => +(e.keys.includes(`  ${whole}  `) || e.keys.includes(`  to ${whole}  `));
	return (await entries()).filter((e) => (lang === 'en' || e.s[0] === (lang === 'grc' ? 'G' : 'H')) && terms.every((t) => has(e.keys, t) !== t.not))
		.sort((a, z) => exact(z) - exact(a) || z.n - a.n);
}

/* --- where to look ------------------------------------------------------------- */
export type Scope = string; // '' for everything, 'ot', 'nt', a section id, or a book's slug
export function inScope(b: Book, s: Scope) { return !s || s === testament(b) || s === b.group || s === b.slug; }
export function scopeName(s: Scope) {
	if (!s) return 'all of Scripture';
	if (s === 'ot') return 'the Old Testament';
	if (s === 'nt') return 'the New Testament';
	const g = groups.find((x) => x.id === s);
	if (g) return g.name === 'Law' ? 'the Law' : g.name === 'Prophets' ? 'the Prophets' : g.name;
	return books.find((b) => b.slug === s)?.name ?? s;
}

/* --- the search -------------------------------------------------------------------- */
/** For a Strong's search: what to mark in each verse it finds. */
/** `at`: where in the verse its English begins and ends. */
export type Lemma = { s: string; forms: string[]; at: [number, number] | null; o: number };
export type Found = {
	query: Query; lang: Lang;
	/** every verse that matches, wherever it is; `hits` are those in scope */
	all: number; hits: Verse[]; byBook: number[];
	lemmas: Map<string, Lemma[]>; ms: number; empty: boolean;
	/** the Strong's numbers asked for, with the lexicon's entry for each it has */
	entries: { s: string; w?: Word }[];
	/** entries that match the words asked for */
	lexicon: Entry[];
};
const key = (b: number, c: number, v: number) => `${b}.${c}.${v}`;

export async function search(q: string, lang: Lang, scope: Scope): Promise<Found> {
	const query = parse(q, lang);
	const lemmas = new Map<string, Lemma[]>();
	const [verses, numbered, lexicon] = await Promise.all([load(lang), Promise.all(query.strongs.map((s) => word(s))), query.strongs.length ? [] : lookup(query.terms, lang)]);
	const t0 = performance.now();
	let only: Set<string> | null = null;
	query.strongs.forEach((s, i) => {
		const e = numbered[i], here = new Set<string>();
		for (const u of e?.u ?? []) {
			const k = key(u[0], u[1], u[2]);
			here.add(k);
			const list = lemmas.get(k) ?? [];
			list.push({ s, forms: [e!.f[u[4]]], at: u[5] >= 0 && u[8] >= 0 ? [u[8], u[8] + e!.r[u[5]][0].length] : null, o: u[3] });
			lemmas.set(k, list);
		}
		only = only ? new Set([...only].filter((k) => here.has(k))) : here;
	});
	const empty = !query.terms.some((t) => !t.not) && !query.strongs.length;
	const byBook = books.map(() => 0), hits: Verse[] = [];
	let all = 0;
	if (!empty) {
		for (const x of verses) {
			if (only && !(only as Set<string>).has(key(x.b, x.c, x.v))) continue;
			if (!matches(x, query.terms)) continue;
			all++; byBook[x.b]++;
			if (inScope(books[x.b], scope)) hits.push(x);
		}
	}
	return { query, lang, all, hits, byBook, lemmas, ms: performance.now() - t0, empty, entries: query.strongs.map((s, i) => ({ s, w: numbered[i] })), lexicon };
}

let englishKept: Promise<Map<string, string>> | null = null;
/** The English of every verse, to set under a Greek or Hebrew result. */
export function englishOf() {
	englishKept ??= load('en').then((vs) => new Map(vs.map((x) => [key(x.b, x.c, x.v), x.text])));
	englishKept.catch(() => (englishKept = null));
	return englishKept;
}
export const verseKey = (x: Verse) => key(x.b, x.c, x.v);

/* --- marking what matched ------------------------------------------------------------ */
export type Seg = { t: string; m: boolean };
type Unit = { a: number; z: number; keys: string[]; tr?: string };
const WORD = /[\p{L}\p{M}\p{N}’'ʼ·ʾʿ]+/gu;

/** Which units a search marks: each word, prefix or phrase wherever it occurs. */
function marked(units: Unit[], terms: Term[], extra: (u: Unit) => boolean) {
	const on = units.map(extra);
	for (const t of terms) {
		if (t.not) continue;
		const ws = t.w.split(' ');
		const seq = units.flatMap((u, i) => (t.tr ? [{ i, k: u.tr ?? '' }] : u.keys.map((k) => ({ i, k }))));
		for (let s = 0; s + ws.length <= seq.length; s++) {
			if (ws.every((w, j) => (t.pre && j === ws.length - 1 ? seq[s + j].k.startsWith(w) : seq[s + j].k === w))) for (let j = 0; j < ws.length; j++) on[seq[s + j].i] = true;
		}
	}
	return on;
}

/** English: the verse in pieces, with what matched marked. */
export function markEnglish(text: string, terms: Term[], lemma: Lemma[] = []): Seg[] {
	const units: Unit[] = [...text.matchAll(WORD)].map((m) => ({ a: m.index!, z: m.index! + m[0].length, keys: fold(m[0]).split(' ').filter(Boolean) }));
	// a Strong's search marks the English that translates the word
	const spans = lemma.flatMap((l) => (l.at ? [l.at] : []));
	const on = marked(units, terms, (u) => spans.some(([a, z]) => u.a < z && u.z > a));
	const out: Seg[] = [];
	let at = 0;
	units.forEach((u, i) => {
		if (!on[i]) return;
		const joinPrev = out.length && out.at(-1)!.m && /^\s+$/.test(text.slice(at, u.a)) && on[i - 1];
		if (joinPrev) { out.at(-1)!.t += text.slice(at, u.z); at = u.z; return; }
		if (u.a > at) out.push({ t: text.slice(at, u.a), m: false });
		out.push({ t: text.slice(u.a, u.z), m: true });
		at = u.z;
	});
	if (at < text.length) out.push({ t: text.slice(at), m: false });
	return out;
}

/** The original: its words, each marked or not, and whether a space follows it (none after a maqqef). */
export function markOriginal(x: Verse, terms: Term[], lemma: Lemma[] = []): { t: string; m: boolean; sp: boolean }[] {
	const forms = new Set(lemma.flatMap((l) => l.forms.map(fold)));
	const units: Unit[] = x.words!.map((w, i) => ({ a: i, z: i, keys: fold(w).split(' ').filter(Boolean), tr: x.trs![i] }));
	const on = marked(units, terms, (u) => forms.has(u.keys.join(' ')));
	return x.words!.map((w, i) => ({ t: w, m: on[i], sp: !w.endsWith('־') }));
}

/** Notes of the reader's own that have every word asked for. */
export function noteMatches(note: string, terms: Term[]) {
	const k = ` ${fold(note)} `;
	const use = terms.filter((t) => !t.tr);
	return use.some((t) => !t.not) && use.every((t) => has(k, t) !== t.not);
}
