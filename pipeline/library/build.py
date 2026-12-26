#!/usr/bin/env python3
"""data/library -> what the site loads. No network.   python3 pipeline/library/build.py [--from FOLDER] [--skip] [--with-held]

  src/lib/works.json                          shelves, groups and works in brief: the sidebar, bundled with the site
  static/data/lib/<work>/work.json            its editions with rights, checks and gaps
  static/data/lib/<work>/toc.json             its contents
  static/data/lib/<work>/places.json          the numbered passages on each page (canons, articles, sections), for the go-to box
  static/data/lib/<work>/<edition>/<page>.json  one page: text, notes, where it stands, what comes before and after
  static/data/lib/contents.tsv                every page and heading in the library, for finding by name
  static/data/lib/cited/<book>.json           the places that cite each chapter of Scripture
  static/data/lib/search/…                    the word index (below)

Only editions whose status is "published" are written, and only after check.py has passed the work. --skip leaves a failing
work out, and says so, instead of stopping. --with-held writes held editions too, and marks works.json so that the site refuses
to be built from it. Both are for working on the site while texts are coming in, never for a release.

The word index. For each language every word of every page has a place in one long count: a page follows the last, and a
passage starts one place further on than the last ended, so a phrase never runs from one passage into the next. A word is
then the list of its places, each written as its distance from the one before in as few bytes as it needs. Words are packed
in alphabetical order into files of about 40 kB; a very common word has a file to itself. src/lib/library-search.ts reads it
back and must fold words exactly as fold() does here (tests/library_search.test.ts compares the two).

  search/<lang>.json     { pages: [[work, edition, [page, …], [places on the page, …]], …], files: [first word, …], big: {word: [file, count]} }
  search/<lang>.blocks   for every page, the number of its passages and then the places each takes
  search/<lang>/<n>      4 bytes: length of the header; header: "word count bytes" a line; then each word's places
"""
import json, multiprocessing, re, shutil, sys, time, unicodedata
from collections import defaultdict
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check, lib
from lib import ROOT, load

OUT, WORKS = ROOT / 'static/data/lib', ROOT / 'src/lib/works.json'
# In the order in which each kind of text begins. Groups not named here follow, by their earliest work.
SHELVES = [
    ('fathers', 'Early Church', 'Christian writers from the Apostolic Fathers to John of Damascus',
     ['Apostolic Fathers', 'Second century', 'Third century', 'Nicene age', 'Ambrose, Jerome, Augustine', 'Later Fathers']),
    ('creeds', 'Creeds', 'Rules of faith, the ecumenical creeds and later professions', ['Rules of faith', 'The creeds', 'Later professions']),
    ('councils', 'Councils', 'Decrees and canons, from Nicaea to the Vatican',
     ['The first seven councils', 'Regional councils received by them', 'Medieval councils', 'Trent', 'Vatican councils']),
    ('aquinas', 'Aquinas', 'The works of Thomas Aquinas', ['Summas']),
    ('confessions', 'Confessions of faith', 'What the churches of the Reformation and the Orthodox confess',
     ['Lutheran', 'Reformed', 'Presbyterian', 'Anglican and Methodist', 'Congregational and Baptist', 'Anabaptist and Mennonite', 'Orthodox']),
    ('catechisms', 'Catechisms', 'The faith taught by question and answer, or by paragraph', ['Catholic', 'Orthodox']),
]
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))


def write(path, x):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(x if isinstance(x, bytes) else (x if isinstance(x, str) else dump(x)).encode('utf-8'))


# --- folding: as foldFor() in src/lib/library-search.ts --------------------------------------------
class Fold(dict):
    def __missing__(self, o):
        c = chr(o); k = unicodedata.category(c)
        self[o] = r = '' if k[0] == 'M' or k == 'Cf' or c in "·ʾʿ’'ʼ" else c if k[0] in 'LN' else ' '
        return r


FOLD = Fold({ord(a): b for a, b in {'ς': 'σ', 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ', 'ə': 'e', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss'}.items()})
LATIN = str.maketrans('jv', 'iu')


