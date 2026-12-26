"""Read the three parsing notations Atrium meets, say them in words, and compare them.

  berean     V-AIA-3S            Conj-w, Art | N-msc | 3ms       the codes the reader shows
  robinson   V-2AAI-3S           N-NSM                           Nestle 1904 (CC0)
  oshm       HC/Td/Ncmsc/Sp3ms                                   Open Scriptures Hebrew Bible (CC BY 4.0)

Each reader returns the features the code records and nothing it does not. compare() then says:

  1  nothing the two both record is in conflict
  2  one is broader (middle or passive against passive) or files the word in another class
  3  the forms are described differently: case, gender, number, person, tense, voice, mood or stem
"""
import re

NUM = {'s': 'singular', 'p': 'plural', 'd': 'dual'}
PERSON = {'1': 'first person', '2': 'second person', '3': 'third person'}

# ---------------------------------------------------------------- Greek
CASE = {'N': 'nominative', 'G': 'genitive', 'D': 'dative', 'A': 'accusative', 'V': 'vocative'}
GENDER = {'M': 'masculine', 'F': 'feminine', 'N': 'neuter'}
NUMBER = {'S': 'singular', 'P': 'plural'}
TENSE = {'P': 'present', 'I': 'imperfect', 'F': 'future', 'A': 'aorist', 'R': 'perfect', 'L': 'pluperfect', 'X': ''}
MOOD = {'I': 'indicative', 'S': 'subjunctive', 'O': 'optative', 'M': 'imperative', 'N': 'infinitive', 'P': 'participle'}
DEGREE = {'C': 'comparative', 'S': 'superlative'}
VOICE = {'A': 'active', 'M': 'middle', 'P': 'passive', 'E': 'middle or passive', 'D': 'middle, deponent', 'O': 'passive, deponent', 'N': 'middle or passive, deponent', 'M/P': 'middle or passive'}
MEANS = {'A': 'a', 'M': 'm', 'P': 'p', 'E': 'mp', 'D': 'm', 'O': 'p', 'N': 'mp', 'M/P': 'mp'}
BEREAN_POS = {'N': 'noun', 'Art': 'article', 'Conj': 'conjunction', 'PPro': 'pronoun', 'PosPro': 'pronoun', 'RelPro': 'pronoun', 'DPro': 'pronoun', 'IPro': 'pronoun', 'RefPro': 'pronoun', 'RecPro': 'pronoun',
              'Prep': 'preposition', 'Adj': 'adjective', 'Adv': 'adverb', 'V': 'verb', 'Prtcl': 'particle', 'IntPrtcl': 'particle', 'I': 'interjection', 'Heb': 'foreign', 'Indec': 'noun'}
ROB_POS = {'N': 'noun', 'T': 'article', 'A': 'adjective', 'P': 'pronoun', 'R': 'pronoun', 'D': 'pronoun', 'X': 'pronoun', 'I': 'pronoun', 'Q': 'pronoun', 'K': 'pronoun', 'C': 'pronoun', 'F': 'pronoun', 'S': 'pronoun', 'V': 'verb',
           'ADV': 'adverb', 'CONJ': 'conjunction', 'COND': 'conjunction', 'PRT': 'particle', 'PREP': 'preposition', 'INJ': 'interjection', 'ARAM': 'foreign', 'HEB': 'foreign'}
ROB_NAME = {'N': 'Noun', 'T': 'Article', 'A': 'Adjective', 'P': 'Personal pronoun', 'R': 'Relative pronoun', 'D': 'Demonstrative pronoun', 'X': 'Indefinite pronoun', 'I': 'Interrogative pronoun', 'Q': 'Correlative or interrogative pronoun',
            'K': 'Correlative pronoun', 'C': 'Reciprocal pronoun', 'F': 'Reflexive pronoun', 'S': 'Possessive pronoun', 'V': 'Verb', 'ADV': 'Adverb', 'CONJ': 'Conjunction', 'COND': 'Conditional', 'PRT': 'Particle', 'PREP': 'Preposition', 'INJ': 'Interjection', 'ARAM': 'Aramaic word', 'HEB': 'Hebrew word'}


