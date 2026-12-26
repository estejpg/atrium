#!/usr/bin/env python3
"""What other people's data says about every Hebrew, Aramaic and Greek word Atrium shows.

The reader's words, parsing and Strong's numbers come from one source, the Berean translation tables. This step sets
each word beside work done separately and writes down what it finds. It never changes the reader's own data: where
the sources disagree, both answers are kept and the reader is shown both.

  Open Scriptures Hebrew Bible   prefixes, root and endings; parsing; Strong's number; written and read forms
  Nestle 1904 morphology         parsing; Strong's number
  STEPBible TAGNT and TAHOT      which meaning or person a shared Strong's number stands for; which printed Greek
                                 editions have the word. Not its parsing: TAHOT's comes from the ETCBC database, whose
                                 licence is non-commercial, and TAGNT's from MorphGNT, whose licence is share-alike.
  Clear Bible alignments         which English words of the BSB render the word, linked by hand

  static/data/evidence/<book>/<ch>.json   one line a word, in the order of the original
  static/data/parsing.json                every parsing code the reader uses, in words
  static/data/word/*.json                 gains the meanings, the parsing of every use, and Brown-Driver-Briggs
"""
import collections, csv, difflib, json, multiprocessing, re, sys, unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from books import BOOKS, BY_OSIS, BY_STEP
from build import OUT, RAW, dump, nfc
from parsing import compare, greek_berean, hebrew_berean, oshm, robinson, say_oshm, say_robinson

ROOT = Path(__file__).resolve().parent.parent
EDITIONS = ['NA28', 'NA27', 'Tyn', 'SBL', 'WH', 'Treg', 'TR', 'Byz']
FIELDS = ['sense', 'pieces', 'numbers', 'parsing', 'editions', 'english', 'written']
NS = '{http://www.bibletechnologies.net/2003/OSIS/namespace}'
load = lambda p: json.loads(p.read_text(encoding='utf-8'))
greek = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s) if c.isalpha()).lower().replace('ς', 'σ')
hebrew = lambda s: ''.join(c for c in s if 'א' <= c <= 'ת')
unmarked = lambda g: re.sub(r'(?<=[׃\s])\s*[פס]$', '', g)       # the paragraph letters some verses end with
words_in = lambda s: [w.lower() for w in re.findall(r"[A-Za-z0-9’]+", s.replace("'", '’')) if w.strip('’')]


def matched(a, z):
    """Pairs of places that hold the same word in the same order."""
    for i, j, k in difflib.SequenceMatcher(None, a, z, autojunk=False).get_matching_blocks():
        for x in range(k): yield i + x, j + x


# ---------------------------------------------------------------- the sources
def step():
    """verse -> its words; and the Hebrew verse number of every English one. Psalm titles, verse 0 there, are in verse 1 here."""
    words, hebrew_ref = collections.defaultdict(list), collections.defaultdict(list)
    for name in ('tagnt1', 'tagnt2', 'tahot1', 'tahot2', 'tahot3', 'tahot4'):
        for line in open(RAW / f'{name}.txt', encoding='utf-8-sig'):
            m = re.match(r'^(\w{3})\.(\d+)\.(\d+)(?:\((\d+)\.(\d+)\))?[^#\t]*#\d+=(\S+)\t', line)
            if not m: continue
            c, v = int(m[2]), max(1, int(m[3]))
            key = (BY_STEP[m[1]]['slug'], c, v)
            r = line.rstrip('\n').split('\t')
            if name.startswith('tagnt'):
                tags = re.findall(r'(G\d{4})([A-Z]?)=', r[3])
                also = set(re.findall(r'G\d{4}', r[14] if len(r) > 14 else ''))
                words[key].append({'k': greek(r[1].split('(')[0]), 'n': [n + x for n, x in tags], 'also': also, 'eds': [re.sub(r'[»«]\d+', '', e).strip() for e in r[5].split('+')]})
            else:
                root = re.findall(r'\{(H\d{4}[A-Z]?)', r[4])
                words[key].append({'k': hebrew(r[1].split('\\')[0]), 'n': root, 'also': set(re.findall(r'H\d{4}', r[9] if len(r) > 9 else ''))})
                ref = (int(m[4]), int(m[5])) if m[4] else (c, int(m[3]))
                if ref not in hebrew_ref[key]: hebrew_ref[key].append(ref)
    return words, hebrew_ref


