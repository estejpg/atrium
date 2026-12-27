/* Bookmarks, highlights and notes, end to end. Clear the site's storage, open /bible/john/1, and run this.
   It ends on /notes; reload that page and run it again for the second part, which checks that
   everything survived the reload. It returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const key = (k) => (document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
	const until = async (f) => { for (let i = 0; i < 60; i++) { if (f()) return true; await wait(60); } return false; };
	const stored = () => JSON.parse(localStorage.getItem('atrium.marks') ?? '{"marks":[]}').marks;
	const btn = (t) => $$('.study .btn').find((b) => b.textContent.trim().startsWith(t));
	const pick = async (v, shift) => { $(`.vn[data-v="${v}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: !!shift })); await wait(250); };
	const type = (el, text) => { el.value = text; el.dispatchEvent(new Event('input', { bubbles: true })); };

	if (sessionStorage.getItem('marks-test')) {
		// second part: after a reload of /notes
		const was = +sessionStorage.getItem('marks-test');
		sessionStorage.removeItem('marks-test');
		ok('they survive a reload', stored().length === was && (await until(() => $$('.entry').length > 0)), [stored().length, was]);
		ok('the notes page lists them after the reload', $$('.entry').length === 4, $$('.entry').length);
		return res;
	}

	// choose, bookmark, colour, write
	await pick(14);
	btn('Bookmark').click(); $('.hues .hl-gold').click(); btn('Note').click(); await wait(150);
	type($('#note-field'), 'He pitched His tent among us.'); await wait(500);
	ok('bookmark, colour and note are kept', ['bookmark', 'highlight', 'note'].every((k) => stored().some((m) => m.kind === k && m.vs.join() === '14')), stored());
	ok('the verse shows them', $('.vs[data-vs="14"]').classList.contains('hl-gold') && !!$('.vn[data-v="14"] .rb') && !!$('.nm'), $('.vs[data-vs="14"]').className);
	ok('the verse number says so', /bookmarked, highlighted gold, with your note/.test($('.vn[data-v="14"]').getAttribute('aria-label')), $('.vn[data-v="14"]').getAttribute('aria-label'));
	ok('the panel says it is saved here', /Saved on this device/.test($('.note-field label').textContent));
	key('Escape'); await wait(100); key('Escape'); await wait(200);

	// every view shows the colour and the note
	for (const [k, sel] of [['3', '.prow'], ['4', '.ilv'], ['5', '.ilv'], ['2', '.vs']]) {
		key(k); await wait(700);
		const el = $$(sel).find((e) => e.querySelector('.vn[data-v="14"]') || e.previousElementSibling?.matches?.('.vn[data-v="14"]') || e.dataset.vs === '14');
		ok(`view ${k} shows the colour`, !!$$(sel + '.hl-gold').length, $$(sel + '.hl-gold').length);
		ok(`view ${k} shows the note`, !!$('.nm'), el?.className);
	}
	key('1'); await wait(700);

	// colours do not overlap: painting a verse inside a range splits it
	await pick(3); await pick(5, true);
	$('.hues .hl-blue').click(); await wait(50);
	await pick(4); $('.hues .hl-rose').click(); await wait(400); // saving waits a moment, so typing is not a write a keystroke
	const hl = stored().filter((m) => m.kind === 'highlight').map((m) => m.vs.join() + ':' + m.hue).sort();
	ok('a colour inside a range splits it', hl.join(' ') === '14:gold 3:blue 4:rose 5:blue', hl);
	$('.hues .none').click(); await wait(400);
	ok('no colour takes it away', !stored().some((m) => m.kind === 'highlight' && m.vs.includes(4)) && !$('.vs[data-vs="4"]').classList.contains('hl'));
	await pick(4); // let go

	// keys
	await pick(29); document.activeElement?.blur(); key('b'); await wait(100);
	ok('B bookmarks', !!$('.vn[data-v="29"] .rb'));
	key('b'); await wait(100);
	ok('B again takes it away', !$('.vn[data-v="29"] .rb'));
	key('n'); await wait(300);
	ok('N opens the note field', document.activeElement?.id === 'note-field');
	document.activeElement.blur(); await pick(29);
	$('.ini').click(); await wait(250); btn('Bookmark').click(); await wait(100);
	ok('the first verse, under its initial, shows its bookmark', !!$('.rb.at-ini') && /bookmarked/.test($('.ini').getAttribute('aria-label')), $('.ini').getAttribute('aria-label'));
	btn('Bookmark').click(); await wait(100); $('.ini').click(); await wait(250);

	// the note marker opens its note
	$('.nm').click(); await wait(300);
	ok('the note marker opens the note', $('.sh p')?.textContent === 'John 1:14' && document.activeElement?.id === 'note-field' && $('#note-field').value.startsWith('He pitched'), [$('.sh p')?.textContent, document.activeElement?.id]);
	document.activeElement.blur(); key('Escape'); await wait(200);

	// another tab adds a bookmark: this one shows it
	const other = { format: 'atrium-marks', version: 1, marks: [...stored(), { id: 'other-tab', kind: 'bookmark', slug: 'john', c: 1, vs: [2], made: Date.now(), edited: Date.now() }] };
	localStorage.setItem('atrium.marks', JSON.stringify(other));
	window.dispatchEvent(new StorageEvent('storage', { key: 'atrium.marks', newValue: JSON.stringify(other) }));
	ok('another tab’s change appears', await until(() => !!$('.vn[data-v="2"] .rb')));

	// the notes page
	$$('.tree a').find((a) => a.textContent.trim() === 'Your notes').click();
	await until(() => location.pathname === '/notes'); await until(() => $$('.entry').length);
	ok('the notes page lists them, one entry a passage', $$('.entry').length === 4, $$('.entry .ref').map((a) => a.textContent));
	ok('in Bible order', $$('.entry .ref').map((a) => a.textContent).join('|') === 'John 1:2|John 1:3|John 1:5|John 1:14', $$('.entry .ref').map((a) => a.textContent));
	$$('.chips [role=radio]').find((b) => b.textContent.startsWith('Notes')).click(); await wait(100);
	ok('filter by kind', $$('.entry').length === 1);
	$$('.chips [role=radio]').find((b) => b.textContent.startsWith('All')).click();
	type($('.notes input[type=search]'), 'tent'); await wait(100);
	ok('find in your notes', $$('.entry').length === 1 && /1:14/.test($('.entry .ref').textContent));
	type($('.notes input[type=search]'), ''); await wait(100);

	// export, remove, undo, bring back
	let blob = null; const real = URL.createObjectURL;
	URL.createObjectURL = (b) => { blob = b; return real.call(URL, b); };
	$$('.files .btn').find((b) => b.textContent.trim() === 'Export').click(); await wait(100);
	const file = blob ? await blob.text() : '';
	ok('export writes every mark', JSON.parse(file || '{}').marks?.length === stored().length, file.slice(0, 80));
	blob = null; $$('.files .btn').find((b) => b.textContent.includes('as text')).click(); await until(() => blob);
	const md = blob ? await blob.text() : '';
	ok('notes export as text with the passage', md.includes('### John 1:14') && md.includes('> The Word became flesh') && md.includes('He pitched His tent'), md.slice(0, 200));
	URL.createObjectURL = real;
	const n = stored().length;
	$$('.entry').find((e) => /1:14/.test(e.querySelector('.ref').textContent)).querySelector('.ib').click(); await wait(400);
	ok('remove', $$('.entry').length === 3 && stored().length === n - 3, stored().length);
	const removed = () => JSON.parse(localStorage.getItem('atrium.marks') ?? '{}').removed ?? [];
	ok('a removal leaves a tombstone, without its colour or words', removed().length >= 3 && removed().every((g) => g.deleted >= g.made && !('note' in g) && !('hue' in g)), removed());
	$$('.status .plain').find((b) => b.textContent === 'Undo').click(); await wait(400);
	ok('undo', $$('.entry').length === 4 && stored().length === n);
	$$('.danger .plain')[0].click(); await wait(50); $$('.danger .btn').find((b) => b.textContent === 'Remove all').click(); await wait(400);
	ok('remove all', stored().length === 0 && !$$('.entry').length);
	const input = $('.files input[type=file]');
	const bring = async (text, name) => { const dt = new DataTransfer(); dt.items.add(new File([text], name, { type: 'application/json' })); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); await wait(400); };
	await bring(file, 'atrium-notes.json');
	ok('bring back from the file', stored().length === n && $$('.entry').length === 4 && /\d+ new/.test($('.notes .status').textContent), $('.notes .status').textContent);
	ok('bringing back clears their tombstones', !removed().some((g) => stored().some((m) => m.id === g.id)), removed());
	const damaged = JSON.parse(file); damaged.marks.push({ id: 'x', kind: 'bookmark', slug: 'nowhere', c: 1, vs: [1] }, { id: 'y', kind: 'note', slug: 'john', c: 99, vs: [1], note: 'x' });
	damaged.marks[0] = { ...damaged.marks[0], edited: Date.now() + 1000 };
	await bring(JSON.stringify(damaged), 'damaged.json');
	ok('a merge skips damage and keeps the newer edit', /0 new, 1 updated/.test($('.notes .status').textContent) && /2 entries were damaged/.test($('.notes .status').textContent) && stored().length === n, $('.notes .status').textContent);
	await bring('not json', 'bad.json');
	ok('a file that is not Atrium’s is refused', /not one Atrium exported/.test($('.notes .status').textContent) && stored().length === n);

	ok('no account or supporter box while those are switched off', !$('#sync-h') && !$('#support-h'));
	sessionStorage.setItem('marks-test', String(stored().length));
	res['next'] = 'reload /notes and run again';
	return res;
})();
