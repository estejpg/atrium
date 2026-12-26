"""Write the text search reads: one plain file a language, one verse a line.

  static/data/search/en.tsv    book  chapter  verse  English, as published
  static/data/search/grc.tsv   book  chapter  verse  Greek words  transliteration (folded)
  static/data/search/hbo.tsv   the same for the Hebrew and Aramaic
  static/data/search/lex.tsv   Strong's number  lexical form  transliteration  gloss  times used

Book is the book's place in the library, from 0. In the original-language files the two
last columns have the same number of words, so a word typed in transliteration can be
marked in the original. Everything here is copied from the files the reader shows;
pipeline/verify.py checks that nothing was lost on the way.
"""
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'static/data'
OUT = DATA / 'search'


def section_mark(word):
    """A section mark (פ or ס) set after a word is not part of the word."""
    return re.sub(r'(?<=[׃\s])\s*[פס]$', '', word).strip()


def fold_translit(s):
    """Transliteration as a reader would type it: no marks, no syllable dots."""
    s = re.sub(r'[·ʾʿ’\']', '', s.lower()).replace('ə', 'e')
    s = ''.join(ch for ch in unicodedata.normalize('NFD', s) if not unicodedata.combining(ch))
    return re.sub(r'[^a-z0-9]+', '', s) or '-'


def lexicon():
    """Every entry a word study can open, Greek then Hebrew, by number."""
    found = {}
    for f in (DATA / 'word').glob('*.json'):
        found.update(json.loads(f.read_text()))
    for s, w in sorted(found.items(), key=lambda x: (x[0][0], int(x[0][1:]))):
        yield '\t'.join((s, w['l'], w['t'], w['gloss'], str(w['n'])))


def main():
    lib = json.loads((DATA / 'library.json').read_text())
    OUT.mkdir(exist_ok=True)
    en, orig = [], {'grc': [], 'hbo': []}
    for i, b in enumerate(lib):
        text = json.loads((DATA / 'text' / f"{b['slug']}.json").read_text())
        for c in range(1, b['ch'] + 1):
            ch = json.loads((DATA / 'bible' / b['slug'] / f'{c}.json').read_text())
            lang = 'grc' if 'grc' in ch['lang'] else 'hbo'
            words = {}
            for k in ch['blocks']:
                for r in k.get('r', []):
                    words.setdefault(r['v'], []).extend(t for t in r['t'] if t[3])
            for v in range(1, ch['n'] + 1):
                t = text.get(str(c), {}).get(str(v))
                if t:
                    en.append(f'{i}\t{c}\t{v}\t{t}')
                ws = sorted(words.get(v, []), key=lambda t: t[7])
                if not ws:
                    continue
                g = [section_mark(w[3]).replace(' ', '') for w in ws]
                tr = [fold_translit(section_mark(w[4]).split(' ')[0]) for w in ws]
                orig[lang].append(f"{i}\t{c}\t{v}\t{' '.join(g)}\t{' '.join(tr)}")
    (OUT / 'en.tsv').write_text('\n'.join(en) + '\n', encoding='utf-8')
    for lang, lines in orig.items():
        (OUT / f'{lang}.tsv').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    (OUT / 'lex.tsv').write_text('\n'.join(lexicon()) + '\n', encoding='utf-8')
    for f in sorted(OUT.iterdir()):
        print(f'{f.name}: {sum(1 for _ in open(f, encoding="utf-8"))} lines, {f.stat().st_size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