def open_scriptures():
    """(book, Hebrew chapter, verse) -> words. A word written one way and read another keeps both."""
    out = {}
    for b in BOOKS:
        if b['n1904']: continue
        for verse in ET.parse(RAW / 'oshb' / f"{b['osis']}.xml").getroot().iter(NS + 'verse'):
            _, c, v = verse.get('osisID').split('.')
            ws = []
            for e in verse:
                if e.tag == NS + 'w':
                    ws.append({'t': nfc(''.join(e.itertext())), 'l': e.get('lemma'), 'm': e.get('morph') or '', 'kq': e.get('type') == 'x-ketiv'})
                elif e.tag == NS + 'note' and e.get('type') == 'variant' and ws:
                    read = [w for r in e.iter(NS + 'rdg') if r.get('type') == 'x-qere' for w in r.iter(NS + 'w')]
                    if read: ws[-1]['read'] = [{'t': nfc(''.join(w.itertext())), 'l': w.get('lemma'), 'm': w.get('morph') or ''} for w in read]
            out[(b['slug'], int(c), int(v))] = ws
    return out


def nestle():
    out = collections.defaultdict(list)
    names = {b['n1904']: b['slug'] for b in BOOKS if b['n1904']}
    with open(RAW / 'n1904.csv', encoding='utf-8-sig') as f:
        for r in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            m = re.match(r'^(.+) (\d+):(\d+)$', r['BCV'])
            out[(names[m[1]], int(m[2]), int(m[3]))].append({'k': greek(r['text']), 'm': r['func_morph'].strip(), 'n': [f'G{int(x):04d}' for x in re.findall(r'\d+', r['strongs'].split('&')[0])[:1]]})
    return out


def clear():
    """The BSB's words as Clear counts them, the original words they stand on, and the links between."""
    verse = lambda i: (int(i[:2]), int(i[2:5]), int(i[5:8]))
    def table(name, cut=0):
        out = collections.defaultdict(list)
        with open(RAW / 'clear' / name, encoding='utf-8') as f:
            next(f)
            for line in f:
                p = line.rstrip('\n').split('\t')
                out[verse(p[0][cut:])].append((p[0], p[2]))
        return out
    english = {**table('ot_BSB.tsv'), **table('nt_BSB.tsv')}
    source = {**table('WLCM.tsv', 1), **table('SBLGNT.tsv', 1)}
    links = collections.defaultdict(list)
    for name in ('WLCM-BSB-manual.json', 'SBLGNT-BSB-manual.json'):
        for r in load(RAW / 'clear' / name)['records']:
            for s in r['source']: links[s] += r['target']
    return english, source, links


