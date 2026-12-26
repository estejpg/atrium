#!/usr/bin/env python3
"""Turn the pinned source files in data/raw into the static JSON the reader loads.

Nothing here is typed in by hand: every word of English, Hebrew, Aramaic and Greek, every
gloss, parsing, footnote and heading comes from a file listed in data/sources.json.

  static/data/library.json             books, chapters, verse counts
  static/data/bible/<book>/<ch>.json   one chapter: blocks, tokens, notes, headings
  static/data/text/<book>.json         plain verse text (previews, concordance, later search)
  static/data/xref/<book>.json         cross-references with votes
  static/data/word/<G305>.json         ten Strong's numbers a file: lexicon entry + every use
"""
import collections, difflib, html, json, re, shutil, sys, unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from books import BOOKS, BY_NAME, BY_OSIS, BY_STEP

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / 'data/raw', ROOT / 'static/data'
nfc = lambda s: unicodedata.normalize('NFC', s)
TAG = re.compile(r'<[^>]+>')
BLOCK = {'reg': 'p', 'indent1stline': 'q0', 'indent1stlinered': 'q0', 'indent1': 'q1', 'indentred1': 'q1',
         'indent2': 'q2', 'indentred2': 'q2', 'tab1stline': 'q0', 'tab1stlinered': 'q0', 'tab1': 'q1',
         'list1stline': 'l0', 'list1': 'l1', 'list2': 'l2', 'selah': 'selah', 'pshdg': 'title',
         'inscrip': 'inscription', 'red': 'p', 'subhdg': 'p'}


def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def rows():
    with open(RAW / 'bsb_tables.tsv', encoding='utf-8-sig') as f:
        next(f)
        ref = None
        for line in f:
            r = line.rstrip('\r\n').split('\t')
            r += [''] * (23 - len(r))
            if r[12]:
                name, cv = r[12].rsplit(' ', 1)
                c, v = cv.split(':')
                ref = (BY_NAME[name], int(c), int(v))
            yield ref, r


def tidy(s):
    """No space before closing punctuation, as printed."""
    s = re.sub(r'\s+([,.;:!?”’)])', r'\1', s)
    return re.sub(r'\s*—\s*', '—', re.sub(r'([‘“(])\s+', r'\1', s))


def nestle_points(chapters):
    """The word table gives the Greek without punctuation. Where a word is the same word in the same
    place in Nestle 1904 (CC0), take the comma, stop or question mark that follows it there."""
    bare = lambda x: ''.join(c for c in unicodedata.normalize('NFD', x) if c.isalpha()).lower()
    nestle = collections.defaultdict(list)
    for line in list(open(RAW / 'n1904.csv', encoding='utf-8-sig'))[1:]:
        ref, word = line.split('\t')[:2]
        nestle[ref].append(word)
    n = 0
    for b in BOOKS:
        if not b['n1904']: continue
        for (slug, c), verses in chapters.items():
            if slug != b['slug']: continue
            for v, toks in verses.items():
                ours = sorted((t for t in toks if t['g']), key=lambda t: t['o'])
                theirs = nestle.get(f"{b['n1904']} {c}:{v}", [])
                sm = difflib.SequenceMatcher(None, [bare(t['g']) for t in ours], [bare(w) for w in theirs], autojunk=False)
                for i, j, k in sm.get_matching_blocks():
                    for x in range(k):
                        end = re.search(r'[,.;·:]+$', theirs[j + x])
                        if end and not re.search(r'[,.;·:]$', ours[i + x]['g']):
                            ours[i + x]['g'] += end[0]; n += 1
    return n


def headings(cell, cross):
    """'<p class=|hdg|>The Beginning' + its parallel passages -> [{k, t, x}]"""
    out = []
    for cls, text in re.findall(r'<p class=\|(\w+)\|>([^<]*(?:<(?!p )[^<]*)*)', cell):
        text = html.unescape(TAG.sub('', text)).strip()
        if text:
            out.append({'k': {'hdg': 'h', 'subhdg': 'sub', 'suphdg': 'sup', 'ihdg': 'i', 'acrostic': 'ac', 'pshdg': 'sub'}.get(cls, 'i'), 't': text})
    refs = [parse_ref(html.unescape(t)) for t in re.findall(r'<a [^>]*>([^<]+)</a>', cross)]
    refs = [r for r in refs if r]
    if refs and out:
        out[-1]['x'] = refs
    return out


