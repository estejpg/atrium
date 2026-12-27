/* The reader's behaviour, end to end, from the default settings (clear the site's storage first). Open /bible/john/1 in the running app and paste this into the console,
   or run it through any browser driver. It returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const key = (k) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
	const until = async (f) => { for (let i = 0; i < 50; i++) { if (f()) return true; await wait(60); } return false; };
	const at = (p) => until(() => location.pathname.endsWith(p));

	$$('.w').find((x) => x.textContent === 'Word').click(); await until(() => $('.uses button'));
	ok('word study opens', $('.lemma')?.textContent === 'Λόγος', $('.lemma')?.textContent);
	await until(() => $$('.facts').length === 2 && !$('.facts').textContent.includes('…'));
	ok('word study facts', ['Parsing', 'Editions', 'Checks'].every((f) => $('.facts').textContent.includes(f)) && ['Meaning', 'Class', 'Strong’s', 'G3056'].every((f) => $$('.facts')[1].textContent.includes(f)), $$('.facts').map((x) => x.textContent));
	$$('.chips button').at(-1).click(); await wait(200);
	$$('.uses button').find((b) => /^John 4:41/.test(b.textContent)).click();
	ok('concordance entry opens its passage', await at('/john/4'), location.pathname); await wait(700);
	ok('word study stays open', $('.study .where a')?.textContent === 'John 4:41', $('.study .where')?.textContent);
	ok('the word is marked in the new passage', !!$('.w.cur') && $('.w.cur').closest('.vs').dataset.vs === '41', $('.w.cur')?.textContent);
	const r = $('.w.cur')?.getBoundingClientRect(), l = $('.leaf').getBoundingClientRect();
	ok('its page is showing', r && r.left >= l.left - 2 && r.right <= l.right + 2 && r.top >= l.top && r.bottom <= l.bottom + 2, r && [r.left, l.left, r.right, l.right]);
	history.back(); ok('back returns', await at('/john/1'), location.pathname); await wait(500);
	await until(() => $('.uses button'));
	$$('.uses button').find((b) => /^John 1:14/.test(b.textContent)).click(); await wait(600);
	ok('a use in the same chapter opens there', $('.study .where a')?.textContent === 'John 1:14' && $('.w.cur')?.closest('.vs').dataset.vs === '14', $('.study .where')?.textContent);
	location.hash = '#40-42';
	ok('an address in the same chapter is followed', await until(() => $$('.vn.sel').length === 3), $$('.vn.sel').length); await wait(200);
	const v = $('#v40').getBoundingClientRect(), f = $('.leaf').getBoundingClientRect();
	ok('and its page is showing', v.left >= f.left - 2 && v.right <= f.right + 2, [v.left, f.left, f.right]);
	key('Escape'); await wait(100); ok('Escape clears', !$('.lemma') && !$('.vs.sel') && !location.hash, location.hash);

	// a word from the keyboard: the chosen verse's words share one tab stop; W or Tab goes in, the arrows move, Enter studies, Escape goes back
	ok('no word is a button until a verse is chosen', !$('.w[role="button"]'), $$('.w[role="button"]').length);
	$('.vn[data-v="3"]').click(); await wait(100);
	const ws = () => $$('.w[role="button"]');
	ok('the chosen verse’s words are buttons in one tab stop', ws().length > 3 && ws().every((x) => x.closest('.vs').dataset.vs === '3') && ws().filter((x) => x.tabIndex === 0).length === 1 && ws()[0].tabIndex === 0, [ws().length, ws().map((x) => x.tabIndex).join()]);
	key('w'); await wait(100); ok('W goes to the first word', document.activeElement === ws()[0], document.activeElement?.textContent);
	key('ArrowRight'); await wait(100); ok('→ goes to the next word and Tab will come back to it', document.activeElement === ws()[1] && ws()[1].tabIndex === 0 && ws()[0].tabIndex === -1 && location.pathname.endsWith('/john/1'), [document.activeElement?.textContent, location.pathname]);
	key('Enter'); ok('Enter studies the word', (await until(() => $('.lemma'))) && document.activeElement === ws()[1] && ws()[1].classList.contains('cur') && ws()[1].getAttribute('aria-pressed') === 'true', $('.lemma')?.textContent);
	key('Escape'); await wait(100); ok('Escape goes back to the verse number', !$('.lemma') && document.activeElement === $('.vn[data-v="3"]') && location.hash === '#3', [document.activeElement?.className, location.hash]);
	key('w'); await wait(100); key('j'); await until(() => location.hash === '#4'); await wait(100);
	ok('j from a word goes on to the next verse’s words', ws().length > 0 && ws().every((x) => x.closest('.vs').dataset.vs === '4') && document.activeElement === ws()[0], [location.hash, document.activeElement?.textContent]);
	key('Escape'); await wait(100); key('Escape'); await wait(100); ok('and Escape twice lets it go', !location.hash && !ws().length, location.hash);
	$('#v3').click(); await wait(100); $('.chs a[aria-label="John 3"]').click(); await at('/john/3'); await wait(700);
	ok('a chosen verse stays in its own chapter', !$('.vs.sel') && !$('.vn.sel'), $$('.vn.sel').map((x) => x.textContent));
	$('.chs a[aria-label="John 1"]').click(); await at('/john/1'); await wait(700);

	// Escape closes one thing at a time, the top one first; a footnote also closes when the reader moves on
	$('.vn[data-v="3"]').click(); await wait(100);
	const [n1, n2] = $$('button.fn'), open = async (n) => { n.focus(); n.click(); return until(() => $('.peek')); }; // Enter on a button is a click with no pointer
	ok('a footnote opens without a pointer', (await open(n1)) && $('.peek').textContent.includes('John 1:5'), $('.peek')?.textContent); await wait(400);
	ok('and stays while it has the focus', !!$('.peek') && document.activeElement === n1);
	key('Escape'); await wait(100); ok('Escape closes the footnote and nothing else', !$('.peek') && location.hash === '#3' && document.activeElement === n1, [!!$('.peek'), location.hash, document.activeElement.className]);
	await open(n1); n2.focus(); await wait(400); ok('moving the focus on closes the footnote', !$('.peek'), document.hasFocus() ? '' : 'the window must be in front: a browser sends no focus events to one behind');
	await open(n1); key('ArrowRight'); await wait(400); ok('turning the page closes the footnote', !$('.peek'));
	await open(n1); key('2'); await wait(400); ok('changing the view closes the footnote', !$('.peek')); key('1'); await until(() => $('.text .fn'));
	$('[aria-label="Open the library"]').click(); await wait(100); const drew = !!$('.drawer');
	key('Escape'); await wait(100); ok('Escape closes the library drawer and nothing else', drew && !$('.drawer') && location.hash === '#3', [drew, !!$('.drawer'), location.hash]);
	$('.drawer [aria-label="Close the library"]')?.click();
	key('Escape'); await wait(100); ok('then Escape closes the study sheet', !$('.right.open') && !location.hash, location.hash);
	for (let i = +$('.pg').textContent.split('/')[0]; i > 1; i--) key('ArrowLeft'); await wait(300);

	$('.vn[data-v="3"]').click();
	$('.vn[data-v="5"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true })); await wait(300);
	ok('Shift-click takes a range', location.hash === '#3-5' && $('.sh p').textContent === 'John 1:3–5', [location.hash, $('.sh p').textContent]);
	const rep = $('.right .report a') && new URL($('.right .report a').href);
	ok('the chosen verses can be reported, with the passage filled in', rep?.pathname === '/estejpg/atrium/issues/new' && rep.searchParams.get('template') === 'wrong-word.yml' && rep.searchParams.get('where').includes('/bible/john/1#3-5') && rep.searchParams.get('where').includes('John 1:3–5') && /^3 Through Him/.test(rep.searchParams.get('shows')), rep && [...rep.searchParams].map((p) => p.join('=').slice(0, 60)));
	ok('cross-references listed', await until(() => $$('.xrefs li').length > 3), $$('.xrefs li').length);
	const few = $$('.xrefs li').length; $$('.chips button').find((b) => b.textContent === 'Expanded').click(); await wait(200);
	ok('Expanded shows more', $$('.xrefs li').length > few, [few, $$('.xrefs li').length]);
	$('.xrefs .ref').dispatchEvent(new MouseEvent('mouseenter')); ok('a reference previews its passage', await until(() => $('.peek .peek-text')?.textContent.length > 30), $('.peek')?.textContent);
	$('.xrefs .ref').dispatchEvent(new MouseEvent('mouseleave')); await wait(400); ok('the preview leaves', !$('.peek'));
	// a verse as a picture: with no way to share a file (as here), it is saved
	const saved = []; const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) saved.push({ name: this.download, href: this.href }); else click.call(this); };
	$$('.right .btn').find((b) => b.textContent.trim() === 'Picture').click(); await until(() => saved.length);
	HTMLAnchorElement.prototype.click = click;
	const pic = saved[0] && (await (await fetch(saved[0].href)).blob());
	ok('Picture saves a card of the chosen verses', saved[0]?.name === 'john-1-3-5.png' && pic?.type === 'image/png' && pic.size > 8000, [saved[0]?.name, pic?.size]);
	const bmp = pic && (await createImageBitmap(pic));
	ok('and the card is square', bmp?.width === 1080 && bmp?.height === 1080, bmp && [bmp.width, bmp.height]);
	key('j'); await wait(100); ok('j goes to the next verse', location.hash === '#6', location.hash);

	key('Escape'); const s0 = $('.leaf').scrollLeft; key('ArrowRight'); await wait(200); ok('→ turns the page', $('.leaf').scrollLeft > s0, $('.leaf').scrollLeft);
	const pages = +$('.pg').textContent.split('/')[1]; for (let i = 0; i < pages - 1; i++) key('ArrowRight');
	ok('→ at the end opens the next chapter', await at('/john/2'), location.pathname); await wait(700);
	key('ArrowLeft'); await at('/john/1'); await wait(700); ok('← at the start opens the end of the last chapter', $('.pg').textContent.startsWith(String(pages)), $('.pg').textContent);

	for (const [k, sel] of [['2', '.text.orig .w'], ['3', '.prow'], ['4', '.il:not(.ri) .st'], ['5', '.il.ri .st'], ['1', '.text .w']]) { key(k); ok('view ' + k, await until(() => $(sel)), sel); }
	key('\\'); await wait(100); const d = document.documentElement.dataset; ok('\\ hides both sides', d.left === 'off' && d.right === 'off', [d.left, d.right]); key('\\');
	key('/'); await wait(200); ok('/ opens go-to with the cursor in it', $('dialog.palette').open && document.activeElement.tagName === 'INPUT');
	const box = document.activeElement; box.value = '1 cor 13:4-7'; box.dispatchEvent(new Event('input', { bubbles: true })); await wait(100); box.form.requestSubmit();
	ok('a typed reference opens', (await at('/1-corinthians/13')) && (await until(() => location.hash === '#4-7')), location.href); await wait(500);
	ok('the tree follows', $('.tree .here')?.textContent.trim() === '1 Corinthians', $('.tree .here')?.textContent);
	ok('the place is kept', JSON.parse(localStorage['atrium.place'] ?? '{}')?.slug === '1-corinthians' || JSON.stringify(localStorage).includes('1-corinthians'));
	const go = async (q) => { if (!$('dialog.palette').open) { key('/'); await until(() => $('dialog.palette').open); } const b = $('dialog.palette input'); b.value = q; b.dispatchEvent(new Event('input', { bubbles: true })); await wait(100); };
	await go('catechism');
	ok('go-to keeps official destinations on hold', !$('.palette [rel~=external]') && !!$('.palette [href="/read/catechism-of-the-catholic-church"]'));
	ok('no active Vatican link in the library', !$('.tree a[href*="vatican.va"]'));
	await go(''); const lately = $$('[aria-label="Recently read"] a').map((a) => a.textContent).join();
	ok('go-to lists the chapters read lately, once each, without this one', lately === 'John 1,John 2,John 3,John 4', lately);
	await go(''); $$('[aria-label="Recently read"] a')[1].click(); ok('a chapter read lately opens', (await at('/john/2')) && !$('dialog.palette').open, location.pathname);
	// a chapter that opens with a quotation mark has its initial too, with the mark kept before it
	await go('isaiah 40'); $('dialog.palette input').form.requestSubmit(); await at('/isaiah/40'); await until(() => $('.text .vs'));
	const ini = $('.text .ini'), first = ini?.closest('.vs');
	ok('a chapter opening with a quotation mark has its initial', ini?.textContent === 'C' && first?.querySelector('.ini-q')?.textContent.trim() === '“' && /^omfort/.test(first?.querySelector('.w')?.textContent ?? '') && !$('.text .vn[data-v="1"]'), [ini?.textContent, first?.textContent.slice(0, 20)]);
	const qr = first?.querySelector('.ini-q')?.getBoundingClientRect(), ir = ini?.getBoundingClientRect();
	ok('and the mark sits before the initial, at its top', qr && ir && qr.right <= ir.left + 1 && Math.abs(qr.top - ir.top) < 30, qr && ir && [qr.right, ir.left, qr.top, ir.top]);
	const errors = [], leaf = $('.leaf'); addEventListener('error', (e) => errors.push(e.message));
	$$('.tree a').find((a) => a.textContent.trim() === 'Home').click(); await until(() => location.pathname === '/' && !leaf.isConnected);
	leaf.dispatchEvent(new Event('scrollend')); await wait(60);
	ok('leaving while a page is still turning is not an error', !leaf.isConnected && !errors.length, errors);
	return res;
})();
