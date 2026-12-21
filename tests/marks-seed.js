/* Puts one of each kind of mark on John 1 (every colour, a bookmark, a note), so tests/access.js checks how they look
   and read in every theme and view. It replaces whatever marks the browser holds: use a test browser. Reload afterwards. */
(() => {
	const now = Date.now(), m = (id, kind, vs, more = {}) => ({ id, kind, slug: 'john', c: 1, vs, made: now, edited: now, ...more });
	const marks = [
		...['gold', 'green', 'blue', 'rose', 'lilac'].map((hue, i) => m(`seed-${hue}`, 'highlight', [i + 1], { hue })),
		m('seed-bookmark', 'bookmark', [1]),
		m('seed-note', 'note', [1, 2], { note: 'In the beginning: the love of the Father and the Son before all things.' }),
		m('seed-note-14', 'note', [14], { note: 'He pitched His tent among us.' })
	];
	localStorage.setItem('atrium.marks', JSON.stringify({ format: 'atrium-marks', version: 1, marks }));
	return marks.length;
})();
