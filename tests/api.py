"""Checks that every file the API describes is there and has the shape its description says.

Run after `python3 pipeline/api.py`:  python3 tests/api.py"""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'static/data'
load = lambda p: json.loads(p.read_text(encoding='utf-8'))
spec, index, books = load(OUT / 'openapi.json'), load(OUT / 'index.json'), load(OUT / 'books.json')
KIND = {'string': str, 'integer': int, 'array': list, 'object': dict, 'null': type(None)}
bad, files = [], 0


def fits(x, s, at):
    """The part of JSON Schema the description uses."""
    if '$ref' in s: s = spec['components']['schemas'][s['$ref'].split('/')[-1]]
    kinds = s.get('type')
    if kinds:
        kinds = kinds if isinstance(kinds, list) else [kinds]
        if not any(isinstance(x, KIND[k]) and not (k == 'integer' and isinstance(x, bool)) for k in kinds): return bad.append(f'{at}: {type(x).__name__}, not {kinds}')
    if 'enum' in s and x not in s['enum']: return bad.append(f'{at}: {x!r} is not one of {s["enum"]}')
    if isinstance(x, list):
        if not s.get('minItems', 0) <= len(x) <= s.get('maxItems', 1 << 30): return bad.append(f'{at}: {len(x)} items')
        for i, y in enumerate(x):
            part = s['prefixItems'][i] if 'prefixItems' in s else s.get('items')
            if part: fits(y, part, f'{at}[{i}]')
    if isinstance(x, dict):
        for k in s.get('required', []):
            if k not in x: bad.append(f'{at}: no {k}')
        for k, y in x.items():
            part = s.get('properties', {}).get(k, s.get('additionalProperties') if 'properties' not in s else None)
            if part: fits(y, part, f'{at}.{k}')
            elif 'properties' in s: bad.append(f'{at}: {k} is not described')


for path, item in spec['paths'].items():
    schema = next(iter(item['get']['responses']['200']['content'].values()))['schema']
    if '{' not in path: found = [OUT / path[1:]]
    else:
        folder = OUT / path[1:].split('{')[0]
        found = sorted(folder.rglob('*.json'))
        want = 27 if path.startswith('/nestle') else 66
        if 'book' in path:
            # A catalog notice must never expand the Scripture index.
            if load(ROOT / 'src/lib/deuterocanon.json'):
                bad.append('Additional editions are outside this review')
            have = {p.relative_to(folder).parts[0].removesuffix('.json') for p in found}
            if len(have) != want or have - {b['slug'] for b in books}: bad.append(f'{path}: {len(have)} books, not {want}')
        if '{chapter}' in path and want == 66 and len(found) != 1189: bad.append(f'{path}: {len(found)} chapters')
    for p in found:
        files += 1
        if not p.is_file(): bad.append(f'{path}: there is no {p.name}')
        elif p.suffix == '.json' and schema: fits(load(p), schema, str(p.relative_to(OUT)))
if index.get('public') is not False or index['version'] != 1 or index['base'] != '/data' or index['openapi'] != '/data/openapi.json':
    bad.append('Expected the private v1 data contract')
if spec['servers'] != [{'url': '/data'}] or '/api/v1' in json.dumps([spec,index]):
    bad.append('Schema points to a public alias')
if 'No public API is enabled.' not in (ROOT/'static/llms.txt').read_text():
    bad.append('Private distribution notice was lost on regeneration')
for e in index['endpoints']:
    if not e.get('licence'): bad.append(f"{e['path']} names no licence")
    if 'example' in e and not (OUT / e['example'].removeprefix('/data/')).is_file(): bad.append(f"{e['example']} is not there")
if sum(b['chapters'] for b in books) != 1189 or sum(sum(b['verses']) for b in books) != 31102: bad.append(f"books.json counts {sum(b['chapters'] for b in books)} chapters and {sum(sum(b['verses']) for b in books)} verses")
if bad: print(f'{len(bad)} wrong'); print('\n'.join('  ' + b for b in bad[:20])); sys.exit(1)
print(f'API: {len(spec["paths"])} addresses described; {files} files read, each as described')
