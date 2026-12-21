/* Browser check of the notes on where the Greek differs from Nestle 1904: both interlinear views, the English view,
   the Footnotes setting, moving between chapters, a chapter with none, the shorter ending, verse numbering, the Hebrew
   interlinear and the sources page. Start on any page of the built site; returns { check: "pass" or why }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	const $ = (s) => document.querySelector(s);
	const $$ = (s) => [...document.querySelectorAll(s)];
	const out = {};
	const check = (name, ok, why = '') => (out[name] = ok ? 'pass' : `FAIL ${why}`.trim());
	const go = async (path) => {
		const a = document.createElement('a');
		a.href = path; document.body.append(a); a.click(); a.remove();
		const want = path.split('#')[0].replace('?view=en', '');
		for (let i = 0; i < 40 && location.pathname + location.search !== want; i++) await wait(100);
		await wait(500);
	};
	const notes = () => $$('.nd').map((p) => `${p.closest('.ilv')?.querySelector('.vn, .ini')?.textContent.trim()}: ${p.textContent}`);

	await go('/bible/matthew/6?view=il');
	const il = notes();
	check('interlinear shows the three notes of Matthew 6', il.length === 3 && il[2] === '33: Nestle 1904 omits τοῦ θεοῦ.', JSON.stringify(il));
	check('Greek in the notes is marked as Greek', $$('.nd [lang=grc]').length === 4 && $$('.nd [lang=grc]').every((s) => getComputedStyle(s).fontFamily.includes('Gentium')));
	const col = $('.colophon');
	check('colophon names Nestle 1904 and links its source', /Nestle 1904 \(CC0\) is noted under each verse/.test(col.textContent) && col.querySelector('a[href="/sources#n1904"]'));

	await go('/bible/matthew/6?view=ri');
	check('reverse interlinear shows them too', notes().length === 3, JSON.stringify(notes()));
	await go('/bible/matthew/6?view=en');
	check('English view shows none', $$('.nd').length === 0 && !/Nestle 1904/.test($('.colophon').textContent));

	await go('/bible/matthew/6?view=il');
	const footnotes = async () => {
		$('[data-prefs]').click(); await wait(250);
		const box = $$('label.flag').find((l) => l.textContent.trim() === 'Footnotes')?.querySelector('input');
		box?.click(); await wait(250);
		$('[data-prefs]').click(); await wait(250);
		return !!box;
	};
	check('Footnotes setting found', await footnotes());
	check('turning Footnotes off hides them, and the colophon line', $$('.nd').length === 0 && !/Nestle 1904/.test($('.colophon').textContent));
	await footnotes();
	check('turning Footnotes on shows them again', $$('.nd').length === 3);

	await go('/bible/matthew/7?view=il');
	const m7 = JSON.parse(await (await fetch('/data/nestle/matthew/7.json')).text());
	check('moving to the next chapter shows its own notes', $$('.nd').length === Object.keys(m7.v).length && Object.keys(m7.v).length > 0, `${$$('.nd').length} vs ${Object.keys(m7.v).length}`);

	await go('/bible/1-corinthians/11?view=il');
	check('a chapter with no differences shows none, and says nothing', $$('.nd').length === 0 && !/Nestle 1904/.test($('.colophon').textContent));

	await go('/bible/mark/16?view=il');
	const m16 = notes().find((n) => n.startsWith('20:')) ?? '';
	check('Mark 16:20 carries the shorter ending', m16.startsWith('20: Nestle 1904 also prints the shorter ending after this verse: Πάντα δὲ'), m16.slice(0, 80));

	await go('/bible/john/5?view=il');
	const j5 = notes().find((n) => n.startsWith('3:')) ?? '';
	check('John 5:3 notes the longer reading after ξηρῶν', j5.startsWith('3: Nestle 1904 adds ἐκδεχομένων') && j5.endsWith('after ξηρῶν.'), j5.slice(0, 60) + '…' + j5.slice(-30));

	await go('/bible/revelation/12?view=il');
	check('Revelation 12:17, numbered as two verses in Nestle, has no note', !notes().some((n) => n.startsWith('17:')), JSON.stringify(notes()));

	await go('/bible/genesis/1?view=il');
	check('the Hebrew interlinear has no Nestle notes', $$('.nd').length === 0 && !/Nestle/.test($('.colophon').textContent));

	await go('/sources#n1904');
	const art = document.getElementById('n1904');
	check('the sources page has the Nestle 1904 entry, in use', !!art && /in use/i.test(art.textContent) && /notes under each verse/.test(art.textContent), art?.textContent.slice(0, 120));
	return out;
})();
