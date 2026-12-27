/* For tests/sync-on.js: a gold highlight on John 1:1–3 and a bookmark, made a minute ago. Use a test browser. */
(() => {
	const t = Date.now() - 60_000, m = (id, kind, vs, more = {}) => ({ id, kind, slug: 'john', c: 1, vs, made: t, edited: t, ...more });
	const marks = [m('here-gold', 'highlight', [1, 2, 3], { hue: 'gold' }), m('here-bm', 'bookmark', [10])];
	localStorage.setItem('atrium.marks', JSON.stringify({ format: 'atrium-marks', version: 2, marks, removed: [] }));
	return marks.length;
})();
