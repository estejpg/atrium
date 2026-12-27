/* The back-end on Supabase, spoken to over its plain HTTP interfaces (GoTrue for sign-in,
   PostgREST for rows), so the site needs no extra library. Only the project's public key is
   used here; row-level security in docs/backend/sync.sql keeps each person to their own rows.

   Sign-in: POST /auth/v1/otp emails a link. The link comes back to the site with the session
   in the address's fragment (#access_token=…&refresh_token=…), which takeLink reads and the
   page then clears from the address bar. The session is kept in this browser's storage and
   refreshed before it runs out. */
import type { Account, SyncBackend, WireMark } from './types.ts';
import { SyncError } from './types.ts';

export type KV = { get(k: string): string | null; set(k: string, v: string): void; remove(k: string): void };
type Session = { access: string; refresh: string; expires: number; user: Account | null };
type Options = { url: string; key: string; redirect: string; store: KV; fetch?: typeof fetch; now?: () => number; pageSize?: number };

const KEY = 'atrium.account';
const COLUMNS = 'id,kind,target,hue,note,made,edited,deleted,server_seen';
/** A rewound pull starts this far before the cursor: longer than any push_marks transaction should take. */
export const REWIND_MS = 30_000;
/** A value inside a PostgREST filter, quoted so that its commas, colons and brackets are not read as syntax. */
const q = (v: string) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

export class SupabaseBackend implements SyncBackend {
	readonly name = 'supabase';
	private o: Required<Options>;
	constructor(o: Options) {
		this.o = { fetch: (...a) => fetch(...a), now: () => Date.now(), pageSize: 500, ...o, url: o.url.replace(/\/+$/, '') };
	}

	private load(): Session | null {
		try {
			const s = JSON.parse(this.o.store.get(KEY) ?? 'null');
			return s && typeof s.access === 'string' && typeof s.refresh === 'string' && Number.isFinite(s.expires) ? s : null;
		} catch { return null; }
	}
	private save(s: Session | null) { if (s) this.o.store.set(KEY, JSON.stringify(s)); else this.o.store.remove(KEY); }

	private async call(path: string, init: RequestInit & { token?: string } = {}) {
		const headers: Record<string, string> = { apikey: this.o.key, 'content-type': 'application/json', authorization: `Bearer ${init.token ?? this.o.key}` };
		let res: Response;
		try { res = await this.o.fetch(this.o.url + path, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) } }); }
		catch { throw new SyncError('Could not reach the sync service. Your marks are safe here and will sync later.', 'network'); }
		if (res.status === 401 || res.status === 403) throw new SyncError('Signed out. Sign in again to sync.', 'signed-out');
		if (res.status === 429) throw new SyncError('The sync service asked to wait a little. It will try again.', 'server');
		if (!res.ok) throw new SyncError(`The sync service could not do that (${res.status}).`, 'server');
		const text = await res.text();
		return text ? JSON.parse(text) : null;
	}

	private stamp(t: { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; expires_at?: unknown }, user: Account | null): Session {
		if (typeof t.access_token !== 'string' || typeof t.refresh_token !== 'string') throw new SyncError('The sign-in did not finish. Ask for a new link.', 'refused');
		const expires = Number(t.expires_at) > 0 ? Number(t.expires_at) * 1000 : this.o.now() + (Number(t.expires_in) > 0 ? Number(t.expires_in) : 3600) * 1000;
		return { access: t.access_token, refresh: t.refresh_token, expires, user };
	}
	private static person(u: any): Account | null { return u && typeof u.id === 'string' ? { id: u.id, email: typeof u.email === 'string' ? u.email : null } : null; }

	async sendLink(email: string) {
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new SyncError('That does not look like an email address.', 'refused');
		await this.call(`/auth/v1/otp?redirect_to=${encodeURIComponent(this.o.redirect)}`, { method: 'POST', body: JSON.stringify({ email: email.trim(), create_user: true }) });
	}

	async takeLink(href: string) {
		const hash = new URL(href).hash.replace(/^#/, '');
		if (!hash) return false;
		const p = new URLSearchParams(hash);
		if (p.has('error') || p.has('error_code')) throw new SyncError('That sign-in link did not work. It may have expired or been used already; ask for a new one.', 'refused');
		if (!p.has('access_token')) return false;
		const s = this.stamp(Object.fromEntries(p), null);
		s.user = SupabaseBackend.person(await this.call('/auth/v1/user', { token: s.access }));
		this.save(s);
		return true;
	}

	/** The session, refreshed first if it runs out within a minute. */
	private async session(): Promise<Session | null> {
		const s = this.load();
		if (!s) return null;
		if (s.expires - this.o.now() > 60_000) return s;
		try {
			const t = await this.call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh }) });
			const next = this.stamp(t, SupabaseBackend.person(t.user) ?? s.user);
			this.save(next);
			return next;
		} catch (e) {
			// a refused refresh means signed out; a network failure keeps the session for later
			if (e instanceof SyncError && e.kind === 'network') throw e;
			this.save(null);
			return null;
		}
	}
	async account() { return (await this.session())?.user ?? null; }
	private async token() { const s = await this.session(); if (!s) throw new SyncError('Signed out. Sign in again to sync.', 'signed-out'); return s.access; }

	async signOut() {
		const s = this.load();
		this.save(null);
		if (s) await this.call('/auth/v1/logout', { method: 'POST', token: s.access }).catch(() => {});
	}

	async push(rows: WireMark[]) {
		const token = await this.token(), refused: string[] = [];
		let known = true;
		for (let i = 0; i < rows.length; i += this.o.pageSize) {
			const got = await this.call('/rest/v1/rpc/push_marks', { method: 'POST', token, body: JSON.stringify({ ms: rows.slice(i, i + this.o.pageSize) }) });
			if (got && Array.isArray(got.refused)) refused.push(...got.refused.filter((x: unknown): x is string => typeof x === 'string'));
			else known = false; // an older push_marks: a bare count says nothing about which rows it kept
		}
		return { refused: known ? refused : null };
	}

	async entitlement() {
		const got = await this.call('/rest/v1/entitlements?select=supporter_until', { token: await this.token() });
		const until = Array.isArray(got) ? got[0]?.supporter_until : null;
		return { supporterUntil: typeof until === 'string' ? until : null };
	}

	/** Rows in the order the server saw them; the cursor is the last one's time and id, so rows stored in one go are not split wrongly between pages. */
	async pull(cursor: string | null, rewind = false) {
		const token = await this.token();
		let filter = '';
		if (cursor) {
			const at = cursor.lastIndexOf('|'), ts = cursor.slice(0, at), id = cursor.slice(at + 1);
			const back = Date.parse(ts) - REWIND_MS;
			filter = rewind && Number.isFinite(back)
				? `&server_seen=gte.${encodeURIComponent(q(new Date(back).toISOString()))}`
				: '&or=' + encodeURIComponent(`(server_seen.gt.${q(ts)},and(server_seen.eq.${q(ts)},id.gt.${q(id)}))`);
		}
		const got = (await this.call(`/rest/v1/marks?select=${COLUMNS}&order=server_seen.asc,id.asc&limit=${this.o.pageSize}${filter}`, { token })) as (WireMark & { server_seen: string })[];
		if (!Array.isArray(got)) throw new SyncError('The sync service sent something unexpected.', 'server');
		const last = got.at(-1);
		return { rows: got.map(({ server_seen: _s, ...r }) => r), cursor: last ? `${last.server_seen}|${last.id}` : cursor };
	}
}
