/** A daily reading plan: M'Cheyne's calendar (src/lib/mcheyne.json), four readings a day for a year. */

export type Reading = { label: string; slug: string; c: number; v1?: number; c2?: number; v2?: number };

/** The calendar's names where they differ from the library's. */
const ALIAS: Record<string, string> = { 'Song of Songs': 'Song of Solomon', Psalm: 'Psalms' };

/** One reading of the calendar, such as "Psalms 119:1-24", "Exodus 11:1-12:21" or "Jeremiah 36,45", as the passages to open.
 *  `slugOf` finds a book by its name. Returns null if the label cannot be read. */
export function parse(label: string, slugOf: (name: string) => string | undefined): Reading[] | null {
	const m = label.match(/^(.+?) (\d[\d:,\- ]*)$/);
	if (!m) return null;
	const slug = slugOf(ALIAS[m[1]] ?? m[1]);
	if (!slug) return null;
	const out: Reading[] = [];
	for (const part of m[2].split(',').map((s) => s.trim())) {
		const p = part.match(/^(\d+)(?::(\d+))?(?:-(?:(\d+):)?(\d+))?$/);
		if (!p) return null;
		const c = +p[1], v1 = p[2] ? +p[2] : undefined, end = p[4] ? +p[4] : undefined;
		// "9-10" is chapters 9 to 10; "119:1-24" is verses of one chapter; "11:1-12:21" runs from one chapter into the next
		const r: Reading = v1 === undefined ? { label, slug, c, c2: end } : p[3] ? { label, slug, c, v1, c2: +p[3], v2: end } : { label, slug, c, v1, v2: end };
		for (const k of Object.keys(r) as (keyof Reading)[]) if (r[k] === undefined) delete r[k];
		out.push(r);
	}
	return out;
}

const MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** The calendar's day, 0 to 364, for a month and day. 29 February has no day of its own: it repeats 28 February. */
export function dayOf(month: number, day: number): number {
	let n = 0;
	for (let i = 0; i < month - 1; i++) n += MONTH[i];
	return n + Math.min(day, MONTH[month - 1]) - 1;
}

/** The month and day of a calendar day, the other way round. */
export function dateOf(n: number): { month: number; day: number } {
	let month = 1;
	n = ((n % 365) + 365) % 365;
	while (n >= MONTH[month - 1]) n -= MONTH[month++ - 1];
	return { month, day: n + 1 };
}

/** A day as the address writes it: 12-26. */
export const key = (n: number) => { const { month, day } = dateOf(n); return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`; };
export function fromKey(k: string | null): number | null {
	const m = k?.match(/^(\d\d)-(\d\d)$/);
	if (!m || +m[1] < 1 || +m[1] > 12 || +m[2] < 1 || +m[2] > (+m[1] === 2 ? 29 : MONTH[+m[1] - 1])) return null;
	return dayOf(+m[1], +m[2]);
}
