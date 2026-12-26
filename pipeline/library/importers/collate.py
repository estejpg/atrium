"""Set an edition in data/library word by word beside the machine reading (OCR) of two scans of the printed book, and list
every word, mark, margin heading and note that neither scan supports. What it lists is then read on the page image.
    python3 -I pipeline/library/importers/collate.py <work> <edition> <scan-A_djvu.xml> <scan-B_djvu.xml> [out.json]
Prints a line per suspect; with out.json also writes where on the page each one stands."""
import json, re, sys
from collections import Counter, defaultdict
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]
from lib import DATA, load, plain
from witness import align, norm, readings
import html

COMMON = {'the', 'and', 'of', 'to', 'that', 'is', 'you', 'for', 'in', 'he', 'we', 'his', 'not', 'it', 'as', 'by', 'be', 'which'}


def scan(path, least=12, common=COMMON):
    """[(word, leaf, x1, y1, x2, y2, leaf width)] of the leaves in the language wanted; words broken at a line's end joined."""
    out = []
    for leaf, ob in enumerate(re.findall(r'(?s)<OBJECT.*?</OBJECT>', open(path, encoding='utf-8').read())):
        width, rows, broken = int(re.search(r'width="(\d+)"', ob)[1]), [], None
        for line in re.findall(r'(?s)<LINE.*?</LINE>', ob):
            ws = re.findall(r'<WORD coords="([\d,]+)"[^>]*>([^<]*)</WORD>', line)
            for i, (c, t) in enumerate(ws):
                a, b, x, y = [int(v) for v in c.split(',')][:4]
                t, box = html.unescape(t), (min(a, x), min(b, y), max(a, x), max(b, y))
                if broken and i == 0: t, box, broken = broken[0] + t, broken[1], None
                if i == len(ws) - 1 and re.search(r'\w[-¬]$', t): broken = (t[:-1], box); continue
                rows.append((t, leaf, *box, width))
        if sum(r[0].lower() in common for r in rows) >= least: out += rows
    return out


def marks(w):
    """The stops after a word, without quotation marks, dashes and note figures, which OCR reads too badly to argue from."""
    end = re.search(r'[^\w]*$', w)[0]
    return re.sub(r'[^.,;:!?)\]]', '', end)


def words_of(pages, kinds=None):
    """The running text: [{w, page, id, pg}] with a dash or stop standing alone put to the word before it."""
    out = []
    for p in pages:
        key = None
        for b in p['blocks']:
            key = b.get('id', key)
            if b['k'] == 'rub' or not b.get('t') or (b['k'] == 'h' and 'n' in b): continue
            for w in plain(b['t']).replace('—', ' — ').split():
                if norm(w): out.append({'w': w, 'page': p['id'], 'id': key, 'pg': b.get('pg')})
                elif out: out[-1]['w'] += w
    return out


