"""Vercel Ignored Build Step: skip review-only builds until editorial clearance allows them.

Vercel exit codes here are inverted relative to a normal guard: 0 skips the build
(deployment becomes CANCELED, never published), 1 continues to the build (where
predata and prebuild still run pipeline/review.py).
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
REFUSAL = 'Distribution is awaiting editorial clearance'


def should_skip(root=ROOT):
    try:
        result = subprocess.run(
            [sys.executable, '-B', str(root / 'pipeline' / 'review.py')],
            cwd=root, capture_output=True, text=True,
        )
    except OSError:
        return False
    return result.returncode != 0 and REFUSAL in result.stderr


if __name__ == '__main__':
    if should_skip():
        print('Editorial clearance pending: skipping Vercel build (review-only branch).')
        raise SystemExit(0)
    raise SystemExit(1)