# ---------------------------------------------------------------- one verse
def linked(tokens, words, english, source, links, key, count):
    """word order -> [the English words tied to it, where they sit among the verse's tokens], for words the reader's table
    gives no English of their own. Every other word of the verse is the test: a verse whose English is not Atrium's, or where
    a single link disagrees with the table, is left out whole, because a shifted link looks just like a real one."""
    owner, mine = [], []
    for n, t in enumerate(tokens):
        for w in words_in(t[1] + ' ' + t[0] + ' ' + t[2]): mine.append(w); owner.append(n)
    seq, at = [], {}
    for i, text in english.get(key, []):
        for w in re.findall(r"[A-Za-z0-9’']+", text):
            if w.strip("’'"): at.setdefault(i, []).append(len(seq)); seq.append(w)
    count['verses'] += 1
    if [re.sub("[’']", '', w).lower() for w in seq] != [w.replace('’', '') for w in mine]: count['verses with other English'] += 1; return {}
    greek_nt = key[0] > 39
    groups = collections.OrderedDict()
    for i, text in source.get(key, []): groups.setdefault(i if greek_nt else i[:-1], []).append((i, text))
    theirs = list(groups.values())
    bare = greek if greek_nt else hebrew
    out, clash, compared = {}, 0, 0
    for i, j in matched([bare(unmarked(t[3])) for t in words], [bare(''.join(x[1] for x in g)) for g in theirs]):
        t = words[i]
        pos = sorted({p for s, _ in theirs[j] for e in links.get(s, []) for p in at.get(e, [])})
        if not pos: continue
        own = tokens.index(t)
        if t[8] == 0 and t[0]:
            compared += 1
            if not any(owner[p] == own for p in pos): clash += 1
        out[i] = (pos, own)
    count['rendered words compared'] += compared
    count['rendered words tied to the same English'] += compared - clash
    if clash: count['verses with a link that disagrees'] += 1; return {}
    keep = {}
    for i, (pos, own) in out.items():
        t = words[i]
        if t[8] == 0 and t[0]: continue         # the reader's own table says so already
        count[('carried words' if t[8] == 2 else 'untranslated words' if t[8] == 1 else 'words left blank') + ' given their English'] += 1
        text, last = '', None
        for p in pos:
            joined = last is not None and p == last + 1 and f'{seq[last]}-{seq[p]}'.lower() in tokens[owner[p]][0].lower()  # twenty-seventh
            text += ('' if last is None else '-' if joined else ' ' if p == last + 1 else ' … ') + seq[p]; last = p
        keep[i] = [text, sorted({owner[p] for p in pos})]
    return keep


def tokens_of(ch):
    vs = collections.OrderedDict()
    for k in ch['blocks']:
        for run in k.get('r', []): vs.setdefault(run['v'], []).extend(run['t'])
    return vs


def plain_number(s): return f'{s[0]}{int(re.sub(chr(92) + "D", "", s)):04d}' if s else ''


