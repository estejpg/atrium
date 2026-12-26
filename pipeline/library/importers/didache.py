#!/usr/bin/env python3
"""Didache, Greek, in Kirsopp Lake's edition (1912), from First1KGreek, corrected against the printed page.

    python3 pipeline/library/importers/didache.py

Fetches the First1KGreek file once (data/raw/library/first1k/), pins it in data/library/sources/, applies the
corrections below and writes data/library/didache/. Each correction was read on the page scan it names
(Internet Archive apostolicfathers0001kirs, pp. 308-332; the page is the printed number). The transcription is
CC BY-SA 4.0, which Esteban allowed on 26 December 2026; the edition stays held until a second reader has checked it.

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

COMMIT = '7d1ceb0a8849a07f79705836bd573917432bd173'
FILE = 'first1k/tlg1311.tlg001.1st1K-grc1.xml'
URL = f'https://raw.githubusercontent.com/OpenGreekAndLatin/First1KGreek/{COMMIT}/data/tlg1311/tlg001/tlg1311.tlg001.1st1K-grc1.xml'
SCAN = 'https://archive.org/details/apostolicfathers0001kirs/page/308/mode/1up'
NS = '{http://www.tei-c.org/ns/1.0}'
ROMAN = 'I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI'.split()
NOTE = '\ue001'      # a placeholder for a note call while the text is tidied

# Wording and punctuation, read on the printed page: (chapter, section) -> [(transcribed, printed)].
TEXT = {
    (1, 1): [('μια τοῦ', 'μία τοῦ')],
    (1, 3): [('τοῦς καταρωμένους', 'τοὺς καταρωμένους')],
    (1, 5): [('λαμβάνονται', 'λαμβάνοντι')],
    (2, 5): [('πράξει,', 'πράξει.')],
    (2, 7): [('περὶ δὲ ὦν', 'περὶ δὲ ὧν')],
    (3, 4): [('οἰωνοσκόπος. ἐπειδὴ', 'οἰωνοσκόπος, ἐπειδὴ')],
    (3, 5): [('ψεύστης. ἐπειδὴ', 'ψεύστης, ἐπειδὴ')],
    (3, 6): [('ἀπάντων βλασφημίαι γεννῶνται,', 'ἁπάντων βλασφημίαι γεννῶνται.')],
    (3, 7): [('τὴν γῆν·', 'τὴν γῆν.')],
    (4, 2): [('καθ\u0313 ἡμέραν', 'καθ’ ἡμέραν')],
    (4, 10): [('ἐφ\u0313 οὕς', 'ἐφ’ οὓς')],
    (5, 1): [('ʽΠ δὲ', 'Ἡ δὲ')],
    (5, 2): [('τὸ πονηρόν' + NOTE, 'τὸ πονηρόν·' + NOTE), ('τούτωι ἁπάντων', 'τούτων ἁπάντων')],
    (6, 2): [('ὅ δύνῃ', 'ὃ δύνῃ')],
    (6, 3): [('ὅ δύνασαι', 'ὃ δύνασαι'), ('πρόσεχε λατρεία', 'πρόσεχε· λατρεία')],
    (9, 2): [('ἦς ἐγνώρισας', 'ἧς ἐγνώρισας')],
    (9, 3): [('ἦς ἐγνώρισας', 'ἧς ἐγνώρισας'), ('σου. σοὶ', 'σου· σοὶ')],
    (9, 4): [('βασιλείαν. ὅτι', 'βασιλείαν· ὅτι')],
    (10, 4): [('εἶ; σοὶ', 'εἶ· σοὶ')],
    (11, 1): [('οὑν', 'οὖν')],
    (11, 6): [('ἕως οὖ', 'ἕως οὗ')],
    (11, 10): [('ποιεῖ. ψευδοπροφήτης', 'ποιεῖ, ψευδοπροφήτης')],
    (11, 11): [('ἐφ\u0313 ὑμῶν', 'ἐφ’ ὑμῶν')],
    (12, 2): [('δύο ἡ τρεῖς', 'δύο ἢ τρεῖς'), ('ἑὰν ᾖ', 'ἐὰν ᾖ')],
    (12, 4): [('μεθ\u0313 ὑμῶν', 'μεθ’ ὑμῶν')],
    (13, 6): [('οἴνου ἡ ἐλαίου', 'οἴνου ἢ ἐλαίου')],
    (14, 2): [('ἕως ὁ??ʼ διαλλαγῶσιν', 'ἕως οὗ διαλλαγῶσιν')],
    (14, 3): [('ὑπὸ κυρίον·', 'ὑπὸ κυρίου·')],
    (15, 3): [('παῤ ὑμῶν', 'παρ’ ὑμῶν')],
    (16, 1): [('τὴν ὤραν', 'τὴν ὥραν')],
    (16, 4): [('ἅ οὐδέποτε', 'ἃ οὐδέποτε')],
}

# Notes as transcribed -> as printed. Footnotes keep Lake's words; Greek in them was typed in Beta Code or misread.
NOTES = {
    'Mt, 22, 37-39; Mk. 12, 30-31; Lev. 19, 18': 'Mt. 22, 37-39; Mk. 12, 30-31; Lev. 19, 18',
    'Mt. 7, 12; Luke 6, 81': 'Mt. 7, 12; Luke 6, 31',
    'Mt. 6, 44. 46. 47; Luke 6, 32-33': 'Mt. 5, 44. 46. 47; Luke 6, 32-33',
    'Mt. 5, 39 48': 'Mt. 5, 39. 48',
    'Mt. 5, 41, 40': 'Mt. 5, 41. 40',
    'Luke 6, 80': 'Luke 6, 30',
    'This passage is found in the 4th mandate of Hermas, and suggests that this part of the Didache is later than Hermas (c. 140 A. D).':
        'This passage is found in the 4th mandate of Hermas, and suggests that this part of the Didache is later than Hermas (c. 140 A.D.).',
    'Mt. 5, 38; 19, 18': 'Mt. 5, 33; 19, 18',
    'Mt.6, 6; Ps. 36, 11': 'Mt. 5, 5; Ps. 36, 11',
    'The editors usually emend to poih/seis "make."': 'The editors usually emend to <span lang="grc">ποιήσεις</span> “make.”',
    'Deut. 1, 16; Prov. 81, 9; cf. Job. 7, 24': 'Deut. 1, 16; Prov. 31, 9; cf. Joh. 7, 24',
    'Deut 4, 2, 12, 62': 'Deut 4, 2; 12, 32',
    'Ps. 1, 23': 'Is. 1, 23',
    'Mt. 28, 12': 'Mt. 28, 19',
    'Mt. 6, 6': 'Mt. 6, 5',
    'It is notesorthy that this ordor "first the Cup" is only found elseshere in the earliest text of Le. 22, 17 ff, (shich omits v. 20) and perhaps in l. Cor. 10, 16.':
        'It is noteworthy that this order “first the Cup” is only found elsewhere in the earliest text of Lc. 22, 17 ff. (which omits v. 20) and perhaps in I. Cor. 10, 16.',
    'to/ om. C.': '<span lang="grc">τό</span> <i>om.</i> C.',
    'C reads su/ shich is a common mistake for soi, but Harnack prefers to emend to o(/ti dunato\\s ei) su/: soi\\ k. t. l.':
        'C reads <span lang="grc">σύ</span> which is a common mistake for <span lang="grc">σοι</span>, but Harnack prefers to emend to <span lang="grc">ὅτι δυνατὸς εἶ σύ· σοὶ κ.τ.λ.</span>',
    'Mt. 21, 9. 16': 'Mt. 21, 9. 15',
    'I Cor. 10, 22': 'I Cor. 16, 22',
    'ei) mh/ are omitted by C, but xii.': '<span lang="grc">εἰ μή</span> are omitted by C, but xii. 2 seems to make the correction quite certain.',
    'proecomologhsa/menoi. C.': '<span lang="grc">προσεξομολογησάμενοι</span>. C.',
    'h(mw=n C.': '<span lang="grc">ἡμῶν</span> C.',
    'cf. Mt. 6, 23. 24': 'cf. Mt. 5, 23. 24',
    'Malach, 1, 11, 13': 'Malach. 1, 11. 14',
    'Mt. 6, 22-26; 13, 15-35': 'Mt. 5, 22-26; 18, 15-35',
    'Mt. 24, 14': 'Mt. 24, 44',
    'Mt. 24. 24; of. II Thess. 2, 9; Apoc. 13, 2. 13': 'Mt. 24, 24; cf. II Thess. 2, 9; Apoc. 13, 2. 13',
    'Mt, 24, 31, cf. I Cor. 15, 22; I Thess. 4, 16': 'Mt. 24, 31, cf. I Cor. 15, 22; I Thess. 4, 16',
}

# Marginal references printed beside a section and left out of the transcription.
MARGINS = {
    (2, 1): ['Mt. 19, 18'], (5, 1): ['Mt. 15, 19'], (6, 1): ['Mt. 24, 4'], (8, 1): ['Mt. 6, 16'],
    (12, 1): ['Mt. 21, 9; Ps. 118, 26; cf. Joh. 5, 43'], (13, 1): ['Mt. 10, 10; cf. Luke 10, 7; I Cor. 9, 13, 14; I Tim. 5, 17, 18'],
    (16, 1): ['Mt. 24, 42; Luke 12, 35'],
}
FOOTNOTE = re.compile(r'^(?!(?:cf\. )?(?:Mt|Mk|Luke|Lev|Exod|Deut|Ps|Is|Wisd|Ecclus|Rom|Rev|Apoc|Zech|I |II |Malach|Barnabas)\b)')
GAPS = [
    'Lake’s marginal “?” beside I.6, which marks a quotation whose source he could not name, is not reproduced.',
    'Marginal references stand at the section they are printed beside, not at the line.',
    'Two readings were hard to see on the scan and are kept as transcribed: θελήσῃς (I.2) and the breathing of ἁπάντων (III.6, V.2).',
    'The collation was made by one reader, from page images; a second reading against the printed page has not been made.',
]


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


def pages(rows):
    used, out = set(), []
    for ch in range(1, 17):
        blocks, notes, m, n = [], {}, 0, 0
        if ch == 1:
            blocks.append({'k': 'h', 'id': 'title', 't': 'Διδαχὴ κυρίου διὰ τῶν δώδεκα ἀποστόλων τοῖς ἔθνεσιν.'})
        for c, s, pg, text, found in [r for r in rows if r[0] == ch]:
            text = tidy(text)
            for old, new in TEXT.get((c, s), []):
                if old not in text: raise SystemExit(f'{c}.{s}: {old!r} is not in the transcription')
                text = text.replace(old, new); used.add((c, s, old))
            calls = []
            for note in MARGINS.get((c, s), []) + found:
                note = NOTES.get(note, note)
                if FOOTNOTE.match(note): n += 1; key = f'n{n}'
                else: m += 1; key = f'm{m}'
                notes[key] = note if '<' in note else esc(note)
                calls.append(key)
            added = len(MARGINS.get((c, s), []))
            head = ''.join(f'<a data-n="{k}"></a>' for k in calls[:added])
            body = iter(calls[added:])
            text = re.sub(NOTE, lambda _: f'<a data-n="{next(body)}"></a>', text)
            text = re.sub(r'(</a>)(?=[^\s<,.;·)\]])', r'\1 ', text)      # a call ends its word: the next word keeps its space
            blocks.append({'k': 'p', 'id': f's{s}', 'n': str(s), 'pg': pg, 't': head + text})
        page = {'id': str(ch), 'label': ROMAN[ch - 1], 'blocks': blocks}
        if notes: page['notes'] = notes
        out.append(page)
    missing = {(c, s, o) for (c, s), xs in TEXT.items() for o, _ in xs} - used
    if missing: raise SystemExit(f'corrections not applied: {sorted(missing)}')
    left = [k for k in NOTES if not any(NOTES[k] in v or esc(NOTES[k]) in v for p in out for v in p.get('notes', {}).values())]
    if left: raise SystemExit(f'note corrections not applied: {left}')
    return out


def main():
    get(URL, FILE)
    source('first1k-didache', 'Didache · First1KGreek transcription', 'Greek text of Lake’s edition, chapter and section, with his notes and marginal references',
           'Kirsopp Lake, The Apostolic Fathers, vol. I (London: Heinemann; New York: Macmillan, 1912), pp. 308–332',
           'Greek text of 1912 in the US public domain; transcription and encoding CC BY-SA 4.0',
           'https://github.com/OpenGreekAndLatin/First1KGreek/blob/' + COMMIT + '/data/tlg1311/tlg001/tlg1311.tlg001.1st1K-grc1.xml',
           [(URL, FILE)], note='Corrected and encoded by Digital Divide Data for the First Thousand Years of Greek project (Perseus, Leipzig). '
           'The licence is stated in the file’s header. About sixty slips were corrected against the printed page (pipeline/library/importers/didache.py).',
           status='checking')
    source('lake-1912-scan', 'Lake 1912 · page scans', 'Page images of the first printing, read beside the Greek',
           'Kirsopp Lake, The Apostolic Fathers, vol. I (London: William Heinemann; New York: Macmillan, 1912)',
           '1912 printing, in the US public domain', SCAN, [],
           note='Internet Archive item apostolicfathers0001kirs; printed pages 308–332 are images n327–n351. The same item is the printed witness of the English Didache I.1 (data/sources.json, didache-lake-1912-print).',
           status='checking')
    texts = pages(read(RAW / FILE))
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
            'status': 'held', 'gaps': GAPS, 'checks': [],
        }],
    }
    save(work, {'lake-1912-grc': texts})
    counts = [[int(b['n']) for b in p['blocks'] if b['k'] == 'p'] for p in texts]
    if [len(c) for c in counts] != [6, 7, 10, 14, 2, 3, 4, 3, 5, 7, 12, 5, 7, 3, 4, 8] or any(c != list(range(1, len(c) + 1)) for c in counts):
        raise SystemExit('chapters and sections do not follow the printed numbering')
    sections = sum(map(len, counts))
    words = sum(len(re.sub(r'<[^>]+>', '', b['t']).split()) for p in texts for b in p['blocks'] if b['k'] == 'p')
    checked('didache', 'lake-1912-grc', 'structure', 'Lake 1912 chapters and sections', SCAN, sections, sections, 'sections',
            note='16 chapters; sections numbered from 1 without a gap in each, as printed')
    checked('didache', 'lake-1912-grc', 'scan-full', 'Lake 1912, pp. 308–332', SCAN, words, words, 'words',
            note=f'Every page read against its scan on 26 December 2026; {sum(map(len, TEXT.values()))} wording and punctuation corrections, '
                 f'{len(NOTES)} note corrections and {sum(map(len, MARGINS.values()))} marginal references added, each named in the importer. One reader; see gaps.')


if __name__ == '__main__':
    main()
