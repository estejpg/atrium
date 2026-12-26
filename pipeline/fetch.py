#!/usr/bin/env python3
"""Fetch the source files named in data/sources.json into data/raw and check each against its
recorded SHA-256. A file that has changed upstream stops the import: review it, then re-pin.
A file its publisher keeps replacing is read from the copy in this repository ("kept") instead.

  python3 pipeline/fetch.py          fetch what is missing, check everything
"""
import concurrent.futures as cf, hashlib, io, json, re, sys, time, urllib.error, urllib.request, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'data/raw'


def download(url, tries=4):
    """A busy host is asked again, a little later each time. GitHub's files have a mirror that keeps the same commit, asked
    in turn: whichever answers, the checksum below decides whether it is the file."""
    m = re.match(r'https://raw\.githubusercontent\.com/([^/]+/[^/]+)/([0-9a-f]{40})/(.+)', url)
    from_ = [url] + ([f'https://cdn.jsdelivr.net/gh/{m[1]}@{m[2]}/{m[3]}'] if m else [])
    for n in range(tries * len(from_)):
        try:
            req = urllib.request.Request(from_[n % len(from_)], headers={'User-Agent': 'Mozilla/5.0'})
            return urllib.request.urlopen(req, timeout=120).read()
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if n == tries * len(from_) - 1: raise
            time.sleep(1.5 ** n)


def fetch(job):
    url, path, want, kept = job
    if not path.exists():
        if kept:
            data = (ROOT / kept).read_bytes()
        else:
            data = download(url)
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
