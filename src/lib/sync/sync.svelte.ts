/* Accounts and sync in the page. Loaded only when VITE_ATRIUM_SYNC is set (see flags.ts), so
   with the switch off none of this reaches the reader. Marks stay on the device first: sync
   only copies them to the reader's account and back, and reading works the same without it. */
import { SYNC, SUPABASE, SUPPORT } from '../flags.ts';
import { localMarks, marks, mergeFromSync, onMarksChange } from '../marks.svelte.ts';
import { fresh, syncOnce, type SyncState } from './engine.ts';
import { MemoryBackend } from './memory.ts';
import { SupabaseBackend } from './supabase.ts';
import { SyncError, type SyncBackend } from './types.ts';

const KEY = 'atrium.sync';
export const account = $state({ ready: false, id: null as string | null, email: null as string | null, signedIn: false, busy: false, last: 0, sent: '', error: '', supporterUntil: null as string | null });
/** The back-end in use, for the supporter box; null with sync off. */
export const currentBackend = () => backend;

let backend: SyncBackend | null = null;
const store = { get: (k: string) => localStorage.getItem(k), set: (k: string, v: string) => localStorage.setItem(k, v), remove: (k: string) => localStorage.removeItem(k) };

function state(): SyncState {
	try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s && typeof s.known === 'object' ? s : fresh(); } catch { return fresh(); }
}
const keep = (s: SyncState) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full: sync again from the start next time */ } };

function make(): SyncBackend | null {
	if (SYNC === 'memory') {
		const be = new MemoryBackend();
		// trial builds only: lets the browser tests play a second device against the same pretend server
		(globalThis as { atriumTrialServer?: unknown }).atriumTrialServer = be.server;
		return be;
	}
	if (SYNC === 'supabase') return new SupabaseBackend({ url: SUPABASE.url, key: SUPABASE.key, redirect: `${location.origin}/notes`, store });
	return null;
}

async function refresh() {
	if (!backend) return;
	const a = await backend.account().catch(() => null);
	account.signedIn = !!a; account.email = a?.email ?? null; account.id = a?.id ?? null;
	if (!a) account.supporterUntil = null;
	else if (SUPPORT) await checkSupport();
}
/** Read the reader's supporter date again, after a payment or a sync. */
export async function checkSupport() {
	if (!backend || !account.signedIn) return;
	try { account.supporterUntil = (await backend.entitlement()).supporterUntil; } catch { /* keep what was known */ }
}

let started = false, timer: ReturnType<typeof setTimeout> | null = null, again = false;
export async function startSync() {
	if (started || !(backend = make())) return;
	started = true;
	try {
		if (await backend.takeLink(location.href)) history.replaceState(history.state, '', location.pathname + location.search);
	} catch (e) {
		history.replaceState(history.state, '', location.pathname + location.search);
		account.error = (e as Error).message;
	}
	await refresh();
	account.ready = true;
	onMarksChange(() => soon(2000));
	addEventListener('focus', () => soon(0));
	addEventListener('online', () => soon(0));
	document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && soon(0));
	soon(0);
}
/** Sync after a pause, so a run of edits is one round. */
function soon(ms: number) { if (timer) clearTimeout(timer); timer = setTimeout(syncNow, ms); }

export async function syncNow() {
	timer = null;
	if (!backend || !account.signedIn || !marks.ready) return;
	if (account.busy) { again = true; return; }
	account.busy = true; again = false;
	try {
		const r = await syncOnce(backend, localMarks(), state());
		if (mergeFromSync(r.incoming) === null) throw new SyncError('Saved marks on this device could not be read, so sync is paused.', 'refused');
		keep(r.state);
		account.last = Date.now(); account.error = '';
		if (SUPPORT) await checkSupport();
	} catch (e) {
		account.error = (e as Error).message;
		if (e instanceof SyncError && e.kind === 'signed-out') await refresh();
	} finally {
		account.busy = false;
		if (again) soon(0);
	}
}

export async function sendLink(email: string) {
	if (!backend) return;
	account.error = ''; account.sent = '';
	try {
		await backend.sendLink(email);
		await refresh();
		if (account.signedIn) { keep(fresh()); soon(0); } else account.sent = email.trim();
	} catch (e) { account.error = (e as Error).message; }
}

/** Sign out on this device. The marks stay here; the account keeps its copy. */
export async function signOut() {
	if (!backend) return;
	await backend.signOut();
	localStorage.removeItem(KEY);
	account.signedIn = false; account.email = null; account.id = null; account.last = 0; account.sent = ''; account.supporterUntil = null;
}