def fold(s, lang):
    s = unicodedata.normalize('NFD', s).lower().translate(FOLD)
    return s.translate(LATIN) if lang == 'la' else s


def varint(n):
    out = bytearray()
    while n > 127: out.append(n & 127 | 128); n >>= 7
    out.append(n)
    return bytes(out)


SMALL = [varint(n) for n in range(1 << 14)]
vi = lambda n: SMALL[n] if n < 16384 else varint(n)


# --- one work, in a process of its own ---------------------------------------------------------------
def walk(nodes, up=()):
    for n in nodes:
        if n.get('page'): yield n, up
        yield from walk(n.get('kids', []), up + (n,))


def slim(nodes):
    keep = ('label', 'short', 'title', 'page', 'url')
    return [{**{k: n[k] for k in keep if n.get(k)}, **({'kids': slim(n['kids'])} if n.get('kids') else {})} for n in nodes]


def word_places(pages, lang):
    """The words of one edition, counted from 0: words_index() moves them to their place in the whole."""
    at, posts, ids, spans, blocks = 0, defaultdict(list), [], [], []
    for p in pages:
        start, sizes = at, []
        for b in p['blocks']:
            ws = fold(lib.plain(b.get('t', '')), lang).split()
            for x in ws: posts[x].append(at); at += 1
            at += 1; sizes.append(len(ws) + 1)
        ids.append(p['id']); spans.append(at - start); blocks.append(sizes)
    return lang, ids, spans, blocks, at, {k: (ps[0], ps[-1], len(ps), b''.join([vi(z - a) for a, z in zip(ps, ps[1:])])) for k, ps in posts.items()}


def one(args):
    folder, out, linked, held = args
    w = load(folder / 'work.json')
    eds = [e for e in w['editions'] if held or e['status'] == 'published']
    texts = {e['id']: {p['id']: p for p in load(folder / f"{e['id']}.json")['pages']} for e in eds}
    order = [(n, up) for n, up in walk(w['toc']) if any(n['page'] in t for t in texts.values())]
    here, places, contents, cited, links = out / w['id'], {}, [], [], 0
    if linked: import refs
    brief = lambda n, keys: {k: n[k] for k in keys if n.get(k)}
    near = lambda i: brief(order[i][0], ('page', 'label', 'title')) if 0 <= i < len(order) else None
    for i, (n, up) in enumerate(order):
        pid = n['page']; have = [e for e in eds if pid in texts[e['id']]]
        first = next((e for e in have if e['kind'] != 'notes'), None)
        for e in have:
            page = {**texts[e['id']][pid], 'up': [brief(x, ('label', 'title', 'short', 'page')) for x in up]}
            page.update({k: near(j) for k, j in (('prev', i - 1), ('next', i + 1)) if near(j)})
            if linked:
                L = refs.Linker(e['lang'], e.get('scheme', 'hebrew'))
                page['blocks'] = [{**b, 't': L.link(b['t'])} if b.get('t') and b['k'] != 'h' else b for b in page['blocks']]
                if page.get('notes'): page['notes'] = {k: L.link(v) for k, v in page['notes'].items()}
            write(here / e['id'] / f'{pid}.json', page)
            if e is not first: continue
            numbered = [[b['id'], b['n']] for b in page['blocks'] if b.get('id') and b.get('n') and b['k'] in ('h', 'canon', 'ques', 'p', 'li', 'v')]
            if numbered: places[pid] = numbered
            contents.append((pid, '', n.get('label', ''), n.get('title', '')))
            contents += [(pid, b['id'], b.get('n', ''), lib.plain(b.get('t', ''))) for b in page['blocks'] if b['k'] == 'h']
            for b in page['blocks']:
                t = b.get('t', '')
                t += ' '.join(page.get('notes', {}).get(x, '') for x in re.findall(r'data-n="([^"]+)"', t))
                for r in dict.fromkeys(re.findall(r'data-r="([^"]+)"', t)): cited.append((r, pid, b.get('id', ''))); links += 1
    index = {e['id']: word_places([texts[e['id']][n['page']] for n, _ in order if n['page'] in texts[e['id']]], e['lang']) for e in eds}
    write(here / 'toc.json', slim(w['toc']))
    if places: write(here / 'places.json', places)
    name = brief(w, ('id', 'title', 'short', 'aka', 'author', 'date'))
    drop = lambda x, *keys: {k: v for k, v in x.items() if k not in keys and v not in ('', [], None)}
    lacks = lambda e: [n['page'] for n, _ in order if n['page'] not in texts[e['id']]]  # pages the work has and this edition does not
    write(here / 'work.json', {**name, **brief(w, ('about', 'shelf', 'group', 'also', 'unit', 'links', 'elsewhere')), 'editions': [drop(
        {**drop(e, 'text_sha256', 'status'), 'lacks': lacks(e), 'checks': [drop(c, 'text_sha256') for c in e['checks'] if c.get('text_sha256') == e['text_sha256']]}) for e in eds]})
    row = {**name, 'year': w['year'], 'shelf': w['shelf'], 'group': w['group'], 'also': w.get('also', []), 'order': w.get('order', 0), 'n': len(order),
           'eds': [[e['id'], e['lang'], e.get('name') or e['by'], *(['notes'] if e['kind'] == 'notes' else [])] for e in eds]}
    if order: row['first'] = order[0][0]['page']
    else: row['out'] = next((x['url'] for x in w.get('links') or list(check.leaves(w['toc'])) if x.get('url')), '')
    return row, contents, cited, index, sum(len(t) for t in texts.values()), links


