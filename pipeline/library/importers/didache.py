#!/usr/bin/env python3
"""Didache, Greek, in Kirsopp Lake's edition (1912), from First1KGreek, corrected against the printed page.

    python3 pipeline/library/importers/didache.py

Fetches the First1KGreek file once (data/raw/library/first1k/), pins it in data/library/sources/, applies the
corrections read on the page scans (Internet Archive apostolicfathers0001kirs, pp. 308-332) and writes
data/library/didache/. The corrections are kept out of Git, in private/corrections/didache.json (see
pipeline/library/private.py); without that file the text is written as transcribed and no scan check is recorded.
The transcription is CC BY-SA 4.0, which Esteban allowed on 26 December 2026; the edition stays held until a second
reader has checked it.

What Lake prints and how it is kept here:
  * the text, by chapter and section, as printed; the transcriber's colon is Lake's raised dot (·);
  * his footnotes (readings of the manuscript, a remark on Hermas, the order of the Eucharist) as notes n1, n2 …;
  * his marginal Scripture references as notes m1, m2 … at the section they stand beside, approximately.
"""
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib import DATA, RAW, checked, esc, get, nfc, save, source, text_sha  # noqa: E402
from private import Fix, corrections, drop  # noqa: E402

COMMIT = '7d1ceb0a8849a07f79705836bd573917432bd173'
FILE = 'first1k/tlg1311.tlg001.1st1K-grc1.xml'
URL = f'https://raw.githubusercontent.com/OpenGreekAndLatin/First1KGreek/{COMMIT}/data/tlg1311/tlg001/tlg1311.tlg001.1st1K-grc1.xml'
SCAN = 'https://archive.org/details/apostolicfathers0001kirs/page/308/mode/1up'
NS = '{http://www.tei-c.org/ns/1.0}'
ROMAN = 'I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI'.split()
NOTE = '\ue001'      # a placeholder for a note call while the text is tidied

FOOTNOTE = re.compile(r'^(?!(?:cf\. )?(?:Mt|Mk|Luke|Lev|Exod|Deut|Ps|Is|Wisd|Ecclus|Rom|Rev|Apoc|Zech|I |II |Malach|Barnabas)\b)')
GAPS = [
    'Lake’s marginal “?” beside I.6, which marks a quotation whose source he could not name, is not reproduced.',
    'Marginal references stand at the section they are printed beside, not at the line.',
    'Two readings were hard to see on the scan and are kept as transcribed: θελήσῃς (I.2) and the breathing of ἁπάντων (III.6, V.2).',
    'The collation was made by one reader, from page images; a second reading against the printed page has not been made.',
]
UNREAD = 'The corrections read on the printed page were not applied here (no private corrections file): this is the transcription as it stands.'


def flat(e):
    """The words of an element with notes as calls, its notes apart."""
    out, notes = [esc(e.text or '')], []
    for c in e:
        tag = c.tag.replace(NS, '')
        if tag == 'note':
            notes.append(' '.join(''.join(c.itertext()).split()))
            out.append(NOTE)
        elif tag == 'pb':
            out.append(' ')
        else:
            t, n = flat(c); out.append(t); notes += n
        out.append(esc(c.tail or ''))
    return ''.join(out), notes


def read(path):
    """[(chapter, section, printed page where the section begins, text, [notes])] in order."""
    rows, page = [], '308'
    body = ET.parse(path).getroot().find(f'.//{NS}body')

    def walk(e, ch=None):
        nonlocal page
        for c in e:
            tag = c.tag.replace(NS, '')
            if tag == 'pb': page = c.get('n')
            elif tag == 'div' and c.get('subtype') == 'chapter': walk(c, int(c.get('n')))
            elif tag == 'div' and c.get('subtype') == 'section':
                text, notes = flat(c)
                rows.append([ch, int(c.get('n')), page, text, notes])
                page = next((x.get('n') for x in c.iter(f'{NS}pb')), page)
            elif tag == 'div': walk(c, ch)
    walk(body)
    return rows


def tidy(t):
    t = nfc(t).replace('\u00a0', ' ')
    t = t.replace(':', '·')
    t = re.sub(r'\s+', ' ', t).strip()
    return re.sub(r' ' + NOTE, NOTE, t)


def pages(rows, fix=Fix()):
    used, out = set(), []
    for ch in range(1, 17):
        blocks, notes, m, n = [], {}, 0, 0
        if ch == 1:
            blocks.append({'k': 'h', 'id': 'title', 't': 'Διδαχὴ κυρίου διὰ τῶν δώδεκα ἀποστόλων τοῖς ἔθνεσιν.'})
        for c, s, pg, text, found in [r for r in rows if r[0] == ch]:
            text = tidy(text)
            for old, new in fix.text.get((str(c), f's{s}'), []):
                if old not in text: raise SystemExit(f'{c}.{s}: {old!r} is not in the transcription')
                text = text.replace(old, new); used.add((c, s, old))
            calls = []
            for note in fix.margins.get((str(c), f's{s}'), []) + found:
                note = fix.notes.get(note, note)
                if FOOTNOTE.match(note): n += 1; key = f'n{n}'
                else: m += 1; key = f'm{m}'
                notes[key] = note if '<' in note else esc(note)
                calls.append(key)
            added = len(fix.margins.get((str(c), f's{s}'), []))
            head = ''.join(f'<a data-n="{k}"></a>' for k in calls[:added])
            body = iter(calls[added:])
            text = re.sub(NOTE, lambda _: f'<a data-n="{next(body)}"></a>', text)
            text = re.sub(r'(</a>)(?=[^\s<,.;·)\]])', r'\1 ', text)      # a call ends its word: the next word keeps its space
            blocks.append({'k': 'p', 'id': f's{s}', 'n': str(s), 'pg': pg, 't': head + text})
        page = {'id': str(ch), 'label': ROMAN[ch - 1], 'blocks': blocks}
        if notes: page['notes'] = notes
        out.append(page)
    missing = {(int(c), int(b[1:]), o) for (c, b), xs in fix.text.items() for o, _ in xs} - used
    if missing: raise SystemExit(f'corrections not applied: {sorted(missing)}')
    left = [k for k in fix.notes if not any(fix.notes[k] in v or esc(fix.notes[k]) in v for p in out for v in p.get('notes', {}).values())]
    if left: raise SystemExit(f'note corrections not applied: {left}')
    return out