def _nominal(f, s):
    """Case, person, gender and number in whichever order the notation gives them. N is a case before it is a gender."""
    for ch in s:
        if ch in '123': f['person'] = ch
        elif 'case' not in f and ch in CASE: f['case'] = ch
        elif ch in GENDER: f['gender'] = ch
        elif ch in NUMBER: f['number'] = ch
    return f


def greek_berean(code):
    head, *rest = code.split('-')
    f = {'pos': BEREAN_POS.get(head, head)}
    if head == 'V' and rest:
        m = re.match(r'^([PIFARL])?([ISOMNP])(A|M/P|M|P)?$', rest[0])
        if m:
            f.update({k: v for k, v in (('tense', m[1]), ('mood', m[2]), ('voice', m[3] and MEANS[m[3]])) if v})
        if len(rest) > 1:
            if f.get('mood') == 'P': _nominal(f, rest[1])
            else: f.update(person=rest[1][0], number=rest[1][1:])
    elif rest:
        _nominal(f, rest[0])
        if len(rest) > 1 and rest[1] in DEGREE: f['degree'] = rest[1]
    return f


def robinson(code):
    head, *rest = code.split('-')
    f = {'pos': ROB_POS.get(head, head)}
    if head == 'V' and rest:
        m = re.match(r'^2?([PIFARLX])([AMPEDONQX])([ISOMNP])$', rest[0])
        if m:
            f.update({k: v for k, v in (('tense', TENSE[m[1]] and m[1]), ('voice', MEANS.get(m[2])), ('mood', m[3])) if v})
        if len(rest) > 1:
            if f.get('mood') == 'P': _nominal(f, rest[1])
            else: f.update(person=rest[1][0], number=rest[1][1:2])
    elif head == 'S' and rest:           # S-1SNSM: whose, then the word's own form
        _nominal(f, rest[0][2:])
    elif rest and re.match(r'^[123]?[NGDAV][SP][MFN]?$', rest[0]):
        q = rest[0]
        if q[0] in '123': f['person'] = q[0]; q = q[1:]
        f['case'], f['number'] = q[0], q[1]
        if len(q) > 2: f['gender'] = q[2]
    if head == 'A' and rest and rest[-1] in DEGREE and len(rest) > 1: f['degree'] = rest[-1]
    return f


def say_robinson(code):
    head, *rest = code.split('-')
    out = [ROB_NAME.get(head, head)]
    f = robinson(code)
    if head == 'V' and rest:
        m = re.match(r'^(2?)([PIFARLX])([AMPEDONQX])([ISOMNP])$', rest[0])
        if m: out.append(' '.join(x for x in ('second' if m[1] else '', TENSE[m[2]], VOICE.get(m[3], ''), MOOD[m[4]]) if x))
    tail = [PERSON.get(f.get('person'), ''), CASE.get(f.get('case'), ''), GENDER.get(f.get('gender'), ''), NUMBER.get(f.get('number'), ''), DEGREE.get(f.get('degree'), '')]
    if head == 'PRT' and rest: tail.append({'N': 'negative', 'I': 'interrogative'}.get(rest[0], ''))
    if rest and rest[0] in ('PRI', 'NUI', 'LI', 'OI'): tail.append({'PRI': 'proper name, indeclinable', 'NUI': 'numeral, indeclinable', 'LI': 'letter', 'OI': 'indeclinable'}[rest[0]])
    out.append(' '.join(x for x in tail if x))
    return ', '.join(x for x in out if x)


