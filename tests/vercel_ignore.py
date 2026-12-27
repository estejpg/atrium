"""Checks on the Vercel Ignored Build Step wrapper. No network and no generated data.

Runs before `npm test` (pretest). Most cases use the real review.py in a temporary tree.
"""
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
GATE_KEYS = ('VERCEL', 'VERCEL_ENV', 'VERCEL_TARGET_ENV', 'ATRIUM_PUBLIC')
REFUSAL = 'Source review only. Distribution is awaiting editorial clearance.'
SKIP, BUILD = 0, 1
PREVIEW = {'VERCEL': '1', 'VERCEL_ENV': 'preview'}
REFUSED = ({'VERCEL': '1'}, {'VERCEL_ENV': 'production'}, {'ATRIUM_PUBLIC': '1'},
           {**PREVIEW, 'ATRIUM_PUBLIC': '1'}, {**PREVIEW, 'VERCEL_TARGET_ENV': 'staging'})


def clean_env(extra=None):
    env = {k: v for k, v in os.environ.items() if k not in GATE_KEYS}
    env.update(extra or {})
    return env


def run_script(cwd=ROOT, env=None, name='vercel_ignore.py'):
    return subprocess.run([sys.executable, '-B', str(cwd / 'pipeline' / name)],
                          cwd=cwd, env=env, capture_output=True, text=True, errors='replace')


