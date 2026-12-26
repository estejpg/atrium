#!/usr/bin/env python3
"""Asks each outside service in data/services.json for one small thing and writes down what came back.

Atrium reads none of these while someone is reading: its own data is fixed, checked and served with the site. The list is
of what could feed it later. Run it now and then; a service that has moved or closed shows up here first.

  python3 pipeline/services.py        writes docs/services.json and the table in docs/APIS.md
"""
import concurrent.futures as cf, datetime, json, re, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def ask(s):
    req = urllib.request.Request(s['probe'], headers={'User-Agent': 'Mozilla/5.0 (compatible; service check)', 'Origin': 'https://example.org', 'Accept': 'application/json, text/plain, */*'})
    t = time.time()
    try:
        with urllib.request.urlopen(req, timeout=25) as r: code, cors, body = r.status, r.headers.get('access-control-allow-origin'), r.read(400_000).decode('utf-8', 'replace')
    except urllib.error.HTTPError as e: code, cors, body = e.code, e.headers.get('access-control-allow-origin'), ''
    except Exception as e: return s['id'], {'answer': f'no answer ({type(e).__name__})', 'code': None, 'browser': False}
    good = code in (200, 201) and s['expect'] in body
    answer = 'works' if good else 'asks for a key' if code in (401, 403, 422) and 'key' in s['key'].replace('none', '') else f'answered {code}' + (' without what was asked for' if code == 200 else '')
    return s['id'], {'answer': answer, 'code': code, 'browser': cors in ('*', 'https://example.org'), 'ms': round((time.time() - t) * 1000)}


def main():
    services = json.loads((ROOT / 'data/services.json').read_text())
    with cf.ThreadPoolExecutor(9) as pool: found = dict(pool.map(ask, services))
    day = datetime.date.today().isoformat()
    (ROOT / 'docs/services.json').write_text(json.dumps({'checked': day, 'services': found}, indent=1) + '\n')
    rows = ['| Service | On ' + day + ' | From a browser | Key | What Atrium could use it for | Rights | Verdict |', '|---|---|---|---|---|---|---|']
    for s in services:
        f = found[s['id']]
        rows.append(f"| [{s['name']}]({s['home']}) | {f['answer']} | {'yes' if f['browser'] else 'no'} | {s['key']} | {s['could']} | {s['rights']} | {s['verdict']} |")
        print(f"{s['id']:14} {f['answer']:34} {'cors' if f['browser'] else '    '} {f.get('ms', '')}")
    page = ROOT / 'docs/APIS.md'
    if page.exists(): page.write_text(re.sub(r'(<!-- services -->\n).*?(\n<!-- /services -->)', lambda m: m[1] + '\n'.join(rows) + m[2], page.read_text(), flags=re.S))


if __name__ == '__main__': main()
