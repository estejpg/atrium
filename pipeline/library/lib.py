"""Shared by every importer. See docs/LIBRARY.md for the format and the rules.

    import sys; from pathlib import Path
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from lib import *
"""
import concurrent.futures as cf, datetime, difflib, hashlib, html, json, random, re, time, unicodedata
import urllib.error, urllib.parse, urllib.request
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA, RAW = ROOT / 'data/library', ROOT / 'data/raw/library'
SHELVES = ['fathers', 'creeds', 'councils', 'confessions', 'catechisms', 'aquinas']
KINDS = {'h', 'p', 'v', 'li', 'q', 'rub', 'sig', 'obj', 'sed', 'resp', 'ad', 'canon', 'ques', 'ans', 'lem'}
AGENT = 'Mozilla/5.0 (compatible; text-library-importer)'
today = lambda: datetime.date.today().isoformat()
sha = lambda b: hashlib.sha256(b if isinstance(b, bytes) else b.encode('utf-8')).hexdigest()
load = lambda p: json.loads(Path(p).read_text(encoding='utf-8'))
nfc = lambda s: unicodedata.normalize('NFC', s)


# --- fetching: once, politely, pinned -------------------------------------------------------------
def get(url, path, wait=1.0, tries=5, headers=None):
    """The file at `path` (under data/raw/library), fetched if it is not there. Raises on refusal: do not work around one."""
    p = RAW / path
    if p.exists():
        return p.read_bytes()
    for n in range(tries):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT, **(headers or {})}), timeout=120).read()
            break
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if n == tries - 1 or getattr(e, 'code', 503) in (401, 403, 404, 410, 451): raise
            time.sleep(2 ** n + wait)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data)
    time.sleep(wait)
    return data


def source(id, title, what, edition, licence, proof, files, note='', status='in use'):
    """Write a ledger entry. `files`: [(url, path under data/raw/library)]. A file already pinned must still match."""
    out = DATA / 'sources' / f'{id}.json'
    old = {f['file']: f for f in load(out)['files']} if out.exists() else {}
    kept = load(out) if out.exists() else {}
    rows = []
    for url, path in files:
        b = (RAW / path).read_bytes()
        if path in old and old[path]['sha256'] != sha(b):
            raise SystemExit(f'{path} is not the file that was pinned. Review it, then delete the entry in {out} to pin it again.')
        rows.append({'url': url, 'file': path, 'sha256': sha(b), 'bytes': len(b)})
    entry = {'id': id, 'title': title, 'what': what, 'edition': edition, 'licence': licence, 'proof': proof, 'note': note,
             'status': status, 'retrieved': kept.get('retrieved', today()), 'files': rows}
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(entry, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return entry


# --- text -----------------------------------------------------------------------------------------
ALLOWED = re.compile(r'</?(?:i|b|sup|sub)>|<br>|<span lang="[a-z]{2,3}">|</span>|<a data-n="[\w*†‡-]+"></a>|<a data-[rx]="[^"<>]+">|</a>')


def esc(s):
    return html.escape(html.unescape(s), quote=False)


def tidy(t):
    """Spaces, NFC and dashes; never touches words."""
    t = nfc(t).replace('\u00a0', ' ').replace('\u00ad', '')
    t = re.sub(r'\s+', ' ', t)
    t = re.sub(r'\s+([,.;:!?”’)\]])', r'\1', t)
    return t.replace(' -- ', '—').replace('--', '—').strip()


def curl(t):
    """Straight quotes to curly, outside tags. Check the result: it guesses from what stands beside the mark."""
    def one(s):
        s = re.sub(r'(^|[\s(\[—“‘])"', r'\1“', s); s = s.replace('"', '”')
        s = re.sub(r"(^|[\s(\[—“])'(?!\d\ds\b|tis\b|twas\b)", r'\1‘', s); return s.replace("'", '’')
    out, last = [], ''
    for part in re.split(r'(<[^>]+>)', t):
        if part.startswith('<'): out.append(part)
        elif part:
            lead = last[-1:] if last else ''
            out.append(one(lead + part)[len(lead):]); last = part
    return ''.join(out)


def plain(t):
    """What a reader reads: no tags, no note calls."""
    return html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'<a data-n="[^"]*"></a>', '', t).replace('<br>', ' ')))


