import { browser } from '$app/env';

export type View = 'en' | 'or' | 'pa' | 'il' | 'ri';
const defaults = {
	theme: 'auto' as 'auto' | 'light' | 'sepia' | 'dark',
	face: 'serif' as 'serif' | 'sans',
	size: 19,
	lead: 1.6,
	layout: 'auto' as 'auto' | 'pages' | 'scroll',
	headings: true, numbers: true, notes: true, refs: true, ornament: true,
	translit: true, gloss: true, strongs: false, parsing: false,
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

export type Place = { slug: string; c: number; v?: number };
export const place: { last: Place | null } = $state({ last: null });
export function loadPlace() { try { place.last = JSON.parse(localStorage.getItem('atrium.place') ?? 'null'); } catch { /* none kept */ } }
export function keepPlace(p: Place) { place.last = p; try { localStorage.setItem('atrium.place', JSON.stringify(p)); } catch { /* not kept */ } }
