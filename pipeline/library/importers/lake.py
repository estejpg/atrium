#!/usr/bin/env python3
"""The Apostolic Fathers in Greek, in Kirsopp Lake's edition, from First1KGreek.   python3 pipeline/library/importers/lake.py [work …]

Each work is fetched once into data/raw/library/first1k/, pinned in data/library/sources/, and written as a held edition
in data/library/<work>/. The Didache has its own importer (didache.py), with corrections read on every page.

These editions are drafts. What the importer does to the transcription, and only this:
  * the transcriber's colon is Lake's raised dot (·), as the Didache's collation showed on every page;
  * a breathing mark typed to mark elision (καθ̓, παῤ, δἰ, ἵν᾽) is an apostrophe (καθ’, παρ’, δι’, ἵν’);
  * Greek typed in Beta Code inside a note (qeo/s) is turned into Greek letters (θεός) where the word carries a Beta Code mark;
  * Lake's footnotes become notes n1, n2 … and his marginal Scripture references notes m1, m2 …, as in didache.py.
Everything else is as transcribed, apart from slips read on the page, which come from a private file
(private/corrections/<work>.json, kept out of Git; see pipeline/library/private.py). The Didache's 13 pages held 71 slips (see didache.py), so expect slips here: every work
stays held until it has been read against the printed page. Some Greek in the notes is still in Beta Code.

Licence: Esteban allowed CC BY-SA 4.0 for these transcriptions on 26 December 2026; each edition says so and credits the project.
"""
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib import RAW, checked, esc, get, nfc, save, source  # noqa: E402
from private import Fix, available, corrections, drop  # noqa: E402

COMMIT = '7d1ceb0a8849a07f79705836bd573917432bd173'
NS = '{http://www.tei-c.org/ns/1.0}'
NOTE = '\ue001'
VOL1 = 'Kirsopp Lake, The Apostolic Fathers, vol. I (London: Heinemann; New York: Macmillan, 1912)'
VOL2 = 'Kirsopp Lake, The Apostolic Fathers, vol. II (London: Heinemann; New York: Putnam, 1917 printing)'
LETTERS = {'1': ('ephesians', 'To the Ephesians'), '2': ('magnesians', 'To the Magnesians'), '3': ('trallians', 'To the Trallians'),
           '4': ('romans', 'To the Romans'), '5': ('philadelphians', 'To the Philadelphians'), '6': ('smyrnaeans', 'To the Smyrnaeans'),
           '7': ('polycarp', 'To Polycarp')}

