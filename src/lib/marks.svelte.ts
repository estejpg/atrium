/* The reader's own bookmarks, highlights and notes. They are kept in this browser only
   (localStorage: small, synchronous, there offline), and can be exported and brought back.
   Every mark carries an id and the time of its last edit, so that two copies can be merged
   without losing the newer one: the same rule will serve syncing between devices later. */
import { bySlug } from './bible.ts';
import { say } from './study.svelte.ts';

export type Kind = 'bookmark' | 'highlight' | 'note';
export const HUES = [['gold', 'Gold'], ['green', 'Green'], ['blue', 'Blue'], ['rose', 'Rose'], ['lilac', 'Lilac']] as const;
export type Hue = (typeof HUES)[number][0];
export const hueName = (h?: Hue) => HUES.find((x) => x[0] === h)?.[1] ?? '';
export type Mark = { id: string; kind: Kind; slug: string; c: number; vs: number[]; hue?: Hue; note?: string; made: number; edited: number };

const KEY = 'atrium.marks';
const NOTE_MAX = 20000;
export const marks = $state({ list: [] as Mark[], ready: false, saved: true });

/** A mark as it should be, or null: from storage, another tab or a file, nothing is taken on trust. */
function clean(m: any): Mark | null {
	if (!m || typeof m !== 'object') return null;
	const b = bySlug.get(m.slug);
	if (!b || !['bookmark', 'highlight', 'note'].includes(m.kind) || !Number.isInteger(m.c) || m.c < 1 || m.c > b.ch) return null;
	if (!Array.isArray(m.vs) || !m.vs.length) return null;
	const vs = [...new Set(m.vs as unknown[])].filter((v): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= b.vv[m.c - 1]).sort((a, z) => a - z);
	if (vs.length !== m.vs.length) return null;
	const out: Mark = { id: typeof m.id === 'string' && m.id.length <= 64 ? m.id : newId(), kind: m.kind, slug: m.slug, c: m.c, vs, made: +m.made || Date.now(), edited: +m.edited || +m.made || Date.now() };
	if (m.kind === 'highlight') { if (!HUES.some((h) => h[0] === m.hue)) return null; out.hue = m.hue; }
	if (m.kind === 'note') { if (typeof m.note !== 'string' || !m.note.trim() || m.note.length > NOTE_MAX) return null; out.note = m.note; }
	return out;
}
const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

function read(): Mark[] {
	try {
		const raw = JSON.parse(localStorage.getItem(KEY) ?? '{"marks":[]}');
		return (raw.marks ?? []).map(clean).filter(Boolean) as Mark[];
	} catch { return []; }
}
let pending: ReturnType<typeof setTimeout> | null = null;
function write() {
	pending = null;
	try { localStorage.setItem(KEY, JSON.stringify({ format: 'atrium-marks', version: 1, marks: $state.snapshot(marks.list) })); marks.saved = true; }
	catch { if (marks.saved) say('Could not save on this device: its storage may be full or switched off'); marks.saved = false; }
}
/** Saved a moment later, so typing a note is not a write a keystroke; and always before the page goes. */
function persist() { if (pending) clearTimeout(pending); pending = setTimeout(write, 250); }
const flush = () => { if (pending) { clearTimeout(pending); write(); } };

export function loadMarks() {
	if (marks.ready) return;
	marks.list = read();
	marks.ready = true;
	addEventListener('pagehide', flush);
	document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
	// another tab changed them: take its copy, or merge if this tab has an edit not yet saved
	addEventListener('storage', (e) => {
		if (e.key !== KEY) return;
		if (pending) merge(read()); else marks.list = read();
	});
}

/* --- reading ----------------------------------------------------------------------- */
const same = (a: number[], z: number[]) => a.length === z.length && a.every((v, i) => v === z[i]);
const sorted = (vs: number[]) => [...new Set(vs)].sort((a, z) => a - z);
export const find = (kind: Kind, slug: string, c: number, vs: number[]) => marks.list.find((m) => m.kind === kind && m.slug === slug && m.c === c && same(m.vs, sorted(vs)));

export type VerseMarks = { hue?: Hue; bookmark: boolean; notes: Mark[]; ends: Mark[] };
/** What a chapter's verses carry. A note is shown once, after the last verse it covers. */
export function chapterMarks(slug: string, c: number) {
	const out = new Map<number, VerseMarks>();
	const at = (v: number) => out.get(v) ?? (out.set(v, { bookmark: false, notes: [], ends: [] }), out.get(v)!);
	for (const m of marks.list) {
		if (m.slug !== slug || m.c !== c) continue;
		for (const v of m.vs) {
			const x = at(v);
			if (m.kind === 'highlight') x.hue = m.hue;
			else if (m.kind === 'bookmark') x.bookmark = true;
			else x.notes.push(m);
		}
		if (m.kind === 'note') at(m.vs.at(-1)!).ends.push(m);
	}
	return out;
}
/** Notes that touch any of these verses, other than the one written on exactly them. */
export const notesNear = (slug: string, c: number, vs: number[]) => marks.list.filter((m) => m.kind === 'note' && m.slug === slug && m.c === c && m.vs.some((v) => vs.includes(v)) && !same(m.vs, sorted(vs)));