# ---------------------------------------------------------------- Hebrew and Aramaic
HSTEM = {'q': 'Qal', 'N': 'Niphal', 'p': 'Piel', 'P': 'Pual', 'h': 'Hiphil', 'H': 'Hophal', 't': 'Hithpael', 'o': 'Polel', 'O': 'Polal', 'r': 'Hithpolel', 'm': 'Poel', 'M': 'Poal', 'k': 'Palel', 'K': 'Pulal', 'Q': 'Qal passive', 'l': 'Pilpel', 'L': 'Polpal',
         'f': 'Hithpalpel', 'D': 'Nithpael', 'j': 'Pealal', 'i': 'Pilel', 'u': 'Hothpaal', 'c': 'Tiphil', 'v': 'Hishtaphel', 'w': 'Nithpalel', 'y': 'Nithpoel', 'z': 'Hithpoel'}
ASTEM = {'q': 'Peal', 'Q': 'Peil', 'u': 'Hithpeel', 'p': 'Pael', 'P': 'Ithpaal', 'M': 'Hithpaal', 'a': 'Aphel', 'h': 'Haphel', 's': 'Saphel', 'e': 'Shaphel', 'H': 'Hophal', 'i': 'Ithpeel', 't': 'Hishtaphel', 'v': 'Ishtaphel', 'w': 'Hithaphel', 'o': 'Polel', 'z': 'Ithpoel',
         'r': 'Hithpolel', 'f': 'Hithpalpel', 'b': 'Hephal', 'c': 'Tiphel', 'm': 'Poel', 'l': 'Palpel', 'L': 'Ithpalpel', 'O': 'Ithpolel', 'G': 'Ittaphal'}
# The Berean codes know seven stems, the Qal passive and the Nithpael; Open Scriptures names the rarer ones. Each rare stem goes with the common one it is a kind of.
KIND = {'Polel': 'Piel', 'Poel': 'Piel', 'Palel': 'Piel', 'Pilpel': 'Piel', 'Pealal': 'Piel', 'Pilel': 'Piel', 'Polal': 'Pual', 'Poal': 'Pual', 'Pulal': 'Pual', 'Polpal': 'Pual', 'Hithpolel': 'Hithpael', 'Hithpalpel': 'Hithpael', 'Hithpoel': 'Hithpael', 'Hothpaal': 'Hithpael', 'Hishtaphel': 'Hithpael',
        'Nithpalel': 'Nithpael', 'Nithpoel': 'Nithpael', 'Tiphil': 'Hiphil', 'Peal': 'Qal', 'Peil': 'Qal passive', 'Pael': 'Piel', 'Aphel': 'Hiphil', 'Haphel': 'Hiphil', 'Saphel': 'Hiphil', 'Shaphel': 'Hiphil', 'Ithpaal': 'Hithpael', 'Hithpaal': 'Hithpael', 'Hithpeel': 'Hithpael', 'Ithpeel': 'Hithpael',
        'Palpel': 'Piel', 'Ithpalpel': 'Hithpael', 'Ithpolel': 'Hithpael', 'Ithpoel': 'Hithpael', 'Hephal': 'Hophal', 'Hithaphel': 'Hithpael', 'Ittaphal': 'Hithpael'}
BSTEM = {'Qal': 'Qal', 'Nifal': 'Niphal', 'Piel': 'Piel', 'Pual': 'Pual', 'Hifil': 'Hiphil', 'Hofal': 'Hophal', 'Hitpael': 'Hithpael', 'QalPass': 'Qal passive', 'Nithpael': 'Nithpael'}
CONJ = {'p': 'perfect', 'q': 'sequential perfect', 'i': 'imperfect', 'w': 'sequential imperfect', 'h': 'cohortative', 'j': 'jussive', 'v': 'imperative', 'r': 'participle', 's': 'passive participle', 'a': 'infinitive absolute', 'c': 'infinitive construct'}
BCONJ = {'Perf': 'p', 'ConjPerf': 'q', 'Imperf': 'i', 'ConjImperf': 'i', 'ConsecImperf': 'w', 'Imperf.Jus': 'j', 'ConjImperf.Jus': 'j', 'Imperf.Cohort': 'h', 'ConjImperf.Cohort': 'h', 'Imperf.h': 'h', 'ConjImperf.h': 'h', 'Imp': 'v', 'Inf': 'c', 'InfAbs': 'a', 'Prtcpl': 'r', 'QalPassPrtcpl': 's'}
NEAR = ({'p', 'q'}, {'i', 'j', 'h'})     # one tagger names what the other leaves general
HGEN = {'m': 'masculine', 'f': 'feminine', 'b': 'common', 'c': 'common'}
STATE = {'a': 'absolute', 'c': 'construct', 'd': 'determined'}
SUFFIX = re.compile(r'^([123][mfc][sp])\d?$')
PARTICLE = {'a': 'affirmation', 'd': 'article', 'e': 'exhortation', 'i': 'interrogative', 'j': 'interjection', 'm': 'demonstrative', 'n': 'negative', 'o': 'object marker', 'r': 'relative'}


