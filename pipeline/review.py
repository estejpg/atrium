"""Limit this source review to the existing Scripture set and catalog notices."""
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NOTICES = {'catechism-of-the-catholic-church', 'vatican-ii'}
# The one branch whose Vercel Preview may build, for visual review by the owner. A Preview is
# not editorial clearance: production, every other branch and ATRIUM_PUBLIC are still refused.
REVIEW_PREVIEW = 'review/reader-preview'


def review_preview():
    return (os.getenv('VERCEL_ENV') == 'preview'
            and os.getenv('VERCEL_TARGET_ENV', 'preview') == 'preview'
            and os.getenv('VERCEL_GIT_COMMIT_REF') == REVIEW_PREVIEW
            and not os.getenv('ATRIUM_PUBLIC'))


def review(root=ROOT):
    if any(os.getenv(k) for k in ('VERCEL', 'VERCEL_ENV', 'ATRIUM_PUBLIC')) and not review_preview():
        raise SystemExit('Source review only. Distribution is awaiting editorial clearance.')
    if json.loads((root / 'src/lib/deuterocanon.json').read_text()) != []:
        raise SystemExit('Unreviewed Scripture additions')
    library = root / 'data/library'
    allowed = {library / name / 'work.json' for name in NOTICES}
    if {p for p in library.rglob('*') if p.is_file()} != allowed:
        raise SystemExit('Unexpected library inputs')
    for path in allowed:
        work = json.loads(path.read_text())
        if work['id'] != path.parent.name or work['editions'] != [] or work.get('links'):
            raise SystemExit('Only catalog notices are allowed')
    if (root / 'data/kept/deuterocanon').exists():
        raise SystemExit('Unexpected witnesses')


if __name__ == '__main__':
    review()
    if '--generated' in sys.argv:
        import subprocess
        subprocess.run([sys.executable, '-B', 'tests/catalog.py'], cwd=ROOT, check=True)
