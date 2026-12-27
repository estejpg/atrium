"""Checks on the Vercel Ignored Build Step wrapper. Uses synthetic trees only, no network."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'pipeline' / 'vercel_ignore.py'
GATE_KEYS = ('VERCEL', 'VERCEL_ENV', 'ATRIUM_PUBLIC')


def clean_env(extra=None):
    env = {k: v for k, v in os.environ.items() if k not in GATE_KEYS}
    env.update(extra or {})
    return env


def run_script(cwd=ROOT, env=None):
    return subprocess.run([sys.executable, '-B', str(cwd / 'pipeline' / 'vercel_ignore.py')],
                          cwd=cwd, env=env, capture_output=True, text=True)


class VercelIgnore(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        (self.tmp / 'pipeline').mkdir()
        shutil.copy2(SCRIPT, self.tmp / 'pipeline' / 'vercel_ignore.py')

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def fake_review(self, body):
        (self.tmp / 'pipeline' / 'review.py').write_text(body)

    def test_real_guard_skips_under_every_distribution_env(self):
        for extra in ({'VERCEL': '1'}, {'VERCEL_ENV': 'preview'}, {'VERCEL_ENV': 'production'}, {'ATRIUM_PUBLIC': '1'}):
            with self.subTest(extra=extra):
                result = run_script(ROOT, clean_env(extra))
                self.assertEqual(result.returncode, 0, result.stderr)

    def test_review_py_itself_still_refuses_distribution(self):
        for extra in ({'VERCEL': '1'}, {'VERCEL_ENV': 'preview'}, {'ATRIUM_PUBLIC': '1'}):
            result = subprocess.run([sys.executable, '-B', 'pipeline/review.py'], cwd=ROOT,
                                    env=clean_env(extra), capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b'Source review only', result.stderr)

    def test_builds_when_review_passes_locally(self):
        self.assertEqual(run_script(ROOT, clean_env()).returncode, 1)

    def test_builds_once_clearance_lifts_vercel_refusal(self):
        self.fake_review('import sys\nsys.exit(0)\n')
        self.assertEqual(run_script(self.tmp, clean_env({'VERCEL': '1', 'VERCEL_ENV': 'preview'})).returncode, 1)

    def test_non_clearance_failures_still_build_so_predata_fails_loudly(self):
        self.fake_review("raise SystemExit('Unreviewed Scripture additions')\n")
        self.assertEqual(run_script(self.tmp, clean_env({'VERCEL': '1'})).returncode, 1)

    def test_missing_or_broken_review_script_falls_back_to_build(self):
        self.assertEqual(run_script(self.tmp, clean_env({'VERCEL': '1'})).returncode, 1)
        self.fake_review('raise RuntimeError("syntax or import error")\n')
        self.assertEqual(run_script(self.tmp, clean_env({'VERCEL': '1'})).returncode, 1)

    def test_vercel_json_ignore_command_is_wired_and_within_schema_limit(self):
        config = json.loads((ROOT / 'vercel.json').read_text())
        cmd = config['ignoreCommand']
        self.assertEqual(cmd, 'python3 -B pipeline/vercel_ignore.py')
        self.assertLessEqual(len(cmd), 256)
        result = subprocess.run(cmd.split(), cwd=ROOT, env=clean_env({'VERCEL_ENV': 'preview'}),
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()
