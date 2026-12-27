"""Independent checks on the generated catalog and original Scripture identifiers."""
import json
import subprocess
import os
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / 'static/data'


def load(p):
    return json.loads(p.read_text())


def require(ok, reason):
    if not ok:
        raise SystemExit(reason)


books = load(data / 'library.json')
slugs = [b['slug'] for b in books]
require(slugs == load(root / 'data/fixtures/bsb-exceptions.json')['slugs'], 'Book identifiers changed')
require(set(slugs) == {p.name for p in (data / 'bible').iterdir()}, 'Unexpected chapter directory')
catalog = load(root / 'src/lib/works.json')
expected = {'catechisms': 'catechism-of-the-catholic-church', 'councils': 'vatican-ii'}
require('held' not in catalog, 'Editorial editions included')
require({w['id'] for w in catalog['works']} == set(expected.values()), 'Wrong works')
require({s['id'] for s in catalog['shelves']} == set(expected), 'Wrong shelves')
allowed = {'contents.tsv'}
for shelf in catalog['shelves']:
    name = expected[shelf['id']]
    require([w for g in shelf['groups'] for w in g['works']] == [name], 'Shelf order changed')
    work = load(data / 'lib' / name / 'work.json')
    require(work['id'] == name and not work['editions'] and not work.get('links'), 'Not a notice')
    toc = load(data / 'lib' / name / 'toc.json')
    require(toc == load(root / 'data/library' / name / 'work.json')['toc'], 'Catalog mismatch')
    allowed.update({name + '/toc.json', name + '/work.json'})
require({str(p.relative_to(data / 'lib')) for p in (data / 'lib').rglob('*') if p.is_file()} == allowed,
        'Unexpected edition or search data')
require(not (data / 'lib/contents.tsv').read_bytes(), 'Unexpected edition index')
GATE = ('VERCEL', 'VERCEL_ENV', 'VERCEL_TARGET_ENV', 'VERCEL_GIT_COMMIT_REF', 'ATRIUM_PUBLIC')


def gate(**extra):
    # Start from no gate variables, so the cases mean the same on a laptop, in CI and on Vercel.
    env = {k: v for k, v in os.environ.items() if k not in GATE}
    return subprocess.run([sys.executable, 'pipeline/review.py'], cwd=root,
                          env={**env, **extra}, capture_output=True)


branch = {'VERCEL_GIT_COMMIT_REF': 'review/reader-preview'}
refused = [{'VERCEL': '1'}, {'VERCEL_ENV': 'preview'}, {'VERCEL_ENV': 'production'}, {'ATRIUM_PUBLIC': '1'},
           {'VERCEL': '1', 'VERCEL_ENV': 'production', **branch},
           {'VERCEL': '1', 'VERCEL_ENV': 'preview', 'VERCEL_GIT_COMMIT_REF': 'main'},
           {'VERCEL': '1', 'VERCEL_ENV': 'preview', 'VERCEL_GIT_COMMIT_REF': 'review/reader-preview-2'},
           {'VERCEL': '1', 'VERCEL_ENV': 'preview', 'ATRIUM_PUBLIC': '1', **branch},
           {'VERCEL': '1', 'VERCEL_ENV': 'preview', 'VERCEL_TARGET_ENV': 'staging', **branch},
           {'VERCEL': '1', **branch}]
for extra in refused:
    result = gate(**extra)
    require(result.returncode and b'Source review only' in result.stderr, 'Distribution gate failed')
result = gate(VERCEL='1', VERCEL_ENV='preview', **branch)
require(result.returncode == 0, 'Review preview refused')
print('PASS catalog notices, shelf membership, Scripture IDs, output allowlist and distribution gates')