def _gns(f, s):
    m = re.match(r'^([123])?([mfcb])?([spd])?([acd])?$', s)
    if m:
        for k, v in zip(('person', 'gender', 'number', 'state'), m.groups()):
            if v: f[k] = 'c' if (k, v) == ('gender', 'b') else v
    return f


def hebrew_berean(code):
    """The root word's own form, and the ending. Prefixes are compared by the letters themselves."""
    parts = [p for p in re.split(r' \| |, ', code) if p]
    f = {}
    if parts and SUFFIX.match(parts[-1]): f['suffix'] = SUFFIX.match(parts.pop())[1]
    parts = [p for p in parts if p not in ('Pn', 'Dh', '')]
    if not parts: return f
    head, *rest = parts[-1].split('-')
    if head == 'V' and len(rest) > 1:
        f.update(pos='verb', stem=BSTEM.get(rest[0], rest[0]), conj=BCONJ.get(rest[1], rest[1]))
        if len(rest) > 2: _gns(f, rest[2])
        if f['conj'] in 'rs': f.setdefault('state', 'a')
    elif head == 'N':
        f['pos'] = 'noun'
        if rest and rest[0] == 'proper': f['proper'] = 1; rest = rest[1:]
        if rest: _gns(f, rest[0])
        if not f.get('proper'): f.setdefault('state', 'a')
        else: f.pop('state', None)
    elif head in ('Adj', 'Number'):
        f['pos'] = 'adjective' if head == 'Adj' else 'number'
        if rest: _gns(f, re.sub(r'^o', '', rest[0])); f.setdefault('state', 'a')
    elif head == 'Pro':
        f['pos'] = 'particle' if rest[:1] == ['r'] else 'pronoun'
        if rest and rest[0] != 'r': _gns(f, rest[0])
    else:
        f['pos'] = {'Prep': 'preposition', 'Conj': 'conjunction', 'Adv': 'adverb'}.get(head, 'particle')
        if rest[:1] == ['NegPrt']: f['pos'] = 'particle'
    return f


def oshm(code):
    f = {}
    lang, parts = code[0], code[1:].split('/')
    if len(parts) > 1 and parts[-1].startswith('S'):
        s = parts.pop()
        if s[1:2] == 'p': f['suffix'] = s[2:]
    p = parts[-1]
    k, rest = p[:1], p[1:]
    if k == 'V':
        stem = (HSTEM if lang == 'H' else ASTEM).get(rest[:1], rest[:1])
        f.update(pos='verb', stem=stem, conj=rest[1:2]); _gns(f, rest[2:])
    elif k == 'N':
        f['pos'] = 'noun'
        if rest[:1] == 'p': f['proper'] = 1
        else: _gns(f, rest[1:])
    elif k == 'A':
        f['pos'] = 'number' if rest[:1] in 'co' and rest else 'adjective'; _gns(f, rest[1:])
    elif k == 'P':
        f['pos'] = 'pronoun'; _gns(f, re.sub(r'^x', '', rest[1:]))
    else: f['pos'] = {'R': 'preposition', 'C': 'conjunction', 'D': 'adverb', 'T': 'particle'}.get(k, k)
    return f


