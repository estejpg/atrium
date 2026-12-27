/* Accounts and sync in the page. Loaded only when VITE_ATRIUM_SYNC is set (see flags.ts), so
   with the switch off none of this reaches the reader. Marks stay on the device first: sync
   only copies them to the reader's account and back, and reading works the same without it. */
import { SYNC, SUPABASE, SUPPORT } from '../flags.ts';
import { holdRemovals, localMarks, marks, mergeFromSync, onMarksChange, restampMarks } from '../marks.svelte.ts';
import { fresh, outgoing, stateFor, syncOnce, type SyncState } from './engine.ts';
import { MemoryBackend } from './memory.ts';
import { SupabaseBackend } from './supabase.ts';
import { SyncError, type SyncBackend } from './types.ts';

const KEY = 'atrium.sync';
export const account = $state({ ready: false, id: null as string | null, email: null as string | null, signedIn: false, busy: false, last: 0, sent: '', error: '', ahead: [] as string[], pending: 0, supporterUntil: null as string | null });
/** The back-end in use, for the supporter box; null with sync off. */
export const currentBackend = () => backend;

let backend: SyncBackend | null = null;
const store = { get: (k: string) => localStorage.getItem(k), set: (k: string, v: string) => localStorage.setItem(k, v), remove: (k: string) => localStorage.removeItem(k) };

/** The saved sync state, if it belongs to the account signed in now (see stateFor). */
function state(): SyncState {
	try { return stateFor(JSON.parse(localStorage.getItem(KEY) ?? 'null'), account.id); } catch { return fresh(account.id); }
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
	if (account.id !== (a?.id ?? null)) account.supporterUntil = null;
	account.signedIn = !!a; account.email = a?.email ?? null; account.id = a?.id ?? null;
	if (!a) account.supporterUntil = null;
	else if (SUPPORT) await checkSupport();
}
/** Read the reader's supporter date again, after a payment or a sync. */
export async function checkSupport() {
	if (!backend || !account.signedIn) return;
	const id = account.id;
	try {
		const { supporterUntil } = await backend.entitlement();
		if (account.id === id) account.supporterUntil = supporterUntil;
	} catch { /* keep what was known for this account */ }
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
	// a removal not yet on the server is kept until it is, however long the device is offline
	holdRemovals(() => { const known = state().known; return (g) => known[g.id] !== g.edited; });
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
		account.last = Date.now(); account.error = ''; account.ahead = r.ahead;
		// changes the server hasn't confirmed: refused ones, and any an older server couldn't account for
		account.pending = outgoing(localMarks(), r.state.known).length;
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
		if (account.signedIn) { keep(fresh(account.id)); soon(0); } else account.sent = email.trim();
	} catch (e) { account.error = (e as Error).message; }
}

/** The reader's choice for marks refused for a clock that was ahead: send this device's copies as edited now. */
export function sendAheadAsNow() { restampMarks(account.ahead); account.ahead = []; soon(0); }

/** Sign out on this device. The marks stay here; the account keeps its copy. */
export async function signOut() {
	if (!backend) return;
	await backend.signOut();
	localStorage.removeItem(KEY);
	account.signedIn = false; account.id = null; account.email = null; account.last = 0; account.sent = ''; account.ahead = []; account.pending = 0; account.supporterUntil = null;
}
