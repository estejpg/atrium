/* The reader's own bookmarks, highlights and notes. They are kept in this browser only
   (localStorage: small, synchronous, there offline), and can be exported and brought back.
   Every mark carries an id and the time of its last edit, so that two copies can be merged
   without losing the newer one: the same rule will serve syncing between devices later.
   A removed mark leaves a tombstone in `marks.gone`, so that the removal wins too (see marks-core.ts). */
import { bySlug } from './bible.ts';
import { say } from './study.svelte.ts';
import { SYNC } from './flags.ts';
import { FORMAT, VERSION, decode, encode, merge as mergeCore, prune as pruneCore, restamp as restampCore, tombstone, type Kind, type Removed } from './marks-core.ts';

export type { Kind, Removed };
export const HUES = [['gold', 'Gold'], ['green', 'Green'], ['blue', 'Blue'], ['rose', 'Rose'], ['lilac', 'Lilac']] as const;
export type Hue = (typeof HUES)[number][0];
export const hueName = (h?: Hue) => HUES.find((x) => x[0] === h)?.[1] ?? '';
export type Mark = { id: string; kind: Kind; slug: string; c: number; vs: number[]; hue?: Hue; note?: string; made: number; edited: number };

/** The same on a passage of a work in the library: `at` is the passage's id on its page, `name` what it is called there. */
export type LibMark = { id: string; kind: Kind; work: string; page: string; at: string; name: string; hue?: Hue; note?: string; made: number; edited: number };

const KEY = 'atrium.marks';
const NOTE_MAX = 20000;
export const marks = $state({ list: [] as Mark[], lib: [] as LibMark[], gone: [] as Removed[], ready: false, saved: true });

