/* Highlights, one in each colour, five verses that carry a note on Nestle 1904, so tests/access.js checks how the note's
   mark looks on every colour. It replaces whatever marks the browser holds: use a test browser. Reload afterwards. */
(() => {
	const now = Date.now(), m = (id, slug, c, v, hue) => ({ id, kind: 'highlight', slug, c, vs: [v], hue, made: now, edited: now });
	const marks = [
		m('n-gold', 'matthew', 6, 10, 'gold'),
		m('n-green', 'matthew', 6, 15, 'green'),
		m('n-rose', 'matthew', 6, 33, 'rose'),
		m('n-blue', 'john', 1, 26, 'blue'),
		m('n-lilac', 'john', 1, 47, 'lilac')
	];
	localStorage.setItem('atrium.marks', JSON.stringify({ format: 'atrium-marks', version: 1, marks }));
	return marks.length;
})();
