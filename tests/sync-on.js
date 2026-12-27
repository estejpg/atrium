/* Accounts and sync in a build with VITE_ATRIUM_SYNC=memory. Run on /notes after tests/sync-seed.js and a reload.
   It plays a second device by writing to the in-page pretend server, then checks what this device ends up with.
   It returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const until = async (f) => { for (let i = 0; i < 80; i++) { if (f()) return true; await wait(75); } return false; };
	const saved = () => JSON.parse(localStorage.getItem('atrium.marks') ?? '{"marks":[],"removed":[]}');
	const text = () => $('.sync')?.textContent ?? '';
	const syncNow = async () => { $$('.sync .btn').find((b) => b.textContent.trim() === 'Sync now').click(); await wait(100); await until(() => !/Syncing/.test(text())); await wait(400); };
	const EMAIL = 'reader@example.com', ME = 'reader-example-com'; // the pretend server's account id for that address

	ok('the account box is there', await until(() => !!$('#sync-h')));
	ok('it says it is a trial', /Trial mode/.test(text()), text());
	const field = $('#sync-email');
	field.value = EMAIL; field.dispatchEvent(new Event('input', { bubbles: true }));
	$('.sync form button[type=submit]').click();
	ok('signing in', await until(() => /Signed in as/.test(text())), text());
	ok('the first sync runs', await until(() => /Synced at/.test(text())), text());
	const server = globalThis.atriumTrialServer;
	const mine = () => server.pull(ME, 0, 1000);
	ok('this device’s marks reach the account', mine().length === saved().marks.length && mine().length > 0, [mine().length, saved().marks.length]);

	// another device colours John 1:2–4 blue, later than this one coloured 1–3 gold, and writes a note
	const now = Date.now();
	const other = (id, more) => ({ id, kind: 'note', target: { slug: 'john', c: 1, vs: [5] }, hue: null, note: null, made: now, edited: now, deleted: null, ...more });
	server.push(ME, [
		other('other-blue', { kind: 'highlight', target: { slug: 'john', c: 1, vs: [2, 3, 4] }, hue: 'blue', edited: now + 5 }),
		other('other-note', { note: 'Written on the other device.' })
	]);
	await syncNow();
	const hl = saved().marks.filter((m) => m.kind === 'highlight' && m.slug === 'john' && m.c === 1);
	const colour = (v) => hl.filter((m) => m.vs.includes(v)).map((m) => m.hue);
	ok('the other device’s note arrives', saved().marks.some((m) => m.id === 'other-note' && m.note === 'Written on the other device.'), saved().marks);
	ok('highlights from two devices do not overlap', [1, 2, 3, 4].every((v) => colour(v).length === 1), hl);
	ok('the later colour keeps the verses both coloured', colour(1)[0] === 'gold' && [2, 3, 4].every((v) => colour(v)[0] === 'blue'), hl);
	ok('the notes page shows them', await until(() => $$('.entry').some((e) => /1:5/.test(e.querySelector('.ref')?.textContent ?? ''))));

	// removing here reaches the account as a removal, without the note's words
	const before = saved().marks.length;
	$$('.entry').find((e) => /1:5/.test(e.querySelector('.ref').textContent)).querySelector('.ib').click();
	await until(() => saved().marks.length === before - 1);
	ok('a removal is sent as a tombstone', await until(() => mine().some((r) => r.id === 'other-note' && r.deleted && r.note === null)), mine().filter((r) => r.id === 'other-note'));
	// the other device still has its old copy and syncs it again: it does not come back
	server.push(ME, [other('other-note', { note: 'Written on the other device.' })]);
	await syncNow();
	ok('an older copy does not bring it back', !saved().marks.some((m) => m.id === 'other-note'));

	// another reader's marks never arrive
	server.push('someone-else-example-com', [other('not-mine', { kind: 'bookmark', target: { slug: 'john', c: 1, vs: [9] }, edited: now + 9 })]);
	await syncNow();
	ok('another reader’s marks stay theirs', !saved().marks.some((m) => m.id === 'not-mine'));

	const kept = saved().marks.length;
	$$('.sync .plain').find((b) => /Sign out/.test(b.textContent)).click();
	ok('signing out', await until(() => !!$('#sync-email')), text());
	ok('signing out keeps the marks on this device', saved().marks.length === kept, [saved().marks.length, kept]);
	return res;
})();