class VercelIgnore(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        (self.tmp / 'pipeline').mkdir()
        shutil.copy2(SCRIPT, self.tmp / 'pipeline' / 'vercel_ignore.py')

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def fake_review(self, body):
        (self.tmp / 'pipeline' / 'review.py').write_text(body)

    def real_review(self, old=None, new=None):
        """Copy the real guard and the inputs it accepts, optionally breaking one piece of it."""
        source = (ROOT / 'pipeline' / 'review.py').read_text()
        if old is not None:
            self.assertEqual(source.count(old), 1, f'review.py no longer has one {old!r}')
            source = source.replace(old, new)
        self.fake_review(source)
        (self.tmp / 'src/lib').mkdir(parents=True, exist_ok=True)
        (self.tmp / 'src/lib/deuterocanon.json').write_text('[]')
        for name in ('catechism-of-the-catholic-church', 'vatican-ii'):
            (self.tmp / 'data/library' / name).mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / 'data/library' / name / 'work.json', self.tmp / 'data/library' / name)

    def assert_builds_into_a_failing_guard(self, env):
        """Not skipped, and the guard that predata runs still stops the build."""
        self.assertEqual(run_script(self.tmp, env).returncode, BUILD)
        self.assertNotEqual(run_script(self.tmp, env, 'review.py').returncode, 0)

    def test_real_guard_skips_under_every_distribution_env(self):
        for extra in REFUSED:
            with self.subTest(extra=extra):
                result = run_script(ROOT, clean_env(extra))
                self.assertEqual(result.returncode, 0, result.stderr)

    def test_real_guard_builds_a_review_preview(self):
        for extra in (PREVIEW, {**PREVIEW, 'VERCEL_TARGET_ENV': 'preview'}):
            with self.subTest(extra=extra):
                guard = subprocess.run([sys.executable, '-B', 'pipeline/review.py'], cwd=ROOT,
                                       env=clean_env(extra), capture_output=True)
                self.assertEqual(guard.returncode, 0, guard.stderr)
                self.assertEqual(run_script(ROOT, clean_env(extra)).returncode, BUILD)

    def test_review_py_itself_still_refuses_distribution(self):
        for extra in REFUSED:
            result = subprocess.run([sys.executable, '-B', 'pipeline/review.py'], cwd=ROOT,
                                    env=clean_env(extra), capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b'Source review only', result.stderr)

    def test_builds_when_real_guard_passes_locally(self):
        self.real_review()
        guard = run_script(self.tmp, clean_env(), 'review.py')
        self.assertEqual(guard.returncode, 0, guard.stderr)
        self.assertEqual(run_script(self.tmp, clean_env()).returncode, BUILD)

    def test_real_guard_quoted_in_a_traceback_is_not_a_refusal(self):
        breaks = {
            'syntax error on the refusal line': (f"raise SystemExit('{REFUSAL}')", f"raise SystemExit('{REFUSAL}'"),
            'wrong exception carrying the refusal': (f"SystemExit('{REFUSAL}')", f"RuntimeError('{REFUSAL}')"),
            'undefined name on the refusal line': (f"SystemExit('{REFUSAL}')", f"SystemExitt('{REFUSAL}')"),
        }
        for label, (old, new) in breaks.items():
            for extra in ({'VERCEL': '1'}, {'VERCEL_ENV': 'production'}):
                with self.subTest(label, extra=extra):
                    self.real_review(old, new)
                    env = clean_env(extra)
                    self.assertIn(REFUSAL, run_script(self.tmp, env, 'review.py').stderr)
                    self.assert_builds_into_a_failing_guard(env)

    def test_only_the_exact_refusal_skips(self):
        self.fake_review(f'raise SystemExit({REFUSAL!r})\n')
        self.assertEqual(run_script(self.tmp, clean_env({'VERCEL': '1'})).returncode, SKIP)
        err = 'import os, sys\nsys.stderr.write({!r})\n'
        bodies = {
            'extra line before': err.format(f'Unexpected witnesses\n{REFUSAL}\n') + 'sys.exit(1)\n',
            'extra line after': err.format(f'{REFUSAL}\nUnexpected witnesses\n') + 'sys.exit(1)\n',
            'part of the message': err.format('Distribution is awaiting editorial clearance\n') + 'sys.exit(1)\n',
            'different case': err.format(REFUSAL.upper()) + 'sys.exit(1)\n',
            'other exit code': err.format(REFUSAL) + 'sys.exit(2)\n',
            'killed by a signal': err.format(REFUSAL) + 'sys.stderr.flush()\nos.kill(os.getpid(), 9)\n',
            'also wrote to stdout': f'print("checked")\nraise SystemExit({REFUSAL!r})\n',
            'refusal on stdout only': f'import sys\nprint({REFUSAL!r})\nsys.exit(1)\n',
            'no output': 'raise SystemExit(1)\n',
            'undecodable output': 'import sys\nsys.stderr.buffer.write(b"\\xff\\xfe")\nsys.exit(1)\n',
        }
        for label, body in bodies.items():
            with self.subTest(label):
                self.fake_review(body)
                self.assert_builds_into_a_failing_guard(clean_env({'VERCEL': '1'}))

    def test_a_skip_does_not_validate_content(self):
        violations = {
            'Unreviewed Scripture additions': lambda: (self.tmp / 'src/lib/deuterocanon.json').write_text('[1]'),
            'Unexpected library inputs': lambda: (self.tmp / 'data/library/stray.txt').write_text('x'),
            'Unexpected witnesses': lambda: (self.tmp / 'data/kept/deuterocanon').mkdir(parents=True),
        }
        for message, violate in violations.items():
            with self.subTest(message):
                for made in ('src', 'data'):
                    shutil.rmtree(self.tmp / made, ignore_errors=True)
                self.real_review()
                violate()
                # Off Vercel the real guard names the violation. On Vercel it refuses first, so the
                # build is skipped and the violation goes unreported: a skip must not claim otherwise.
                self.assertIn(message, run_script(self.tmp, clean_env(), 'review.py').stderr)
                skipped = run_script(self.tmp, clean_env({'VERCEL': '1', 'VERCEL_ENV': 'production'}))
                self.assertEqual(skipped.returncode, SKIP)
                self.assertIn('Content was not checked', skipped.stdout)
                self.assertNotIn(message, skipped.stdout + skipped.stderr)
                # A review Preview is built, so the guard that predata runs names the violation.
                self.assertEqual(run_script(self.tmp, clean_env(PREVIEW)).returncode, BUILD)
                self.assertIn(message, run_script(self.tmp, clean_env(PREVIEW), 'review.py').stderr)

    def test_a_build_that_continues_still_runs_the_guard(self):
        scripts = json.loads((ROOT / 'package.json').read_text())['scripts']
        self.assertEqual(json.loads((ROOT / 'vercel.json').read_text())['buildCommand'], 'npm run data && npm run build')
        self.assertEqual(scripts['predata'], 'python3 -B pipeline/review.py')
        self.assertEqual(scripts['prebuild'], 'python3 -B pipeline/review.py --generated')

    def test_builds_once_clearance_lifts_vercel_refusal(self):
        self.fake_review('import sys\nsys.exit(0)\n')
        self.assertEqual(run_script(self.tmp, clean_env({'VERCEL': '1', 'VERCEL_ENV': 'preview'})).returncode, 1)

    def test_other_guard_failures_are_not_skipped(self):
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
        result = subprocess.run(cmd.split(), cwd=ROOT, env=clean_env({'VERCEL_ENV': 'production'}),
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()
