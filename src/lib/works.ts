/* The library beyond Scripture. works.json (written by pipeline/library/build.py) lists every work in brief and is
   bundled with the site; contents, texts and rights are files loaded when a work is opened. See docs/LIBRARY.md. */
import data from './works.json';
import { get } from './data.ts';
import { bySlug, cite as citeVerse } from './bible.ts';

/** [id, language, name, 'notes' for an editor's notes, which are never opened as the text] */
export type Brief = [id: string, lang: string, name: string, notes?: string];
export type Work = {
	id: string; title: string; short?: string; aka?: string[]; author?: string; date?: string; year: number;
	shelf: string; group: string; also?: string[]; n: number; eds: Brief[];
	/** its first page; or, for a work that is only linked to, its official text */
	first?: string; out?: string; i: number;
};
export type Shelf = { id: string; name: string; line: string; groups: { name: string; works: string[] }[] };
/** `url`: a page of an official text elsewhere. A node with neither only names a part. */
export type Node = { label: string; short?: string; title?: string; page?: string; url?: string; kids?: Node[] };
export type Check = { kind: string; against: string; url?: string; match?: number; of?: number; percent?: number; unit?: string; note?: string; date: string };
export type Edition = {
	id: string; lang: string; title: string; by: string; year: string; publisher?: string; kind: string; name?: string; licence: string; digital: string; terms: string; proof: string; scan?: string;
	sources: string[]; gaps?: string[]; notes?: string; checks: Check[]; lacks?: string[];
};
export type Link = { label: string; url: string; page?: string };
export type Full = { id: string; title: string; short?: string; author?: string; date?: string; about: string; unit?: string; links?: Link[]; /** who holds a text that is not kept here, and where it is */ elsewhere?: string; editions: Edition[] };
export type Block = { k: string; l?: number; id?: string; n?: string; t?: string };
export type Near = { page: string; label: string; title?: string };
export type Page = { id: string; label: string; title?: string; src?: { p?: string; url?: string }; blocks: Block[]; notes?: Record<string, string>; up: Node[]; prev?: Near; next?: Near };

export const shelves = data.shelves as Shelf[];
export const works = (data.works as unknown as Omit<Work, 'i'>[]).map((w, i) => ({ ...w, i })) as Work[];
export const byId = new Map(works.map((w) => [w.id, w]));
export const shelfOf = (id: string) => shelves.find((s) => s.id === id)!;
export const ICONS: Record<string, string> = { fathers: 'lamp', creeds: 'scroll', councils: 'dome', aquinas: 'quill', confessions: 'quill', catechisms: 'book' };

export const toc = (work: string) => get<Node[]>(`/data/lib/${work}/toc.json`);
export const full = (work: string) => get<Full>(`/data/lib/${work}/work.json`);
export const pageOf = (work: string, ed: string, page: string) => get<Page>(`/data/lib/${work}/${ed}/${page}.json`);

/** A work of one page opens there; a longer one opens at its contents. */
export const at = (w: Work, page?: string, id = '') => `/read/${w.id}${page || (w.n === 1 && w.first) ? '/' + (page || w.first) : ''}${id && '#' + id}`;
/** Project Gutenberg asks for links to a book's own page, never to its files. */
export const visit = (url: string) => url.replace(/^https?:\/\/(?:www\.)?gutenberg\.org\/(?:files|cache\/epub|ebooks)\/(\d+).*$/, (_, id) => new URL('/ebooks/' + id, url).href);
export const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');

/* --- names -------------------------------------------------------------------- */
const LANGS: Record<string, string> = { en: 'English', la: 'Latin', grc: 'Greek', de: 'German', fr: 'French', nl: 'Dutch', syr: 'Syriac', it: 'Italian', es: 'Spanish', ru: 'Russian', cop: 'Coptic', hbo: 'Hebrew' };
export const language = (l: string) => LANGS[l] ?? l;
/** What to call an edition among the others: its language, or its translator where two share one. */
export function edName(w: Work, id: string) {
	const e = w.eds.find((x) => x[0] === id);
	if (!e) return id;
	return e[3] || w.eds.filter((x) => x[1] === e[1] && !x[3]).length > 1 ? e[2] : language(e[1]);
}
/** The languages a work can be read in. */
export const langsOf = (w: Work) => [...new Set(w.eds.filter((e) => !e[3]).map((e) => language(e[1])))];

