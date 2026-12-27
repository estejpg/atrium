/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
/* Reading without a connection. The app itself (its scripts, styles and ornament) is kept when the worker installs.
   Everything else is fetched from the network first, as before, and kept as it comes, so a chapter that was read, or
   a book the reader chose to keep (src/lib/offline.ts), opens again with no connection. The data files are pinned by
   checksum (src/lib/edition.ts), so a copy kept from an older edition is refused rather than mixed in.
   Each build has its own cache, and the old one is cleared once the new worker takes over. */
import { immutable, assets } from '$app/manifest';
import { version } from '$app/env';
import { self as sw } from '$app/service-worker';

const CACHE = `atrium-${version}`;
const abs = (p: string) => (p.startsWith('/') ? p : `/${p}`);
/** The app, and the small drawings it uses; not the data (thousands of files) nor the notices. */
const SHELL = [...immutable.map((f) => abs(f.path)), ...assets.map((f) => abs(f.path)).filter((f) => f.endsWith('.svg') || f.endsWith('.webmanifest'))];
const shell = new Set(SHELL);

sw.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));
sw.addEventListener('activate', (e) => e.waitUntil((async () => {
	for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('atrium-')) await caches.delete(k);
	await sw.clients.claim();
})()));

const OFFLINE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Not kept for offline · Atrium</title>
<body style="font:18px/1.5 Georgia,serif;max-width:32em;margin:15vh auto;padding:0 24px;color:#161616;background:#fdfdfb">
<h1 style="font-weight:400">This page needs a connection</h1>
<p>It has not been kept on this device. Chapters you have read, and books you chose to keep for reading offline, open without one.</p>
<p><a href="/" style="color:#b3151d">Home</a></p></body></html>`;

sw.addEventListener('fetch', (e) => {
	const req = e.request, url = new URL(req.url);
	if (req.method !== 'GET' || url.origin !== sw.location.origin || url.pathname.startsWith('/_t/') || url.pathname.startsWith('/node_modules/')) return;
	if (shell.has(url.pathname)) {
		e.respondWith(caches.match(url.pathname).then((hit) => hit ?? fetch(req)));
		return;
	}
	e.respondWith((async () => {
		const cache = await caches.open(CACHE);
		try {
			const res = await fetch(req);
			if (res.ok && res.type === 'basic' && !res.redirected) cache.put(req, res.clone()).catch(() => {});
			return res;
		} catch (err) {
			const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
			if (hit) return hit;
			if (req.mode === 'navigate') return new Response(OFFLINE, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } });
			throw err;
		}
	})());
});
