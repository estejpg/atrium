#!/usr/bin/env python3
"""Textual accuracy: compare what the reader will show with independent copies of the same texts.

  English   every verse rebuilt from the word table  = the BSB's own plain-text release
  Greek     every NT verse, word by word             ~ Nestle 1904 (biblicalhumanities, CC0)
  Hebrew    every OT verse, letters and vowels       ~ Westminster Leningrad Codex (OSHB)
  Structure 66 books, 1189 chapters, no missing word, every Strong's number resolves
  Search    every verse the reader shows is in the search files, word for word

Writes docs/verification.json; exits 1 if a threshold is missed.
"""
import collections, difflib, json, re, sys, unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from books import BOOKS, BY_NAME

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / 'data/raw', ROOT / 'static/data'
load = lambda p: json.loads(p.read_text(encoding='utf-8'))
report, fails = {}, []


def check(name, ok, total, need, examples):
    pct = 100 * ok / total
    report[name] = {'match': ok, 'of': total, 'percent': round(pct, 3), 'needed': need, 'differences': examples}
    print(f"{'ok  ' if pct >= need else 'FAIL'} {name}: {ok}/{total} = {pct:.3f}% (needs {need}%)")
    for e in examples[:SHOW]:
        print('     ', e)
    if pct < need:
        fails.append(name)


SHOW = int(sys.argv[1]) if len(sys.argv) > 1 else 4
chapters = {(b['slug'], int(p.stem)): load(p) for b in BOOKS for p in (OUT / 'bible' / b['slug']).glob('*.json')}


def original(ch):
    vs = collections.defaultdict(list)
    for k in ch['blocks']:
        for run in k.get('r', []):
            vs[run['v']] += [t for t in run['t'] if t[3]]
    return {v: [t[3] for t in sorted(ts, key=lambda t: t[7])] for v, ts in vs.items()}


# --- English
squash = lambda s: re.sub(r'\s+', ' ', s).strip()
ok, bad = 0, []
lines = [l.rstrip('\r\n').split('\t') for l in open(RAW / 'bsb.txt', encoding='utf-8-sig')][3:]
texts = {b['slug']: load(OUT / 'text' / f"{b['slug']}.json") for b in BOOKS}
for ref, want in ((l[0], l[1] if len(l) > 1 else '') for l in lines if ':' in l[0]):
    name, cv = ref.rsplit(' ', 1); c, v = cv.split(':')
    got = texts[BY_NAME[name]['slug']][c].get(v, '')
    if squash(got) == squash(want): ok += 1
    else: bad.append([ref, squash(want), squash(got)])
check('English verses identical to the BSB plain-text release', ok, ok + len(bad), 99.5, bad)

# --- Greek
strip = lambda s: re.sub(r'[^\w]', '', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))).lower().replace('ς', 'σ')
acc = lambda s: re.sub(r"[^\w\u0300-\u036f]", '', unicodedata.normalize('NFD', s)).lower().replace('ς', 'σ')
nestle = collections.defaultdict(list)
for l in list(open(RAW / 'n1904.csv', encoding='utf-8-sig'))[1:]:
    p = l.split('\t')
    nestle[p[0]].append(p[1])
words = same = accented = 0; bad = []
for b in BOOKS:
    if not b['n1904']: continue
    for (slug, c), ch in chapters.items():
        if slug != b['slug']: continue
        for v, got in original(ch).items():
            want = nestle.get(f"{b['n1904']} {c}:{v}", [])
            a, z = [strip(x) for x in want], [strip(x) for x in got]
            sm = difflib.SequenceMatcher(None, a, z, autojunk=False)
            hit = sum(m.size for m in sm.get_matching_blocks())
            words += max(len(a), len(z)); same += hit
            if hit < max(len(a), len(z)): bad.append([f"{b['name']} {c}:{v}", ' '.join(want), ' '.join(got)])
check('Greek words matching Nestle 1904 (letters)', same, words, 98.5, bad)

# --- Hebrew: letters + vowel points, accents and maqqef aside; the BSB follows English numbering
#     so verses are compared as a stream through each book.
def points(s):
    s = unicodedata.normalize('NFD', s)
    return ''.join(c for c in s if 'א' <= c <= 'ת' or '\u05b0' <= c <= '\u05bc' or c in '\u05c1\u05c2\u05c7')