WORKS = {
    '1-clement': dict(file='tlg1271/tlg001/tlg1271.tlg001.1st1K-grc1.xml', title='First Epistle of Clement', short='1 Clement',
                      aka=['1 Clement', 'Clement to the Corinthians'], author='Clement of Rome', date='about 96', year=96, vol=VOL1,
                      about='A letter from the church of Rome to the church of Corinth, urging peace and order after the Corinthians had removed their presbyters.',
                      greek='Κλήμεντος πρὸς Κορινθίους Α'),
    '2-clement': dict(file='tlg1271/tlg002/tlg1271.tlg002.1st1K-grc1.xml', title='Second Epistle of Clement', short='2 Clement',
                      aka=['2 Clement', 'An Ancient Homily'], author=None, date='second century', year=140, vol=VOL1,
                      about='The oldest Christian sermon to survive whole, handed down under Clement’s name: on repentance, purity and the coming judgement.',
                      greek='Κλήμεντος πρὸς Κορινθίους Β'),
    'ignatius': dict(file='tlg1443/tlg001/tlg1443.tlg001.1st1K-grc1.xml', title='Letters of Ignatius', short='Ignatius',
                     aka=['Ignatius of Antioch', 'Epistles of Ignatius'], author='Ignatius of Antioch', date='about 110', year=110, vol=VOL1,
                     about='Seven letters written by the bishop of Antioch on his way to martyrdom in Rome, on unity, the bishop and the reality of Christ’s flesh.',
                     greek='Ἰγνατίου ἐπιστολαί', letters=True),
    'polycarp-philippians': dict(file='tlg1622/tlg001/tlg1622.tlg001.1st1K-grc1.xml', title='Polycarp to the Philippians', short='Polycarp',
                                 aka=['Epistle of Polycarp'], author='Polycarp of Smyrna', date='about 110–135', year=115, vol=VOL1,
                                 about='A letter from the bishop of Smyrna to the church at Philippi on righteousness, the duties of each order, and Ignatius’s letters.',
                                 greek='Πολυκάρπου πρὸς Φιλιππησίους'),
    'barnabas': dict(file='tlg1216/tlg001/tlg1216.tlg001.opp-grc1.xml', title='Epistle of Barnabas', short='Barnabas',
                     aka=['Barnabas', 'Pseudo-Barnabas'], author=None, date='about 70–135', year=130, vol=VOL1,
                     about='A treatise in letter form that reads the Law as pointing to Christ, ending with the Two Ways.',
                     greek='Βαρνάβα ἐπιστολή', aleph=True),
    'martyrdom-of-polycarp': dict(file='tlg1484/tlg001/tlg1484.tlg001.1st1K-grc1.xml', title='Martyrdom of Polycarp', short='Martyrdom of Polycarp',
                                  aka=['Martyrium Polycarpi'], author=None, date='about 156', year=156, vol=VOL2,
                                  about='The church of Smyrna’s account of the arrest, trial and death of its bishop Polycarp, the oldest Christian martyr story outside the New Testament.',
                                  greek='Μαρτύριον τοῦ ἁγίου Πολυκάρπου'),
}
# Latin that survives only in translation (Polycarp 10-14) was typed on a Greek keyboard: ιν ηις εργο = in his ergo.
LATIN = str.maketrans({'α': 'a', 'β': 'b', 'ξ': 'c', 'δ': 'd', 'ε': 'e', 'φ': 'f', 'γ': 'g', 'η': 'h', 'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm',
                       'ν': 'n', 'ο': 'o', 'π': 'p', 'ρ': 'r', 'σ': 's', 'ς': 's', 'τ': 't', 'υ': 'u', 'ϝ': 'v', 'χ': 'x', 'ψ': 'y', 'ζ': 'z', 'θ': 'q',
                       'Α': 'A', 'Β': 'B', 'Ξ': 'C', 'Δ': 'D', 'Ε': 'E', 'Φ': 'F', 'Γ': 'G', 'Η': 'H', 'Ι': 'I', 'Κ': 'K', 'Λ': 'L', 'Μ': 'M',
                       'Ν': 'N', 'Ο': 'O', 'Π': 'P', 'Ρ': 'R', 'Σ': 'S', 'Τ': 'T', 'Υ': 'U', 'Ω': 'V', 'Χ': 'X', 'Ψ': 'Y', 'Ζ': 'Z'})
SCAN = 'https://archive.org/details/apostolicfathers0001kirs'
# what the reading found in the print that the edition still leaves out
UNKEPT = {'martyrdom-of-polycarp': 'Lake’s footnote to the title, that the title has no special support and that each manuscript gives its own, is not reproduced.'}
SCAN2 = 'https://archive.org/details/apostolicfathers02lakeuoft'   # vol. II, University of Toronto copy: printed page N is image nN+9
# Passages read against the scans of vol. I on 26 December 2026 (lib.sample, seed 1): (page, passage, printed page).
SAMPLES = {
    '1-clement': [('4', 's6', 14), ('34', 's4', 64)],
    '2-clement': [('2', 's2', 130), ('7', 's4', 138)],
    'ignatius': [('ephesians-8', 's1', '180-182'), ('trallians-1', 's2', 212)],
    'polycarp-philippians': [('1', 's2', 282), ('8', 's1', 292)],
    'barnabas': [('2', 's10', '344, first half'), ('7', 's3', 364)],
}
# Works read in full against the printed page: (pages, date). What every reading showed is kept privately, in private/corrections/<work>.json (pipeline/library/private.py).
FULL = {
    'polycarp-philippians': ('pp. 282–300', '27 December 2026'),
    '2-clement': ('pp. 128–162', '27 December 2026'),
    'barnabas': ('pp. 340–408', '27 December 2026'),
    'ignatius': ('pp. 172–276', '27 December 2026'),
    '1-clement': ('pp. 8–120', '27 December 2026'),
    'martyrdom-of-polycarp': ('pp. 312–344', '27 December 2026'),
}
UNREAD = 'The corrections read on the printed page were not applied here (no private corrections folder): this is the transcription as it stands.'
MARGIN = re.compile(r'^(?:\?\s*)?(?:[Cc]f\.\s*)?(?:(?:[IV]+\.?|[1-4])\s*)?[A-Z][A-Za-z]*\.?,?\s*(?:\d|[ivxl]+\b)')
BETA = re.compile(r'\*[a-z]|[a-z][/\\=|]|[aehiouwr][)(][a-z]')   # Beta Code left over; an English bracket, as in “(healings)”, is not