def main():
    get(URL, FILE)
    source('first1k-didache', 'Didache · First1KGreek transcription', 'Greek text of Lake’s edition, chapter and section, with his notes and marginal references',
           'Kirsopp Lake, The Apostolic Fathers, vol. I (London: Heinemann; New York: Macmillan, 1912), pp. 308–332',
           'Greek text of 1912 in the US public domain; transcription and encoding CC BY-SA 4.0',
           'https://github.com/OpenGreekAndLatin/First1KGreek/blob/' + COMMIT + '/data/tlg1311/tlg001/tlg1311.tlg001.1st1K-grc1.xml',
           [(URL, FILE)], note='Corrected and encoded by Digital Divide Data for the First Thousand Years of Greek project (Perseus, Leipzig). '
           'The licence is stated in the file’s header. Slips read on the printed page are corrected from a private file (pipeline/library/private.py).',
           status='checking')
    source('lake-1912-scan', 'Lake 1912 · page scans', 'Page images of the first printing, read beside the Greek',
           'Kirsopp Lake, The Apostolic Fathers, vol. I (London: William Heinemann; New York: Macmillan, 1912)',
           '1912 printing, in the US public domain', SCAN, [],
           note='Internet Archive item apostolicfathers0001kirs; printed pages 308–332 are images n327–n351. The same item is the printed witness of the English Didache I.1 (data/sources.json, didache-lake-1912-print).',
           status='checking')
    fix = corrections('didache')
    texts = pages(read(RAW / FILE), fix)
    work = {
        'id': 'didache', 'title': 'Didache', 'short': 'Didache', 'aka': ['Teaching of the Twelve Apostles', 'Διδαχή'],
        'author': None, 'date': 'late first or early second century', 'year': 100, 'shelf': 'fathers', 'group': 'Apostolic Fathers',
        'also': [], 'unit': 'chapter',
        'about': 'A short manual of church order: the Two Ways, baptism, fasting, prayer, the Eucharist, apostles and prophets, Sunday, bishops and deacons, and the last things.',
        'toc': [{'label': f'Chapter {r}', 'short': r, 'page': str(i)} for i, r in enumerate(ROMAN, 1)],
        'editions': [{
            'id': 'lake-1912-grc', 'lang': 'grc', 'title': 'Διδαχὴ τῶν δώδεκα ἀποστόλων', 'by': 'Kirsopp Lake', 'name': 'Lake 1912, Greek',
            'year': 1912, 'kind': 'text',
            'licence': 'Greek text of 1912, US public domain; First1KGreek transcription and encoding, CC BY-SA 4.0',
            'digital': 'First1KGreek tlg1311.tlg001.1st1K-grc1 at ' + COMMIT[:7] + ', corrected against the printed page',
            'terms': 'Credit the First Thousand Years of Greek project and Perseus. This file and any changes to it go out under CC BY-SA 4.0.',
            'proof': 'https://github.com/OpenGreekAndLatin/First1KGreek',
            'sources': ['first1k-didache', 'lake-1912-scan'],
            'status': 'held', 'gaps': GAPS if fix else GAPS + [UNREAD], 'checks': [],
        }],
    }
    if fix: work['editions'][0]['corrections'] = fix.record()
    save(work, {'lake-1912-grc': texts})
    counts = [[int(b['n']) for b in p['blocks'] if b['k'] == 'p'] for p in texts]
    if [len(c) for c in counts] != [6, 7, 10, 14, 2, 3, 4, 3, 5, 7, 12, 5, 7, 3, 4, 8] or any(c != list(range(1, len(c) + 1)) for c in counts):
        raise SystemExit('chapters and sections do not follow the printed numbering')
    sections = sum(map(len, counts))
    words = sum(len(re.sub(r'<[^>]+>', '', b['t']).split()) for p in texts for b in p['blocks'] if b['k'] == 'p')
    checked('didache', 'lake-1912-grc', 'structure', 'Lake 1912 chapters and sections', SCAN, sections, sections, 'sections',
            note='16 chapters; sections numbered from 1 without a gap in each, as printed')
    if not fix:
        drop('didache', 'lake-1912-grc', 'scan-full')
        return
    n = fix.count()
    checked('didache', 'lake-1912-grc', 'scan-full', 'Lake 1912, pp. 308–332', SCAN, words, words, 'words',
            note=f'Every page read against its scan on 26 December 2026; {n["text"]} wording and punctuation corrections, '
                 f'{n["notes"]} note corrections and {n["margins"]} marginal references added, from the private corrections file '
                 f'(sha256 {fix.sha256[:12]}). One reader; see gaps.')


if __name__ == '__main__':
    main()