letters = lambda s: ''.join(c for c in s if 'א' <= c <= 'ת')
N = '{http://www.bibletechnologies.net/2003/OSIS/namespace}'
tot = hitL = hitP = 0; bad = []
for b in BOOKS:
    if b['n1904']: continue
    root = ET.parse(RAW / 'oshb' / f"{b['osis']}.xml").getroot()
    want = []
    for verse in root.iter(N + 'verse'):
        for w in verse.findall(N + 'w'):
            want.append(points(''.join(w.itertext()).replace('/', '')))
    got = []
    for c in sorted(c for s, c in chapters if s == b['slug']):
        o = original(chapters[(b['slug'], c)])
        for v in sorted(o):
            got += [points(x) for g in o[v] for x in re.split(r'[־\s]', re.sub(r'(?<=[׃\s])\s*[פס]$', '', g)) if letters(x)]
    wl, gl = [letters(x) for x in want], [letters(x) for x in got]
    sm = difflib.SequenceMatcher(None, wl, gl, autojunk=False) if len(wl) < 400 else None
    # long books: align in windows, which is exact as long as the drift stays small
    i = j = 0; hl = hp = 0
    while i < len(wl) and j < len(gl):
        if wl[i] == gl[j]:
            hl += 1; hp += sorted(want[i]) == sorted(got[j]); i += 1; j += 1; continue
        best = None
        for d in range(1, 12):
            for x in range(d + 1):
                y = d - x
                if wl[i + x:i + x + 3] == gl[j + y:j + y + 3] and wl[i + x:i + x + 3]: best = (x, y); break
            if best: break
        if not best: best = (1, 1)
        if len(bad) < 400: bad.append([b['name'], ' '.join(want[i:i + best[0]]), ' '.join(got[j:j + best[1]])])
        i += best[0]; j += best[1]
    tot += max(len(wl), len(gl)); hitL += hl; hitP += hp
check('Hebrew and Aramaic words matching the Leningrad Codex (letters)', hitL, tot, 98.5, bad)
check('Hebrew and Aramaic words matching it in letters and vowel points', hitP, tot, 97, [])

# --- structure
check('Chapters present', len(chapters), 1189, 100, [])
n = z = bare = 0; bad = []
lex, where = {}, {}
for p in (OUT / 'word').glob('*.json'): lex.update(load(p))
for (slug, c), ch in chapters.items():
    for k in ch['blocks']:
        for run in k.get('r', []):
            for t in run['t']:
                if not t[3]: continue
                where[(slug, c, run['v'], t[7])] = t
                if not t[6]: bare += 1; continue
                n += 1
                if lex.get(t[6], {}).get('gloss') and t[4] and t[5] in ch['p']: z += 1
                else: bad.append([f"{slug} {c}:{run['v']}", t[3], t[6], t[4], t[5]])
check('Numbered words with a lexicon entry, transliteration and parsing', z, n, 99.9, bad)
n = z = 0; bad = []
for s, w in lex.items():
    for bi, c, v, o, f, r in w['u']:
        n += 1
        t = where.get((BOOKS[bi]['slug'], c, v, o))
        if t and t[6] == s and w['f'][f] in t[3] and (r < 0 or w['r'][r][0] == t[0].lower()): z += 1
        else: bad.append([s, BOOKS[bi]['slug'], c, v])
check('Concordance entries that land on the right word', z, n, 100, bad)
report['Known gap: original words the source gives no Strong number (mostly preposition + pronoun, such as lo, li)'] = {'count': bare}
print('note', bare, 'original words carry no Strong’s number in the source table')

# --- search: the files search reads hold exactly what the reader shows
SEARCH = OUT / 'search'
n = z = 0; bad = []
idx = {}
for line in open(SEARCH / 'en.tsv', encoding='utf-8'):
    b, c, v, t = line.rstrip('\n').split('\t')
    idx[(int(b), int(c), int(v))] = t
for bi, b in enumerate(BOOKS):
    text = load(OUT / 'text' / f"{b['slug']}.json")
    for c, vs in text.items():
        for v, t in vs.items():
            if not t: continue
            n += 1
            if idx.get((bi, int(c), int(v))) == t: z += 1
            else: bad.append(f"{b['slug']} {c}:{v}")
check('Verses in the English search file, word for word', z, n, 100, bad)
mark = lambda w: re.sub(r'(?<=[׃\s])\s*[פס]$', '', w).strip().replace(' ', '')
for lang, name in (('grc', 'Greek'), ('hbo', 'Hebrew and Aramaic')):
    idx = {}
    for line in open(SEARCH / f'{lang}.tsv', encoding='utf-8'):
        b, c, v, g, tr = line.rstrip('\n').split('\t')
        idx[(BOOKS[int(b)]['slug'], int(c), int(v))] = (g.split(' '), tr.split(' '))
    n = z = 0; bad = []
    for (slug, c), ch in chapters.items():
        if ('grc' in ch['lang']) != (lang == 'grc'): continue
        for v, ws in original(ch).items():
            if not ws: continue  # Nehemiah 7:68 is not in the Leningrad Codex
            n += 1
            got = idx.get((slug, c, v))
            if got and got[0] == [mark(t) for t in ws] and len(got[1]) == len(ws): z += 1
            else: bad.append(f'{slug} {c}:{v}')
    check(f'Verses in the {name} search file, word for word', z, n, 100, bad)

for k in report.values():
    if 'differences' in k: k['differences'] = k['differences'][:400]
(ROOT / 'docs').mkdir(exist_ok=True)
(ROOT / 'docs/verification.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
sys.exit(1 if fails else 0)
