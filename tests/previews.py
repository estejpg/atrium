"""Reads the finished pages as a chat app or social site would, with no script, and checks each has a link preview.
Run after `npm run build`:  python3 tests/previews.py"""
import re, sys
from html import unescape
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent


def meta(path):
    html = (ROOT / 'build' / path).read_text()
    return {m[0]: unescape(m[1]) for m in re.findall(r'<meta (?:property|name)="((?:og|twitter):[a-z_]+)" content="([^"]*)"', html)}


def main():
    failures = []
    def check(path, title, opening):
        m = meta(path)
        if m.get('og:title') != title: failures.append(f'{path}: og:title {m.get("og:title")!r}, expected {title!r}')
        if not m.get('og:description', '').startswith(opening): failures.append(f'{path}: og:description {m.get("og:description")!r}')
        if len(m.get('og:description', '')) > 200: failures.append(f'{path}: og:description is longer than 200 characters')
        for k in ('og:site_name', 'og:type', 'twitter:card'):
            if not m.get(k): failures.append(f'{path}: no {k}')
    check('bible/john/1.html', 'John 1 · Berean Standard Bible', 'In the beginning was the Word')
    check('bible/genesis/1.html', 'Genesis 1 · Berean Standard Bible', 'In the beginning God created')
    check('bible/isaiah/40.html', 'Isaiah 40 · Berean Standard Bible', '“Comfort, comfort My people')
    # every chapter of the Bible has one
    missing = [str(p.relative_to(ROOT / 'build')) for p in (ROOT / 'build/bible').glob('*/*.html') if not meta(p.relative_to(ROOT / 'build')).get('og:description')]
    if missing: failures.append(f'{len(missing)} chapters without a preview, e.g. {missing[:3]}')
    for f in failures: print('FAIL', f)
    print('previews:', 'FAIL' if failures else 'pass')
    sys.exit(1 if failures else 0)


if __name__ == '__main__':
    main()
