"""Vercel Ignored Build Step: skip the builds that review.py refuses, such as production.

review.py lets a team-protected Preview build; it refuses production until editorial clearance.

Vercel exit codes here are inverted relative to a normal guard: 0 skips the build
(deployment becomes CANCELED, never published), 1 continues to the build (where
predata and prebuild still run pipeline/review.py).

A skipped build shows as a successful commit status, but it validates nothing: on Vercel
review.py refuses before it reaches any content check. So skip only on the exact refusal.
A traceback that quotes it, or any other output, goes to the build, where the guard fails.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
REFUSAL = b'Source review only. Distribution is awaiting editorial clearance.'


def should_skip(root=ROOT):
    try:
        result = subprocess.run(
            [sys.executable, '-B', str(root / 'pipeline' / 'review.py')],
            cwd=root, capture_output=True,
        )
    except OSError:
        return False
    return (result.returncode, result.stdout, result.stderr.strip()) == (1, b'', REFUSAL)


if __name__ == '__main__':
    if should_skip():
        print('Editorial clearance pending: Vercel build skipped. Content was not checked.')
        raise SystemExit(0)
    raise SystemExit(1)
