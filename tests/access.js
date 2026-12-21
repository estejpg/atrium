/* Accessibility and overflow, in every theme (and on the reader every view) at the window's present size. Needs axe-core
   on the page (in development: /node_modules/axe-core/axe.min.js). Returns { state: [violations] }; empty lists are a pass.
   For highlights, notes and bookmarks to be checked too, run tests/marks-seed.js first. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	const $ = (s) => document.querySelector(s);
	const $$ = (s) => [...document.querySelectorAll(s)];
	if (!window.axe) {
		const s = document.createElement('script');
		s.src = '/node_modules/axe-core/axe.min.js';
		document.head.append(s);
		await new Promise((r, j) => { s.onload = r; s.onerror = j; });
	}
	const still = document.createElement('style');
	still.textContent = '*,*::before,*::after{transition:none!important}';
	document.head.append(still);
	const out = {};
	const run = async (name) => {
		await wait(300);
		const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] });
		out[name] = r.violations.map((v) => {
			const n = v.nodes[0];
			const why = (n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? '';
			return `${v.id} x${v.nodes.length} ${n.target.join(' ')} ${why}`.slice(0, 220);
		});
		if (document.documentElement.scrollWidth > innerWidth + 1) out[name].push('page is wider than the window');
		const l = $('.leaf');
		if (l && !$('.paged') && l.scrollWidth > l.clientWidth + 1) out[name].push(`text is wider than its column by ${l.scrollWidth - l.clientWidth}`);
	};
	if (!$('.reader')) {
		const h = document.documentElement, was = h.dataset.theme;
		for (const t of ['light', 'sepia', 'dark']) { h.dataset.theme = t; await run(`${t} page`); }
		h.dataset.theme = was;
		return out;
	}
	const sel = $('.views-narrow');
	const view = async (v) => { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); await wait(250); };
	for (const t of ['light', 'sepia', 'dark']) {
		$('[data-prefs]').click(); await wait(200); $(`.prefs input[name=theme][value=${t}]`).click(); $('[data-prefs]').click(); await wait(200);
		if (document.documentElement.dataset.theme !== t) out[`${t} theme`] = ['the theme did not change'];
		for (const v of ['en', 'or', 'pa', 'il', 'ri']) { await view(v); await run(`${t} ${v}`); }
		await view('en');
		$('[data-v="2"]').click(); await wait(500); await run(`${t} verse`);
		$$('.wlist button')[1].click(); await wait(500); await run(`${t} word`);
		await view('il'); await run(`${t} word, interlinear`); await view('en');
		$$('.sh .ib').at(-1).click();
		$('[data-prefs]').click(); await run(`${t} settings`); $('[data-prefs]').click();
		$('.bar .where').click(); await run(`${t} go-to`); $('dialog.palette').close();
	}
	$('[data-prefs]').click(); await wait(200); $('.prefs input[name=theme][value=auto]').click(); $('[data-prefs]').click();
	const menu = $('.reader .only-narrow');
	if (menu.offsetParent) { menu.click(); await run('library drawer'); $('.drawer-scrim').click(); }
	return out;
})();
