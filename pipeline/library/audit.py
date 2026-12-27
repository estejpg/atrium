#!/usr/bin/env python3
"""Looks for signs of error in data/library. Independent: shares no code with the importers. No network, changes nothing.

    python3 -I pipeline/library/audit.py [work-id …] [--min 40] [--each 8] [--json out.json]
    python3 -I pipeline/library/audit.py --links [folder …]      links the terms of a host forbid, in the app as built

Each finding has a weight from 0 to 100: how likely that sign is to mean a real error. It is a judgement, not a measurement.
A finding is a place to look, not a verdict, and a clean run does not show that a text is right.
"""
import argparse, collections, hashlib, html, json, re, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'data/library'
Finding = collections.namedtuple('Finding', 'weight sign at text')

# Words that tell languages apart; a block is judged only when it has enough of them.
TELL = {
    'en': 'the of and to in that is it be which for not with as his by are this shall he they from or but have unto was who all'.split(),
    'la': 'et in est non ad ut quod qui cum per sed ex quae si enim autem esse sunt de aut ab eius hoc etiam nec vel secundum ergo quia'.split(),
    'de': 'der die und das in zu den nicht ist von mit dass daß es sich ein auch wir dem des sie als so werden durch'.split(),
    'fr': 'le la les de des et que qui en est un une du il ne pas dans pour par nous ce sont au'.split(),
    'nl': 'de het een en van in dat is niet zijn die wij te hij met voor op door ons zij'.split(),
}
MISREAD = {'en': set('tbe tlie tiie thc tho tne aud wbich wliich whieh wbo liis ofthe tothe inthe andthe bave liave tbat tliat thnt tbis tliis tbey tliey witb witli frora irom shau wiu aU cburch chnrch cliurch cbrist clirist faitb faitli ot iu jesns gbost gliost notbing'.split()),
           'la': set('quse quee bsec hsec hsc prse prre cnm sicnt autern antem snnt ctiam ctiarn enirn cx cst dc quarn secundnm'.split())}
DOUBTFUL = {'en': set('modem arid tile comer clone'.split())}
REPEATS = {'en': set('that had amen holy verily woe yea nay lord no very her him eloi eli rabbi hosanna ye you more many comfort'.split()),
           'la': set('amen sanctus non se eum quid iam magis domine esse qui ex ita'.split()),
           'grc': set('αμην κυριε μωυση οσον'.split())}   # accents dropped, as bare() leaves them
HOST = re.compile(r'gutenberg|ccel\b|ethereal library|archive\.org|google|digiti[sz]ed by|wikisource|wikimedia|tertullian\.org|new advent|kevin knight|corpus thomisticum|https?:|www\.|\bhtml?\b|'
                  r'\be-?text\b|proofread|transcriber|all rights reserved|©|\bcopyright\b|click here|page \d+ of \d+|\[edit\]|back to top|\b(?:19[3-9]\d|20\d\d) (?:edition|printing)', re.I)
ORDINAL = re.compile(r'^\d+(?:st|d|nd|rd|th|mo|vo|to|a|o|b|c|r|v|ff?|s|m|q|n|p|cm|sqq?|er?|es|do|no|um|am|ae|is?)$', re.I)
SIGLA = re.compile(r'^(?:ℵ[ᶜ]?[A-Z]+|[ℵΣABCGLSgl]{2,4})$')   # an editor's manuscript sigla run together: ℵC, ℵᶜG, AΣ, gA
WORD = re.compile(r"[^\W_]+(?:['’\-][^\W_]+)*")
ALIKE = [set(g) for g in ('ceo', 'nur', 'hbk', 'iltfj', 'mnw', 'sa', 'fs', 'vy', 'gqy')]

strip = lambda t: html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'<a data-n="[^"]*"></a>', '', t or '').replace('<br>', ' ')))
bare = lambda w: ''.join(c for c in unicodedata.normalize('NFD', w.lower()) if not unicodedata.combining(c))
say = lambda s, i, j, r=38: ('…' if i > r else '') + s[max(0, i - r):i] + '[' + s[i:j] + ']' + s[j:j + r] + ('…' if j + r < len(s) else '')
read = lambda p: json.loads(p.read_text(encoding='utf-8'))


