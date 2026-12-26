"""Reads every finished page and compares what a reader sees, verse by verse, with the publisher's plain-text file.
Run after `npm run build`:  python3 tests/pages.py"""
import json, re, sys
from html.parser import HTMLParser
from multiprocessing import Pool
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'pipeline'))
VOID = {'br', 'img', 'input', 'meta', 'link', 'hr', 'path', 'rect', 'circle', 'line', 'polyline'}


class Page(HTMLParser):
    """Collects the text of each verse, leaving out footnote letters and verse numbers."""
    def __init__(self):
        super().__init__(); self.stack = []; self.v = {}; self.ids = []; self.h1 = ''; self.source = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs); c = (a.get('class') or '').split()
        if a.get('id'): self.ids.append(a['id'])
        if 'vs' in c and a.get('data-vs') and int(a['data-vs']) in self.v:
            self.v[int(a['data-vs'])] += ' '  # verse resumes in another block
        if tag == 'p' and 'edition' in c: self.source = True
        if tag not in VOID: self.stack.append((tag, a.get('data-vs') if 'vs' in c else None, 'fn' in c))
    def handle_startendtag(self, tag, attrs): pass
    def handle_endtag(self, tag):
        while self.stack and self.stack.pop()[0] != tag: pass
    def handle_data(self, d):
        if any(f for _, _, f in self.stack): return
        v = next((v for _, v, _ in reversed(self.stack) if v), None)
        if v: self.v[int(v)] = self.v.get(int(v), '') + ('' if d != ' ' else '') + d
        elif self.stack and any(t == 'h1' for t, _, _ in self.stack): self.h1 += d


from contract import normalize
def flat(s): return normalize(re.sub(r" *— *", "—", s))


def book(slug):
    want = json.load(open(ROOT / f'static/data/text/{slug}.json')); out = []
    for c, verses in want.items():
        p = Page(); p.feed((ROOT / f'build/bible/{slug}/{c}.html').read_text()); p.close()
        same = sum(flat(p.v.get(int(v), '')) == flat(t) for v, t in verses.items())
        bad = [(slug, c, v, p.v.get(int(v), '')[:90], t[:90]) for v, t in verses.items() if flat(p.v.get(int(v), '')) != flat(t)]
        out.append((same, len(verses), len(set(p.v) - {int(v) for v in verses}), len(p.ids) != len(set(p.ids)), not p.source, bad[:2]))
    return out


if __name__ == '__main__':
    lib = json.load(open(ROOT / 'static/data/library.json'))
    with Pool() as pool: rows = [r for b in pool.imap_unordered(book, [b['slug'] for b in lib]) for r in b]
    same, of = sum(r[0] for r in rows), sum(r[1] for r in rows)
    print(f'pages read: {len(rows)}\nverses as published: {same}/{of}\nverses that should not be there: {sum(r[2] for r in rows)}\npages with a repeated id: {sum(r[3] for r in rows)}\npages that do not name their edition: {sum(r[4] for r in rows)}')
    for b in [x for r in rows for x in r[5]][:8]: print('  differs', b)
    # Excerpts outside Scripture: each page shows its text exactly and names its edition.
    import html
    d = json.load(open(ROOT / 'static/data/early/didache/lake-1912/1.json'))
    seen = flat(html.unescape(re.sub(r'<[^>]+>', ' ', (ROOT / 'build/early/didache/lake-1912/1.html').read_text())))
    shown = all(flat(s['text']) in seen and flat(s['marginalHeading']) in seen for s in d['chapter']['sections']) and flat(d['edition']) in seen
    print(f'excerpts as published, naming their edition: {int(shown)}/1')
    sys.exit(same != of or any(r[2] or r[3] or r[4] for r in rows) or not shown)