BETA_LETTERS = dict(zip('abgdezhqiklmncoprstufxywv', 'αβγδεζηθικλμνξοπρστυφχψωϝ'))
BETA_MARKS = {')': '\u0313', '(': '\u0314', '/': '\u0301', '\\': '\u0300', '=': '\u0342', '|': '\u0345', '+': '\u0308'}
BETA_WORD = re.compile(r"(?<![\w*(])[a-z]*[aehiouwr][)(/\\=|+]+(?:[a-z]*[aehiouwr][)(/\\=|+]+)*[a-z]*|\*[)(/\\=|+]+(?:[a-z]*[aehiouwr][)(/\\=|+]+)*[a-z]*|\*[a-z]*[aehiouwr][)(/\\=|+]+(?:[a-z]*[aehiouwr][)(/\\=|+]+)*[a-z]*")


def unbeta(word):
    """One word of Beta Code (qeo/s, e)n, *)ihsou=s) in Greek letters."""
    out, cap, held = [], False, []
    for ch in word:
        if ch == '*': cap = True
        elif ch in BETA_MARKS:
            if cap and not out: held.append(BETA_MARKS[ch])       # a capital's marks come before its letter
            elif out: out[-1] += BETA_MARKS[ch]
        else:
            g = BETA_LETTERS.get(ch, ch)
            out.append((g.upper() if cap else g) + ''.join(held)); cap, held = False, []
    if out and out[-1][:1] == 'σ': out[-1] = 'ς' + out[-1][1:]
    return nfc(''.join(out))


def greek_notes(note):
    """Greek typed in Beta Code inside an English note, turned into Greek letters where a word carries a Beta Code mark."""
    return BETA_WORD.sub(lambda m: unbeta(m[0]), note)


def flat(e):
    """The words of an element with notes as calls, its notes apart. Heads inside are left to the caller."""
    out, notes = [esc(e.text or '')], []
    for c in e:
        tag = c.tag.replace(NS, '') if isinstance(c.tag, str) else ''
        if tag == 'note':
            notes.append(' '.join(''.join(c.itertext()).split())); out.append(NOTE)
        elif tag == 'pb': out.append(' ')
        elif tag == 'head': pass
        else:
            t, n = flat(c); out.append(t); notes += n
        out.append(esc(c.tail or ''))
    return ''.join(out), notes


def tidy(t):
    t = nfc(t).replace('\u00a0', ' ').replace(':', '·')
    t = t.replace('\u0313', '’')                      # after NFC a lone breathing only stands after a consonant: elision
    t = re.sub(r'ῤ(?=\s|$)', 'ρ’', t)
    t = re.sub(r'δἰ(?=\s)', 'δι’', t)                 # δι’ typed with a breathing on the iota
    t = re.sub(r'(?<=[^\W\d_])[᾽ʼ](?=[\s,.;·]|$)', '’', t)   # koronis or modifier letter typed for the apostrophe
    t = re.sub(r'\s+', ' ', t).strip()
    return re.sub(r' ' + NOTE, NOTE, t)


def label(n):
    return 'Greeting' if n in ('praef', 'preface') else 'Another ending' if n == 'epilogus_alius' else n


def pid(n):
    return {'praef': '0', 'preface': '0', 'epilogus_alius': 'end'}.get(n, n)