def parse_ref(label):
    """'Genesis 1:1–2' -> [label, slug, chapter, first verse, last verse] (last may be in the next chapter)"""
    m = re.match(r'^((?:[123] )?[A-Z][A-Za-z ]+?) (\d+)(?::(\d+))?(?:[–-](?:(\d+):)?(\d+))?', label.strip())
    if not m or m[1] not in BY_NAME:
        return None
    a = int(m[3] or 1)
    b = int(m[5]) if m[5] and not m[4] and m[3] else a
    return [label.strip(), BY_NAME[m[1]]['slug'], int(m[2]), a, b]


def footnote(cell):
    """Keep only <i>; everything else in the cell is plain text."""
    t = cell.replace('<i>', '\x01').replace('</i>', '\x02')
    t = html.escape(html.unescape(TAG.sub('', t)), quote=False).strip()
    return t.replace('\x01', '<i>').replace('\x02', '</i>')


def plain(tokens):
    """The verse as the BSB prints it: phrases in English order, supplied-word brackets dropped. And where in it each
    word's English begins, so that a concordance marks that word and not another spelt like it."""
    s, at = '', {}
    for t in tokens:
        piece = tidy(t['pre'] + t['e'] + t['post'])
        if not piece:
            continue
        if s and s[-1] not in '—“‘(' and piece[0] not in '—,.;:!?”’)': s += ' '
        e = tidy(t['e'])
        if e: at[id(t)] = len(s) + piece.find(e, max(0, len(tidy(t['pre'])) - 1))
        s += piece
    text = re.sub(r'\s+', ' ', s).strip()
    if text != s: at = {}  # not seen in this edition; a shifted place would be worse than none
    return text, at


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    chapters = collections.OrderedDict()   # (book, ch) -> {verse -> [token]}
    breaks = {}
    for ref, r in rows():
        b, c, v = ref
        verse = chapters.setdefault((b['slug'], c), collections.OrderedDict()).setdefault(v, [])
        e, orig = TAG.sub('', r[18]).strip(), nfc(r[5].strip())
        note, end = footnote(r[21]), html.unescape(TAG.sub('', r[22])).strip()
        if not (e or orig or r[13] or r[19].strip() or r[20].strip() or note or end or r[15].strip()):
            continue
        lead = re.match(r'^\(\s*(-|vvv)$', e)             # '( -': only the bracket is printed
        e = lead[1] if lead else re.sub(r'^\. \. \. ?(?=\S*[\w)])', '', e)
        e = e if e == '. . .' else tidy(e)
        pre = tidy(html.unescape(TAG.sub('', r[17]))).strip() if 'reftext' not in r[17] else ''
        post = html.unescape(TAG.sub('', r[19])) .strip() + html.unescape(TAG.sub('', r[20])).strip() + ('' if end.startswith('[') and '’' in end else (' ' + end if re.match(r'\[?\w', end) else end))
        pre += '(' if lead else ''
        post = tidy(re.sub(r'[\[\]]', '', post))
        tok = {'e': e, 'pre': pre.replace('[', '').replace(']', ''), 'post': post, 'g': orig, 'tr': nfc(r[7].strip()), 'm': r[8].strip(), 'ml': r[9].strip(),
               's': ('H' + r[10].strip() if r[10].strip() else 'G' + r[11].strip() if r[11].strip() else ''),
               'o': float((r[1] if r[4] == 'Greek' else r[0]) or 0), 'lang': {'Greek': 'grc', 'Hebrew': 'hbo', 'Aramaic': 'arc'}.get(r[4], 'hbo'),
               'note': note, 'h': headings(r[13], r[14]), 'start': 'reftext' in r[17]}
        cls = re.findall(r'<p class=\|(\w+)\|>|<div class=\|(\w+)\|>', r[15])
        if cls:
            tok['brk'] = BLOCK.get([a or d for a, d in cls][-1], 'p')
        verse.append(tok)

    marks = nestle_points(chapters)
    text = collections.defaultdict(dict)
    uses = collections.defaultdict(list)
    library = []
    for b in BOOKS:
        chs = [c for (s, c) in chapters if s == b['slug']]
        counts = []
        for c in chs:
            verses = chapters[(b['slug'], c)]
            counts.append(max(verses))
            parses, blocks, notes, lang = {}, [], [], collections.Counter()
            cur = None
            for v, toks in verses.items():
                shown = []
                order = {id(t): n for n, t in enumerate(sorted((t for t in toks if t['g']), key=lambda t: t['o']))}
                superscript = any(t['start'] for t in toks)
                first = True
                for n, t in enumerate(toks):
                    e = t['e']
                    # '-' = not translated; '. . .' and 'vvv' = carried by a neighbouring phrase; an empty cell = the source does not say
                    state = 3 if t['g'] and not re.sub(r'[\[\]{}\s]', '', e) else 0
                    if e == '-':
                        e, state = '', 1
                    elif re.fullmatch(r'\. \. \.|vvv', e):
                        e, state = '', 2
                    e = e.replace('{}', '').strip()
                    t['e'] = tidy(re.sub(r'\s+', ' ', re.sub(r'[\[\]{}]', '', e)).strip())
                    supplied = re.sub(r'\s+', ' ', e) if '[' in e else ''
                    for h in t['h']:
                        blocks.append(h); cur = None
                    if t.get('brk') or cur is None:
                        cur = {'k': t.get('brk') or ('p' if not blocks or blocks[-1]['k'] in ('h', 'sub', 'sup', 'i', 'ac') else blocks[-1]['k']), 'r': []}
                        blocks.append(cur)
                    starts = t['start'] if superscript else first
                    if starts or not cur['r'] or cur['r'][-1]['v'] != v:
                        run = {'v': v, 't': []}
                        if starts:
                            run['n'] = 1
                        cur['r'].append(run)
                        if starts:
                            first = False
                    if t['g'] or t['e'] or t['pre'] or t['post'] or t['note']:
                        if t['ml']:
                            parses[t['m']] = t['ml']
                        rec = [t['e'], t['pre'], t['post'], t['g'], t['tr'], t['m'], t['s'], order.get(id(t), -1), state]
                        if t['note'] or supplied:
                            rec.append(supplied)
                        if t['note']:
                            notes.append({'v': v, 'h': t['note']})
                            rec.append(len(notes))
                        cur['r'][-1]['t'].append(rec)
                        shown.append(t)
                        if t['g']:
                            lang[t['lang']] += 1
                            if t['s']:
                                uses[t['s']].append((b['i'], c, v, t['g'], t['e'].lower() if state == 0 else '', order[id(t)], t))
                text[b['slug']].setdefault(c, {})[v], begins = plain(shown)
                for t in shown: t['at'] = begins.get(id(t), -1)
            blocks = [k for k in blocks if 'r' not in k or any(run['t'] or run.get('n') for run in k['r'])]
            dump(OUT / 'bible' / b['slug'] / f'{c}.json', {'b': b['slug'], 'c': c, 'n': max(verses), 'lang': [k for k, _ in lang.most_common()], 'blocks': blocks, 'notes': notes, 'p': parses})
        dump(OUT / 'text' / f"{b['slug']}.json", text[b['slug']])
        library.append({'slug': b['slug'], 'name': b['name'], 'short': b['short'], 'group': b['group'], 'ch': len(chs), 'vv': counts})
    dump(OUT / 'library.json', library)
    dump(ROOT / 'src/lib/library.json', library)

    # cross-references: OpenBible.info, kept with their votes, best first
    xref = collections.defaultdict(lambda: collections.defaultdict(list))
    kept = dropped = 0
    with open(RAW / 'cross_references.txt', encoding='utf-8') as f:
        next(f)
        for line in f:
            a, z, votes = line.rstrip('\n').split('\t')[:3]
            votes = int(votes)
            p = a.split('.')
            t = [x.split('.') for x in z.split('-')]
            if votes < 1 or p[0] not in BY_OSIS or t[0][0] not in BY_OSIS:
                dropped += 1; continue
            tb, tc, tv = BY_OSIS[t[0][0]], int(t[0][1]), int(t[0][2])
            last = int(t[1][2]) if len(t) > 1 and t[1][0] == t[0][0] and int(t[1][1]) == tc else tv
            if tv not in text[tb['slug']].get(tc, {}):
                dropped += 1; continue
            xref[BY_OSIS[p[0]]['slug']][f'{int(p[1])}:{int(p[2])}'].append([tb['i'], tc, tv, last, votes]); kept += 1
    for slug, d in xref.items():
        for k in d:
            d[k].sort(key=lambda x: -x[4])
        dump(OUT / 'xref' / f'{slug}.json', d)

    lex = lexicon()
    shards = collections.defaultdict(dict)
    missing = []
    for s, occ in uses.items():
        num = int(re.sub(r'\D', '', s)); key = f'{s[0]}{num:04d}'
        entry = dict(lex.get(key) or {})
        if not entry:
            missing.append(s)
        forms, rend = [], collections.Counter(o[4] for o in occ if o[4])
        fi = {}
        top = [w for w, _ in rend.most_common()]
        ri = {w: n for n, w in enumerate(top)}
        occ.sort(key=lambda o: (o[0], o[1], o[2], o[5]))
        flat = []
        for bi, c, v, g, e, o, t in occ:
            g = re.sub(r'[׃׀.,;·:]+$', '', re.sub(r'(?<=[׃\s])\s*[פס]$', '', g).strip())
            if g not in fi:
                fi[g] = len(forms); forms.append(g)
            flat.append([bi, c, v, o, fi[g], ri.get(e, -1), t['at'] if e else -1])
        entry.update(s=s, n=len(occ), f=forms, r=[[w, rend[w]] for w in top], u=flat)
        shards[f'{s[0]}{num // 10}'][s] = entry
    for k, d in shards.items():
        dump(OUT / 'word' / f'{k}.json', d)
    print(f'greek punctuation marks {marks}  chapters {len(chapters)}  verses {sum(len(v) for v in chapters.values())}  words {sum(len(u) for u in uses.values())}  strongs {len(uses)} (no lexicon entry: {len(missing)} {missing[:12]})  xrefs {kept} kept {dropped} dropped')