# --- the whole ----------------------------------------------------------------------------------------
def words_index(out, order, indexes):
    langs, said = defaultdict(list), {}
    for w in order:
        for ed, x in indexes[w].items(): langs[x[0]].append((w, ed, x))
    for lang, eds in sorted(langs.items()):
        at, pages, blocks, posts = 0, [], bytearray(), {}
        for w, ed, (_, ids, spans, sizes, total, words) in eds:
            pages.append([w, ed, ids, spans])
            for s in sizes: blocks += vi(len(s)) + b''.join(map(vi, s))
            for k, (first, last, n, rest) in words.items():
                x = posts.get(k)
                if x is None: posts[k] = [at + last, n, [vi(at + first), rest]]
                else: x[2] += (vi(at + first - x[0]), rest); x[0] = at + last; x[1] += n
            at += total
        files, big, pack, size = [], {}, [], 0

        def flush():
            head = '\n'.join(f'{k} {n} {len(b)}' for k, n, b in pack).encode('utf-8')
            write(out / 'search' / lang / str(len(files)), len(head).to_bytes(4, 'little') + head + b''.join(b for _, _, b in pack))
            files.append(pack[0][0]); pack.clear()
        for k in sorted(posts):
            _, n, parts = posts[k]; b = b''.join(parts)
            if len(b) > 20000:
                big[k] = [f'big-{len(big)}', n]; write(out / 'search' / lang / big[k][0], b)
                continue
            pack.append((k, n, b)); size += len(b) + len(k) + 8
            if size > 40000: flush(); size = 0
        if pack: flush()
        write(out / 'search' / f'{lang}.json', {'pages': pages, 'files': files, 'big': big})
        write(out / 'search' / f'{lang}.blocks', bytes(blocks))
        said[lang] = f'{sum(x[1] for x in posts.values()):,} words'
    return said


def scripture_cited(out, order, cited):
    """{ chapter: [[verse, to verse, work, page, passage], …] }: the work by its place in works.json; 0 for a whole chapter, 999 for its end."""
    books = defaultdict(lambda: defaultdict(list))
    for i, w in enumerate(order):
        for r, pid, bid in cited[w]:
            m = re.match(r'^([a-z0-9-]+)\.(\d+)(?:\.(\d+)(?:-(?:(\d+)\.)?(\d+))?)?$', r)
            if not m: raise SystemExit(f'odd reference {r} in {w}/{pid}')
            b, c, v, c2, v2 = m[1], int(m[2]), int(m[3] or 0), int(m[4] or 0), int(m[5] or 0)
            books[b][c].append([v, 999 if c2 > c else v2 or v, i, pid, bid])
            for x in range(c + 1, c2 + 1): books[b][x].append([1, v2 if x == c2 else 999, i, pid, bid])
    for b, cs in books.items(): write(out / 'cited' / f'{b}.json', {str(c): sorted(cs[c]) for c in sorted(cs)})