def _say_piece(p, lang):
    k, r = p[:1], p[1:]
    g = lambda s: ' '.join(x for x in (lambda m: (PERSON.get(m[1], ''), HGEN.get(m[2], ''), NUM.get(m[3], ''), STATE.get(m[4], '')))(re.match(r'^x?([123x])?([mfcbx])?([spdx])?([acd])?', s)) if x)
    if k == 'V': return 'Verb, ' + ' '.join(x for x in ((HSTEM if lang == 'H' else ASTEM).get(r[:1], ''), CONJ.get(r[1:2], ''), g(r[2:])) if x)
    if k == 'N': return ', '.join(x for x in ({'p': 'Proper noun', 'g': 'Noun, gentilic', 'c': 'Noun'}.get(r[:1], 'Noun'), g(r[1:])) if x)
    if k == 'A': return ', '.join(x for x in ({'c': 'Number', 'o': 'Ordinal number', 'g': 'Adjective, gentilic', 'a': 'Adjective'}.get(r[:1], 'Adjective'), g(r[1:])) if x)
    if k == 'P': return ', '.join(x for x in ({'p': 'Personal pronoun', 'd': 'Demonstrative pronoun', 'f': 'Indefinite pronoun', 'i': 'Interrogative pronoun', 'r': 'Relative pronoun'}.get(r[:1], 'Pronoun'), g(r[1:])) if x)
    if k == 'S': return ', '.join(x for x in ({'p': 'Pronoun ending', 'd': 'Directional ending', 'h': 'Paragogic he', 'n': 'Paragogic nun'}.get(r[:1], 'Ending'), g(r[1:])) if x)
    if k == 'R': return 'Preposition' + (' with the article' if r == 'd' else '')
    if k == 'T': return 'Article' if r == 'd' else 'Particle' + (', ' + PARTICLE[r] if r in PARTICLE else '')
    return {'C': 'Conjunction', 'D': 'Adverb'}.get(k, p)


def say_oshm(code):
    return ' + '.join(_say_piece(p, code[0]) for p in code[1:].split('/'))


# ---------------------------------------------------------------- comparing
UNINFLECTED = {'conjunction', 'preposition', 'adverb', 'particle', 'interjection', 'foreign'}


def compare(a, z):
    """(1, 2 or 3, the features in conflict)"""
    level, why = 1, []
    if a.get('pos') == z.get('pos') == 'noun' and bool(a.get('proper')) != bool(z.get('proper')):
        # a name is counted as one person whatever its form: Adonai is a plural with an ending
        return (2, ['proper']) if a.get('gender', 'c') in ('c', z.get('gender')) or z.get('gender', 'c') == 'c' else (3, ['proper', 'gender'])
    passive = {'Pual', 'Hophal', 'Qal passive'}
    if a.get('pos') != z.get('pos'):
        level = 2
        if 'verb' in (a.get('pos'), z.get('pos')) and a.get('mood') != 'P' and z.get('mood') != 'P' and a.get('conj') not in ('r', 's') and z.get('conj') not in ('r', 's'): return 3, ['pos']
        if a.get('pos') in UNINFLECTED and z.get('pos') in UNINFLECTED: return 2, ['pos']
        why.append('pos')
    for k in ('case', 'gender', 'number', 'person', 'tense', 'mood', 'voice', 'degree', 'stem', 'conj', 'state', 'suffix'):
        x, y = a.get(k), z.get(k)
        if x is None or y is None or x == y: continue
        near = (k == 'voice' and set(x) & set(y)) or (k == 'stem' and KIND.get(x, x) == KIND.get(y, y)) or (k == 'conj' and any({x, y} <= n for n in NEAR)) or (k == 'gender' and 'c' in (x, y)) \
            or (k == 'conj' and {x, y} == {'r', 's'} and passive & {KIND.get(q.get('stem'), q.get('stem')) for q in (a, z)}) \
            or (k == 'stem' and {x, y} <= {'Qal', 'Peal', 'Qal passive', 'Peil'} and a.get('conj') == z.get('conj') == 's')
        why.append(k)
        level = max(level, 2 if near else 3)
    return level, why