def script(c):
    if not c.isalpha() or unicodedata.category(c) == 'Lm': return None      # a Greek numeral's mark is not a letter
    n = unicodedata.name(c, '')
    return next((s for s in ('LATIN', 'GREEK', 'CYRILLIC', 'HEBREW', 'SYRIAC') if n.startswith(s)), 'OTHER')


def language(words):
    if len(words) < 14: return None
    c = collections.Counter(words)
    score = {l: sum(c[w] for w in tell) / len(words) for l, tell in TELL.items()}
    best = sorted(score, key=score.get, reverse=True)
    return best[0] if score[best[0]] >= .16 and score[best[0]] > 1.6 * score[best[1]] else None


def shingles(words, n=7):
    return {hashlib.blake2b(' '.join(words[i:i + n]).encode(), digest_size=8).digest() for i in range(len(words) - n + 1)}


_words = None
def dictionary():
    """The system's English word list, where there is one, with simple endings. It only spares true words."""
    global _words
    if _words is None:
        p = Path('/usr/share/dict/words')
        base = {w.strip().lower() for w in p.read_text(encoding='utf-8').splitlines()} if p.exists() else set()
        _words = base | {w + s for w in base for s in ('s', 'es', 'd', 'ed', 'ing', 'th', 'eth', 'st', 'est', 'ly', 'er')} | {w[:-1] + s for w in base if w[-1:] == 'e' for s in ('ing', 'eth', 'est')} \
            | {w[:-1] + s for w in base if w[-1:] == 'y' for s in ('ies', 'ied', 'ieth')}
    return _words


# --- one block ------------------------------------------------------------------------------------
def in_block(lang, b, s, at, seen, out, sections=False):
    add = lambda weight, sign, i, j: out.append(Finding(weight, sign, at, say(s, i, j)))
    for m in HOST.finditer(s): add(90, 'words of a host or a late editor', *m.span())
    for m in WORD.finditer(s):
        w, low = m[0], m[0].lower()
        if len({script(c) for c in w} - {None}) > 1 and not SIGLA.match(w): add(92, 'two scripts in one word', *m.span())
        if re.search(r'\d', w) and re.search(r'[^\W\d_]', w) and not ORDINAL.match(w) and not re.match(r'^\d+[\-–]\w+$|^[A-Za-z]{1,2}\d+$', w): add(78, 'a digit inside a word', *m.span())
        if low in MISREAD.get(lang, ()): add(72, 'a common misreading', *m.span())
        elif low in DOUBTFUL.get(lang, ()): add(25, 'a word often misread', *m.span())
        if re.search(r'[a-zà-ÿ][A-Z]', w) and not SIGLA.match(w) and not re.match(r"^(?:Mac|Mc|De|Di|La|Le|Van|Fitz|O['’])[A-Z]", w): add(66, 'a capital inside a word', *m.span())
        if re.match(r'^[A-Z]{2}[a-z]{2,}', w): add(45, 'two capitals, then small letters', *m.span())
    for m in re.finditer(r'\b([^\W\d_]{2,})[ ]+\1\b', s, re.I):
        if bare(m[1]) not in REPEATS.get(lang, ()): add(68, 'a word twice', *m.span())
    for m in re.finditer(r'[^\W\d_]{2,}- [a-zà-ÿ]{2,}', s):
        if not re.match(r'\w+- (?:and|or|und|oder|et|en|of)\b', m[0]): add(74, 'a hyphen left at a line end', *m.span())
    for m in re.finditer(r'[|\\~^_{}<>#]|(?<!\* )(?<![*ℵ])\*(?! ?\*)|\ufffd|[\u0080-\u009f\ue000-\uf8ff]|&\w+;', s): add(80, 'a stray sign', *m.span())
    for m in re.finditer(r'(?<=[^\W\d_])[,;:](?=[^\W\d_])|(?<!\.)\s[,;:.!?](?!\.)(?! \.)(?=\s|$)|,,|;;|(?<!\.)\.\.(?!\.)|[,;:]\.|\.,(?=\s[A-Z])', s):
        if lang != 'fr' or m[0][:1] != ' ': add(46, 'odd punctuation', *m.span())
    for m in re.finditer(r'(?<=[a-z,;] )(?:[A-Z][A-Z .,’\']{9,}\d{1,4}|\d{1,4} [A-Z][A-Z .,’\']{9,})(?= [a-z])', s): add(88, 'a running head in the text', *m.span())
    for m in re.finditer(r'(?<=[a-z] )\d{1,4}(?= [a-z]{2,} [a-z])', s):
        if not re.search(r'(?:chapters?|verses?|p|pp|n|nos?|lib|cap|vol|ch|ver|canons?|about|of|than|the|in|and|or|some|for|to|by|is|only|with|after|from|over|q|a|qu|art|ep|ps|psalm|hom)\.? $', s[:m.start()].lower()):
            add(34, 'a number in mid-sentence', *m.span())
    for a, z, sign, weight in (('(', ')', 'a bracket not closed', 55), ('[', ']', 'a bracket not closed', 60), ('“', '”', 'a quotation not closed', 30)):
        if s.count(a) != s.count(z) and b['k'] != 'h':
            if a == '“' and s.count(a) > s.count(z): continue          # a quotation may run over several paragraphs
            i = max(0, s.rfind(a) if s.count(a) > s.count(z) else s.find(z)); add(weight, sign, i, i + 1)
    words = [w.lower() for w in WORD.findall(s)]
    if b['k'] not in ('h', 'q', 'lem', 'rub', 'sig', 'note') and lang in TELL:
        found = language(words)
        if found and found != lang: add(70, f'reads as {found}, not {lang}', 0, min(40, len(s)))
    if b['k'] in ('p', 'obj', 'sed', 'resp', 'ad', 'ans', 'canon'):
        if re.match(r'[a-zà-ÿα-ω]', s): add(12 if sections else 42, 'starts with a small letter', 0, min(12, len(s)))
        if len(words) > 4 and not re.search(r'[.!?:;…—”’)\]·]\s*$', s): add(12 if sections else 44, 'stops without a full stop', max(0, len(s) - 24), len(s))
        if len(words) < 2: add(36, 'almost empty', 0, len(s))
    if len(words) > 14:
        key = ' '.join(words)
        if key in seen: out.append(Finding(74, 'the same block twice', at, f'also at {seen[key]}: {s[:70]}…'))
        seen.setdefault(key, at)
    return words


