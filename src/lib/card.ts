/** A verse as a picture to share: square, black on paper with the one red, and the edition named on it. */

export type Card = { text: string; ref: string; edition: string };

/** Breaks text into lines no wider than `width`, by whole words. A word wider than the line stands alone. */
export function wrap(text: string, measure: (s: string) => number, width: number): string[] {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const next = line ? `${line} ${word}` : word;
		if (line && measure(next) > width) { lines.push(line); line = word; }
		else line = next;
	}
	if (line) lines.push(line);
	return lines;
}

/** The largest type, from `sizes` (largest first), at which the text fits in `height`; the smallest cuts it short with an ellipsis. */
export function fit(text: string, measureAt: (size: number) => (s: string) => number, width: number, height: number, sizes: number[], lead = 1.4) {
	for (const size of sizes) {
		const lines = wrap(text, measureAt(size), width);
		if (lines.length * size * lead <= height) return { size, lines, cut: false };
	}
	const size = sizes.at(-1)!, measure = measureAt(size), most = Math.max(1, Math.floor(height / (size * lead)));
	const lines = wrap(text, measure, width).slice(0, most);
	let last = lines[most - 1] + '…';
	while (measure(last) > width && last.includes(' ')) last = last.replace(/\s+\S+…$/, '…');
	lines[most - 1] = last;
	return { size, lines, cut: true };
}

const PAGE = '#fdfdfb', TEXT = '#161616', QUIET = '#5a5a56', RUBRIC = '#b3151d';
const READ = '"EB Garamond Text", "Gentium Book Plus", Georgia, serif', TITLE = '"EB Garamond", "Gentium Book Plus", Georgia, serif', UI = '"Source Sans 3", "Helvetica Neue", Arial, sans-serif';

/** Draws the card and returns it as a PNG. Runs in the browser. */
export async function draw(c: Card, side = 1080): Promise<Blob> {
	await Promise.all([`40px ${READ}`, `40px ${TITLE}`, `600 24px ${UI}`].map((f) => document.fonts?.load(f, c.text + c.ref).catch(() => [])));
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = side;
	const g = canvas.getContext('2d')!, m = side * 0.11, w = side - 2 * m;
	g.fillStyle = PAGE; g.fillRect(0, 0, side, side);
	g.fillStyle = RUBRIC; g.fillRect(m, m, side * 0.06, side * 0.006);

	const top = m + side * 0.07, bottom = side - m - side * 0.17;
	const t = fit(c.text, (size) => { const f = `${size}px ${READ}`; return (s) => { g.font = f; return g.measureText(s).width; }; }, w, bottom - top, [64, 58, 52, 47, 42, 38, 34, 31, 28]);
	g.font = `${t.size}px ${READ}`; g.fillStyle = TEXT; g.textBaseline = 'alphabetic';
	const lh = t.size * 1.4, h = t.lines.length * lh, y0 = top + (bottom - top - h) / 2 + t.size;
	t.lines.forEach((l, i) => g.fillText(l, m, y0 + i * lh));

	g.font = `${side * 0.044}px ${TITLE}`; g.fillStyle = RUBRIC;
	g.fillText(c.ref, m, side - m - side * 0.055);
	g.font = `600 ${side * 0.021}px ${UI}`; g.fillStyle = QUIET;
	g.fillText(`${c.edition.toUpperCase()}  ·  ATRIUM`, m, side - m);
	return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made'))), 'image/png'));
}