def chapters(path):
    """([(letter n or None, chapter n, [(section n, page, text, notes)])] in order, {letter n: its Greek heading})."""
    body = ET.parse(path).getroot().find(f'.//{NS}body')
    out, page, heads = [], None, {}

    def sections(ch, letter):
        nonlocal page
        rows, loose = [], []
        for c in ch:
            tag = c.tag.replace(NS, '') if isinstance(c.tag, str) else ''
            if tag == 'pb': page = c.get('n')
            elif tag == 'div':
                start = page
                for x in c.iter(f'{NS}pb'): page = x.get('n')
                text, notes = flat(c)
                rows.append((c.get('n'), start, text, notes))
            elif tag in ('p', 'ab'):
                start = page
                for x in c.iter(f'{NS}pb'): page = x.get('n')
                text, notes = flat(c); loose.append((None, start, text, notes))
        out.append((letter, ch.get('n'), loose + rows))

    def walk(e, letter=None):
        nonlocal page
        for c in e:
            tag = c.tag.replace(NS, '') if isinstance(c.tag, str) else ''
            if tag == 'pb': page = c.get('n')
            elif tag == 'div' and c.get('subtype') == 'chapter': sections(c, letter)
            elif tag == 'div' and c.get('subtype') == 'epistle':
                h = next(c.iter(f'{NS}head'), None)
                if h is not None: heads[c.get('n')] = tidy(esc(' '.join(''.join(h.itertext()).split())))
                walk(c, c.get('n'))
            elif tag == 'div': walk(c, letter)
    walk(body)
    return out, heads


def build(wid, w, fix=Fix()):
    rows, heads = chapters(RAW / 'first1k' / Path(w['file']).name)
    pages, toc, groups, beta, odd, latins, used, notes_used = [], [], {}, 0, [], [], set(), set()
    for letter, ch, secs in rows:
        page_id = (LETTERS[letter][0] + '-' if letter else '') + pid(ch)
        blocks, notes, m, n = [], {}, 0, 0
        if not pages or (letter and letter not in groups):
            blocks.append({'k': 'h', 'id': 'title', 't': heads.get(letter) or LETTERS[letter][1] if letter else w['greek']})
        nums = [s for s, *_ in secs if s]
        if nums and nums[0].isdigit() and nums != [str(i) for i in range(int(nums[0]), int(nums[0]) + len(nums))]: odd.append(f'{page_id}: {nums}')
        for i, (s, pg, text, found) in enumerate(secs):
            latin = 'ϝ' in text or '#3' in text
            text = tidy(text)
            if not text.replace(NOTE, '').strip(): continue
            if latin:
                # only words with no accent or breathing: the Greek around them (13.2) keeps its marks
                # and not a word cut short by elision (παρ’): that is Greek
                text = re.sub(r'(?:[\u0370-\u03ff\u1f00-\u1fff]|#3)+', lambda w: w[0] if any(unicodedata.combining(c) for c in unicodedata.normalize('NFD', w[0]))
                              or w.string[w.end():w.end() + 1] == '’' else w[0].replace('#3', 'q').translate(LATIN), text)
                latins.append(f"{page_id}.{s}" + (' (with Greek)' if re.search(r'[\u1f00-\u1fff]', text) else ''))
            calls = []
            added = fix.margins.get((page_id, f's{s}' if s else f'p{i}'), [])
            for note in added + found:
                note = greek_notes(note.replace('#3', 'q'))
                if note in fix.notes: note = fix.notes[note]; notes_used.add(note)
                elif 'aleph' in w: note = re.sub(r'(?<![A-Za-z])N(?![a-z])', 'ℵ', note)   # the transcriber's N for Lake's ℵ
                if MARGIN.match(note) and len(note) < 90: m += 1; key = f'm{m}'
                else: n += 1; key = f'n{n}'
                beta += bool(BETA.search(note))
                notes[key] = esc(note); calls.append(key)
            if latin: text = re.sub(r"[A-Za-zë][A-Za-zë ,.;?!·’-]*[A-Za-zë.?!;]", lambda r: f'<span lang="la">{r[0]}</span>', text)
            it = iter(calls[len(added):])
            text = ''.join(f'<a data-n="{k}"></a>' for k in calls[:len(added)]) + re.sub(NOTE, lambda _: f'<a data-n="{next(it)}"></a>', text)
            text = re.sub(r'(</a>)(?=<span|[^\s<,.;·)\]])', r'\1 ', text)
            bid = f's{s}' if s else f'p{i}'
            for old, new in fix.text.get((page_id, bid), []):
                if old not in text: raise SystemExit(f'{wid} {page_id} {bid}: {old!r} is not in the transcription')
                text = text.replace(old, new); used.add((page_id, bid, old))
            block = {'k': 'p', 'id': bid, 't': text}
            if s: block['n'] = s
            if pg: block['pg'] = pg
            blocks.append(block)
        page = {'id': page_id, 'label': label(ch), 'blocks': blocks}
        if notes: page['notes'] = notes
        pages.append(page)
        node = {'label': 'Greeting' if ch in ('praef', 'preface') else label(ch) if not ch.isdigit() else f'Chapter {ch}', 'short': label(ch), 'page': page_id}
        if letter:
            groups.setdefault(letter, {'label': LETTERS[letter][1], 'short': LETTERS[letter][1].replace('To the ', '').replace('To ', ''), 'kids': []})['kids'].append(node)
        else: toc.append(node)
    if groups: toc = list(groups.values())
    missing = {(p, b, o) for (p, b), xs in fix.text.items() for o, _ in xs} - used
    if missing: raise SystemExit(f'{wid}: corrections not applied: {sorted(missing)}')
    left = set(fix.notes.values()) - notes_used
    if left: raise SystemExit(f'{wid}: note corrections not applied: {sorted(left)}')
    return pages, toc, beta, odd, latins


