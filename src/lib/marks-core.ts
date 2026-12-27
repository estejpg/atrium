/* The rules that decide which copy of a mark is kept, with no Svelte in them, so that the
   notes page, another tab, an imported file and (later) sync between devices all follow
   the same ones, and so that they can be tested on their own.

   A removal is an edit like any other. Taking a mark away leaves a tombstone: the mark's id,
   kind and place, with no colour and no words, and the time it was removed. Without it, a
   copy of the mark on another device, in another tab or in an older file would bring it
   back, because nothing would say it had gone. */

export type Kind = 'bookmark' | 'highlight' | 'note';
export const KINDS: readonly Kind[] = ['bookmark', 'highlight', 'note'];

/** What every mark carries, whatever it is on. */
export type Stamped = { id: string; kind: Kind; made: number; edited: number };

/** A removed mark: where it was and when it went. `edited` is the time of removal too,
 *  so the newer edit wins whether that edit wrote, changed or removed the mark. */
export type Removed = Stamped & { deleted: number } & Record<string, unknown>;

export const FORMAT = 'atrium-marks';
/** Version 2 adds `removed`, the tombstones. Version 1 files have none and still come in. */
export const VERSION = 2;

/** Tombstones are kept this long, so that a device or a file that has not caught up in that
 *  time still learns of the removal. Once sync exists, one is also kept until it has been sent. */
export const KEEP_REMOVED = 180 * 24 * 60 * 60 * 1000;

/** The tombstone of a mark removed at `now`. Its colour and its words are not kept. */
export function tombstone(m: Stamped & Record<string, unknown>, now: number): Removed {
	const { hue: _h, note: _n, deleted: _d, ...rest } = m;
	const at = Math.max(now, m.edited);
	return { ...rest, id: m.id, kind: m.kind, made: m.made, edited: at, deleted: at };
}

/** Tombstones older than `keep` are let go, except any that `hold` says must stay: with sync on,
 *  one the server has not yet received, so a removal made offline is never forgotten unsent. */
export const prune = (gone: Removed[], now: number, keep = KEEP_REMOVED, hold: (g: Removed) => boolean = () => false) =>
	gone.filter((g) => now - g.deleted <= keep || hold(g));

/** Stamp these marks and tombstones as edited now: for copies made with a clock that was ahead,
 *  once the reader has chosen to send this device's version. Nothing else changes. */
export function restamp<T extends Stamped>(x: Both<T>, ids: Iterable<string>, now: number): Both<T> {
	const which = new Set(ids);
	const at = (m: { id: string; edited: number }) => (which.has(m.id) ? now : m.edited);
	return { live: x.live.map((m) => (which.has(m.id) ? { ...m, edited: at(m) } : m)), gone: x.gone.map((g) => (which.has(g.id) ? { ...g, edited: at(g), deleted: at(g) } : g)) };
}

export type Counts = { added: number; updated: number; removed: number; same: number };

/** The same data whatever order its keys are in, for telling two copies apart. */
export function stable(v: unknown): string {
	if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
	if (v && typeof v === 'object') return `{${Object.keys(v).filter((k) => (v as Record<string, unknown>)[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
	return JSON.stringify(v) ?? 'null';
}
export type Both<T> = { live: T[]; gone: Removed[] };

/**
 * Bring `incoming` into `here`. For each id the copy with the later `edited` is kept, live or
 * removed. Nothing is changed in place.
 *
 * With `revive`, a live mark coming in brings back one that was removed here, whatever their
 * times: that is what bringing marks back from a file is for. The revived mark is stamped as
 * edited now, so that it also wins over the tombstone on every other device.
 *
 * Two copies edited in the same millisecond keep the one here, unless `ties` is 'incoming'.
 * Sync passes 'incoming' for what it pulls: the server keeps the first copy it receives and
 * refuses a later one with the same time, so every device taking the server's copy on a tie
 * is what makes them all end up the same.
 */
export function merge<T extends Stamped>(here: Both<T>, incoming: Both<T>, opts: { revive?: boolean; now?: number; ties?: 'here' | 'incoming' } = {}): Both<T> & Counts {
	const now = opts.now ?? Date.now();
	type Entry = { m: T | Removed; dead: boolean };
	const at = new Map<string, Entry>();
	for (const m of here.live) at.set(m.id, { m, dead: false });
	for (const g of here.gone) { const was = at.get(g.id); if (!was || g.edited > was.m.edited) at.set(g.id, { m: g, dead: true }); }
	const c: Counts = { added: 0, updated: 0, removed: 0, same: 0 };
	const take = (m: T | Removed, dead: boolean) => {
		const was = at.get(m.id);
		if (!was) { at.set(m.id, { m, dead }); if (!dead) c.added++; return; }
		if (!dead && was.dead && opts.revive) {
			at.set(m.id, { m: { ...(m as T), edited: Math.max(now, was.m.edited + 1, m.edited) }, dead: false });
			c.added++;
			return;
		}
		const tie = m.edited === was.m.edited;
		if (m.edited < was.m.edited || (tie && (opts.ties !== 'incoming' || (dead === was.dead && stable(m) === stable(was.m))))) { if (!dead && !was.dead) c.same++; return; }
		at.set(m.id, { m, dead });
		if (!dead) { if (was.dead) c.added++; else c.updated++; }
		else if (!was.dead) c.removed++;
	};
	for (const m of incoming.live) take(m, false);
	for (const g of incoming.gone) take(g, true);
	const live: T[] = [], gone: Removed[] = [];
	for (const { m, dead } of at.values()) (dead ? gone : live).push(m as never);
	return { live, gone, ...c };
}

/** The marks and tombstones of a stored or exported object, not yet checked one by one. */
export function decode(raw: unknown): { version: number; marks: unknown[]; removed: unknown[] } {
	const r = raw as { format?: unknown; version?: unknown; marks?: unknown; removed?: unknown } | null;
	if (!r || typeof r !== 'object' || r.format !== FORMAT || !Array.isArray(r.marks)) throw new Error('not-atrium');
	if (r.version !== 1 && r.version !== VERSION) throw new Error('version');
	if (r.version === 1 && r.removed !== undefined) throw new Error('version');
	if (r.removed !== undefined && !Array.isArray(r.removed)) throw new Error('not-atrium');
	return { version: r.version, marks: r.marks, removed: (r.removed as unknown[] | undefined) ?? [] };
}

export const encode = (live: Stamped[], gone: Removed[], extra: Record<string, unknown> = {}) => ({ format: FORMAT, version: VERSION, ...extra, marks: live, removed: gone });