def suspects(pages, scans):
    ours = words_of(pages)
    mine = [norm(o['w']) for o in ours]
    sides = []
    for s in scans:
        s = [x for x in s if norm(x[0])]
        pr = align(mine, [norm(x[0]) for x in s])
        lo, hi = min(pr.values()), max(pr.values())
        s = s[max(0, lo - 10):hi + 60]
        pr = {i: j - max(0, lo - 10) for i, j in pr.items()}
        read, extra = readings([o['w'] for o in ours], [x[0] for x in s])
        sides.append((pr, s, read, extra))
    out = []
    for i, o in enumerate(ours):
        got, kind = [], None
        for pr, s, read, _ in sides:
            got.append(' '.join(read[i]) if read[i] is not None else s[pr[i]][0] if i in pr else o['w'])
        if all(read[i] is not None for _, _, read, _ in sides): kind = 'word'
        elif all(i in pr for pr, *_ in sides):
            m = [marks(g) for g in got]
            if m[0] == m[-1] != marks(o['w']) and not (m[0] == '' and re.fullmatch(r'[;:!?]+', marks(o['w']))): kind = 'mark'
            if o['w'].endswith('-') and not any(g.endswith('-') for g in got): kind = 'mark'
        if kind:
            pr, s = sides[0][:2]
            near = next(pr[k] for d in range(len(ours)) for k in (i - d, i + d) if k in pr)
            out.append({'kind': kind, **o, 'before': ' '.join(x['w'] for x in ours[max(0, i - 3):i]), 'after': ' '.join(x['w'] for x in ours[i + 1:i + 4]), 'read': got, 'leaf': s[near][1], 'box': s[near][2:6], 'width': s[near][6]})
    # words both scans have and we do not: a run standing on the same printed line as the word before or after it
    def between(n, i):
        pr, s = sides[n][:2]
        if i not in pr or i + 1 not in pr: return []
        a, z = s[pr[i]], s[pr[i + 1]]
        if a[1] != z[1] or not 1 < pr[i + 1] - pr[i] < 9: return []
        on = lambda x, y: abs((x[3] + x[5]) - (y[3] + y[5])) < (y[5] - y[3]) + 8
        return [x[0] for x in s[pr[i] + 1:pr[i + 1]] if (on(x, a) and x[2] > a[2]) or (on(x, z) and x[4] < z[4])]
    for i in range(len(ours) - 1):
        both = [between(n, i) for n in range(len(sides))]
        second = {norm(w) for w in both[-1]}
        more = [w for w in both[0] if norm(w) in second and re.search('[a-z]', w) and not re.fullmatch(r'\W*[ivxl]+\W*', w)]
        if more:
            pr, s = sides[0][:2]; o = ours[i]
            out.append({'kind': 'missing', **o, 'before': ' '.join(x['w'] for x in ours[max(0, i - 3):i]), 'after': ' '.join(x['w'] for x in ours[i + 1:i + 4]), 'read': [' '.join(more)[:300]], 'leaf': s[pr[i]][1], 'box': s[pr[i]][2:6], 'width': s[pr[i]][6]})
    # margin headings and notes: each word must stand on the printed page, in both or either scan
    leaf_of = [{}, {}]
    for n, (pr, s, *_) in enumerate(sides):
        for i, j in pr.items():
            if ours[i]['pg']: leaf_of[n].setdefault(ours[i]['pg'], Counter())[s[j][1]] += 1
    there = [defaultdict(Counter) for _ in sides]
    where = defaultdict(list)
    for n, (_, s, *_) in enumerate(sides):
        for x in s: there[n][x[1]][norm(x[0])] += 1
    for x in sides[0][1]: where[(x[1], norm(x[0]))].append(x)
    for p in pages:
        key, pg, spots = None, None, []
        for b in p['blocks']:
            key, pg = b.get('id', key), b.get('pg', pg)
            if b['k'] == 'rub': spots.append(('margin', key, None, b['t']))
            for c in re.findall(r'<a data-n="(\d+)">', b.get('t', '')): spots.append(('note', key, c, p['notes'][c]))
            for k, at, c, t in spots:
                if b['k'] == 'rub': break
                leaves = [max(leaf_of[n][pg], key=leaf_of[n][pg].get) if pg in leaf_of[n] else None for n in range(len(sides))]
                for w in plain(t).split():
                    if not norm(w) or re.search('[\u0370-\u03ff\u1f00-\u1fff]', w): continue
                    if not any(l is not None and any(there[n][l + d][norm(w)] for d in (0, -1, 1, 2, -2)) for n, l in enumerate(leaves)):
                        out.append({'kind': k, 'w': w, 'page': p['id'], 'id': key, 'pg': pg, 'note': c, 'before': '', 'after': plain(t)[:90], 'read': [], 'leaf': leaves[0], 'box': None, 'width': None})
            if b['k'] != 'rub': spots = []
    agree = sum(any(read[i] is None for _, _, read, _ in sides) for i in range(len(ours)))
    return out, agree, len(ours)


if __name__ == '__main__':
    work, edition, a, b = sys.argv[1:5]
    found, agree, of = suspects(load(DATA / work / f'{edition}.json')['pages'], [scan(a), scan(b)])
    for s in found: print(s['kind'], f"{s['page']}#{s['id']}", f"p.{s['pg']}", '|', s['before'], f"[{s['w']}]", s['after'], '|', ' | '.join(s['read']))
    print(f'{work}/{edition}: {agree} of {of} words stand in at least one scan as they do here; {len(found)} to look at')
    if len(sys.argv) > 5: json.dump(found, open(sys.argv[5], 'w'), ensure_ascii=False)
