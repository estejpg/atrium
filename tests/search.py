#!/usr/bin/env python3
"""What search should find, counted a second way.

Counts verses straight from the reader's own files (the English text and every chapter's word
tokens), not from the search files, with Python's own tokenizing. tests/search.js types the same
searches into the search page and compares its counts with these.

  python3 tests/search.py          prints the expected counts
  python3 tests/search.py --js     prints a script to run in the browser on /search (see search.js)
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'static/data'
LIB = json.loads((DATA / 'library.json').read_text())
FINAL = str.maketrans('ךםןףץ', 'כמנפצ')

# name: (query, language, scope)
SEARCHES = {
    'a word': ('love', 'en', ''),
    'a prefix': ('lov*', 'en', ''),
    'a phrase': ('"in the beginning"', 'en', ''),
    'a phrase with a possessive': ('"the LORD’s"', 'en', ''),
    'every word': ('faith hope', 'en', ''),
    'leaving a word out': ('grace -law', 'en', ''),
    'a longer phrase': ('"son of man"', 'en', ''),
    'in the New Testament': ('love', 'en', 'nt'),
    'in the Prophets': ('love', 'en', 'prophets'),
    'in one book': ('love', 'en', 'john'),
    'Greek without accents': ('λογος', 'grc', ''),
    'Greek with accents': ('λόγος', 'grc', ''),
    'Greek in Latin letters': ('logos', 'grc', ''),
    'a Greek phrase': ('"εν αρχη"', 'grc', ''),
    'Hebrew without points': ('אלהים', 'hbo', ''),
    'Hebrew in Latin letters': ('elohim', 'hbo', ''),
    'a Hebrew phrase': ('"בראשית ברא"', 'hbo', ''),
    "Strong's G26": ('G26', 'en', ''),
    "Strong's G3056": ('G3056', 'en', ''),
    "Strong's H430": ('H430', 'en', ''),
}
# name: (query, language), counted in the lexicon
LEXICON = {
    'a meaning': ('love', 'en'),
    'the start of a meaning': ('lov*', 'en'),
    'two words of a meaning': ('burnt offering', 'en'),
    'a meaning, less a word': ('grace -law', 'en'),
    'a Greek word in Latin letters, among the English': ('logos', 'en'),
    'a Greek word': ('λόγος', 'grc'),
    'a Hebrew word without points': ('אלהים', 'hbo'),
    'a Hebrew word in Latin letters': ('reshit', 'hbo'),
    'a meaning, among the Hebrew only': ('beginning', 'hbo'),
}
GROUP = {b['slug']: b['group'] for b in LIB}


def strip(s):
    """Without marks or format characters (the source has a zero-width joiner inside 77 Hebrew words)."""
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c)[0] != 'M' and unicodedata.category(c) != 'Cf')


def words(text):
    """English as a reader types it: lower case, no accents, an apostrophe inside a word dropped."""
    return [re.sub(r"['’ʼ]", '', strip(w).lower()) for w in re.findall(r"[^\W_]+(?:['’ʼ][^\W_]*)*", text)]


def orig_words(token):
    t = re.sub(r'(?<=[׃\s])\s*[פס]$', '', token)
    t = strip(t).lower().replace('ς', 'σ').translate(FINAL).replace('·', '')
    return re.findall(r'[^\W\d_]+', t)


def translit(token):
    t = re.sub(r'(?<=[׃\s])\s*[פס]$', '', token).split(' ')[0]
    t = re.sub(r"[·ʾʿ'’]", '', t.lower()).replace('ə', 'e')
    return re.sub(r'[^a-z0-9]', '', strip(t))


def has(seq, ws, prefix=False):
    n = len(ws)
    for i in range(len(seq) - n + 1):
        if all(seq[i + j] == w or (prefix and j == n - 1 and seq[i + j].startswith(w)) for j, w in enumerate(ws)):
            return True
    return False


def verses():
    """Every verse: book index, slug, chapter, verse, English words, original words, transliteration, Strong's."""
    for i, b in enumerate(LIB):
        text = json.loads((DATA / 'text' / f"{b['slug']}.json").read_text())
        for c in range(1, b['ch'] + 1):
            ch = json.loads((DATA / 'bible' / b['slug'] / f'{c}.json').read_text())
            toks = {}
            for k in ch['blocks']:
                for r in k.get('r', []):
                    toks.setdefault(r['v'], []).extend(t for t in r['t'] if t[3])
            for v in range(1, ch['n'] + 1):
                ts = sorted(toks.get(v, []), key=lambda t: t[7])
                yield (i, b['slug'], c, v, words(text.get(str(c), {}).get(str(v), '')),
                       [w for t in ts for w in orig_words(t[3])], [translit(t[4]) for t in ts], {t[6] for t in ts},
                       'grc' if 'grc' in ch['lang'] else 'hbo')


