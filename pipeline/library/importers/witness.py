"""Set a text beside other witnesses of the same printed edition: Internet Archive OCR (…_djvu.xml), or another transcription.
OCR is noisy, so one OCR proves little; a word that two scans, read by machine separately, both give against us is a real suspect."""
import difflib, html, re, unicodedata
from bisect import bisect_left
from collections import Counter


def norm(w):
    w = unicodedata.normalize('NFD', w.lower().replace('æ', 'ae').replace('œ', 'oe'))
    return ''.join(c for c in w if c.isalnum())


def ocr_pages(path):
    """[[line, …], …]: one list of lines per scanned leaf, in the order of the file (leaf n is archive.org page/n<index>)."""
    out = []
    for ob in re.findall(r'(?s)<OBJECT.*?</OBJECT>', open(path, encoding='utf-8').read()):
        out.append([[html.unescape(w) for w in re.findall(r'<WORD[^>]*>([^<]*)</WORD>', l)] for l in re.findall(r'(?s)<LINE.*?</LINE>', ob)])
    return out


def ocr_tokens(pages, leaves):
    """[(word, leaf)] with words broken at a line's end joined."""
    out, broken = [], None
    for leaf in leaves:
        for line in pages[leaf]:
            for i, w in enumerate(line):
                if broken and i == 0: w = broken + w; broken = None
                if i == len(line) - 1 and re.search(r'\w[-¬]$', w): broken = w[:-1]; continue
                if norm(w): out.append((w, leaf))
        if broken: out.append((broken, leaf)); broken = None
    return out


def align(a, b, n=4):
    """Matching pairs (i, j) of two lists of normal forms: unique runs of n words first (in order), difflib between them. Fast on whole books."""
    def runs(x):
        g = [tuple(x[i:i + n]) for i in range(len(x) - n + 1)]; c = Counter(g)
        return {k: i for i, k in enumerate(g) if c[k] == 1}
    ra, rb = runs(a), runs(b)
    pts = sorted((i, rb[k]) for k, i in ra.items() if k in rb)
    tails, back, at = [], [None] * len(pts), []                       # longest increasing chain of anchors
    for p, (i, j) in enumerate(pts):
        k = bisect_left(tails, j)
        if k == len(tails): tails.append(j); at.append(p)
        else: tails[k] = j; at[k] = p
        back[p] = at[k - 1] if k else None
    chain, p = [], at[-1] if at else None
    while p is not None: chain.append(pts[p]); p = back[p]
    pairs, i, j = {}, 0, 0
    for x, y in chain[::-1] + [(len(a), len(b))]:
        if x > i and y > j:
            if (x - i) * (y - j) > 40_000_000: raise ValueError(f'nothing to hold on to between {i}–{x} and {j}–{y}')
            for m in difflib.SequenceMatcher(None, a[i:x], b[j:y], autojunk=False).get_matching_blocks():
                for d in range(m.size): pairs[i + m.a + d] = j + m.b + d
        if x < len(a):
            for d in range(n):
                if x + d < len(a) and y + d < len(b): pairs[x + d] = y + d
        i, j = max(i, x + n), max(j, y + n)
    return pairs


def readings(ours, theirs):
    """For each of our words: None if the witness has it, else what stands there instead ('' if nothing). And what only the witness has: {after our word i: words}."""
    a, b = [norm(w) for w in ours], [norm(w) for w in theirs]
    pairs = align(a, b)
    out, extra, last = [None] * len(a), {}, -1
    i = 0
    while i < len(a):
        if i in pairs:
            if pairs[i] > last + 1: extra[i - 1] = theirs[last + 1:pairs[i]]
            last = pairs[i]; i += 1; continue
        k = i
        while k < len(a) and k not in pairs: k += 1
        end = pairs[k] if k < len(a) else len(b)
        got = theirs[last + 1:end]
        joined = ''.join(a[i:k])
        if joined and joined == ''.join(norm(w) for w in got):          # "to day" / "to-day"
            last = end - 1; i = k; continue
        for x in range(i, k): out[x] = got if k - i == 1 or len(got) != k - i else [got[x - i]]
        last = end - 1; i = k
    return out, extra


def suspects(ours, witnesses):
    """[(index, our word, [readings])] where no witness has our word; `ours` and each witness are lists of words."""
    table = [readings(ours, w)[0] for w in witnesses]
    return [(i, ours[i], [' '.join(t[i]) for t in table]) for i in range(len(ours)) if norm(ours[i]) and all(t[i] is not None for t in table)]


def mend(pages, fixes):
    """Apply corrections: {page, id, find, put, …evidence}. Each must fit exactly once in its block, or the import stops."""
    at = {}
    for p in pages:
        key = None
        for b in p['blocks']:
            key = b.get('id', key)
            at.setdefault((p['id'], key), []).append(b)
        for k, v in p.get('notes', {}).items(): at[(p['id'], f'note.{k}')] = [(p['notes'], k)]
    for f in fixes:
        n = 0
        for b in at.get((f['page'], f['id']), []):
            box, k = b if isinstance(b, tuple) else (b, 't')
            if f['find'] in box.get(k, ''):
                n += box[k].count(f['find']); box[k] = box[k].replace(f['find'], f['put'])
        if n != 1: raise SystemExit(f"a correction fits {n} times: {f}")
    return len(fixes)
