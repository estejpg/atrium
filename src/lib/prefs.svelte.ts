import { browser } from '$app/env';

export type View = 'en' | 'or' | 'pa' | 'il' | 'ri';
const defaults = {
	theme: 'auto' as 'auto' | 'light' | 'sepia' | 'dark',
	face: 'serif' as 'serif' | 'garamond' | 'sans',
	size: 19,
	lead: 1.6,
	layout: 'auto' as 'auto' | 'pages' | 'scroll',
	headings: true, numbers: true, notes: true, refs: true, ornament: true,
	translit: true, gloss: true, lemma: false, meaning: false, strongs: false, parsing: false, order: true,
	view: 'en' as View,
	left: true, right: true
};
export type Prefs = typeof defaults;
export const prefs: Prefs = $state({ ...defaults });

export function loadPrefs() {
	try { Object.assign(prefs, JSON.parse(localStorage.getItem('atrium.prefs') ?? '{}')); } catch { /* private window: keep the defaults */ }
}
export function applyPrefs() {
	if (!browser) return;
	const h = document.documentElement, p = $state.snapshot(prefs);
	h.dataset.theme = p.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : p.theme;
	h.dataset.left = p.left ? 'on' : 'off';
	h.dataset.right = p.right ? 'on' : 'off';
	h.dataset.face = p.face;
	h.style.setProperty('--size', p.size + 'px');
	h.style.setProperty('--lead', String(p.lead));
	try { localStorage.setItem('atrium.prefs', JSON.stringify(p)); } catch { /* as above */ }
}
export const resetPrefs = () => Object.assign(prefs, defaults, { left: prefs.left, right: prefs.right, view: prefs.view });

export type Place = { slug: string; c: number; v?: number; work?: undefined } | { work: string; page: string; name: string; at?: string; slug?: undefined };
/** `recent` holds the pages last opened, newest first. */
export const place: { last: Place | null; recent: Place[] } = $state({ last: null, recent: [] });
const same = (a: Place, b: Place) => (a.work !== undefined ? a.work === b.work && a.page === (b as typeof a).page : a.slug === b.slug && a.c === (b as typeof a).c);
function keptRecent(): Place[] { const r = JSON.parse(localStorage.getItem('atrium.recent') ?? '[]'); return Array.isArray(r) ? r.filter(Boolean) : []; }
export function loadPlace() {
	try { place.last = JSON.parse(localStorage.getItem('atrium.place') ?? 'null'); } catch { /* none kept */ }
	try { place.recent = keptRecent(); } catch { /* none kept */ }
	try { editions.by = JSON.parse(localStorage.getItem('atrium.editions') ?? '{}') ?? {}; } catch { /* none kept */ }
}
export function keepPlace(p: Place) {
	place.last = p;
	try {
		localStorage.setItem('atrium.place', JSON.stringify(p));
		// from what is stored, not from memory: a chapter keeps its place before loadPlace has run, and other tabs add theirs
		const recent = [p, ...keptRecent().filter((x) => !same(x, p))].slice(0, 7);
		localStorage.setItem('atrium.recent', JSON.stringify(recent));
		place.recent = recent;
	} catch { /* not kept */ }
}

/** For each work, the edition last read and the one set beside it ('' for none). */
const editions: { by: Record<string, [ed: string, beside: string]> } = $state({ by: {} });
/** The address decides; what it leaves out is as it was last time. */
export function choice(work: string, q: URLSearchParams): [string, string] {
	const kept = editions.by[work] ?? ['', ''];
	return q.has('ed') || q.has('with') ? [q.get('ed') ?? '', q.get('with') ?? ''] : [kept[0] ?? '', kept[1] ?? ''];
}
export function keepChoice(work: string, ed: string, beside: string) {
	editions.by[work] = [ed, beside];
	try { localStorage.setItem('atrium.editions', JSON.stringify(editions.by)); } catch { /* not kept */ }
}