def main(want):
    for wid, w in WORKS.items():
        if want and wid not in want: continue
        path = f"first1k/{Path(w['file']).name}"
        url = f"https://raw.githubusercontent.com/OpenGreekAndLatin/First1KGreek/{COMMIT}/data/{w['file']}"
        get(url, path)
        sid = f'first1k-{wid}'
        source(sid, f"{w['title']} · First1KGreek transcription", 'Greek text of Lake’s edition, by chapter and section, with his notes and marginal references',
               w['vol'], 'Greek text in the US public domain; transcription and encoding CC BY-SA 4.0',
               f"https://github.com/OpenGreekAndLatin/First1KGreek/blob/{COMMIT}/data/{w['file']}", [(url, path)],
               note='First Thousand Years of Greek project (Perseus, Leipzig); the licence is stated in the file’s header. Not yet read against the printed page.',
               status='checking')
        fix = corrections(wid)
        pages, toc, beta, odd, latins = build(wid, w, fix)
        read_all = wid in FULL and available()
        gaps = [(f'Every page was read against its scan ({FULL[wid][0]}, {FULL[wid][1]}) by one reader; a second reading has not been made.' if read_all else
                 ('Only ' + str(len(SAMPLES[wid])) + ' passages have been read against the printed page' if wid in SAMPLES else 'Not yet read against the printed page')
                 + ': expect slips of accent, breathing, punctuation and the numbers of Scripture references, as in the Didache.'),
                'Marginal references stand where the transcription put them, which is near the line Lake prints them beside.']
        if latins: gaps.append('These sections survive only in Latin. The transcription typed the Latin on a Greek keyboard; it was turned back letter by letter'
                               + (' and then read against the page: ' if read_all else ', which leaves the transcriber’s own slips and has not been read against the page: ') + '; '.join(latins))
        if read_all and wid in UNKEPT: gaps.append(UNKEPT[wid])
        if read_all: gaps.append('Lake’s marginal “?”, which marks a quotation whose source he could not name, is not reproduced where it stands alone.')
        if beta: gaps.append(f'{beta} note still holds Greek typed in Beta Code.' if beta == 1 else f'{beta} notes still hold Greek typed in Beta Code.')
        if not available(): gaps.append(UNREAD)
        if odd: gaps.append('Sections that do not run in order, as transcribed: ' + '; '.join(odd[:6]) + ('…' if len(odd) > 6 else ''))
        work = {
            'id': wid, 'title': w['title'], 'short': w['short'], 'aka': w['aka'], 'author': w['author'], 'date': w['date'], 'year': w['year'],
            'shelf': 'fathers', 'group': 'Apostolic Fathers', 'also': [], 'unit': 'chapter', 'about': w['about'], 'toc': toc,
            'editions': [{
                'id': 'lake-grc', 'lang': 'grc', 'title': w['greek'], 'by': 'Kirsopp Lake', 'name': 'Lake, Greek',
                'year': 1912 if w['vol'] == VOL1 else 1917, 'kind': 'text',
                'licence': 'Greek text, US public domain; First1KGreek transcription and encoding, CC BY-SA 4.0',
                'digital': f"First1KGreek {Path(w['file']).stem} at {COMMIT[:7]}",
                'terms': 'Credit the First Thousand Years of Greek project and Perseus. This file and any changes to it go out under CC BY-SA 4.0.',
                'proof': 'https://github.com/OpenGreekAndLatin/First1KGreek', 'sources': [sid] + (['lake-1912-scan'] if wid in SAMPLES else []) + (['lake-vol2-scan'] if read_all and w['vol'] == VOL2 else []),
                'status': 'held', 'gaps': gaps, 'checks': [],
            }],
        }
        if fix: work['editions'][0]['corrections'] = fix.record()
        save(work, {'lake-grc': pages})
        if wid in SAMPLES and not (Path(__file__).resolve().parents[3] / 'data/library/sources/lake-1912-scan.json').exists():
            source('lake-1912-scan', 'Lake 1912 · page scans', 'Page images of the first printing, read beside the Greek', VOL1,
                   '1912 printing, in the US public domain', SCAN + '/page/308/mode/1up', [],
                   note='Internet Archive item apostolicfathers0001kirs; printed page N is image nN+19 in vol. I. The same item is the printed witness of the English Didache I.1 (data/sources.json, didache-lake-1912-print).',
                   status='checking')
        if read_all and w['vol'] == VOL2:
            source('lake-vol2-scan', 'Lake vol. II · page scans', 'Page images of an early Heinemann printing of vol. II, read beside the Greek',
                   'Kirsopp Lake, The Apostolic Fathers, vol. II (London: Heinemann), University of Toronto copy',
                   'Heinemann printing before 1929 (the Internet Archive dates the item 1912), in the US public domain', SCAN2 + '/page/n321/mode/1up', [],
                   note='Internet Archive item apostolicfathers02lakeuoft, a University of Toronto copy; printed page N is image nN+9. '
                        'The transcription names the 1917 printing; the Martyrdom was read against these pages, which give the same Greek page for page.',
                   status='checking')
        sections = sum(1 for p in pages for b in p['blocks'] if b['k'] == 'p')
        checked(wid, 'lake-grc', 'structure', 'First1KGreek chapters and sections', match=sections, of=sections, unit='sections',
                note=f'{len(pages)} pages; ' + ('sections run in order in every chapter' if not odd else f'{len(odd)} chapters with sections out of order, listed in gaps'))
        if wid in SAMPLES and not available():
            drop(wid, 'lake-grc', 'scan-sample')
        elif wid in SAMPLES:
            fixed = sum(1 for a, b, _ in SAMPLES[wid] if (a, b) in fix.text)
            checked(wid, 'lake-grc', 'scan-sample', 'Lake 1912, vol. I', SCAN, match=len(SAMPLES[wid]) - fixed, of=len(SAMPLES[wid]), unit='passages',
                    note='Read on 26 December 2026 at pp. ' + ', '.join(str(x[2]) for x in SAMPLES[wid]) + (f'; {fixed} held a slip, corrected here' if fixed else '; no difference found'),
                    passages=[f'{a}#{b}' for a, b, _ in SAMPLES[wid]])
        if not read_all:
            drop(wid, 'lake-grc', 'scan-full')
        else:
            words = sum(len(re.sub(r'<[^>]+>', '', b['t']).split()) for p in pages for b in p['blocks'] if b['k'] == 'p')
            n = fix.count()
            checked(wid, 'lake-grc', 'scan-full', f"Lake {'1912' if w['vol'] == VOL1 else 'vol. II'}, {FULL[wid][0]}", SCAN if w['vol'] == VOL1 else SCAN2, words, words, 'words',
                    note=f'Every page read against its scan on {FULL[wid][1]}; {n["text"]} wording and punctuation corrections and {n["notes"]} note corrections, '
                         f'from the private corrections file (sha256 {fix.sha256[:12]}). One reader; see gaps.')


if __name__ == '__main__':
    main(sys.argv[1:])
