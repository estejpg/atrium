"""Checks the parsing notations and the word evidence against answers worked out by hand.

Run after `python3 pipeline/words.py`:  python3 tests/words.py"""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'pipeline'))
from parsing import compare, greek_berean, hebrew_berean, oshm, robinson, say_oshm, say_robinson

OUT = ROOT / 'static/data'
bad = []


def same(what, got, want):
    if got != want: bad.append(f'{what}\n     got  {got!r}\n     want {want!r}')


# --- the notations: one word, the reader's code, the other source's code, how they stand to each other
GREEK = [
    ('ἦν, John 1:1', 'V-IIA-3S', 'V-IXI-3S', 1),
    ('λόγος, John 1:1', 'N-NMS', 'N-NSM', 1),
    ('ἠγάπησεν, John 3:16', 'V-AIA-3S', 'V-AAI-3S', 1),
    ('a noun given another case', 'N-NMS', 'N-ASM', 3),
    ('a verb given another tense', 'V-IIA-3S', 'V-AAI-3S', 3),
    ('ἀπεκρίθη, passive in form', 'V-AIP-3S', 'V-ADI-3S', 3),
    ('middle or passive against passive', 'V-PIM/P-3S', 'V-PPI-3S', 2),
]
for name, a, b, want in GREEK: same(f'{name}: {a} | {b}', compare(greek_berean(a), robinson(b))[0], want)
HEBREW = [
    ('בָּרָא, Genesis 1:1', 'V-Qal-Perf-3ms', 'HVqp3ms', 1),
    ('הַשָּׁמַיִם, Genesis 1:1', 'Art | N-mp', 'HTd/Ncmpa', 1),
    ('a verb given another stem', 'V-Qal-Perf-3ms', 'HVpp3ms', 3),
    ('a verb given another person', 'V-Qal-Perf-3ms', 'HVqp1cs', 3),
]
for name, a, b, want in HEBREW: same(f'{name}: {a} | {b}', compare(hebrew_berean(a), oshm(b))[0], want)

# --- the evidence for words a reader can check in any printed grammar or concordance
def evidence(book, c, v): return json.loads((OUT / f'evidence/{book}/{c}.json').read_text())['words'][str(v)]
def chapter(book, c, v):
    ch = json.loads((OUT / f'bible/{book}/{c}.json').read_text())
    return [t for k in ch['blocks'] for r in k.get('r', []) if str(r['v']) == str(v) for t in r['t']]
def cell(row, n): return (row + [0] * 7)[n]
def entry(s): return json.loads((OUT / f'word/{s[0]}{int(s[1:]) // 10}.json').read_text())[s]

first = evidence('genesis', 1, 1)
same('Genesis 1:1 has seven words', len(first), 7)
same('Genesis 1:1 בְּרֵאשִׁית is a preposition and a noun', cell(first[0], 1)[0].count('/'), 1)
same('Genesis 1:1 הַשָּׁמַיִם is an article and a noun', cell(first[4], 1)[0].count('/'), 1)

# Genesis 8:17: written הוצא, read הַיְצֵא. The margin of the Leningrad Codex, noted in every printed Hebrew Bible.
pair = [cell(r, 6) for r in evidence('genesis', 8, 17) if cell(r, 6)]
same('Genesis 8:17 has one word written one way and read another', len(pair), 1)
same('Genesis 8:17 is written הוצא', ''.join(c for c in pair[0][0] if 'א' <= c <= 'ת') if pair else '', 'הוצא')
same('Genesis 8:17 is read היצא', ''.join(c for c in pair[0][1] if 'א' <= c <= 'ת') if pair else '', 'היצא')

# Mark 9:29 ends "and fasting" in the Byzantine and Received texts and in none of the modern critical editions.
EDS = json.loads((OUT / 'evidence/mark/9.json').read_text())['editions']
same('the editions, in order', EDS, ['NA28', 'NA27', 'Tyn', 'SBL', 'WH', 'Treg', 'TR', 'Byz'])
whole = [cell(r, 4) for r in evidence('john', 3, 16)]
same('every word of John 3:16 is in NA28', all(e & 1 for e in whole), True)

# Three Herods share G2264: the Great, Antipas and Agrippa.
herod = entry('G2264')
same('G2264 stands for three people', len(herod.get('x', [])), 3)
def who(book, c, v):
    ts = sorted((t for t in chapter(book, c, v) if t[3]), key=lambda t: t[7])
    return next(cell(r, 0) for t, r in zip(ts, evidence(book, c, v)) if t[6] == 'G2264')
great, antipas, agrippa = who('matthew', 2, 1), who('matthew', 14, 1), who('acts', 12, 1)
same('Matthew 2:1, 14:1 and Acts 12:1 name three different Herods', len({great, antipas, agrippa}), 3)
same('the Herod of Luke 1:5 is the Herod of Matthew 2:1', who('luke', 1, 5), great)
same('the Herod of Luke 23:7 is the Herod of Matthew 14:1', who('luke', 23, 7), antipas)
same('every use of G2264 is given to one of them', all(u[7] >= 0 for u in herod['u']), True)
same('their counts add up to the uses', sum(x[5] for x in herod['x']), len(herod['u']))

# a blank English cell is not "untranslated"
states = {t[8] for t in chapter('genesis', 1, 1) + chapter('john', 3, 16)}
same('states in use are known ones', states <= {0, 1, 2, 3}, True)

for code in ('V-AAI-3S', 'N-NSM', 'T-GSF'): same(f'{code} is said in words', bool(say_robinson(code)) and code not in say_robinson(code), True)
for code in ('HVqp3ms', 'HR/Ncfsa', 'HC/Td/Ncmpa'): same(f'{code} is said in words', bool(say_oshm(code)) and code not in say_oshm(code), True)
print('    in words:', say_robinson('V-AAI-3S'), '|', say_oshm('HR/Ncfsa'))

if bad: print(f'{len(bad)} wrong'); print('\n'.join('  ' + b for b in bad)); sys.exit(1)
print('Word evidence: every notation and sample is as worked out by hand')
