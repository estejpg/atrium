/* Serves the finished build on this computer by vercel.json's rules, for the browser tests. This folder is under /_t/
   and axe-core is where access.js looks for it. Only for testing: nothing but this computer can reach it.

     npm run build
     node tests/serve.mjs                       http://127.0.0.1:5182
     PORT=5190 node tests/serve.mjs <folder>    another port, and one more folder under /_t/, such as for the script
                                                `python3 tests/search.py --js` prints */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const scripts = [process.argv[2], import.meta.dirname].filter(Boolean);
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const out = path.join(root, cfg.outputDirectory);
const port = +(process.env.PORT ?? 5182);
const isFile = (p) => fs.existsSync(p) && fs.statSync(p).isFile();
/** vercel.json's own patterns, of the two kinds it uses: a plain address, and one that ends in :path* */
const match = (rule, p) => { const [head, rest] = rule.split('/:path*'); return rest === undefined ? (p === rule ? '' : null) : p === head || p.startsWith(head + '/') ? p.slice(head.length) : null; };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.tsv': 'text/tab-separated-values; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

http.createServer((req, res) => {
	const url = new URL(req.url, 'http://x');
	const p = decodeURIComponent(url.pathname);
	const go = (to) => { res.writeHead(308, { location: to + url.search }); res.end(); };
	const extra = Object.fromEntries((cfg.headers ?? []).filter((h) => match(h.source, p) !== null).flatMap((h) => h.headers.map((x) => [x.key, x.value])));
	const send = (f, status = 200) => { res.writeHead(status, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream', ...extra }); fs.createReadStream(f).pipe(res); };
	if (p.includes('..')) { res.writeHead(400); return res.end(); }
	if (p.startsWith('/_t/')) for (const d of scripts) if (isFile(path.join(d, p.slice(4)))) return send(path.join(d, p.slice(4)));
	if (p === '/node_modules/axe-core/axe.min.js') return send(path.join(root, p));
	if (cfg.trailingSlash === false && p !== '/' && p.endsWith('/')) return go(p.slice(0, -1));
	if (cfg.cleanUrls && p.endsWith('.html')) return go(p.replace(/(\/index)?\.html$/, '') || '/');
	for (const f of [path.join(out, p), path.join(out, p + (cfg.cleanUrls ? '.html' : '')), path.join(out, p, 'index.html')]) if (isFile(f)) return send(f);
	for (const r of cfg.rewrites ?? []) { const rest = match(r.source, p); if (rest === null) continue; const f = path.join(out, r.destination.replace('/:path*', rest)); if (isFile(f)) return send(f); break; }
	send(path.join(out, '404.html'), 404);
}).listen(port, '127.0.0.1', () => console.log(`serving the build at http://127.0.0.1:${port}`));