def in_scope(i, slug, scope):
    return not scope or scope == ('ot' if i < 39 else 'nt') or scope == GROUP[slug] or scope == slug


def count(q, lang, scope, all_verses):
    if re.fullmatch(r'[GH]\d+', q):
        return sum(1 for x in all_verses if q in x[7] and in_scope(x[0], x[1], scope) and (lang == 'en' and x[4] or lang == x[8]))
    parts = [(m[1] == '-', m[2] if m[2] is not None else m[3]) for m in re.finditer(r'(-?)(?:"([^"]*)"|(\S+))', q)]
    n = 0
    for x in all_verses:
        if not in_scope(x[0], x[1], scope):
            continue
        if lang == 'en':
            if not x[4]:
                continue
            seq = x[4]
        elif lang != x[8] or not x[5]:
            continue
        good = True
        for neg, p in parts:
            pre = p.endswith('*')
            latin = lang != 'en' and re.fullmatch(r'[A-Za-z ]+\*?', p)
            ws = [translit(w) for w in p.rstrip('*').split()] if latin else (words(p) if lang == 'en' else [w for t in p.split() for w in orig_words(t)])
            s = x[6] if latin else seq if lang == 'en' else x[5]
            if has(s, ws, pre) == neg:
                good = False
                break
        n += good
    return n


def count_entries(q, lang):
    """Entries with every word asked for, read from the word files themselves."""
    n = 0
    for f in (DATA / 'word').glob('*.json'):
        for s, w in json.loads(f.read_text()).items():
            if lang != 'en' and s[0] != {'grc': 'G', 'hbo': 'H'}[lang]:
                continue
            latin = ''.join(c for c in strip(w['t'].lower()) if c.isalnum() or c in ' ,')
            seq = [x for name in w['l'].split(',') for x in orig_words(name)] + re.findall(r'[a-z0-9]+', latin) + words(w['gloss'])
            parts = [(p[0] == '-', p.lstrip('-')) for p in q.split()]
            n += all(has(seq, words(p.rstrip('*')) if re.match(r'[a-z]', p) else orig_words(p), p.endswith('*')) != neg for neg, p in parts)
    return n


def main():
    all_verses = list(verses())
    want = {name: {'q': q, 'in': lang, 's': scope, 'n': count(q, lang, scope, all_verses)} for name, (q, lang, scope) in SEARCHES.items()}
    lex = {name: {'q': q, 'in': lang, 'n': count_entries(q, lang)} for name, (q, lang) in LEXICON.items()}
    if '--js' in sys.argv:
        print(f'const EXPECT = {json.dumps(want, ensure_ascii=False)}, LEXICON = {json.dumps(lex, ensure_ascii=False)};')
        print((ROOT / 'tests/search.js').read_text())
    else:
        for name, w in want.items():
            print(f"{w['n']:>6}  {name}: {w['q']} ({w['in']}{', ' + w['s'] if w['s'] else ''})")
        for name, w in lex.items():
            print(f"{w['n']:>6}  in the lexicon, {name}: {w['q']} ({w['in']})")


if __name__ == '__main__':
    main()
