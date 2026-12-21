/* Search, end to end. Run `python3 tests/search.py --js` for a script holding the expected counts and this file,
   clear the site's storage, open /search?q=%22in%20the%20beginning%22&s=john, and run that script.
   It returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const until = async (f, n = 80) => { for (let i = 0; i < n; i++) { if (f()) return true; await wait(50); } return false; };
	const count = () => { const b = $('.status b'); return b ? +b.textContent.replace(/\D/g, '') : /Nothing in/.test($('.status')?.textContent ?? '') ? 0 : null; };
	const params = () => Object.fromEntries(new URL(location.href).searchParams);
	/** The status names the search it answers (query|language|scope) and how long the scan took. */
	const answered = (q, l, s) => until(() => { const f = ($('.status')?.dataset.for ?? '').split('|'); return f[0] === q && (l === undefined || f[1] === l) && (s === undefined || f[2] === s) && count() !== null; }, 200);

	// a shared address opens the same search
	ok('an address opens its search', (await until(() => count() !== null)) && count() === 2 && $('#q').value === '"in the beginning"' && $('.scope select').value === 'john', [count(), $('#q').value]);

	// the counts agree with tests/search.py; and how long each took, once the text was there
	const times = [];
	for (const [name, w] of Object.entries(EXPECT)) {
		$$('.filters [role=radio]').find((b) => b.textContent.trim() === { en: 'English', grc: 'Greek', hbo: 'Hebrew and Aramaic' }[w.in]).click();
		const sel = $('.scope select'); sel.value = w.s; sel.dispatchEvent(new Event('change', { bubbles: true }));
		await answered($('#q').value, w.in, w.s); // the language's text is loaded before the clock starts
		const t0 = performance.now();
		const q = $('#q'); q.value = w.q; q.dispatchEvent(new Event('input', { bubbles: true }));
		await answered(w.q, w.in, w.s);
		times.push([Math.round(performance.now() - t0), +$('.status').dataset.ms]); // on screen, with the pause that waits for typing to stop
		ok(`${name}: ${w.q}`, count() === w.n, [count(), w.n]);
	}
	res['times: on screen, and the scan alone (ms)'] = JSON.stringify(times);
	ok('each search answers in under a second', Math.max(...times.map((t) => t[0])) < 1000, times);

	// matches are marked
	const type = async (s) => { const q = $('#q'); q.value = s; q.dispatchEvent(new Event('input', { bubbles: true })); await answered(s); }; // the page is new after Back: find the box each time
	$$('.filters [role=radio]')[0].click(); { const sel = $('.scope select'); sel.value = ''; sel.dispatchEvent(new Event('change', { bubbles: true })); }
	await type('"son of man"');
	ok('a phrase is marked whole', $$('.hits mark').slice(0, 5).every((m) => /^son of man$/i.test(m.textContent)), $$('.hits mark').slice(0, 5).map((m) => m.textContent));
	ok('the address holds the search', params().q === '"son of man"' && !params().in && !params().s, params());

	// where it occurs is a filter
	const ez = $$('.side .spread .bk').find((b) => b.textContent.startsWith('Ezekiel'));
	const n = +ez.querySelector('.n').textContent;
	ez.click(); await wait(400);
	ok('a book in “where it occurs” filters to it', count() === n && params().s === 'ezekiel' && $$('.hits li').every((li) => li.querySelector('.at').textContent.startsWith('Ezekiel')), [count(), n, params()]);
	ok('and says how many in all', /in all of Scripture/.test($('.status').textContent));

	// a result opens its passage, and Back returns to the search
	const first = $('.hits a'), where = first.querySelector('.at').textContent;
	first.click();
	ok('a result opens its passage', await until(() => location.pathname.startsWith('/bible/ezekiel/')), location.href);
	await wait(800);
	ok('with the verse chosen', $('.sh p')?.textContent === where && $$('.vn.sel').length === 1, [$('.sh p')?.textContent, where]);
	history.back();
	ok('Back returns to the search', await until(() => location.pathname === '/search' && count() === n), [location.href, count()]);
	ok('as it was', $('#q').value === '"son of man"' && $('.scope select').value === 'ezekiel');

	// a Strong's search opens the word study at the word
	{ const sel = $('.scope select'); sel.value = ''; sel.dispatchEvent(new Event('change', { bubbles: true })); }
	await type('G26');
	ok('a Strong’s search names the word', /G26: ἀγάπη agapē, “love”/.test($('.lemma-line')?.textContent ?? ''), $('.lemma-line')?.textContent);
	$('.hits a').click();
	ok('and a result opens its word study', (await until(() => location.pathname.startsWith('/bible/'))) && (await until(() => $('.lemma')?.textContent === 'ἀγάπη')), $('.lemma')?.textContent);
	history.back(); await until(() => location.pathname === '/search'); await answered('G26');

	// your notes are searched too
	const mark = { id: 'search-test', kind: 'note', slug: 'ruth', c: 1, vs: [16], note: 'Where you go I will go: a covenant of loyalty.', made: Date.now(), edited: Date.now() };
	localStorage.setItem('atrium.marks', JSON.stringify({ format: 'atrium-marks', version: 1, marks: [mark] }));
	window.dispatchEvent(new StorageEvent('storage', { key: 'atrium.marks' }));
	await type('loyalty');
	ok('your notes are searched too', $('.mine-found .at')?.textContent === 'Ruth 1:16', $('.mine-found')?.textContent);
	localStorage.removeItem('atrium.marks'); window.dispatchEvent(new StorageEvent('storage', { key: 'atrium.marks' }));

	// the go-to box offers a search
	$$('.tree a').find((a) => a.textContent.trim() === 'Home').click(); await until(() => location.pathname === '/');
	document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
	await until(() => $('.palette[open]'));
	const box = $('.palette input'); box.value = 'covenant'; box.dispatchEvent(new Event('input', { bubbles: true })); await wait(100);
	const offer = $$('.palette .line').find((l) => /Search the text for “covenant”/.test(l.textContent));
	ok('the go-to box offers a search', !!offer);
	box.form.requestSubmit();
	ok('and Enter searches', (await until(() => location.pathname === '/search' && params().q === 'covenant')) && (await until(() => count() > 0)), location.href);
	return res;
})();
