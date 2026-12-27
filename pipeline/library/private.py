"""Editorial files that stay out of Git: the corrections read on the page scans.

The importers read the pinned public transcription and then apply corrections from a private folder, by default
`private/` at the root of the repository (ignored by Git), or the folder named by ATRIUM_PRIVATE. One file per work:

    private/corrections/<work>.json
    {"work": "didache", "edition": "lake-1912-grc", "read": "what was read, when, by how many readers",
     "text":    [{"page": "1", "block": "s1", "from": "as transcribed", "to": "as printed"}],
     "notes":   [{"from": "a note as transcribed", "to": "as printed"}],
     "margins": [{"page": "2", "block": "s1", "add": ["Mt. 19, 18"]}]}

The edition records the file's sha256 and the text's own sha256, so a rebuild can be shown to give the same text
without the file being published. Without the file an importer still runs: the text is the transcription as it
stands, the edition says so in its gaps, and no scan check is recorded for it.

    python3 pipeline/library/private.py      # which works have corrections here, and their hashes
"""
import hashlib
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def folder():
    return Path(os.environ.get('ATRIUM_PRIVATE') or ROOT / 'private')


class Fix:
    """The corrections for one work: text {(page, block): [(old, new)]}, notes {old: new}, margins {(page, block): [ref]}."""

    def __init__(self, data=None, sha256=None):
        data = data or {}
        self.sha256, self.read = sha256, data.get('read', '')
        self.text, self.margins = {}, {}
        for r in data.get('text', []):
            self.text.setdefault((r['page'], r['block']), []).append((r['from'], r['to']))
        for r in data.get('margins', []):
            self.margins.setdefault((r['page'], r['block']), []).extend(r['add'])
        self.notes = {r['from']: r['to'] for r in data.get('notes', [])}

    def __bool__(self):
        return self.sha256 is not None

    def count(self):
        return {'text': sum(map(len, self.text.values())), 'notes': len(self.notes), 'margins': sum(map(len, self.margins.values()))}

    def record(self):
        """What the edition says about the corrections: their number and the file's hash, never the corrections."""
        return {'sha256': self.sha256, **self.count()} if self else None


def drop(work_id, edition_id, kind):
    """Remove a check of this kind: a scan check stands only for a text the corrections were applied to."""
    path = ROOT / 'data/library' / work_id / 'work.json'
    work = json.loads(path.read_text(encoding='utf-8'))
    for e in work['editions']:
        if e['id'] == edition_id:
            e['checks'] = [c for c in e['checks'] if c['kind'] != kind]
    path.write_text(json.dumps(work, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


def available():
    """Whether a private corrections folder is here at all. Without one, no scan check may be recorded."""
    return (folder() / 'corrections').is_dir()


def corrections(work):
    path = folder() / 'corrections' / f'{work}.json'
    if not path.exists():
        return Fix()
    raw = path.read_bytes()
    data = json.loads(raw)
    if data.get('work') != work:
        raise SystemExit(f'{path} is for {data.get("work")!r}, not {work!r}')
    return Fix(data, hashlib.sha256(raw).hexdigest())


if __name__ == '__main__':
    base = folder() / 'corrections'
    files = sorted(base.glob('*.json')) if base.exists() else []
    if not files:
        sys.exit(f'No corrections in {base}. The importers will write the transcriptions as they stand.')
    for path in files:
        fix = corrections(path.stem)
        print(path.stem, fix.sha256, fix.count())
