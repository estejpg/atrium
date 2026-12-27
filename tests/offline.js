/* Reading without a connection, part one. tests/browser.cjs opens /bible/john/1, waits for the service worker and
   reloads, then runs this; it then cuts the connection and opens a kept chapter and one that is not kept.
   It returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const until = async (f, n = 50) => { for (let i = 0; i < n; i++) { if (await f()) return true; await wait(100); } return false; };
	ok('a service worker looks after the page', !!navigator.serviceWorker.controller, navigator.serviceWorker.controller?.state);
	const m = await fetch($('link[rel="manifest"]')?.href ?? '/manifest.webmanifest').then((r) => r.json(), () => null);
	ok('Atrium can be installed', m?.name === 'Atrium' && m.start_url === '/' && m.display === 'standalone' && m.icons?.length > 0, m);
	const keepBtn = $$('.right .btn').find((b) => b.textContent.includes('Keep John for offline'));
	ok('the study panel offers to keep the book', !!keepBtn, $$('.right .btn').map((b) => b.textContent));
	keepBtn?.click();
	ok('and keeps it', await until(() => $('.right .offline')?.textContent.includes('is kept on this device'), 300), $('.right .offline')?.textContent);
	const names = (await caches.keys()).filter((k) => k.startsWith('atrium-')), c = names.length === 1 && (await caches.open(names[0]));
	ok('every chapter of John is in the cache, with its data', !!c && !!(await c.match('/bible/john/21')) && !!(await c.match('/data/bible/john/21.json')) && !!(await c.match('/data/nestle/john/21.json')), names);
	ok('and the choice is remembered for after an update', JSON.parse(localStorage['atrium.offline'] ?? '[]').includes('john'), localStorage['atrium.offline']);
	return res;
})();
