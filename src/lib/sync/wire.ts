/* Marks on the device are flat ({id, kind, slug, c, vs, …}); on the server the place is one
   `target` column. These turn one into the other. What comes back from a server is still
   checked by the marks store before it is kept, exactly as a file would be. */
import type { WireMark } from './types.ts';

type Flat = { id: string; kind: WireMark['kind']; made: number; edited: number } & Record<string, unknown>;
const PLACE = { bible: ['slug', 'c', 'vs'], library: ['work', 'page', 'at', 'name'] } as const;

export function toWire(m: Flat): WireMark {
	const keys = 'work' in m ? PLACE.library : PLACE.bible;
	const target: Record<string, unknown> = {};
	for (const k of keys) if (m[k] !== undefined) target[k] = m[k];
	const dead = typeof m.deleted === 'number';
	return {
		id: m.id, kind: m.kind, target,
		hue: !dead && typeof m.hue === 'string' ? m.hue : null,
		note: !dead && typeof m.note === 'string' ? m.note : null,
		made: m.made, edited: m.edited, deleted: dead ? (m.deleted as number) : null
	};
}

/** Back to the device's shape, split into live marks and tombstones. Only the place's own keys are taken from `target`. */
export function fromWire(rows: unknown[]): { live: Record<string, unknown>[]; gone: Record<string, unknown>[] } {
	const live: Record<string, unknown>[] = [], gone: Record<string, unknown>[] = [];
	for (const r of rows as Partial<WireMark>[]) {
		if (!r || typeof r !== 'object' || !r.target || typeof r.target !== 'object') continue;
		const t = r.target as Record<string, unknown>;
		const keys = 'work' in t ? PLACE.library : PLACE.bible;
		const flat: Record<string, unknown> = {};
		for (const k of keys) flat[k] = t[k];
		Object.assign(flat, { id: r.id, kind: r.kind, made: r.made, edited: r.edited });
		if (typeof r.deleted === 'number') { flat.deleted = r.deleted; gone.push(flat); continue; }
		if (r.hue != null) flat.hue = r.hue;
		if (r.note != null) flat.note = r.note;
		live.push(flat);
	}
	return { live, gone };
}
