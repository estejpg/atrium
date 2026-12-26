/* Finding a place by name, for the go-to box and the sidebar: "ST I-II 94", "Nicaea canon 6", "Westminster 1.4",
   "CCC 1066", an author, or words of a title or heading. Words of the text itself are for the search page. */
import { asset } from '$app/paths';
import { get } from './data.ts';
import { fold } from './search.ts';
import { at, host, shelfOf, shelves, works, type Node, type Work } from './works.ts';

/** `sub` always says whose it is and on which shelf: Augustine's Confessions are not the confessions of faith.
 *  `out`: an official text elsewhere. */
export type Hit = { href: string; label: string; sub: string; shelf: string; out?: boolean };
const join = (...xs: (string | undefined)[]) => xs.filter(Boolean).join(' · ');
const of = (w: Work) => join(w.author, shelfOf(w.shelf).name);

const flat = (s: string) => fold(s.replace(/[-–.:,]/g, ' '));
const NAMES = works.map((w) => ({ w, names: [w.title, w.short, ...(w.aka ?? [])].filter((x) => x).map((x) => flat(x!).replace(/^(the|a) /, '')), words: ` ${flat([w.title, w.short, w.author, ...(w.aka ?? [])].join(' '))}` }));
const link = (w: Work): Hit => ({ href: at(w), label: w.title, sub: join(of(w), w.first ? w.date : w.out ? `official text at ${host(w.out)}` : 'not kept here'), shelf: w.shelf });

/** Shelves by name. */
export const shelved = (q: string): Hit[] => { const k = flat(q); return k ? shelves.filter((s) => ` ${flat(s.name)}`.includes(' ' + k)).map((s) => ({ href: `/shelf/${s.id}`, label: s.name, sub: 'shelf', shelf: s.id })) : []; };
/** Works by title, short name, other name or author. */
export function named(q: string): Hit[] {
	const k = flat(q).replace(/^(the|a) /, '');
	if (!k) return [];
	const ws = k.split(' ');
	const score = (x: (typeof NAMES)[0]) => (x.names.includes(k) ? 0 : x.names.some((n) => n.startsWith(k)) ? 1 : 2);
	return NAMES.filter((x) => ws.every((t) => x.words.includes(' ' + t))).sort((a, z) => score(a) - score(z)).map((x) => link(x.w));
}