/* --- changing ------------------------------------------------------------------------ */
function add(m: Omit<Mark, 'id' | 'made' | 'edited'>) { const now = Date.now(); marks.list.push({ ...m, id: newId(), made: now, edited: now }); }

export function toggleBookmark(slug: string, c: number, vs: number[]) {
	const had = find('bookmark', slug, c, vs);
	if (had) marks.list = marks.list.filter((m) => m !== had);
	else add({ kind: 'bookmark', slug, c, vs: sorted(vs) });
	persist();
	return !had;
}

/** Colour these verses, or take their colour away. Highlights never overlap: a verse has one colour. */
export function paint(slug: string, c: number, vs: number[], hue: Hue | null) {
	const old = marks.list.filter((m) => m.kind === 'highlight' && m.slug === slug && m.c === c);
	const colour = new Map<number, { hue: Hue; made: number }>();
	// where two overlap (after a merge), the later edit wins
	for (const m of [...old].sort((a, z) => a.edited - z.edited)) for (const v of m.vs) colour.set(v, { hue: m.hue!, made: m.made });
	const now = Date.now();
	for (const v of vs) if (hue) colour.set(v, { hue, made: colour.get(v)?.hue === hue ? colour.get(v)!.made : now }); else colour.delete(v);
	const runs: Mark[] = [];
	for (const v of [...colour.keys()].sort((a, z) => a - z)) {
		const x = colour.get(v)!, last = runs.at(-1);
		if (last && last.hue === x.hue && last.vs.at(-1) === v - 1) { last.vs.push(v); last.made = Math.min(last.made, x.made); }
		else runs.push({ id: '', kind: 'highlight', slug, c, vs: [v], hue: x.hue, made: x.made, edited: now });
	}
	// keep the id and time of a run that did not change, so a merge sees it as the same mark
	for (const r of runs) { const was = old.find((m) => m.hue === r.hue && same(m.vs, r.vs)); r.id = was?.id ?? newId(); if (was) r.edited = was.edited; }
	marks.list = [...marks.list.filter((m) => !old.includes(m)), ...runs];
	persist();
}

/** Write, change or (with nothing in it) remove the note on exactly these verses. */
export function writeNote(slug: string, c: number, vs: number[], text: string) {
	const had = find('note', slug, c, vs);
	const t = text.slice(0, NOTE_MAX);
	if (!t.trim()) { if (had) marks.list = marks.list.filter((m) => m !== had); }
	else if (had) { had.note = t; had.edited = Date.now(); }
	else add({ kind: 'note', slug, c, vs: sorted(vs), note: t });
	persist();
}

export function remove(ids: string[]) {
	const gone = marks.list.filter((m) => ids.includes(m.id));
	marks.list = marks.list.filter((m) => !ids.includes(m.id));
	persist();
	return gone;
}
export function restore(gone: Mark[]) { marks.list = [...marks.list.filter((m) => !gone.some((g) => g.id === m.id)), ...gone]; persist(); }
export function removeAll() { const gone = marks.list; marks.list = []; persist(); return gone; }

/* --- files ------------------------------------------------------------------------------ */
export const exportJSON = () => JSON.stringify({ format: 'atrium-marks', version: 1, exported: new Date().toISOString(), marks: $state.snapshot(marks.list) }, null, 1);

/** Bring marks in: a mark already here is replaced only by a newer edit of itself. */
function merge(incoming: Mark[]) {
	let added = 0, updated = 0, same = 0;
	const byId = new Map(marks.list.map((m) => [m.id, m]));
	for (const m of incoming) {
		const here = byId.get(m.id);
		if (!here) { marks.list.push(m); byId.set(m.id, m); added++; }
		else if (m.edited > here.edited) { Object.assign(here, m); updated++; }
		else same++;
	}
	return { added, updated, same };
}
export function importJSON(text: string) {
	let raw: any;
	try { raw = JSON.parse(text); } catch { throw new Error('This file is not one Atrium exported: it could not be read.'); }
	if (raw?.format !== 'atrium-marks' || !Array.isArray(raw.marks)) throw new Error('This file is not one Atrium exported.');
	const good = raw.marks.map(clean).filter(Boolean) as Mark[];
	const r = merge(good);
	for (const k of new Set(good.filter((m) => m.kind === 'highlight').map((m) => `${m.slug} ${m.c}`))) { const [slug, c] = k.split(' '); paint(slug, +c, [], null); }
	persist();
	return { ...r, skipped: raw.marks.length - good.length };
}