/** A mark as it should be, or null: from storage, another tab or a file, nothing is taken on trust. */
const valid = (m:any) => typeof m.id === 'string' && m.id.trim() && m.id.length <= 64 && Number.isSafeInteger(m.made) && Number.isSafeInteger(m.edited);
function clean(m: any): Mark | null {
	if (!m || typeof m !== 'object' || !valid(m)) return null;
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
/** A work may leave the library or come back: a mark on one not here now is kept, and shown again if it returns. */
function cleanLib(m: any): LibMark | null {
	if (!m || typeof m !== 'object' || !valid(m) || !['bookmark', 'highlight', 'note'].includes(m.kind)) return null;
	const ok = (x: unknown, n: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= n;
	if (![m.work, m.page, m.at].every((x) => ok(x, 120) && /^[a-z0-9][a-z0-9.\-]*$/.test(x))) return null;
	const out: LibMark = { id: ok(m.id, 64) ? m.id : newId(), kind: m.kind, work: m.work, page: m.page, at: m.at, name: ok(m.name, 400) ? m.name : m.at, made: +m.made || Date.now(), edited: +m.edited || +m.made || Date.now() };
	if (m.kind === 'highlight') { if (!HUES.some((h) => h[0] === m.hue)) return null; out.hue = m.hue; }
	if (m.kind === 'note') { if (typeof m.note !== 'string' || !m.note.trim() || m.note.length > NOTE_MAX) return null; out.note = m.note; }
	return out;
}
const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
/** A tombstone as it should be: the place is checked as for a live mark, then its colour and words are dropped. */
function cleanGone(m: any): Removed | null {
	if (!m || typeof m !== 'object' || !Number.isSafeInteger(m.deleted) || m.deleted < 0) return null;
	const live = m.work ? cleanLib({ ...m, hue: 'gold', note: '-' }) : clean({ ...m, hue: 'gold', note: '-' });
	if (!live || live.id !== m.id) return null;
	return tombstone(live, m.deleted);
}

type Both = { list: Mark[]; lib: LibMark[] };
type All = Both & { gone: Removed[] };
/** Both kinds are kept in one list, told apart by `work`. */
const sort = (all: any[]): Both => ({ list: all.filter((m) => !m?.work).map(clean).filter(Boolean) as Mark[], lib: all.filter((m) => m?.work).map(cleanLib).filter(Boolean) as LibMark[] });
const split = (all: (Mark | LibMark)[]): Both => ({ list: all.filter((m) => !('work' in m)) as Mark[], lib: all.filter((m) => 'work' in m) as LibMark[] });
let locked = false;
function read(): All {
	try {
		const { marks: live, removed } = decode(JSON.parse(localStorage.getItem(KEY) ?? `{"format":"${FORMAT}","version":${VERSION},"marks":[]}`));
		const out = sort(live), gone = removed.map(cleanGone).filter(Boolean) as Removed[];
		const ids = [...live, ...removed].map((m: any) => m?.id);
		if (out.list.length + out.lib.length !== live.length || gone.length !== removed.length || new Set(ids).size !== ids.length) throw Error();
		return { ...out, gone: prune(gone, Date.now()) };
	} catch {
		locked = true; marks.saved = false; say('Cannot read saved marks. Changes are blocked.');
		return { list: marks.list, lib: marks.lib, gone: marks.gone };
	}
}
const everything = () => [...$state.snapshot(marks.list), ...$state.snapshot(marks.lib)];
const tombstones = () => $state.snapshot(marks.gone) as Removed[];
/** Leave a tombstone for each of these marks, in place of any older one. */
function bury(ms: (Mark | LibMark)[], now = Date.now()) {
	if (!ms.length) return;
	const ids = new Set(ms.map((m) => m.id));
	marks.gone = [...marks.gone.filter((g) => !ids.has(g.id)), ...ms.map((m) => tombstone($state.snapshot(m) as Mark | LibMark, now))];
}
let pending: ReturnType<typeof setTimeout> | null = null;
function write() {
	pending = null;
	if (locked) return;
	marks.gone = prune(marks.gone, Date.now());
	try { localStorage.setItem(KEY, JSON.stringify(encode(everything(), tombstones()))); marks.saved = true; }
	catch { if (marks.saved) say('Could not save on this device: its storage may be full or switched off'); marks.saved = false; }
}
/** With sync switched on, tombstones the server hasn't received are kept past the usual 180 days:
 *  all of them until sync has loaded and can say which. With it off, nothing changes. */
let holdRemoval: () => (g: Removed) => boolean = () => () => !!SYNC;
export function holdRemovals(f: () => (g: Removed) => boolean) { holdRemoval = f; }
const prune = (gone: Removed[], now: number) => pruneCore(gone, now, undefined, holdRemoval());
const watchers = new Set<() => void>();
/** Called after the reader changes their marks (not after a merge from sync). Returns a function that stops it. */
export function onMarksChange(f: () => void) { watchers.add(f); return () => { watchers.delete(f); }; }
/** Saved a moment later, so typing a note is not a write a keystroke; and always before the page goes. */
function persist(changed = true) { if (pending) clearTimeout(pending); pending = setTimeout(write, 250); if (changed) for (const f of watchers) f(); }
const flush = () => { if (pending) { clearTimeout(pending); write(); } };

export function loadMarks() {
	if (marks.ready) return;
	Object.assign(marks, read());
	marks.ready = true;
	addEventListener('pagehide', flush);
	document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
	// another tab changed them: take its copy, or merge if this tab has an edit not yet saved
	addEventListener('storage', (e) => {
		if (e.key !== KEY) return;
		if (pending || !marks.saved) mergeAll(read()); else Object.assign(marks, read());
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
	if (had) { marks.list = marks.list.filter((m) => m !== had); bury([had]); }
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
	bury(old.filter((m) => !runs.some((r) => r.id === m.id)), now);
	persist();
}

/** Write, change or (with nothing in it) remove the note on exactly these verses. */
export function writeNote(slug: string, c: number, vs: number[], text: string) {
	const had = find('note', slug, c, vs);
	const t = text.slice(0, NOTE_MAX);
	if (!t.trim()) { if (had) { marks.list = marks.list.filter((m) => m !== had); bury([had]); } }
	else if (had) { had.note = t; had.edited = Date.now(); }
	else add({ kind: 'note', slug, c, vs: sorted(vs), note: t });
	persist();
}

/* On a passage of the library: one colour, one bookmark and one note at most. */
export const libMarks = (work: string, page: string) => marks.lib.filter((m) => m.work === work && m.page === page);
export type Passage = { work: string; page: string; at: string; name: string };
/** `more` null, or a note with nothing in it, takes the mark away. */
export function setLib(p: Passage, kind: Kind, more: { hue?: Hue; note?: string } | null) {
	const had = marks.lib.find((m) => m.kind === kind && m.work === p.work && m.page === p.page && m.at === p.at), now = Date.now();
	if (!more || (kind === 'note' && !more.note?.trim())) { if (had) { marks.lib = marks.lib.filter((m) => m !== had); bury([had], now); } }
	else if (had) Object.assign(had, more, { edited: now });
	else marks.lib.push({ ...p, ...more, id: newId(), kind, made: now, edited: now });
	persist();
}

export function remove(ids: string[]): Both {
	const out = (m: { id: string }) => ids.includes(m.id), gone = { list: marks.list.filter(out), lib: marks.lib.filter(out) };
	marks.list = marks.list.filter((m) => !out(m)); marks.lib = marks.lib.filter((m) => !out(m));
	bury([...gone.list, ...gone.lib]);
	persist();
	return gone;
}
/** Undo a removal. The marks come back as edited now, so they also win over their tombstones elsewhere. */
export function restore(gone: Both) {
	const now = Date.now(), ids = new Set([...gone.list, ...gone.lib].map((m) => m.id));
	const back = <T extends Mark | LibMark>(m: T): T => ({ ...($state.snapshot(m) as T), edited: Math.max(now, m.edited + 1) });
	marks.list = [...marks.list.filter((m) => !ids.has(m.id)), ...gone.list.map(back)];
	marks.lib = [...marks.lib.filter((m) => !ids.has(m.id)), ...gone.lib.map(back)];
	marks.gone = marks.gone.filter((g) => !ids.has(g.id));
	persist();
}
export function removeAll(): Both { const gone = { list: marks.list, lib: marks.lib }; marks.list = []; marks.lib = []; bury([...gone.list, ...gone.lib]); persist(); return gone; }

/* --- files ------------------------------------------------------------------------------ */
/** Every mark, and the tombstones of removed ones, so that another device learns of the removals too. */
export const exportJSON = () => JSON.stringify(encode(everything(), tombstones(), { exported: new Date().toISOString() }), null, 1);

/** Bring marks in: a mark already here is replaced only by a newer edit of itself, and a newer
 *  removal takes it away. With `revive`, a mark in a file brings back one removed here. */
function mergeAll(x: All, revive = false, ties: 'here' | 'incoming' = 'here') {
	const r = mergeCore<Mark | LibMark>({ live: everything(), gone: tombstones() }, { live: [...x.list, ...x.lib], gone: x.gone }, { revive, ties });
	Object.assign(marks, split(r.live)); marks.gone = r.gone;
	return { added: r.added, updated: r.updated, removed: r.removed, same: r.same };
}
/* --- sync ------------------------------------------------------------------------------- */
/** Every mark and tombstone as plain data, for sync to compare with what the server holds. */
export const localMarks = () => ({ live: everything(), gone: tombstones() });
/** Stamp these marks as edited now, so this device's copies are sent and win. For copies made while the clock was ahead. */
export function restampMarks(ids: string[]) {
	if (locked || !ids.length) return;
	const r = restampCore<Mark | LibMark>({ live: everything(), gone: tombstones() }, ids, Date.now());
	Object.assign(marks, split(r.live)); marks.gone = r.gone;
	persist();
}
/** Bring in what sync pulled. Each row is checked as a file's would be; the newer edit wins, a newer removal takes a mark away. */
export function mergeFromSync(x: { live: unknown[]; gone: unknown[] }) {
	if (locked) return null;
	const good = sort(x.live);
	// on a tie the server's copy wins, so that every device settles on the same one
	const r = mergeAll({ ...good, gone: x.gone.map(cleanGone).filter(Boolean) as Removed[] }, false, 'incoming');
	if (r.added || r.updated || r.removed) persist(false);
	// highlights made on two devices may cover the same verse: then the later one keeps it, as when painting
	for (const k of new Set(good.list.filter((m) => m.kind === 'highlight').map((m) => `${m.slug} ${m.c}`))) {
		const [slug, c] = k.split(' '), seen = new Set<number>();
		const hl = marks.list.filter((m) => m.kind === 'highlight' && m.slug === slug && m.c === +c);
		if (hl.some((m) => m.vs.some((v) => seen.has(v) || !seen.add(v)))) paint(slug, +c, [], null);
	}
	return r;
}

const identity = (m: Mark | LibMark | Removed) => JSON.stringify('work' in m ? [m.kind,m.work,m.page,m.at] : [m.kind,m.slug,m.c,m.vs]);
export function importJSON(text: string) {
	let raw: any, file: ReturnType<typeof decode>;
	try { raw = JSON.parse(text); } catch { throw new Error('This file is not one Atrium exported: it could not be read.'); }
	try { file = decode(raw); } catch (e) {
		if ((e as Error).message === 'version' && raw?.format === FORMAT) throw Error('Unsupported export version.');
		throw new Error('This file is not one Atrium exported.');
	}
	if (locked) throw Error('Cannot read existing marks.');
	const good: All = { ...sort(file.marks), gone: file.removed.map(cleanGone).filter(Boolean) as Removed[] };
	const ids = new Map<string, Mark | LibMark | Removed>([...everything(), ...tombstones()].map((m) => [m.id, m] as const));
	for (const m of [...good.list, ...good.lib, ...good.gone]) {
		const prev = ids.get(m.id);
		if (prev && identity(prev) !== identity(m)) throw Error('A mark ID belongs to another passage. Nothing imported.');
		ids.set(m.id, m);
	}
	const r = mergeAll(good, true);
	for (const k of new Set(good.list.filter((m) => m.kind === 'highlight').map((m) => `${m.slug} ${m.c}`))) { const [slug, c] = k.split(' '); paint(slug, +c, [], null); }
	persist();
	return { ...r, skipped: file.marks.length + file.removed.length - good.list.length - good.lib.length - good.gone.length };
}
