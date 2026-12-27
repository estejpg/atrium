/* Switches for work that is built but not offered yet. Each is read once, when the site is
   built, from an environment variable, so a switch that is off leaves its code out of the
   pages entirely. Only whoever builds and deploys the site can turn one on.

     VITE_ATRIUM_SYNC   off (unset) | memory | supabase
       memory:   accounts and sync against a pretend server inside the page, for trying the
                 screens locally. Nothing leaves the browser, and it is forgotten on reload.
       supabase: the real thing; also needs VITE_SUPABASE_URL and VITE_SUPABASE_KEY (the
                 project's public key, never the service key).

   See docs/backend/SYNC.md. */

type Env = Record<string, string | undefined>;
const env: Env = ((import.meta as ImportMeta & { env?: Env }).env ?? {}) as Env;

export type SyncMode = 'memory' | 'supabase';
export function syncMode(e: Env = env): SyncMode | null {
	const v = e.VITE_ATRIUM_SYNC?.trim();
	if (v === 'memory') return 'memory';
	if (v === 'supabase' && e.VITE_SUPABASE_URL && e.VITE_SUPABASE_KEY) return 'supabase';
	return null;
}
export const SYNC = syncMode();
export const SUPABASE = { url: env.VITE_SUPABASE_URL ?? '', key: env.VITE_SUPABASE_KEY ?? '' };
