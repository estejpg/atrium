/** Keeping a book on this device for reading without a connection. The service worker (src/service-worker.ts) serves
 *  what is kept here; this side chooses what to keep. A new build starts a new cache, so the books chosen are listed in
 *  local storage and kept again quietly after an update. */
import { version } from '$app/environment';
import type { Book } from './bible.ts';

const STORE = 'atrium.offline';
export const can = () => typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator;
const cacheName = `atrium-${version}`;

/** Every file a book's chapters need: the pages, their data, the checksums that vouch for the data, and for the study
 *  panel the book's plain text and cross-references. The Nestle notes exist only for the New Testament. */
export function urls(b: Book): string[] {
	const nt = !b.canon && b.i >= 39 && b.i < 66;
	const groups = b.canon ? ['bible', 'text'] : ['bible', 'text', 'xref', ...(nt ? ['nestle'] : [])];
	const out = groups.map((g) => `/data/integrity/${g}.json`);
	out.push(`/data/text/${b.slug}.json`);
	if (!b.canon) out.push(`/data/xref/${b.slug}.json`);
	for (let c = 1; c <= b.ch; c++) {
		out.push(`/bible/${b.slug}/${c}`, `/data/bible/${b.slug}/${c}.json`);
		if (nt) out.push(`/data/nestle/${b.slug}/${c}.json`);
	}
	return out;
}

export function kept(): string[] {
	try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { return []; }
}
function note(list: string[]) { try { localStorage.setItem(STORE, JSON.stringify([...new Set(list)])); } catch {} }

/** Whether a book is kept whole in this build's cache. */
export async function isKept(b: Book): Promise<boolean> {
	if (!can() || !kept().includes(b.slug)) return false;
	const c = await caches.open(cacheName);
	return !!(await c.match(`/bible/${b.slug}/${b.ch}`)) && !!(await c.match(`/data/bible/${b.slug}/${b.ch}.json`));
}

/** Fetches and keeps every file of a book, six at a time; `step` hears how many of how many are done. */
export async function keep(b: Book, step: (done: number, of: number) => void = () => {}) {
	const c = await caches.open(cacheName), list = urls(b);
	let done = 0;
	for (let i = 0; i < list.length; i += 6) {
		await Promise.all(list.slice(i, i + 6).map(async (u) => {
			const r = await fetch(u, { cache: 'no-cache' });
			if (!r.ok) { if (u.includes('/nestle/')) return; throw new Error(`${u}: ${r.status}`); } // a chapter can have no Nestle notes
			await c.put(u, r);
			step(++done, list.length);
		}));
	}
	note([...kept(), b.slug]);
}

/** Lets a book go: its own files leave the cache; the shared checksums stay. */
export async function drop(b: Book) {
	note(kept().filter((s) => s !== b.slug));
	if (!can()) return;
	const c = await caches.open(cacheName);
	await Promise.all(urls(b).filter((u) => !u.includes('/integrity/')).map((u) => c.delete(u)));
}

/** After an update, keeps again, quietly, the books the reader chose before. */
export async function renew(find: (slug: string) => Book | undefined) {
	if (!can()) return;
	for (const slug of kept()) { const b = find(slug); if (b && !(await isKept(b))) await keep(b).catch(() => {}); }
}