POS = {'N': 'Noun', 'V': 'Verb', 'A': 'Adjective', 'ADJ': 'Adjective', 'ADV': 'Adverb', 'Adv': 'Adverb', 'PREP': 'Preposition', 'Prep': 'Preposition', 'CONJ': 'Conjunction', 'Conj': 'Conjunction',
       'PRT': 'Particle', 'Part': 'Particle', 'INJ': 'Interjection', 'Intj': 'Interjection', 'ART': 'Article', 'T': 'Article', 'P': 'Pronoun', 'R': 'Relative pronoun', 'D': 'Demonstrative pronoun', 'Neg': 'Negative', 'Pron': 'Pronoun', 'HEB': 'Hebrew word', 'ARAM': 'Aramaic word'}
GEN = {'M': 'masculine', 'F': 'feminine', 'N': 'neuter', 'C': 'common', 'B': 'common', 'P': 'plural'}


def lexicon():
    """STEPBible's brief lexicons, CC BY 4.0, with Strong's own meanings for the Hebrew. The plain Strong's number takes its first (base) entry."""
    out = {}
    for name in ('tbesg.txt', 'tbesh.txt'):
        for line in open(RAW / name, encoding='utf-8-sig'):
            if not re.match(r'^[GH]\d{4}', line):
                continue
            p = line.rstrip('\n').split('\t')
            if len(p) < 7:
                continue
            key = p[0][:5]
            if key in out:
                continue
            code = p[5].split(':')[-1]
            bits = code.split('-')
            pos = POS.get(bits[0], bits[0])
            gen = GEN.get(bits[1], '') if len(bits) > 1 and bits[0] == 'N' else ''
            proper = len(bits) > 2 and bits[2] in ('P', 'L', 'T', 'PG', 'LG')
            if name == 'tbesh.txt':
                # The meanings in this file rest on Online Bible's abridged BDB, which asks for permission
                # first; only Tyndale's own columns (form, transliteration, gloss) are used. Meanings: Strong, 1890.
                p[7:] = []
            out[key] = {'l': nfc(p[3].strip()), 't': nfc(p[4].strip()), 'pos': ', '.join(x for x in (('Proper noun' if proper else pos), gen) if x), 'gloss': p[6].strip(), 'def': definition(p[7] if len(p) > 7 else '')}
    N, H = '{http://openscriptures.github.com/morphhb/namespace}', ''
    for e in ET.parse(RAW / 'HebrewStrong.xml').getroot().iter(N + 'entry'):
        key = f"H{int(e.get('id')[1:]):04d}"
        if key not in out: continue
        for w in e.iter(N + 'w'):
            if w.get('src'): w.text = w.get('src')
        said = lambda tag: re.sub(r'\s+', ' ', ''.join(e.find(N + tag).itertext())).strip(' ;.') if e.find(N + tag) is not None else ''
        src, mean, use = said('source'), said('meaning'), said('usage')
        out[key]['def'] = [x for x in (mean and mean[0].upper() + mean[1:] + '.', src and 'Derivation: ' + src + '.', use and 'In the King James Version: ' + use + '.') if x]
    return out


def definition(raw):
    """The entry as lines of text; each scripture reference stays linkable as [[slug|ch|v|label]]."""
    def ref(m):
        q = re.match(r'(\w{3})\.(\d+)\.(\d+)', m[1])
        label = TAG.sub('', m[2])
        return f"[[{BY_STEP[q[1]]['slug']}|{q[2]}|{q[3]}|{label}]]" if q and q[1] in BY_STEP else label
    t = re.sub(r"<ref='([^']*)'>((?:(?!</ref>|<ref=).)*)</ref>", ref, raw)
    t = re.sub(r'(?i)<br ?/?>', '\n', t)
    t = html.unescape(TAG.sub('', t)).replace('__', '')
    lines = [re.sub(r'\s+', ' ', x).strip(' :') if n == 0 else re.sub(r'\s+', ' ', x).strip() for n, x in enumerate(t.split('\n'))]
    return [x for x in lines if x]


if __name__ == '__main__':
    main()