def one_book(b):
    """Runs in its own process; SOURCES was read once, before the processes were made."""
    tagged, hebrew_ref, wlc, n1904, english, source, links = SOURCES
    count, sense_of, codes_of, letter_of, says = collections.Counter(), {}, {}, {}, {}
    nt = bool(b['n1904'])
    for path in sorted((OUT / 'bible' / b['slug']).glob('*.json'), key=lambda p: int(p.stem)):
        ch = load(path); c = ch['c']; said, lines = {}, {}; says.update(ch['p'])
        for v, tokens in tokens_of(ch).items():
            words = sorted((t for t in tokens if t[3]), key=lambda t: t[7])
            if not words: continue
            rows = [[0] * len(FIELDS) for _ in words]
            bare = [(greek if nt else hebrew)(unmarked(t[3])) for t in words]
            notes = [collections.OrderedDict() for _ in words]
            key = (b['slug'], c, v)
            side = 'greek ' if nt else 'hebrew '
            count[side + 'words'] += len(words)
            for i, t in enumerate(words): codes_of[(*key, t[7])] = t[5]

            # STEPBible: the meaning, and the editions
            for i, j in matched(bare, [w['k'] for w in tagged.get(key, [])]):
                w, own = tagged[key][j], plain_number(words[i][6])
                count[side + 'words found in STEPBible'] += 1
                same = [n for n in w['n'] if n[:5] == own]
                if same: rows[i][0] = same[0]; sense_of[(*key, words[i][7])] = same[0]; count[side + 'numbers STEPBible shares'] += 1
                elif own and own in w['also']: count[side + 'numbers STEPBible shares'] += 1
                elif own and w['n']: notes[i]['step'] = '+'.join(w['n'])
                if nt: rows[i][4] = sum(1 << n for n, e in enumerate(EDITIONS) if e in w['eds'])

            if nt:
                for i, j in matched(bare, [w['k'] for w in n1904.get(key, [])]):
                    w, t = n1904[key][j], words[i]
                    count['greek words found in Nestle 1904'] += 1
                    level, _ = compare(greek_berean(t[5]), robinson(w['m']))
                    rows[i][3] = 1 if level == 1 else [level, w['m']]
                    if level > 1: said[w['m']] = say_robinson(w['m'])
                    count[f'greek parsing {level}'] += 1
                    if w['n'] and t[6]:
                        if w['n'][0] == plain_number(t[6]): count['greek numbers Nestle 1904 shares'] += 1
                        else: notes[i]['n1904'] = w['n'][0]
            else:
                theirs = [w for r in hebrew_ref.get(key, [(c, v)]) for w in wlc.get((b['slug'], *r), [])]
                flat = []           # each place once: as written, or as read where that is what Atrium prints
                for w in theirs:
                    if w.get('read') and hebrew(w['t']) not in bare and any(hebrew(r['t']) in bare for r in w['read']): flat += [{**r, 'pair': (w['t'], ' '.join(x['t'] for x in w['read']))} for r in w['read']]
                    else: flat.append({**w, 'pair': (w['t'], ' '.join(x['t'] for x in w['read'])) if w.get('read') else None})
                for i, j in matched(bare, [hebrew(w['t']) for w in flat]):
                    w, t = flat[j], words[i]
                    count['hebrew words found in Open Scriptures'] += 1
                    if '/' in w['t'] or '/' in w['m']: rows[i][1] = [w['t'], w['l'], w['m']]; said[w['m']] = say_oshm(w['m']) if w['m'] else ''
                    if w['m'] and t[5]:
                        level, _ = compare(hebrew_berean(t[5]), oshm(w['m']))
                        rows[i][3] = 1 if level == 1 else [level, w['m']]
                        if level > 1: said[w['m']] = say_oshm(w['m'])
                        count[f'hebrew parsing {level}'] += 1
                    root = re.match(r'^(\d+)(?: ([a-z]))?', w['l'].split('/')[-1])
                    if root and t[6]:
                        n = f'H{int(root[1]):04d}'
                        if n == plain_number(t[6]):
                            count['hebrew numbers Open Scriptures shares'] += 1
                            letter_of[(*key, t[7])] = root[2] or ''
                        else: notes[i]['oshb'] = n + (root[2] or '')
                    if not t[6]: count['hebrew words without a number, taken apart'] += bool(rows[i][1])
                    if w['pair']: rows[i][6] = [w['pair'][0].replace('/', ''), w['pair'][1].replace('/', '')]; count['written one way and read another'] += 1

            for i, n in enumerate(notes):
                if n: rows[i][2] = dict(n); count[side + 'words numbered differently somewhere'] += 1
            for i, e in linked(tokens, words, english, source, links, (b['i'] + 1, c, v), count).items(): rows[i][5] = e
            for r in rows:
                while r and r[-1] == 0: r.pop()
            lines[v] = rows
        dump(OUT / 'evidence' / b['slug'] / f'{c}.json', {'book': b['slug'], 'chapter': c, 'fields': FIELDS, **({'editions': EDITIONS} if nt else {}), 'parsing': said, 'words': lines})
    return count, sense_of, codes_of, letter_of, says


SOURCES = ()