/** “Question 2”, but nothing where the page is the whole work. */
export const pageName = (w: Work, p: { label: string }) => (w.n === 1 ? '' : p.label);
export const placeName = (w: Work, p: Page) => [w.title, ...(w.n === 1 ? [] : [...p.up.filter((u) => u.short).map((u) => u.label), p.label])].join(', ');
const PART: Record<string, string> = { sed: 'On the contrary', resp: 'Answer' };
/** “Article 3, Objection 1”, for a passage by its id. */
export function passageName(p: Page, id: string) {
	const i = p.blocks.findIndex((b) => b.id === id);
	if (i < 0) return '';
	const b = p.blocks[i], own = b.n || PART[b.k] || '';
	if (b.k === 'h') return own || plain(b.t ?? '');
	let h: Block | undefined;
	for (let j = i; j >= 0 && !h; j--) if (p.blocks[j].k === 'h') h = p.blocks[j];
	const head = h ? h.n || plain(h.t ?? '') : '';
	return [head, /^[\d.]+$/.test(own) ? `${head ? '' : '§ '}${own}` : own].filter(Boolean).join(', ').replace(/, ([\d.]+)$/, head && /\d$/.test(head) ? '.$1' : ', $1');
}

/* --- setting the text ---------------------------------------------------------- */
export const plain = (t: string) => t.replace(/<a data-n="[^"]*"><\/a>/g, '').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export type Ref = { slug: string; c: number; v1?: number; v2?: number; c2?: number };
export function ref(r: string): Ref | null {
	const m = r.match(/^([a-z0-9-]+)\.(\d+)(?:\.(\d+)(?:-(?:(\d+)\.)?(\d+))?)?$/);
	return m ? { slug: m[1], c: +m[2], v1: m[3] ? +m[3] : undefined, c2: m[4] ? +m[4] : undefined, v2: m[5] ? +m[5] : undefined } : null;
}
export const refHref = (r: Ref) => `/bible/${r.slug}/${r.c}${r.v1 ? `#${r.v1}${r.v2 && !r.c2 ? `-${r.v2}` : ''}` : ''}`;
export function refName(r: Ref) {
	const b = bySlug.get(r.slug);
	if (!b) return '';
	const c = citeVerse(b, r.c);
	return !r.v1 ? c : r.c2 ? `${c}:${r.v1}–${r.c2}:${r.v2}` : `${c}:${r.v1}${r.v2 && r.v2 !== r.v1 ? `–${r.v2}` : ''}`;
}
/** The library's own marks as links a browser follows. `ed` keeps the notes of two editions apart. */
export const setText = (t: string, ed: string) => t
	.replace(/<a data-n="([^"]+)"><\/a>/g, (_, n) => `<a class="nc" id="${ed}-c${n}" href="#${ed}-n${n}" data-n="${n}" aria-label="Note ${n}">${n}</a>`)
	.replace(/<a data-r="([^"]+)">/g, (_, x) => { const r = ref(x); return r && bySlug.has(r.slug) ? `<a class="ref" href="${refHref(r)}" data-r="${x}">` : '<a>'; })
	.replace(/<a data-x="([^"]+)">/g, (_, x) => `<a class="ref" href="/read/${x}">`);

/** Two editions as rows, cut at the passages they share (the same id, in the same order in both). */
export function rows(a: Block[], b: Block[]): { a: Block[]; b: Block[] }[] {
	const place = new Map(b.flatMap((x, i) => (x.id ? [[x.id, i] as const] : [])));
	const pairs = a.flatMap((x, i) => (x.id && place.has(x.id) ? [[i, place.get(x.id)!] as const] : []));
	// where the order differs, the longest run in which it does not
	const tails: number[] = [], prev: number[] = [];
	pairs.forEach(([, j], k) => {
		let lo = 0, hi = tails.length;
		while (lo < hi) { const mid = (lo + hi) >> 1; if (pairs[tails[mid]][1] < j) lo = mid + 1; else hi = mid; }
		prev[k] = lo ? tails[lo - 1] : -1; tails[lo] = k;
	});
	const cuts: (readonly [number, number])[] = [];
	for (let k = tails.at(-1) ?? -1; k >= 0; k = prev[k]) cuts.unshift(pairs[k]);
	const out: { a: Block[]; b: Block[] }[] = [];
	let i = 0, j = 0;
	for (const [x, y] of [...cuts, [a.length, b.length] as const]) {
		if (x > i || y > j) out.push({ a: a.slice(i, x), b: b.slice(j, y) });
		i = x; j = y;
	}
	return out;
}
