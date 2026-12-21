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
	ok('word study facts', ['Parsing', 'Lexical form', 'Part of speech', 'Gloss', 'Strong’s'].every((f) => $('.facts').textContent.includes(f)) && $('.facts').textContent.includes('G3056'), $('.facts')?.textContent);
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
	$('#v3').click(); await wait(100); $('.chs a[aria-label="John 3"]').click(); await at('/john/3'); await wait(700);
	ok('a chosen verse stays in its own chapter', !$('.vs.sel') && !$('.vn.sel'), $$('.vn.sel').map((x) => x.textContent));
	$('.chs a[aria-label="John 1"]').click(); await at('/john/1'); await wait(700);

	$('.vn[data-v="3"]').click();
	$('.vn[data-v="5"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true })); await wait(300);
	ok('Shift-click takes a range', location.hash === '#3-5' && $('.sh p').textContent === 'John 1:3–5', [location.hash, $('.sh p').textContent]);
	ok('cross-references listed', await until(() => $$('.xrefs li').length > 3), $$('.xrefs li').length);
	const few = $$('.xrefs li').length; $$('.chips button').find((b) => b.textContent === 'Expanded').click(); await wait(200);
	ok('Expanded shows more', $$('.xrefs li').length > few, [few, $$('.xrefs li').length]);
	$('.xrefs .ref').dispatchEvent(new MouseEvent('mouseenter')); ok('a reference previews its passage', await until(() => $('.peek .peek-text')?.textContent.length > 30), $('.peek')?.textContent);
	$('.xrefs .ref').dispatchEvent(new MouseEvent('mouseleave')); await wait(400); ok('the preview leaves', !$('.peek'));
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
	return res;
})();