# --- one page -------------------------------------------------------------------------------------
def in_page(p, at, out, skipped):
    run, objections, replies, head = {}, [], [], ''
    def settle():
        if set(objections) != set(replies):
            miss, extra = sorted(set(objections) - set(replies)), sorted(set(replies) - set(objections))
            out.append(Finding(58, 'objections and replies do not match', f'{at}#{head}', f'without a reply: {miss or "none"}; reply without objection: {extra or "none"}'))
        objections.clear(); replies.clear()
    for b in p['blocks']:
        k, n = b['k'], re.search(r'\d+', str(b.get('n', '')))
        if k == 'h':
            settle(); head = b.get('id', '')
        if not n: continue
        n = int(n[0])
        if k == 'obj': objections.append(n)
        if k == 'ad': replies.append(n)
        group = (k, re.sub(r'\d+', '#', str(b['n'])), head if k in ('obj', 'ad', 'p', 'li') else '')
        last = run.get(group)
        if last is not None and n != last + 1 and n != 1:
            (skipped if n > last else out).append(Finding(76, 'numbers skipped' if n > last else 'numbers out of order', f"{at}#{b.get('id', '')}", f"{b['n']} comes after {last}"))
        run[group] = n
    settle()
    notes, calls = p.get('notes', {}), [c for b in p['blocks'] for c in re.findall(r'<a data-n="([^"]+)">', b.get('t', ''))]
    twice = [c for c, k in collections.Counter(calls).items() if k > 1]
    if twice: out.append(Finding(50, 'a note called twice', at, ', '.join(twice[:8])))
    called = list(dict.fromkeys(c for c in calls if c in notes))
    if called != [k for k in notes if k in set(called)]: out.append(Finding(62, 'notes not in the order they are called', at, f'calls {called[:6]}, notes {list(notes)[:6]}'))
    num = [int(c) for c in calls if c.isdigit()]
    gaps = [f'{a} to {b}' for a, b in zip(num, num[1:]) if b != a + 1]
    if gaps: out.append(Finding(56, 'note numbers jump', at, ', '.join(gaps[:8])))
    for k, t in notes.items():
        if not strip(t).split(): out.append(Finding(70, 'an empty note', f'{at}~{k}', t[:40]))