def main():
    global SOURCES
    SOURCES = (*step(), open_scriptures(), nestle(), *clear())
    count, sense_of, codes_of, letter_of, says = collections.Counter(), {}, {}, {}, {}
    with multiprocessing.get_context('fork').Pool(4) as pool:
        for c, s, p, l, y in pool.imap_unordered(one_book, sorted(BOOKS, key=lambda b: -(OUT / 'text' / f"{b['slug']}.json").stat().st_size)):
            count.update(c); sense_of.update(s); codes_of.update(p); letter_of.update(l); says.update(y)
    dump(OUT / 'parsing.json', dict(sorted(says.items())))
    lexicon(sense_of, codes_of, letter_of, count)
    (ROOT / 'docs/evidence.json').write_text(json.dumps(dict(sorted(count.items())), ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    for k, n in sorted(count.items()): print(f'{n:>8}  {k}')


# ---------------------------------------------------------------- the lexicon
def meanings():
    """Every numbered entry of STEPBible's brief lexicons: G2264G, H1121L. Form, transliteration, part of speech and gloss only."""
    from build import GEN, POS
    out = {}
    for name in ('tbesg.txt', 'tbesh.txt'):
        for line in open(RAW / name, encoding='utf-8-sig'):
            p = line.rstrip('\n').split('\t')
            m = re.match(r'^([GH]\d{4}[A-Z]?) ', (p[1] if len(p) > 1 else '') + ' ')
            if not m or len(p) < 7 or m[1] in out: continue
            bits = p[5].split(':')[-1].split('-')
            proper = p[5].startswith('N:')
            out[m[1]] = [nfc(p[3].strip()), nfc(p[4].strip()), ', '.join(x for x in ('Proper noun' if proper else POS.get(bits[0], bits[0]), GEN.get(bits[1], '') if len(bits) > 1 and bits[0] == 'N' else '') if x), re.sub(r'^: ', '', p[6].strip())]
    return out


def brown_driver_briggs():
    """Strong's number, with Open Scriptures' letter where it has one -> the outline of the entry, as lines."""
    H = '{http://openscriptures.github.com/morphhb/namespace}'
    index = {e.get('id'): x.get('bdb') for e in ET.parse(RAW / 'LexicalIndex.xml').getroot().iter(H + 'entry') for x in e.findall(H + 'xref')}
    entries = {e.get('id'): e for e in ET.parse(RAW / 'BrownDriverBriggs.xml').getroot().iter(H + 'entry')}
    def text(e, skip=('sense', 'status')):
        s = e.text or ''
        for x in e:
            tag = x.tag.replace(H, '')
            if tag not in skip:
                inner = text(x)
                m = re.match(r'^(\w+)\.(\d+)\.(\d+)', x.get('r') or '') if tag == 'ref' else None
                s += f"[[{BY_OSIS[m[1]]['slug']}|{m[2]}|{m[3]}|{inner.strip()}]]" if m and m[1] in BY_OSIS else inner
            s += x.tail or ''
        return s
    neat = lambda s: re.sub(r'\s+([,.;:)])', r'\1', re.sub(r'\s+', ' ', s)).strip()
    def lines(e, depth=0):
        out = []
        for x in e.findall(H + 'sense'):
            said = neat(text(x))
            out.append([depth, x.get('n') or '', said]); out += lines(x, depth + 1)
        return out
    out = {}
    for w in ET.parse(RAW / 'AugIndex.xml').getroot().iter(H + 'w'):
        e = entries.get(index.get(w.text))
        if e is None: continue
        state = e.find(H + 'status')
        if state is not None and state.text == 'ref': continue          # only points to another entry
        body = [[0, '', neat(text(e))]] + lines(e, 1)
        out[w.get('aug')] = [x for x in body if x[2] or x[1]]
    return out


def lexicon(sense_of, codes_of, letter_of, count):
    known, bdb = meanings(), brown_driver_briggs()
    order = {b['i']: b['slug'] for b in BOOKS}
    for path in sorted((OUT / 'word').glob('*.json')):
        shard = load(path)
        for s, w in shard.items():
            tally, letters, codes = collections.Counter(), collections.Counter(), collections.Counter()
            at = [(order[u[0]], u[1], u[2], u[3]) for u in w['u']]
            for k in at: tally[sense_of.get(k, '')] += 1; codes[codes_of[k]] += 1; letters[letter_of.get(k, '')] += 1
            listed = [x for x, _ in tally.most_common() if x and x in known]
            parses = [x for x, _ in codes.most_common()]
            w['p'] = parses
            # a number that stands for one thing needs no list of meanings
            many = len(listed) > 1
            if many:
                count['numbers that stand for more than one meaning or person'] += 1
                w['x'] = [[x, *known[x], tally[x]] for x in listed]
            w['u'] = [[*u[:6], codes_index, sense, u[-1]] for u, codes_index, sense in zip(w['u'], (parses.index(codes_of[k]) for k in at), (listed.index(sense_of[k]) if many and sense_of.get(k) in listed else -1 for k in at))]
            if s[0] == 'H':
                n = str(int(s[1:]))
                found = [(a, bdb[n + a]) for a, _ in letters.most_common() if n + a in bdb] or [(a, bdb[n + a]) for a in ('', 'a') if n + a in bdb][:1]
                if found: w['bdb'] = [[a, body] for a, body in found]; count['hebrew entries with Brown-Driver-Briggs'] += 1
        dump(path, shard)


if __name__ == '__main__':
    main()
