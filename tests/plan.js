/* The daily reading page. tests/browser.cjs opens /plan?d=01-01 and runs this. It returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const until = async (f) => { for (let i = 0; i < 50; i++) { if (f()) return true; await wait(60); } return false; };
	await until(() => $$('.readings a').length === 4);
	const links = () => $$('.readings a').map((a) => new URL(a.href).pathname);
	ok('1 January has its four readings', links().join() === '/bible/genesis/1,/bible/matthew/1,/bible/ezra/1,/bible/acts/1' && $('h1').textContent === '1 January', [links(), $('h1').textContent]);
	ok('two for the family and two for oneself', $$('.plan section').length === 2 && $$('.plan section')[1].querySelectorAll('li').length === 2);
	$$('.day button')[2].click(); await until(() => links()[0] === '/bible/genesis/2');
	ok('the next day follows, and the address says which', links()[0] === '/bible/genesis/2' && location.search === '?d=01-02', [links()[0], location.search]);
	$$('.day button')[0].click(); $$('.day button')[0].click(); await until(() => $('h1').textContent === '31 December');
	ok('the day before 1 January is 31 December', links().join() === '/bible/2-chronicles/36,/bible/revelation/22,/bible/malachi/4,/bible/john/21', links());
	$('#read-0').click(); await wait(100);
	ok('a reading can be ticked as read', $('#read-0').checked && $$('.readings li')[0].classList.contains('done') && JSON.parse(localStorage['atrium.plan'])['12-31']?.includes(0), localStorage['atrium.plan']);
	ok('and its tick has a name', $('label[for="read-0"]')?.textContent === 'Read 2 Chronicles 36');
	ok('Today returns to the date on this device', ($$('.day button')[1].click(), await until(() => $('h1').textContent === new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) || (new Date().getMonth() === 1 && new Date().getDate() === 29))), $('h1').textContent);
	return res;
})();