# --- one edition ----------------------------------------------------------------------------------
def in_edition(e, pages, out):
    lang, name = e['lang'], e['id']
    seen, count, sizes, where, lines, everything, skipped = {}, collections.Counter(), collections.defaultdict(list), {}, collections.defaultdict(list), [], []
    first = [strip(b.get('t', ''))[:1] for p in pages for b in p['blocks'] if b['k'] == 'p']
    sections = sum(c.islower() for c in first) > .08 * len(first) or sum(bool(re.match(r'\d+\.\d+$', str(b.get('id', '')))) for p in pages for b in p['blocks']) > .5 * len(first)      # numbered sections break inside sentences; paragraphs should not
    for p in pages:
        at = f"{name}/{p['id']}"
        in_page(p, at, out, skipped)
        for i, b in enumerate(p['blocks']):
            s = strip(b.get('t', '')); here = f"{at}#{b.get('id') or i}"
            words = in_block(lang, b, s, here, seen, out, sections)
            if b['k'] != 'h': everything += words
            sizes[b['k']].append((len(words), here))
            for w in words:
                count[w] += 1; where.setdefault(w, here)
            if 0 < len(words) <= 8 and b['k'] in ('p', 'rub', 'li'): lines[re.sub(r'\d+', '#', s.strip().lower())].append(here)
        for k, t in p.get('notes', {}).items(): in_block(lang, {'k': 'note'}, strip(t), f'{at}~{k}', {}, out)
    numbered = sum(bool(re.search(r'\d', str(b.get('n', '')))) for p in pages for b in p['blocks'])
    if len(skipped) > .15 * numbered: out.append(Finding(44, 'numbers skipped all through', name, f'{len(skipped)} of {numbered}: an abridgement keeping another numbering, or many losses; first {skipped[0].at}, {skipped[0].text}'))
    else: out += skipped
    for s, places in lines.items():
        if len(places) >= 4 and s != '#': out.append(Finding(48, 'a short line many times (a running head?)', places[0], f'{len(places)} times: {s}'))
    for k, rows in sizes.items():
        rows = sorted(rows); mid = rows[len(rows) // 2][0]
        for n, here in rows[-3:]:
            if len(rows) > 20 and n > max(900, 14 * mid): out.append(Finding(30, 'a very long block', here, f'{n} words; the middle block of its kind has {mid}'))
    for w, n in count.items():
        if '-' in w and n <= 2 and count.get(w.replace('-', ''), 0) >= 3:
            out.append(Finding(64, 'a hyphen kept inside a word', where[w], f"{w} ({n}); {w.replace('-', '')} ({count[w.replace('-', '')]})"))
    known, common = dictionary() if lang == 'en' else set(), collections.defaultdict(set)
    if known or lang != 'en':                                          # a word met once, one like-looking letter from a common one
        for w, n in count.items():
            if n >= 12 and len(w) >= 5 and w.isalpha():
                for i in range(len(w)): common[w[:i] + '·' + w[i + 1:]].add(w)
        for w, n in count.items():
            if n > 1 or len(w) < 5 or not w.isalpha() or w in known: continue
            near = sorted(c for i in range(len(w)) for c in common.get(w[:i] + '·' + w[i + 1:], ()) if c != w and any({w[i], c[i]} <= g for g in ALIKE))
            if near: out.append(Finding(52 if known else 28, 'perhaps a misread letter', where[w], f'{w}, once; {near[0]} is common'))
    return everything


# --- between editions, and what work.json claims --------------------------------------------------
def between(w, texts, words, out):
    live = [e for e in w['editions'] if e['id'] in texts]
    for i, a in enumerate(live):
        for b in live[i + 1:]:
            pa, pb = ({p['id']: {x['id']: len(strip(x.get('t', '')).split()) for x in p['blocks'] if x.get('id')} for p in texts[e['id']]} for e in (a, b))
            pair, only = f"{a['id']} | {b['id']}", [sorted(set(x) - set(y)) for x, y in ((pa, pb), (pb, pa))]
            if any(only): out.append(Finding(26, 'pages in one edition only', pair, f'{len(only[0])} only in the first {only[0][:4]}; {len(only[1])} only in the second {only[1][:4]}'))
            for pid in [x for x in pa if x in pb]:
                ia, ib = pa[pid], pb[pid]
                if set(ia) & set(ib) and set(ia) ^ set(ib): out.append(Finding(40, 'passages in one edition only', f'{pair} / {pid}', f'first only {sorted(set(ia) - set(ib))[:6]}; second only {sorted(set(ib) - set(ia))[:6]}'))
                for x in [x for x in ia if x in ib]:
                    small, large = sorted((ia[x], ib[x]))
                    if small and large > 40 and large > 3.2 * small: out.append(Finding(54, 'aligned passages of very different length', f'{pair} / {pid}#{x}', f'{ia[x]} and {ib[x]} words'))
            if a['lang'] == b['lang']:
                sa, sb = shingles(words[a['id']]), shingles(words[b['id']])
                share = len(sa & sb) / (min(len(sa), len(sb)) or 1)
                if share > .5: out.append(Finding(84, 'two editions, mostly one text', pair, f'{share:.0%} of the seven-word runs are shared'))
                elif share > .12: out.append(Finding(38, 'two editions share a good deal', pair, f'{share:.0%} of the seven-word runs are shared'))


UNREAD = r'aquinas\.cc|isidore\.co|hathitrust\.org|newadvent\.org|usccb\.org'      # terms nobody has read: not used, not linked (RIGHTS.md)


def forbidden(url):
    if re.search(UNREAD, url): return 88, 'a link to a host whose terms are unread'
    if re.search(r'\bvatican\.va\b', url): return 92, 'a link to vatican.va, which its terms forbid'
    if re.search(r'gutenberg\.org/(?!ebooks/\d+/?$|policy/|help/|$)', url): return 62, 'a Gutenberg link that is not a landing page'


def claims(w, e, n, ledger, out):
    add = lambda weight, sign, text: out.append(Finding(weight, sign, e['id'], text))
    said = ' '.join(str(e.get(k, '')) for k in ('licence', 'terms', 'digital', 'notes'))
    family = r'ccel|tertullian|early church fathers v ?2'
    for c in e.get('checks', []):
        against = c.get('against', '')
        if c.get('text_sha256') != e.get('text_sha256'): add(80, 'a check of an older text', f"{c['kind']} against {against[:60]}"); continue
        if c['kind'] == 'compared':
            if c.get('of') and c.get('unit', 'words') == 'words' and c['of'] < .9 * n: add(66, 'compared, but not the whole text', f"{c['of']} of about {n} words")
            if (c.get('percent') or 0) < 97: add(50, 'compared, with many differences', f"{c.get('percent')}% against {against[:60]}; note: {c.get('note', '')[:90]}")
            if re.search(family, against + c.get('url', ''), re.I) and re.search(family, json.dumps(e['sources']) + said, re.I): add(82, 'compared with its own family', against[:90])
        if c['kind'] == 'structure' and re.search(r'own (?:file|source)|same (?:file|source)', against + c.get('note', ''), re.I): add(70, 'counted against itself', against[:90])
        if (c.get('match') or 0) > (c.get('of') or 10 ** 12): add(90, 'more matches than words', f"{c['match']} of {c['of']}")
    years = [int(y) for y in re.findall(r'\b(1[5-9]\d\d|20\d\d)\b', str(e.get('year', '')))]
    if years and max(years) > 1930 and not re.search(r'CC0|CC BY|dedicat|renewal', said): add(86, 'dated after 1930, with no reason given', f"{e.get('year')}: {e.get('licence')}")
    for s in e['sources']:
        entry = ledger.get(s)
        if not entry: add(90, 'source not in the ledger', s); continue
        for f in entry.get('files', []):
            if re.search(r'//(?:www\.)?ccel\.org', f['url']): add(88, 'a current CCEL file among the sources', f['url'])
        if re.search(r'wikisource\.org|PerseusDL|First1K|CC BY', json.dumps(entry)) and 'CC BY' not in said: add(60, 'attribution or share-alike terms not passed on', f"{s}: {entry.get('licence')}")
    if re.search(r'tertullian\.org/fathers2|early church fathers v ?2', said + json.dumps([ledger.get(s, {}).get('files') for s in e['sources']]), re.I):
        lacks = [k for k, r in (('CCEL', 'ccel'), ('v2.0', r'v(?:ersion)? ?2'), ('the date of the statement', r'200[1346]'), ('that the reading of it is ours', r'\bour|we read|interpret')) if not re.search(r, said, re.I)]
        if lacks: add(72, 'v2.0 text without its history in the terms', 'not said: ' + ', '.join(lacks))
    if e['status'] == 'published' and not e.get('scan'): add(41, 'no scan named', e.get('digital', ''))


def links(folders):
    """Every address in the built app that a host's terms forbid linking to. Plain text is reported apart: it is not a link."""
    found = collections.defaultdict(list)
    for folder in folders:
        for p in sorted(Path(folder).rglob('*')):
            if p.suffix not in ('.html', '.js', '.json', '.svelte', '.ts', '.xml', '.txt', '.webmanifest') or not p.is_file(): continue
            s = p.read_text(encoding='utf-8', errors='replace')
            for m in re.finditer(r'(href=["\']|["\']?(?:url|link|proof|scan|href)["\']?\s*:\s*["\'])?((?:https?:)?//(?:[\w.\-]+\.)?(?:vatican\.va|gutenberg\.org|' + UNREAD + r')[^\s"\'<>)\\]*)', s):
                bad = forbidden(m[2])
                if bad: found[(bad[1], 'as a link or a field that may become one' if m[1] else 'as text')].append(f'{p}: {m[2]}')
    for (sign, how), rows in sorted(found.items()):
        print(f'{sign}, {how} ({len(rows)})'); [print('   ', r) for r in rows[:12]]
    print(f"{sum(map(len, found.values()))} addresses found in {', '.join(map(str, folders))}")


def main():
    a = argparse.ArgumentParser(); a.add_argument('works', nargs='*'); a.add_argument('--min', type=int, default=40); a.add_argument('--each', type=int, default=8); a.add_argument('--json'); a.add_argument('--links', action='store_true')
    a = a.parse_args()
    if a.links: return links(a.works or [ROOT / x for x in ('build', 'static', 'src') if (ROOT / x).exists()])
    ledger = {p.stem: read(p) for p in (DATA / 'sources').glob('*.json')}
    report, prints = {}, {}
    for f in sorted(DATA.glob('*/work.json')):
        w, out, texts, words = read(f), [], {}, {}
        asked = not a.works or w['id'] in a.works
        for e in w['editions']:
            p = f.parent / f"{e['id']}.json"
            if not p.exists(): out.append(Finding(95, 'the text file is missing', e['id'], p.name)); continue
            texts[e['id']] = read(p)['pages']
            words[e['id']] = in_edition(e, texts[e['id']], out if asked else [])
            if asked: claims(w, e, len(words[e['id']]), ledger, out)
            prints[(w['id'], e['id'], e['lang'])] = shingles(words[e['id']], 9)
        if not asked: continue
        between(w, texts, words, out)
        for url in re.findall(r'"((?:https?:)?//[^"]+)"', json.dumps([w, texts], ensure_ascii=False)):
            bad = forbidden(url)
            if bad: out.append(Finding(*bad, 'work.json or a page', url))
        report[w['id']] = (out, {k: len(v) for k, v in words.items()})
    keys = list(prints)
    for i, x in enumerate(keys):
        for y in keys[i + 1:]:
            if x[0] == y[0] or x[2] != y[2] or not (x[0] in report or y[0] in report): continue
            small = min(len(prints[x]), len(prints[y])); share = len(prints[x] & prints[y]) / (small or 1)
            here, there = (x, y) if x[0] in report else (y, x)
            if small > 60 and share > .3: report[here[0]][0].append(Finding(52, 'the same text in two works', here[1], f'{share:.0%} of the smaller is also in {there[0]}/{there[1]}'))
    for id, (out, size) in report.items():
        out = sorted(set(x for x in out if x.weight >= a.min), key=lambda x: (-x.weight, x.sign, x.at))
        print(f"\n== {id}: " + ', '.join(f'{k} {n:,} words' for k, n in size.items()) + f'; {len(out)} findings of weight {a.min} or more')
        for sign in dict.fromkeys(x.sign for x in out):
            rows = [x for x in out if x.sign == sign]
            print(f'  {rows[0].weight:3} {sign} ({len(rows)})')
            for x in rows[:a.each]: print(f'        {x.at}: {x.text}')
            if len(rows) > a.each: print(f'        … {len(rows) - a.each} more')
    if a.json: Path(a.json).write_text(json.dumps({k: [x._asdict() for x in v[0]] for k, v in report.items()}, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'\n{len(report)} works read')


if __name__ == '__main__': main()
