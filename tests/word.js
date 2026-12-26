/* The lexicon page and the API addresses. Serve the build with tests/serve.mjs, open /word and run this there.
   Counts are taken again from the chapters themselves, not from the lexicon's own totals. Returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const until = async (f) => { for (let i = 0; i < 80; i++) { if (f()) return true; await wait(60); } return false; };
	const get = async (p) => (await fetch(p)).json();
	const type = async (t) => { const b = $('.lexicon input'); b.value = t; b.dispatchEvent(new Event('input', { bubbles: true })); await wait(150); };
	const listed = () => $$('.lexicon [aria-live] .index .px-n:first-child').map((x) => x.textContent);
	const count = () => +$('.every .count b').textContent.replace(/\D/g, '');

	ok('the most used words are listed', await until(() => $$('.two .index li').length === 32), $$('.two .index li').length);
	for (const [t, s] of [['love', 'G26'], ['agape', 'G26'], ['ἀγάπη', 'G26'], ['αγαπη', 'G26'], ['חסד', 'H2617'], ['chesed', 'H2617'], ['H2617', 'H2617']]) { await type(t); ok(`${t} finds ${s}`, await until(() => listed().includes(s)), listed().slice(0, 8)); }
	await type('zzzz'); ok('a word that is not there says so', await until(() => /No entry/.test($('.lexicon .status')?.textContent)), $('.lexicon .status')?.textContent);
	await type('ἀγάπη'); await until(() => listed().includes('G26')); $$('.lexicon .index a').find((a) => a.getAttribute('href') === '/word?s=G26').click();
	ok('an entry opens', await until(() => $('.entry-page h1')?.textContent === 'ἀγάπη' && $('.every .count')), location.href);

	// G26 counted again from every chapter of the New Testament
	const books = (await get('/data/books.json')).slice(39); let all = 0, john = 0, loved = 0;
	await Promise.all(books.flatMap((b) => b.verses.map(async (_, i) => { for (const k of (await get(`/data/bible/${b.slug}/${i + 1}.json`)).blocks) for (const r of k.r ?? []) for (const w of r.t) if (w[6] === 'G26') { all++; if (b.slug === 'john') john++; if (w[0].toLowerCase() === 'of love') loved++; } })));
	ok('every use is counted', count() === all, [count(), all]);
	$$('.side-col .sl').find((x) => /^John/.test(x.textContent.trim())).click(); await wait(200);
	ok('one book can be chosen, and its uses are counted', count() === john && location.search.includes('in=john') && $$('.lines li').length === john, [count(), john, location.search]);
	ok('each line marks its own word', await until(() => $$('.lines mark').length >= john - 1), $$('.lines mark').length);
	$$('.chips button').at(-1).click(); await wait(200); ok('Clear all clears', count() === all && location.search === '?s=G26', location.search);
	const by = $$('.bars button').find((b) => b.firstChild.textContent === 'of love');
	if (by) { by.click(); await wait(200); ok('a rendering can be chosen', count() === loved && by.getAttribute('aria-pressed') === 'true', [count(), loved]); $$('.chips button').at(-1).click(); await wait(200); }
	const row = $('#forms tbody tr'), n = +row.lastChild.textContent.replace(/\D/g, ''); row.querySelector('button').click(); await wait(200);
	ok('a form can be chosen', count() === n && /form=.*code=/.test(location.search), [count(), n, location.search]);

	history.pushState({}, '', '/word'); $('.crumb a').click(); await until(() => $('.lexicon')); await type('herod'); await until(() => listed().includes('G2264')); $$('.lexicon .index a').find((a) => a.getAttribute('href') === '/word?s=G2264').click();
	ok('a number that stands for several people lists them', await until(() => $$('#meanings tbody tr').length === 3), $$('#meanings tbody tr').length);
	const who = $('#meanings tbody tr'), k = +who.lastChild.textContent.replace(/\D/g, ''); who.querySelector('button').click(); await wait(200); ok('one of them can be chosen', count() === k, [count(), k]);
	await wait(300); const to = $('.lines a'), where = to.getAttribute('href'); to.click();
	ok('a line opens its passage with that word chosen', (await until(() => $('.w.cur') && $('.study .lemma'))) && where.startsWith(location.pathname), [where, location.pathname]);
	ok('and the panel links back to the entry', $$('.study a').some((a) => a.getAttribute('href') === '/word?s=G2264'));

	// Only local fixtures. Public aliases and wildcard CORS are intentionally disabled.
	const index = await get('/data/index.json');
	ok('local API index', index.base === '/data' && index.public === false && index.version === 1 && index.endpoints.length === 14);
	const bad = (await Promise.all(index.endpoints.map(async e => {
		const path = e.example ?? '/data' + e.path;
		const res = await fetch(path);
		return res.ok && !res.headers.get('access-control-allow-origin') ? '' : path;
	}))).filter(Boolean);
	ok('all local examples available without cross-origin grants', !bad.length,bad);
	return res;
})();
