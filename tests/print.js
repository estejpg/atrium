/* A chapter on paper. tests/browser.cjs opens /bible/john/1, sets the dark theme, switches to print media and runs this;
   it then makes a PDF and counts its pages. It returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const css = (el, p) => (el ? getComputedStyle(el).getPropertyValue(p).trim() : '');
	const hidden = ['.bar', '.right', '.left', '.side-toggle'].filter((s) => $(s) && css($(s), 'display') !== 'none');
	ok('the interface is left off the paper', !hidden.length, hidden);
	ok('every theme prints black on white', css(document.documentElement, '--text') === '#161616' && css(document.documentElement, '--page') === '#fdfdfb' && css(document.body, 'background-color') === 'rgb(255, 255, 255)', [css(document.documentElement, '--text'), css(document.body, 'background-color')]);
	const leaf = $('.leaf'), flow = $('.flow');
	ok('the whole chapter is on the page, not one screen of it', css(leaf, 'overflow-y') === 'visible' && flow.scrollHeight > innerHeight, [css(leaf, 'overflow-y'), flow.scrollHeight, innerHeight]);
	ok('the English is set in two columns', css(flow, 'column-count') === '2', css(flow, 'column-count'));
	ok('every verse is there', $$('.text .vs').length >= 51 && !!$('.fns'), $$('.text .vs').length);
	ok('the initial and the red numbers print', css($('.ini'), 'print-color-adjust') === 'exact' && css($('.vn'), 'print-color-adjust') === 'exact', css($('.ini'), 'print-color-adjust'));
	$('.vn[data-v="3"]').click(); await wait(150);
	const sel = $('.vs.sel');
	ok('a chosen verse does not print as chosen', !!sel && ['rgba(0, 0, 0, 0)', 'transparent'].includes(css(sel, 'background-color')), sel && css(sel, 'background-color'));
	document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100);
	ok('the study panel offers printing', !!$$('.right .btn').find((b) => b.textContent.includes('Print or save as PDF')), $$('.right .btn').map((b) => b.textContent));
	return res;
})();
