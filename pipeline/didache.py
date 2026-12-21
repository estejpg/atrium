"""Extract only Lake I.1. Keep the marginal heading out of the translated prose, and publish it only in the form
that was collated against the printed page (data/sources.json, didache-lake-1912-print)."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'static/data/early/didache/lake-1912/1.json'


def pinned(source):
    file, = source['files']
    raw = (ROOT / 'data/raw' / file['file']).read_bytes()
    if hashlib.sha256(raw).hexdigest() != file['sha256']:
        raise ValueError(f"Checksum mismatch for {file['file']}")
    return raw


def extract(wiki, check):
    # This is a single plain-text row. Reject unexpected markup or a changed attribution.
    row = re.search(
        r'^==(Chapter I)==\n{{chapter\|1}}\n{\|\n[^{}]*'
        r'^\|{{verse\|chapter=1\|verse=1}}([^<>{}\n]+)\n\|<small>([^<>\n]+)</small>$',
        wiki, re.M)
    if not row or not re.search(r'^ \| translator *= Kirsopp Lake$', wiki, re.M):
        raise ValueError('Expected the Lake I.1 row and translator credit')
    heading, text, margin = row.groups()
    # The second witness prints all marginal headings together, then runs sections together.
    other = re.search(r'<H3>CHAPTER 1\s*<P>([^<]+?) -- [^<]+</H3>\s*<P>1 ([^<]+?) 2 ', check)
    if not other or 'Kirsopp Lake, 1912' not in check:
        raise ValueError('Expected the Lake 1912 chapter 1 comparison copy')
    if (margin, text) != (other[1], ' '.join(other[2].split())):
        raise ValueError('Didache I.1 differs between witnesses')
    return {'number': 1, 'heading': heading, 'sections': [
        {'number': 1, 'text': text, 'marginalHeading': margin}
    ]}


def collated(chapter, printed):
    """Any change to the text or the margin, here or upstream, needs a new collation before it can be published."""
    section, = chapter['sections']
    mark = next((m for m in printed.get('collated', []) if (m['chapter'], m['section']) == (chapter['number'], section['number'])), None)
    if not mark or hashlib.sha256(section['text'].encode()).hexdigest() != mark['text_sha256'] or section['marginalHeading'] != mark['margin']:
        raise ValueError('Didache I.1 has not been collated against the printed page in this form')
    return {'url': printed['proof'], 'page': mark['page'], 'edition': printed['edition']}


def build():
    sources = {s['id']: s for s in json.loads((ROOT / 'data/sources.json').read_text())}
    source = sources['didache-lake-1912-en']
    check = sources['didache-lake-check']
    chapter = extract(pinned(source).decode('utf-8'), pinned(check).decode('iso-8859-1'))
    printed = collated(chapter, sources['didache-lake-1912-print'])
    return {
        'work': 'didache', 'language': 'en', 'excerpt': True,
        'editionId': source['id'], 'edition': source['edition'],
        'proof': source['proof'], 'licence': source['licence'],
        'checkedAgainst': check['files'][0]['url'], 'printed': printed, 'chapter': chapter
    }


if __name__ == '__main__':
    result = build()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('Didache I.1 (Lake 1912): text and marginal heading match both pinned copies and the collated printed page')
