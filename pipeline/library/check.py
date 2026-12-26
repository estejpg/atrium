#!/usr/bin/env python3
"""Refuses a library that breaks docs/LIBRARY.md. No network.   python3 pipeline/library/check.py [work-id …]"""
import re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib import ALLOWED, DATA, KINDS, SHELVES, load, nfc, plain, text_sha

ID = re.compile(r'^[a-z0-9][a-z0-9.\-]*$')
WORK = ('id', 'title', 'date', 'year', 'shelf', 'group', 'about', 'unit', 'toc', 'editions')
EDITION = ('id', 'lang', 'title', 'by', 'year', 'kind', 'licence', 'digital', 'terms', 'proof', 'sources', 'status', 'gaps', 'checks', 'text_sha256')
ODD = re.compile(r'\ufffd|[\u0080-\u009f]|Ã[\x80-\xbf]|â€|&(?:nbsp|quot);|\bGutenberg\b|https?://|\{\{|\}\}|\[\[|==|  ')


def leaves(toc):
    for n in toc:
        if n.get('page') or n.get('url'): yield n
        yield from leaves(n.get('kids', []))


def check(folder, ledger):
    bad, warn = [], []
    w = load(folder / 'work.json')
    bad += [f'work.json has no {k}' for k in WORK if k not in w]
    if bad: return w, bad, warn
    if w['id'] != folder.name or not ID.match(w['id']) or '.' in w['id']: bad.append('id is not the folder name')
    if w['shelf'] not in SHELVES: bad.append(f"unknown shelf {w['shelf']}")
    order = [n['page'] for n in leaves(w['toc']) if n.get('page')]
    if len(order) != len(set(order)): bad.append('a page is listed twice in the contents')
    if not w['editions'] and not any(n.get('url') for n in leaves(w['toc'])) and not w.get('links') and not w.get('elsewhere'): bad.append('no edition, no link, and no word of where the text is')
    # the Holy See's terms of use forbid links to its pages without written permission (docs/library/RIGHTS.md)
    if re.search(r'https?://(?:[\w-]+\.)*vatican\.va', (folder / 'work.json').read_text(encoding='utf-8')): bad.append('links to vatican.va, which its terms forbid without written permission')
    # Project Gutenberg asks for links to a book's landing page, never to its files (gutenberg.org/policy/linking.html)
    if re.search(r'https?://(?:[\w-]+\.)*gutenberg\.org/(?:files|cache)/', (folder / 'work.json').read_text(encoding='utf-8')): bad.append('links to a Project Gutenberg file: link to its /ebooks/<number> page')
    seen = set()
    for e in w['editions']:
        at = e.get('id', '?')
        missing = [k for k in EDITION if k not in e]
        if missing: bad.append(f'{at}: no {", ".join(missing)}'); continue
        bad += [f'{at}: source {s} is not in the ledger' for s in e['sources'] if s not in ledger]
        if not e['sources']: bad.append(f'{at}: names no source')
        text = load(folder / f'{at}.json')
        if text_sha(text['pages']) != e['text_sha256']: bad.append(f'{at}: the text is not the one work.json was written for')
        kinds = {c['kind'] for c in e['checks'] if c.get('text_sha256') == e['text_sha256']}
        stale = {c['kind'] for c in e['checks']} - kinds
        if e['status'] == 'published':
            if 'structure' not in kinds: bad.append(f'{at}: published without a structure check of this text' + (' (stale)' if 'structure' in stale else ''))
            if not kinds & {'compared', 'scan-sample', 'scan-full'}: bad.append(f'{at}: published without being compared with anything' + (f' (stale: {sorted(stale)})' if stale else ''))
        ids = [p['id'] for p in text['pages']]
        if len(ids) != len(set(ids)): bad.append(f'{at}: two pages with one id')
        if e['status'] == 'published': seen |= set(ids)
        lost = [i for i in ids if i not in order]
        if lost: bad.append(f'{at}: pages not in the contents: {lost[:5]}')
        if [i for i in order if i in set(ids)] != ids and not lost: bad.append(f'{at}: pages are not in the order of the contents')
        for p in text['pages']:
            where = f"{at}/{p['id']}"
            if not ID.match(p['id']): bad.append(f'{where}: bad page id')
            if not p.get('label'): bad.append(f'{where}: no label')
            if not any(plain(b.get('t', '')).strip() for b in p['blocks'] if b['k'] != 'h'): bad.append(f'{where}: nothing but headings')
            anchors = [b['id'] for b in p['blocks'] if b.get('id')]
            if len(anchors) != len(set(anchors)): bad.append(f'{where}: two blocks with one id: {[a for a in anchors if anchors.count(a) > 1][:3]}')
            calls = set()
            for b in p['blocks']:
                if b['k'] not in KINDS: bad.append(f"{where}: unknown kind {b['k']}")
                if b.get('id') and not ID.match(b['id']): bad.append(f"{where}: bad id {b['id']}")
                if b['k'] == 'h' and not b.get('id'): bad.append(f'{where}: a heading with no id')
                if not b.get('t') and not (b['k'] == 'h' and b.get('n')): bad.append(f'{where}: empty block')
            for t in [b.get('t', '') for b in p['blocks']] + list(p.get('notes', {}).values()):
                rest = ALLOWED.sub('', t)
                if '<' in rest or '>' in rest: bad.append(f'{where}: markup not allowed: {re.search("[<>].{0,40}", rest)[0]}')
                for tag in ('i', 'b', 'sup', 'sub', 'span', 'a'):
                    if len(re.findall(rf'<{tag}[ >]', t)) != t.count(f'</{tag}>'): bad.append(f'{where}: <{tag}> left open: {t[:60]}')
                if nfc(t) != t: bad.append(f'{where}: not NFC')
                odd = ODD.search(plain(t))
                if odd: warn.append(f'{where}: {odd[0]!r} in “…{plain(t)[max(0, odd.start() - 25):odd.end() + 25]}…”')
                calls |= set(re.findall(r'<a data-n="([^"]+)">', t))
            notes = set(p.get('notes', {}))
            if calls - notes: bad.append(f'{where}: note called but not there: {sorted(calls - notes)[:5]}')
            if notes - calls: warn.append(f'{where}: note never called: {sorted(notes - calls)[:5]}')
    if any(e['status'] == 'published' for e in w['editions']) and set(order) - seen: bad.append(f'in the contents but in no published edition: {sorted(set(order) - seen)[:5]}')
    return w, bad, warn


if __name__ == '__main__':
    ledger = {p.stem for p in (DATA / 'sources').glob('*.json')}
    want, failed = sys.argv[1:], 0
    folders = [p.parent for p in sorted(DATA.glob('*/work.json')) if not want or p.parent.name in want]
    ids = set()
    for f in folders:
        try: w, bad, warn = check(f, ledger)
        except (KeyError, ValueError, FileNotFoundError, StopIteration) as e: w, bad, warn = {'id': f.name, 'editions': []}, [f'{type(e).__name__}: {e}'], []
        failed += bool(bad)
        print(f"{'FAIL' if bad else 'ok  '} {w['id']}: " + (', '.join(f"{e.get('id')} ({e.get('status')})" for e in w['editions']) or 'catalog only'))
        for m in bad[:12]: print('      ', m)
        if len(bad) > 12: print(f'       … and {len(bad) - 12} more')
        for m in warn[:4 if len(folders) > 1 else 40]: print('     ? ', m)
        if len(warn) > 4 and len(folders) > 1: print(f'     ?  … {len(warn)} warnings in all')
    print(f'{len(folders) - failed}/{len(folders)} works pass')
    sys.exit(bool(failed))
