"""Page-level OCR of archive.org scans (the `_djvu.xml` files), read as a witness of the printed page.

    leaves('archive-baltimore/x.xml') -> ['text of leaf 0', …]; leaf n is archive.org/details/<item>/page/n<n>
    witness([...]) -> the words of many leaves, line-end hyphens closed
"""
import re, sys
import xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib import RAW, compare, words


def leaves(path):
    out = []
    for _, el in ET.iterparse(str(RAW / path)):
        if el.tag == 'OBJECT':
            out.append('\n'.join(' '.join(w.text or '' for w in line.iter('WORD')) for line in el.iter('LINE')))
            el.clear()
    return out


def join(lines):
    """Lines to running text: a hyphen at a line end is closed when the next line starts in lower case."""
    return re.sub(r'\s*\n\s*', ' ', re.sub(r'(?<=[A-Za-zÀ-ÿ])[-¬‐]\s*\n\s*(?=[a-zà-ÿ])', '', lines))


def find(text, pages, start=0, size=8):
    """The leaf on which a passage begins: the one that shares most three-word runs with its opening words."""
    w = words(text)[:40]
    want = {tuple(w[i:i + 3]) for i in range(max(1, len(w) - 2))}
    best, at = 0, None
    for n, p in enumerate(pages):
        if n < start: continue
        g = words(join(p)); hits = len(want & {tuple(g[i:i + 3]) for i in range(len(g))})
        if hits > best: best, at = hits, n
    return at if best >= max(2, len(want) // 4) else None


def align(a, b, n=5):
    """difflib opcodes for two long word lists. Runs of `n` words that occur once in each are fixed points, so a whole book takes seconds."""
    import bisect, difflib
    def once(w):
        seen = {}
        for i in range(len(w) - n + 1):
            k = tuple(w[i:i + n]); seen[k] = -1 if k in seen else i
        return {k: i for k, i in seen.items() if i >= 0}
    ua, ub = once(a), once(b)
    pairs = sorted((i, ub[k]) for k, i in ua.items() if k in ub)
    tails, back, at = [], [None] * len(pairs), []          # longest run that rises in both
    for x, (_, j) in enumerate(pairs):
        p = bisect.bisect_left(tails, j)
        if p == len(tails): tails.append(j); at.append(x)
        else: tails[p] = j; at[p] = x
        back[x] = at[p - 1] if p else None
    chain, x = [], at[-1] if at else None
    while x is not None: chain.append(pairs[x]); x = back[x]
    ops, i, j = [], 0, 0
    def gap(i1, i2, j1, j2):
        for op, p, q, r, s in difflib.SequenceMatcher(None, a[i1:i2], b[j1:j2], autojunk=False).get_opcodes():
            ops.append((op, i1 + p, i1 + q, j1 + r, j1 + s))
    for p, q in reversed(chain):
        if p < i or q < j: continue
        gap(i, p, j, q); ops.append(('equal', p, p + n, q, q + n)); i, j = p + n, q + n
    gap(i, len(a), j, len(b))
    merged = []
    for o in ops:
        if merged and o[0] == 'equal' == merged[-1][0]: merged[-1] = ('equal', merged[-1][1], o[2], merged[-1][3], o[4])
        elif o[1] < o[2] or o[3] < o[4]: merged.append(o)
    return merged


def score(a, b):
    ops = align(a, b)
    return sum(o[2] - o[1] for o in ops if o[0] == 'equal'), ops


def disputes(text, witnesses, need=2):
    """Places where at least `need` witnesses read the same thing and the text reads another: the ones worth opening the page for."""
    votes = {}
    for name, w in witnesses.items():
        for op, i, j, k, l in align(text, w):
            if op != 'equal': votes.setdefault((i, j, tuple(w[k:l])), set()).add(name)
    return [(i, ' '.join(text[max(0, i - 6):i]), ' '.join(text[i:j]), ' '.join(v), ' '.join(text[j:j + 4]), sorted(who))
            for (i, j, v), who in sorted(votes.items()) if len(who) >= need]