def main():
    t0, args = time.time(), sys.argv[1:]
    src = Path(args[args.index('--from') + 1]).resolve() if '--from' in args else lib.DATA
    ledger = {p.stem for p in (src / 'sources').glob('*.json')}
    good, bad, held = [], [], '--with-held' in args
    for f in sorted(p.parent for p in src.glob('*/work.json')):
        try: w, wrong, _ = check.check(f, ledger)
        except (KeyError, ValueError, FileNotFoundError, StopIteration) as e: w, wrong = {}, [f'{type(e).__name__}: {e}']
        if wrong: bad.append(f.name); print(f'FAIL {f.name}: {wrong[0]}' + (f' (and {len(wrong) - 1} more)' if len(wrong) > 1 else ''))
        elif held or not w['editions'] or any(e['status'] == 'published' for e in w['editions']): good.append(f)
    if bad and '--skip' not in args: raise SystemExit('Nothing was written. See python3 pipeline/library/check.py')
    tmp = OUT.with_name('lib.new'); shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir(parents=True)
    linked = (Path(__file__).parent / 'refs.py').exists()
    t1 = time.time()
    with multiprocessing.Pool() as pool: rows = pool.map(one, [(f, tmp, linked, held) for f in good], chunksize=1)
    t2 = time.time()

    works, contents, cited, indexes = ({r[0]['id']: r[k] for r in rows} for k in range(4))
    shelves, order = [], []
    for sid, name, line, first in SHELVES:
        groups = defaultdict(list)
        for w in works.values():
            if w['shelf'] == sid or sid in w['also']: groups[w['group']].append(w)
        rank = lambda g: (first.index(g) if g in first else len(first), min(w['year'] for w in groups[g]))
        gs = [{'name': g, 'works': [w['id'] for w in sorted(groups[g], key=lambda w: (w['order'], w['year'], w['title']))]} for g in sorted(groups, key=rank)]
        if gs: shelves.append({'id': sid, 'name': name, 'line': line, 'groups': gs})
        order += [w for g in gs for w in g['works'] if works[w]['shelf'] == sid]
    for w in works.values():
        del w['order']
        if not w['also']: del w['also']
    write(tmp / 'contents.tsv', ''.join('\t'.join((str(i), *(x.replace('\t', ' ') for x in c))) + '\n' for i, w in enumerate(order) for c in contents[w]))
    scripture_cited(tmp, order, cited)
    said = words_index(tmp, order, indexes)
    shutil.rmtree(OUT, ignore_errors=True); tmp.rename(OUT)
    write(WORKS, '{' + ('"held": true,\n' if held else '') + '"shelves": [\n%s\n],\n"works": [\n%s\n]}\n' % (',\n'.join(map(dump, shelves)), ',\n'.join(dump(works[w]) for w in order)))

    size = lambda p: sum(f.stat().st_size for f in p.rglob('*') if f.is_file()) / 1e6
    print(f"{len(works)} works, {sum(len(w['eds']) for w in works.values())} editions, {sum(w['n'] for w in works.values())} pages ({sum(r[4] for r in rows)} counting every edition), "
          + (f'{sum(r[5] for r in rows):,} links to Scripture' if linked else 'no links to Scripture: refs.py is not there'))
    print('search: ' + ', '.join(f'{k} {v}' for k, v in said.items()) + f"; {size(OUT / 'search'):.1f} MB of {size(OUT):.1f} MB")
    if held: print('WITH HELD EDITIONS, for the dev server only: run this again without --with-held before a build')
    if bad: print(f"LEFT OUT, failing their checks: {', '.join(bad)}")
    print(f'{time.time() - t0:.1f} s: {t1 - t0:.1f} checking, {t2 - t1:.1f} for the pages, the rest for the index')


if __name__ == '__main__':
    main()
