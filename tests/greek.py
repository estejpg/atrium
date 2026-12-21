"""Checks the notes on where Atrium's Greek differs in wording from Nestle 1904, over the whole New Testament.

For every chapter it starts from Atrium's Greek words, applies the notes, and compares the result with Nestle 1904
word by word. Only spelling, accents, breathings, capitals and punctuation may still differ, and every note must
quote the words at the place it names. So no difference of wording is left out, and none is invented or misplaced.
Spelling is judged here by its own rules, written out below, not by pipeline/greek_editions.py.
Run after `python3 pipeline/greek.py`:  python3 tests/greek.py"""
import collections, json, re, sys, unicodedata
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'pipeline'))
from books import BOOKS

OUT = ROOT / 'static/data'
SAID = (('μβ', 'νβ'), ('μπ', 'νπ'), ('μφ', 'νφ'), ('μψ', 'νψ'), ('μμ', 'νμ'), ('λλ', 'νλ'), ('γκ', 'νκ'), ('γγ', 'νγ'), ('γχ', 'νχ'), ('γξ', 'νξ'))


def letters(w, subscript=''):
    d = unicodedata.normalize('NFD', w).replace('\u0345', subscript)
    return re.sub(r'[^\w]', '', ''.join(c for c in d if not unicodedata.combining(c))).lower().replace('ς', 'σ')


def level(s):
    s = s.replace('ει', 'ι')
    for a, b in SAID: s = s.replace(a, b)
    return s.replace('νν', 'ν')


def same_but_spelling(a, b):
    return letters(a) == letters(b) or level(letters(a)) == level(letters(b)) or level(letters(a, 'ι')) == level(letters(b, 'ι'))


def shown(w):
    """A word as the notes quote it: no joining mark, brackets or trailing punctuation."""
    w = unicodedata.normalize('NFC', w).replace('\u203f', '')
    return re.sub(r'^[\[(⟦]+|[\])⟧.,;·:;]+$', '', re.sub(r'[.,;·:;]+$', '', w))


nestle = collections.defaultdict(list)
for line in list(open(ROOT / 'data/raw/n1904.csv', encoding='utf-8-sig'))[1:]:
    ref, word = line.split('\t')[:2]
    book, cv = ref.rsplit(' ', 1)
    c, v = cv.split(':')
    nestle[(book, int(c))].append((int(v), word))

n, problems = collections.Counter(), []
for b in BOOKS:
    if not b['n1904']: continue
    for f in sorted((OUT / 'bible' / b['slug']).glob('*.json'), key=lambda f: int(f.stem)):
        c, ref = int(f.stem), f"{b['name']} {f.stem}"
        ch = json.loads(f.read_text(encoding='utf-8'))
        vs = collections.defaultdict(list)
        for k in ch['blocks']:
            for run in k.get('r', []): vs[run['v']] += [t for t in run['t'] if t[3]]
        verses = {v: [t[3] for t in sorted(ts, key=lambda t: t[7])] for v, ts in sorted(vs.items())}
        path = OUT / 'nestle' / b['slug'] / f'{c}.json'
        if not path.exists(): problems.append(f'{ref}: no notes file'); continue
        notes = json.loads(path.read_text(encoding='utf-8'))
        if (notes['base'], notes['reference']) != ('grc', 'n1904'): problems.append(f'{ref}: built against {notes["base"]}, {notes["reference"]}')
        n['chapters'] += 1
        rebuilt, ending = [], []
        for v, words in verses.items():
            ds = sorted(notes['v'].get(str(v), []), key=lambda e: (e[1], e[0] != 'a'))
            out, at = [], 0
            for kind, i, count, ours, theirs, before in ds:
                n['notes'] += 1
                n[kind] += 1
                if kind == 'e': ending = theirs.split(); continue
                if i < at or i > len(words): problems.append(f'{ref}:{v} note out of place {[kind, i, count]}'); break
                out += words[at:i]
                quoted = words[i:i + count]
                if count and ' '.join(shown(w) for w in quoted) != ours: problems.append(f'{ref}:{v} quotes "{ours}" but the words there are "{" ".join(quoted)}"')
                if kind == 'a' and before != (shown(words[i - 1]) if i else ''): problems.append(f'{ref}:{v} adds after "{before}" but the word there is "{words[i - 1] if i else ""}"')
                if kind in 'vo' and theirs: problems.append(f'{ref}:{v} an omission quotes Nestle words')
                if kind == 'v' and (i, count) != (0, len(words)): problems.append(f'{ref}:{v} "omits this verse" does not cover the verse')
                out += theirs.split() if kind in 'ra' else []
                at = i + count
            rebuilt += out + words[at:]
        theirs = [w for v, w in nestle.pop((b['n1904'], c), []) if v != 99]
        shorter = [shown(w) for v, w in nestle.get((b['n1904'], c), []) if v == 99]
        if len(rebuilt) != len(theirs):
            problems.append(f'{ref}: {len(rebuilt)} words after the notes, Nestle 1904 has {len(theirs)}')
            continue
        for x, (a, z) in enumerate(zip(rebuilt, theirs)):
            n['words'] += 1
            if not same_but_spelling(a, z): problems.append(f'{ref}: word {x + 1} "{a}" against Nestle "{z}"'); break

print(f"chapters with notes, built against grc and n1904: {n['chapters']}/260")
print(f"words of Nestle 1904 rebuilt from Atrium's Greek and the notes, up to spelling: {n['words']}")
print(f"notes checked: {n['notes']} ({n['r']} other words, {n['o']} omitted, {n['v']} whole verses, {n['a']} added, {n['e']} shorter ending)")
for p in problems[:12]: print('  ', p)
sys.exit(bool(problems) or n['chapters'] != 260)
