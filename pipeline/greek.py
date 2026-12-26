"""Note, verse by verse, where the Greek Atrium prints differs in wording from Nestle 1904.

The base text is the ledger's `grc` (the Nestle base text as printed in the Berean translation tables); the
reference is `n1904` (Nestle 1904, biblicalhumanities, CC0). Both are pinned in data/sources.json. Spelling,
accents, breathings, capitals and punctuation are left out (pipeline/greek_editions.py decides which is which).

Each chapter is compared as one run of words, so a verse numbered differently (3 John 1:15, Revelation 12:18,
Acts 19:41, 2 Corinthians 13:14) or a word placed across a verse boundary is not mistaken for a difference.
Each difference is then filed under the verse of Atrium's words it touches.

Writes static/data/nestle/<book>/<chapter>.json for every New Testament chapter:
  {"base": "grc", "reference": "n1904", "v": {"<verse>": [[kind, index, count, ours, theirs, before], ...]}}
kind: 'r' Nestle reads other words, 'o' omits them, 'v' omits the whole verse, 'a' adds words (after `before`,
or at the start of the verse), 'e' prints Mark's shorter ending after this verse. index and count place the
entry among the verse's Greek words in Greek order. The interlinear shows them under each verse.
Run after build.py:  python3 pipeline/greek.py"""
import collections, json, shutil, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'pipeline'))
from books import BOOKS
from greek_editions import compare_editions, describe_run, difference_runs, display_word

RAW, OUT = ROOT / 'data/raw', ROOT / 'static/data'
BASE, REFERENCE = 'grc', 'n1904'
SHORTER_ENDING = 99  # how n1904.csv numbers Mark's shorter ending, printed after 16:20


def ledger_ids():
    """Both editions must be in the ledger, and the reference must be a pinned file, before anything is written."""
    ids = {s['id']: s for s in json.loads((ROOT / 'data/sources.json').read_text(encoding='utf-8'))}
    missing = [i for i in (BASE, REFERENCE) if i not in ids]
    if missing: raise SystemExit(f'not in data/sources.json: {", ".join(missing)}')
    if not any(f['file'] == 'n1904.csv' for f in ids[REFERENCE]['files']): raise SystemExit('n1904.csv is not pinned')


def nestle():
    """{(book code, chapter): [(verse, word), ...]} in the file's order."""
    out = collections.defaultdict(list)
    for line in (RAW / 'n1904.csv').read_text(encoding='utf-8-sig').splitlines(keepends=True)[1:]:
        ref, word = line.split('\t')[:2]
        book, cv = ref.rsplit(' ', 1)
        c, v = cv.split(':')
        out[(book, int(c))].append((int(v), word))
    return out


def verse_words(chapter):
    """Each verse's Greek words in Greek order, as the interlinear lays them out (bible.ts, inOriginal)."""
    vs = collections.defaultdict(list)
    for k in chapter['blocks']:
        for run in k.get('r', []):
            vs[run['v']] += [t for t in run['t'] if t[3]]
    return {v: [t[3] for t in sorted(ts, key=lambda t: t[7])] for v, ts in sorted(vs.items())}


def chapter_notes(verses, theirs, ref):
    """verses: {verse: [words]} of the base text; theirs: [(verse, word)] of Nestle 1904. Returns {verse: [entries]}."""
    ours, where, starts = [], [], {}
    for v, ws in verses.items():
        starts[v] = len(ours)
        ours += ws
        where += [v] * len(ws)
    rows = [(v, w) for v, w in theirs if v != SHORTER_ENDING]
    shorter = [w for v, w in theirs if v == SHORTER_ENDING]
    comparison = compare_editions(ref, BASE, ours, REFERENCE, [w for _, w in rows])
    words = dict(enumerate(ours))
    notes = collections.defaultdict(list)
    for index, run in difference_runs(comparison):
        kind, i, count, a, b, before = describe_run(index, run, words)
        if kind == 'o':  # an omission can run over a verse boundary: file each verse's part under that verse
            for v in sorted({where[x] for x in range(i, i + count)}):
                part = [x for x in range(i, i + count) if where[x] == v]
                whole = len(part) == len(verses[v])
                notes[v].append(['v' if whole else 'o', part[0] - starts[v], len(part), ' '.join(display_word(words[x]) for x in part), '', ''])
            continue
        if kind == 'r':
            v = where[i]
        else:  # an addition belongs to the verse Nestle numbers it in, when it falls at that verse's start
            first = next(x['reference_index'] for x in run if x['reference_index'] is not None)
            tv = rows[first][0]
            v = tv if starts.get(tv) == i else where[i - 1] if i else where[0]
            if v == tv and starts.get(tv) == i: before = ''
        notes[v].append([kind, i - starts[v], count, a, b, before])
    if shorter:
        last = max(verses)
        notes[last].append(['e', len(verses[last]), 0, '', ' '.join(display_word(w) for w in shorter), display_word(verses[last][-1])])
    return notes


def build():
    ledger_ids()
    theirs, n = nestle(), collections.Counter()
    shutil.rmtree(OUT / 'nestle', ignore_errors=True)
    for b in BOOKS:
        if not b['n1904']: continue
        folder = OUT / 'nestle' / b['slug']
        folder.mkdir(parents=True)
        for f in sorted((OUT / 'bible' / b['slug']).glob('*.json'), key=lambda f: int(f.stem)):
            c = int(f.stem)
            verses = verse_words(json.loads(f.read_text(encoding='utf-8')))
            notes = chapter_notes(verses, theirs.pop((b['n1904'], c), []), f"{b['slug']} {c}")
            (folder / f'{c}.json').write_text(json.dumps({'base': BASE, 'reference': REFERENCE, 'v': {str(v): d for v, d in sorted(notes.items())}}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
            n['chapters'] += 1
            n['verses'] += len(verses)
            n['verses noted'] += len(notes)
            n.update(e[0] for d in notes.values() for e in d)
    if theirs: raise SystemExit(f'Nestle 1904 chapters with no chapter here: {sorted(theirs)[:6]}')
    print(f"Greek against Nestle 1904: {n['verses']} verses in {n['chapters']} chapters; {n['verses noted']} differ in wording "
          f"({n['r']} other words, {n['o']} omitted, {n['v']} whole verses omitted, {n['a']} added, {n['e']} shorter ending)")
    return n


if __name__ == '__main__':
    build()
