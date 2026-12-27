/* Accessibility and overflow in the states access.js does not open: the home page, search with lexicon entries or a
   definition, and the go-to box with the recent list or local notices. In every theme, at the window's present size.
   Serve the build with tests/serve.mjs, open two chapters so that there is a recent list, and run this on any page.
   Returns the number of states checked and what was found; an empty list is a pass. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	const checks = [];
	const themes = ['light', 'sepia', 'dark'];
	const pages = [
		['home', '/', async () => {}],
		['search, entries shown', '/search?q=lov*', async (d) => { d.querySelector('.lex-found button').click(); }],
		['search, no verse but an entry', '/search?q=logos', async () => {}],
		['search, Hebrew entries', '/search?q=reshit&in=hbo', async () => {}],
		['search, definition open', '/search?q=G26', async (d) => { d.querySelector('.find .def summary').click(); }],
		['search, unused number', '/search?q=G3250', async () => {}],
		['lexicon', '/word', async () => {}],
		['lexicon, search', '/word', async (d) => { const i = d.querySelector('.lexicon input'); i.value = 'love'; i.dispatchEvent(new d.defaultView.Event('input', { bubbles: true })); await wait(400); if (!d.querySelector('.lexicon [aria-live] .index li')) checks.push('the lexicon found nothing'); }],
		['lexicon, Greek entry', '/word?s=G2264', async (d) => { d.querySelector('#meanings button').click(); }],
		['lexicon, Hebrew entry', '/word?s=H2617&in=psalms', async () => {}],
		['lexicon, no such number', '/word?s=G2717', async () => {}],
		['api', '/api', async () => {}],
		['sources', '/sources', async () => {}],
		['notes', '/notes', async () => {}],
		['daily reading', '/plan?d=12-26', async () => {}],
		['not found', '/nowhere', async () => {}],
		['go-to, recently read', '/', async (d) => { d.querySelector('.intro button').click(); await wait(300); if (!d.querySelector('.recent a[href^="/bible/"]')) checks.push('no recent list was shown'); }],
		['go-to, local notices', '/', async (d) => { d.querySelector('.intro button').click(); await wait(200); const i = d.querySelector('dialog.palette input'); i.value = 'catechism'; i.dispatchEvent(new d.defaultView.Event('input', { bubbles: true })); await wait(200); if (d.querySelector('.palette a[rel~=external]') || !d.querySelector('.palette a[href="/read/catechism-of-the-catholic-church"]')) checks.push('local notice missing or external link found'); }]
	];
	let states = 0;
	await Promise.all(pages.map(async ([name, path, act]) => {
		const f = document.createElement('iframe');
		f.style.cssText = `position:fixed;inset:0;width:${innerWidth}px;height:${innerHeight}px;border:0;z-index:9999;background:#fff`;
		f.src = path;
		document.body.append(f);
		await new Promise((r) => (f.onload = r));
		await wait(2500);
		const d = f.contentDocument, w = f.contentWindow;
		await act(d);
		await wait(200);
		const s = d.createElement('script');
		s.src = '/node_modules/axe-core/axe.min.js';
		d.head.append(s);
		await new Promise((r) => (s.onload = r));
		const still = d.createElement('style');
		still.textContent = '*,*::before,*::after{transition:none!important}';
		d.head.append(still);
		for (const t of themes) {
			d.documentElement.dataset.theme = t;
			await wait(150);
			const r = await w.axe.run(d, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] });
			states++;
			for (const v of r.violations) checks.push(`${name}, ${t}: ${v.id} x${v.nodes.length} ${v.nodes[0].target.join(' ')}`.slice(0, 220));
			if (d.documentElement.scrollWidth > w.innerWidth + 1) checks.push(`${name}, ${t}: page is wider than the window`);
		}
		f.remove();
	}));
	return { width: innerWidth, states, findings: checks };
})()
