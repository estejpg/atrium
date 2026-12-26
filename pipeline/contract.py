"""Checks common to local imports and release builds."""
from pathlib import Path
import hashlib, json

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'static/data'
digest = lambda raw: hashlib.sha256(raw).hexdigest()
normalize = lambda s: ' '.join(s.split())

def unique(pairs):
    d = {}
    for k, v in pairs:
        if k in d:
            raise ValueError(f'duplicate {k}')
        d[k] = v
    return d

def exact(want, got):
    if want.keys() != got.keys():
        raise ValueError(f"Missing {sorted(want.keys()-got.keys())[:5]}, extra {sorted(got.keys()-want.keys())[:5]}")
    for k, t in want.items():
        if normalize(t) != normalize(got[k]):
            raise ValueError(f'BSB wording or word boundary differs at {k}')

def gate():
    from review import review
    review()
    sources = json.loads((ROOT / 'data/sources.json').read_text(), object_pairs_hook=unique)
    ids = {s['id'] for s in sources}
    expected = {'bsb', 'grc', 'wlc', 'n1904', 'step', 'strong-he', 'xref', 'oshb',
                'didache-lake-1912-en', 'didache-lake-check', 'didache-lake-1912-print',
                'step-tagged', 'bdb', 'clear'}
    if ids != expected or len(ids) != len(sources):
        raise ValueError('Review missing, duplicate or new source')


def manifest():
    # Digest each payload. The application pins only the small map of group digests.
    groups = {}
    for p in sorted(OUT.rglob('*')):
        if not p.is_file(): continue
        path = p.relative_to(OUT).as_posix()
        k = path.split('/')[0]
        if k in ('integrity','manifest.json'): continue
        groups.setdefault(k,{})[path] = digest(p.read_bytes())
    root = {'schema':1,'ledger':digest((ROOT/'data/sources.json').read_bytes()),'groups':{}}
    (OUT/'integrity').mkdir(exist_ok=True)
    for k, group in groups.items():
        data = json.dumps(group,sort_keys=True,separators=(',',':')).encode()
        (OUT/'integrity'/f'{k}.json').write_bytes(data)
        root['groups'][k] = digest(data)
    root['build'] = digest(json.dumps(root,sort_keys=True).encode())
    text = json.dumps(root,indent=2)+'\n'
    (OUT/'manifest.json').write_text(text)
    (ROOT/'src/lib/revision.json').write_text(text)
    print('Data revision',root['build'], sum(map(len,groups.values())),'files')

if __name__=='__main__':
    gate()
    manifest()
