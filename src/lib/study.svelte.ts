import type { Token } from './bible.ts';

/** What the reader is looking at. The right sidebar is a function of this and nothing else:
 *  a word if one is chosen, else the chosen verses, else the chapter. */
export type Spot = { slug: string; c: number; v: number; o: number };
/** `st` is the token's state: 0 has its own English, 1 untranslated, 2 carried by a neighbour, 3 not said. */
export type Picked = { s: string; g: string; tr: string; m: string; ml: string; e: string; st: number; at: Spot };

export const study = $state({
	verses: [] as number[],
	word: null as Picked | null,
	/** a concordance entry was followed: pick up the word there once the chapter is set */
	seek: null as Spot | null,
	open: false, // the sheet, on a narrow screen
	/** asks the panel to open the note field: counts up each time */
	write: 0
});

export function pickWord(t: Token, slug: string, c: number, v: number, parses: Record<string, string>) {
	study.word = { s: t[6], g: t[3], tr: t[4], m: t[5], ml: parses[t[5]] ?? '', e: t[8] === 0 ? t[0] : '', st: t[8], at: { slug, c, v, o: t[7] } };
	study.open = true;
}
export function clear() { study.word = null; study.verses = []; study.open = false; }

/** The anchored preview: one at a time, for a passage or a footnote. */
export type Peek = { el: HTMLElement; label: string; slug?: string; c?: number; v1?: number; v2?: number; html?: string };
export const peek = $state({ now: null as Peek | null });
let timer: ReturnType<typeof setTimeout>;
export function showPeek(p: Peek, wait = 180) { clearTimeout(timer); timer = setTimeout(() => (peek.now = p), wait); }
export function hidePeek(wait = 160) { clearTimeout(timer); timer = setTimeout(() => (peek.now = null), wait); }
export const keepPeek = () => clearTimeout(timer);
/** The focus has left what opened the preview. Pressing on the preview's own words takes the focus too, so it stays then. */
export function leavePeek(el: EventTarget | null) { if (peek.now?.el === el && !document.querySelector('.peek:hover')) hidePeek(); }

export const ui = $state({ ready: false, palette: false, prefs: false, drawer: false, said: '' });
let saidTimer: ReturnType<typeof setTimeout>;
export function say(t: string) { ui.said = t; clearTimeout(saidTimer); saidTimer = setTimeout(() => (ui.said = ''), 1800); }