def words(s, fold=True):
    """Words for comparing: no case, marks, punctuation; æ=ae, œ=oe, j=i and v=u only for Latin callers."""
    s = unicodedata.normalize('NFD', html.unescape(re.sub(r'<[^>]+>', ' ', s)))
    s = ''.join(c for c in s if not unicodedata.combining(c)).replace('æ', 'ae').replace('œ', 'oe').replace('Æ', 'ae').replace('Œ', 'oe')
    return re.findall(r"[^\W_]+(?:[’'][^\W_]+)*", s.lower().replace('’', "'")) if fold else s.split()


def compare(a, b, keep=400):
    """Word lists -> {match, of, percent, differences}. `of` is the longer side, so nothing missing is hidden."""
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    same = sum(k for _, _, k in sm.get_matching_blocks())
    diffs = [[' '.join(a[max(0, i - 3):i]), ' '.join(a[i:j]), ' '.join(b[k:l])] for op, i, j, k, l in sm.get_opcodes() if op != 'equal']
    of = max(len(a), len(b)) or 1
    return {'match': same, 'of': of, 'percent': round(100 * same / of, 3), 'differences': diffs[:keep], 'n': len(diffs)}


# --- writing --------------------------------------------------------------------------------------
def text_sha(pages):
    return sha(json.dumps(pages, ensure_ascii=False, sort_keys=True, separators=(',', ':')))


def save(work, texts):
    """`work`: the work.json dict. `texts`: {edition id: [page]}. Keeps checks already recorded, each with the text it was made on."""
    folder = DATA / work['id']; folder.mkdir(parents=True, exist_ok=True)
    before = {e['id']: e for e in load(folder / 'work.json')['editions']} if (folder / 'work.json').exists() else {}
    for e in work['editions']:
        pages = texts[e['id']]
        e['text_sha256'] = text_sha(pages)
        if not e.get('checks'): e['checks'] = before.get(e['id'], {}).get('checks', [])
        rows = []
        for p in pages:
            head = json.dumps({k: v for k, v in p.items() if k not in ('blocks', 'notes')}, ensure_ascii=False)[:-1]
            blocks = ',\n   '.join(json.dumps(b, ensure_ascii=False) for b in p['blocks'])
            notes = ',\n   '.join(f'{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in p.get('notes', {}).items())
            rows.append(f'  {head}, "blocks": [\n   {blocks}\n  ]' + (f', "notes": {{\n   {notes}\n  }}' if notes else '') + '}')
        (folder / f"{e['id']}.json").write_text('{"work": %s, "edition": %s, "pages": [\n%s\n]}\n' % (json.dumps(work['id']), json.dumps(e['id']), ',\n'.join(rows)), encoding='utf-8')
    (folder / 'work.json').write_text(json.dumps(work, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(work['id'], {e['id']: f"{len(texts[e['id']])} pages, {sum(len(p['blocks']) for p in texts[e['id']])} blocks" for e in work['editions']})


def checked(work_id, edition_id, kind, against, url='', match=None, of=None, unit='words', note='', **more):
    """Record a check on the text as it is now. A second check of the same kind against the same thing replaces the first."""
    path = DATA / work_id / 'work.json'
    work = load(path)
    e = next(e for e in work['editions'] if e['id'] == edition_id)
    row = {'kind': kind, 'against': against, 'url': url, 'match': match, 'of': of,
           'percent': round(100 * match / of, 3) if of else None, 'unit': unit, 'note': note, 'date': today(), 'text_sha256': e['text_sha256'], **more}
    e['checks'] = [c for c in e['checks'] if (c['kind'], c['against']) != (kind, against)] + [{k: v for k, v in row.items() if v not in (None, '')}]
    path.write_text(json.dumps(work, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


def sample(work_id, edition_id, n=12, seed=1, least=12):
    """The passages to read against the page images: the same ones every time for the same seed, spread over the whole text."""
    pages = load(DATA / work_id / f'{edition_id}.json')['pages']
    pool = [(p, b) for p in pages for b in p['blocks'] if b['k'] != 'h' and len(b['t'].split()) >= least]
    rnd, size = random.Random(seed), max(1, len(pool) // n)
    return [(p['id'], p.get('src'), b.get('id'), b['t']) for i in range(0, len(pool), size) for p, b in [rnd.choice(pool[i:i + size])]][:n]