/* --- citations ------------------------------------------------------------------- */
const HINT: Record<string, string> = { q: 'q', qq: 'q', question: 'q', a: 'a', art: 'a', article: 'a', articles: 'a', c: 'c', can: 'c', canon: 'c', canons: 'c', ch: '', cap: '', chap: '', chapter: '', bk: '', book: '', sess: '', session: '', pt: '', part: '', sec: '', section: '', par: '', para: '', paragraph: '', no: '', n: '', '§': '', '§§': '' };
const NUMBER = /^(\d+[a-z]?|[ivxlc]+)([-–](\d+|[ivxlc]+))?$|^\d+a\d*ae?$|^suppl?$|^prol\w*$/;
const ROMAN: [number, string][] = [[100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
const roman = (n: number) => { let s = ''; for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; } return s; };
const arabic = (s: string) => { let n = 0; for (const [v, r] of ROMAN) while (s.startsWith(r)) { n += v; s = s.slice(r.length); } return s ? '' : String(n); };
/** The ways one number may be printed: 14, xiv; I-II, 1-2, 1a2ae. */
function ways(t: string) {
	t = t.toLowerCase().replace('–', '-').replace(/^(\d)a(?:(\d)ae?)?$/, (_, a, b) => (b ? `${a}-${b}` : a));
	const parts = t.split('-');
	return new Set([t, parts.map((x) => (/^\d+$/.test(x) ? roman(+x) : x)).join('-'), parts.map((x) => (/^[ivxlc]+$/.test(x) ? arabic(x) : x)).join('-')]);
}
type Step = { hint: string; n: string };
const spread = (ns: Node[]): Node[] => ns.flatMap((n) => (n.short ? [n] : [...(n.page || n.url ? [n] : []), ...spread(n.kids ?? [])]));
function step(ns: Node[], n: string): Node | undefined {
	const w = ways(n), all = spread(ns);
	return all.find((x) => w.has((x.short ?? '').toLowerCase().replace(/\.$/, '').replace('–', '-')))
		?? all.find((x) => { const m = x.short?.match(/^(\d+)[–-](\d+)$/); return m && /^\d+$/.test(n) && +n >= +m[1] && +n <= +m[2]; });
}
type Places = Record<string, [id: string, n: string][]>;
/** The passage of a page that these numbers name. */
function passage(list: [string, string][], page: string, steps: Step[]): [string, string] | undefined {
	const nums = steps.map((s) => s.n.toLowerCase()), hint = steps[0].hint, one = nums[0], all = nums.join('.');
	const by = (f: (id: string, n: string) => boolean) => list.find(([id, n]) => f(id, n.toLowerCase()));
	const last = (n: string) => n.match(/([\divxlc]+)\.?$/)?.[1] ?? '';
	return by((id) => id === all || id === `${page}.${all}`) ?? (hint && nums.length > 1 ? by((id) => id === `${hint}${all}`) : undefined)
		?? (hint ? by((id) => id === `${hint}${one}`) : undefined) ?? by((id) => id === one || id === `${page}.${one}`)
		?? by((id) => ['a', 'c', 'q', 's'].some((p) => id === p + one)) ?? by((_, n) => ways(one).has(last(n)));
}
/** A work and the numbers after it. The same words may name more than one work: each is offered. */
export async function cited(q: string): Promise<Hit[]> {
	const ts = q.toLowerCase().replace(/([a-z§])\.(?=\s|\d|$)/g, '$1 ').replace(/(\d)[.:,](?=\s*[\da-z])/g, '$1 ').replace(/[,;:]/g, ' ').replace(/§+/g, ' § ').trim().split(/\s+/);
	let cut = ts.length;
	while (cut > 1 && (NUMBER.test(ts[cut - 1]) || ts[cut - 1] in HINT)) cut--;
	// "1 Clement 5": the head takes back what it needs to name a work
	for (; cut < ts.length; cut++) {
		const head = flat(ts.slice(0, cut).join(' ')).replace(/^the /, '');
		const exact = NAMES.filter((x) => x.names.includes(head)), found = exact.length ? exact : NAMES.filter((x) => x.names.some((n) => n.startsWith(head + ' ')) || (head.length > 3 && x.names.some((n) => n.startsWith(head) || n.includes(' ' + head))));
		const steps: Step[] = [];
		let hint = '';
		for (const t of ts.slice(cut)) if (t in HINT && !(NUMBER.test(t) && !HINT[t] && t !== 'c')) hint = HINT[t]; else { steps.push({ hint, n: t }); hint = ''; }
		if (!found.length || !steps.length) continue;
		const out = (await Promise.all(found.slice(0, 6).map(({ w }) => place(w, steps).catch(() => null)))).filter((x) => x) as Hit[];
		if (out.length) return out;
	}
	return [];
}
async function place(w: Work, steps: Step[]): Promise<Hit | null> {
	let level = await get<Node[]>(`/data/lib/${w.id}/toc.json`), leaf: Node | undefined, i = 0;
	const path: Node[] = [];
	if (w.n !== 1) while (i < steps.length && level.length) {
		const n = step(level, steps[i].n) ?? (i === 0 ? step(level.flatMap((x) => x.kids ?? []), steps[i].n) : undefined);
		if (!n || (i === 0 && !n.kids && steps[0].hint === 'c' && w.first)) break;
		path.push(n); leaf = n.page || n.url ? n : undefined; level = n.kids ?? []; i++;
	}
	const names = path.map((n) => n.label).join(', ');
	if (leaf?.url) return { href: leaf.url, label: `${w.title}, ${names}`, sub: join(leaf.title, of(w), `official text at ${host(leaf.url)}`), shelf: w.shelf, out: true };
	// a text that is not kept here: its page says who holds it and where it is
	if (!w.first) return { href: at(w), label: `${w.short ?? w.title} ${steps.map((s) => s.n).join('.')}`, sub: join(path.at(-1)?.title, of(w), 'not kept here: where to find it'), shelf: w.shelf };
	const rest = steps.slice(i), only = w.n === 1 ? w.first! : leaf?.page;
	if (rest.length) {
		const ps = await get<Places>(`/data/lib/${w.id}/places.json`).catch(() => ({}) as Places);
		for (const p of only ? [only] : path.length ? [] : Object.keys(ps)) {
			const x = passage(ps[p] ?? [], p, rest);
			if (x) return { href: at(w, p, x[0]), label: `${w.title}, ${[names, /^[\d.]+$/.test(x[1]) && /^[\d.]+$/.test(x[0]) ? x[0] : x[1]].filter(Boolean).join(', ')}`, sub: join(leaf?.title, of(w)), shelf: w.shelf };
		}
		if (!path.length) return null;
	}
	if (leaf?.page) return { href: at(w, leaf.page), label: `${w.title}, ${names}`, sub: join(leaf.title, of(w)), shelf: w.shelf };
	const first = spread(level).find((n) => n.page) ?? spread(level.flatMap((n) => n.kids ?? [])).find((n) => n.page);
	return path.length && first ? { href: at(w, first.page), label: `${w.title}, ${names}`, sub: join(path.at(-1)!.title, of(w)), shelf: w.shelf } : null;
}

/* --- titles and headings ------------------------------------------------------------ */
type Line = { w: Work; page: string; id: string; label: string; title: string; key: string };
let lines: Promise<Line[]> | null = null;
function contents() {
	lines ??= fetch(asset('/data/lib/contents.tsv' as any)).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.text(); }).then((t) => t.split('\n').filter(Boolean).map((l) => {
		const [i, page, id, label, title] = l.split('\t');
		return { w: works[+i], page, id, label, title, key: ` ${flat(`${label} ${title}`)}` };
	}));
	lines.catch(() => (lines = null));
	return lines;
}
/** Pages and headings that have every word, the titles of pages first. */
export async function titled(q: string, most = 24): Promise<{ hits: Hit[]; all: number }> {
	const ws = flat(q).split(' ').filter(Boolean);
	if (!ws.some((t) => t.length > 2)) return { hits: [], all: 0 };
	const found = (await contents()).filter((x) => x.w && x.title && ws.every((t) => x.key.includes(' ' + t))).sort((a, z) => +!!a.id - +!!z.id);
	return { hits: found.slice(0, most).map((x) => ({ href: at(x.w, x.page, x.id), label: x.title, sub: join([x.w.title, x.w.n > 1 || x.id ? x.label : ''].filter(Boolean).join(', '), of(x.w)), shelf: x.w.shelf })), all: found.length };
}
