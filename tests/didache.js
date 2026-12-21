/* Run in a fresh desktop browser on /. Checks the rendered excerpt against the generated file. */
(async () => {
	const path = '/early/didache/lake-1912/1';
	const reading = await (await fetch('/data' + path + '.json')).json();
	const $ = (s) => document.querySelector(s);
	const waitFor = async (s) => {
		for (let i = 0; i < 80 && !$(s); i++) await new Promise((r) => setTimeout(r, 50));
		if (!$(s)) throw new Error('Missing ' + s);
		return $(s);
	};
	const results = {};
	const check = (name, pass) => results[name] = pass ? 'pass' : 'FAIL';
	check('home distinguishes the candidate', $('#early').textContent.includes('Lightfoot') &&
		$('#early a').getAttribute('href') === path && $('#early a').textContent.includes('Lake'));
	$('.intro button').click();
	const input = await waitFor('dialog[open] input');
	input.value = 'Didache';
	input.dispatchEvent(new Event('input', { bubbles: true }));
	await waitFor('dialog .line.on[href="' + path + '"]');
	input.form.requestSubmit();
	await waitFor('#s1 .passage');
	check('go-to opens the edition', location.pathname === path && $('.edition').textContent === reading.edition);
	check('current in tree', !!await waitFor('.tree [aria-current="page"][href="' + path + '"]'));
	const section = reading.chapter.sections[0];
	check('chapter and marginal heading', $('article h2').textContent === reading.chapter.heading &&
		$('#s1 .margin').textContent === section.marginalHeading);
	check('exact section text', $('#s1 .passage span').textContent === section.text);
	check('section address', $('#s1 a').getAttribute('href') === '#s1');
	check('credit, printed page, and no licence claim', !!$('footer a[href="' + reading.proof + '"]') &&
		$('footer a.printed')?.getAttribute('href') === reading.printed.url && $('footer').textContent.includes('p. ' + reading.printed.page) &&
		!$('footer').textContent.includes('CC BY-SA'));
	$('footer a[href^="/sources"]').click();
	const record = await waitFor('#' + reading.editionId);
	check('source link and pin', location.hash === '#' + reading.editionId &&
		record.textContent.includes(reading.edition) && record.querySelector('.hash').textContent === 'e810448b9d32…');
	return results;
})()
