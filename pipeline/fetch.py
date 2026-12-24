#!/usr/bin/env python3
"""Fetch the source files named in data/sources.json into data/raw and check each against its
recorded SHA-256. A file that has changed upstream stops the import: review it, then re-pin.
A file its publisher keeps replacing is read from the copy in this repository ("kept") instead.

  python3 pipeline/fetch.py          fetch what is missing, check everything
"""
import concurrent.futures as cf, hashlib, io, json, sys, urllib.request, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'data/raw'


def fetch(job):
    url, path, want, kept = job
    if not path.exists():
        if kept:
            data = (ROOT / kept).read_bytes()
        else:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            data = urllib.request.urlopen(req, timeout=120).read()
        if url.endswith('.zip'):
            z = zipfile.ZipFile(io.BytesIO(data)); data = z.read(z.namelist()[0])
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    got = hashlib.sha256(path.read_bytes()).hexdigest()
    return path.relative_to(RAW), got == want


jobs = []
for s in json.loads((ROOT / 'data/sources.json').read_text()):
    for f in s['files']:
        if 'files' in f: jobs += [(f['url'] + n, RAW / f['file'] / n, h, None) for n, h in f['files'].items()]
        else: jobs.append((f['url'], RAW / f['file'], f['sha256'], f.get('kept')))
with cf.ThreadPoolExecutor(8) as pool:
    changed = [str(p) for p, ok in pool.map(fetch, jobs) if not ok]
print(f'{len(jobs) - len(changed)}/{len(jobs)} source files match their recorded checksums')
if changed:
    sys.exit('changed upstream: ' + ', '.join(changed))
