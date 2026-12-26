#!/usr/bin/env python3
"""Describes Atrium's data as an API: the files the site itself reads, at a versioned address, with nothing to run.

  static/data/index.json      where everything is, with its licence
  static/data/openapi.json    the same for programs (OpenAPI 3.1)
  static/data/books.json      the 66 books, their chapters and verses
  static/data/sources.json    every edition and dataset, with licence and checksum (from data/sources.json)
  static/data/checks.json     what the accuracy check found (from docs/verification.json)
  static/llms.txt             a short guide for language models

The v1 design is private. Only same-origin /data/ examples exist in this build.
"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from build import OUT, dump

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads(p.read_text(encoding='utf-8'))
BY = 'https://www.stepbible.org, https://github.com/openscriptures/morphhb, https://github.com/Clear-Bible/Alignments'
arr = lambda items, **k: {'type': 'array', 'items': items, **k}
tup = lambda *xs, least=None, about='': {'type': 'array', 'prefixItems': list(xs), 'minItems': least if least is not None else len(xs), 'maxItems': len(xs), **({'description': about} if about else {})}
of = lambda t, d='', **k: {'type': t, **({'description': d} if d else {}), **k}
S, I = 'string', 'integer'

WORD = tup(of(S, 'the English of this word; empty where it has none of its own'), of(S, 'printed before it'), of(S, 'printed after it'), of(S, 'the Hebrew, Aramaic or Greek; empty for English with nothing behind it'),
    of(S, 'transliteration'), of(S, 'parsing code; the chapter’s p says it in words'), of(S, 'Strong’s number, or empty'), of(I, 'its place in the original order, for sorting; -1 where there is no original'),
    of(I, '0 has its own English, 1 not translated, 2 carried by a neighbouring word, 3 the source does not say', enum=[0, 1, 2, 3]), of([S, I, 'null'], 'the English with supplied words in brackets'), of(I, 'number of its footnote'), least=9, about='One word. The list ends after the state when there is no more to say.')
REF = tup(of(S, 'as printed'), of(S, 'book'), of(I, 'chapter'), of(I, 'first verse'), of(I, 'last verse'))
SCHEMAS = {
 'Chapter': of('object', required=['b', 'c', 'n', 'lang', 'blocks', 'notes', 'p'], properties={'b': of(S, 'book'), 'c': of(I, 'chapter'), 'n': of(I, 'last verse'), 'lang': arr(of(S, enum=['grc', 'hbo', 'arc'])),
    'blocks': arr(of('object', required=['k'], properties={'k': of(S, 'kind: h heading, p paragraph, q poetry, title, …'), 't': of(S, 'text of a heading'), 'x': arr(REF, description='parallel passages'), 'r': arr(of('object', required=['v', 't'], properties={'v': of(I, 'verse'), 'n': of(I, '1 where the verse begins'), 't': arr(WORD)}))})),
    'notes': arr(of('object', required=['v', 'h'], properties={'v': of(I), 'h': of(S, 'footnote, as HTML')})), 'p': of('object', 'parsing code to words', additionalProperties=of(S))}),
 'BookText': of('object', 'chapter → verse → English', additionalProperties=of('object', additionalProperties=of(S))),
 'Words': of('object', 'Strong’s number → entry', additionalProperties=of('object', required=['l', 't', 'pos', 'gloss', 'def', 's', 'n', 'f', 'r', 'u', 'p'], properties={'l': of(S, 'dictionary form'), 't': of(S, 'transliteration'), 'pos': of(S, 'part of speech'), 'gloss': of(S),
    'def': arr(of(S), description='definition, line by line. [[book|chapter|verse|label]] is a reference'), 's': of(S, 'Strong’s number'), 'n': of(I, 'uses'), 'f': arr(of(S), description='forms'), 'r': arr(tup(of(S), of(I)), description='renderings, with counts'), 'p': arr(of(S), description='parsing codes'),
    'u': arr(tup(of(I, 'book, from 0'), of(I, 'chapter'), of(I, 'verse'), of(I, 'place in the original order'), of(I, 'form, in f'), of(I, 'rendering, in r; -1 none'), of(I, 'parsing, in p'), of(I, 'meaning, in x; -1 not told apart'), of(I, 'where its English begins in the verse; -1 none')), description='every use'),
    'x': arr(tup(of(S, 'extended Strong’s number'), of(S), of(S), of(S), of(S, 'gloss'), of(I, 'uses')), description='the meanings or people the number stands for, when more than one'), 'bdb': arr(tup(of(S), arr(tup(of(I, 'depth'), of(S, 'label'), of(S)))), description='outline from Brown, Driver and Briggs')})),
 'Evidence': of('object', required=['book', 'chapter', 'fields', 'parsing', 'words'], properties={'book': of(S), 'chapter': of(I), 'fields': arr(of(S), description='what each cell of a row is, in order'), 'editions': arr(of(S), description='the Greek editions, one bit each from the lowest'), 'parsing': of('object', additionalProperties=of(S)),
    'words': of('object', 'verse → one row for each original word, in order; a row stops at its last cell that says something', additionalProperties=arr(arr({})))}),
 'CrossReferences': of('object', '“chapter:verse” → references, strongest first', additionalProperties=arr(tup(of(I, 'book, from 0'), of(I, 'chapter'), of(I, 'first verse'), of(I, 'last verse'), of(I, 'votes')))),
 'Differences': of('object', 'verse → where the wording differs from Nestle 1904'),
 'Books': arr(of('object', required=['i', 'slug', 'name', 'chapters', 'verses'], properties={'i': of(I, 'the number other files use'), 'slug': of(S), 'name': of(S), 'short': of(S), 'chapters': of(I), 'verses': arr(of(I))})),
 'Parsing': of('object', 'code → words', additionalProperties=of(S)),
}
PD, STEP = 'Public domain', 'CC BY 4.0, credit STEPBible'
ENDS = [
 ('/books.json', 'Books', 'The books, with the number other files give each one', PD, '/books.json'),
 ('/bible/{book}/{chapter}.json', 'Chapter', 'A chapter word by word: English, original, transliteration, parsing and Strong’s number, in paragraphs, with headings and footnotes', PD, '/bible/john/3.json'),
 ('/text/{book}.json', 'BookText', 'A whole book in plain English', PD, '/text/john.json'),
 ('/word/{shard}.json', 'Words', 'Lexicon entries with every use. A file holds ten numbers: G25 is in G2, H2617 in H261, G7 in G0', 'Mixed: CC BY 4.0, credit STEPBible and Open Scriptures; Strong and BDB text public domain', '/word/G2.json'),
 ('/evidence/{book}/{chapter}.json', 'Evidence', 'What separate sources say of each original word: meaning, parts, number, parsing, editions, English, margin reading', 'CC BY 4.0, credit STEPBible, Open Scriptures and Clear Bible', '/evidence/john/3.json'),
 ('/xref/{book}.json', 'CrossReferences', 'Cross-references with readers’ votes', 'CC BY, credit OpenBible.info', '/xref/john.json'),
 ('/nestle/{book}/{chapter}.json', 'Differences', 'Where the Greek differs in wording from Nestle 1904. New Testament only', 'CC0', '/nestle/mark/9.json'),
 ('/parsing.json', 'Parsing', 'Every parsing code, in words', PD, '/parsing.json'),
]
FILES = [('/search/en.tsv', 'Every verse in English, one a line: book, chapter, verse, text', PD), ('/search/grc.tsv', 'Every New Testament verse in Greek, with folded transliteration', PD), ('/search/hbo.tsv', 'Every Old Testament verse in Hebrew or Aramaic, likewise', PD),
 ('/search/lex.tsv', 'Every lexicon entry in a line: number, form, transliteration, gloss, uses', STEP), ('/sources.json', 'Every edition and dataset, with licence, proof and checksum', PD), ('/checks.json', 'What the last accuracy check found, with each difference', PD)]


def main():
    dump(OUT / 'books.json', [{'i': i, 'slug': b['slug'], 'name': b['name'], 'short': b['short'], 'chapters': b['ch'], 'verses': b['vv']} for i, b in enumerate(load(OUT / 'library.json'))])
    dump(OUT / 'sources.json', load(ROOT / 'data/sources.json'))
    dump(OUT / 'checks.json', load(ROOT / 'docs/verification.json'))
    dump(OUT / 'index.json', {'name': 'Atrium', 'version': 1, 'base': '/data', 'public': False, 'about': 'Private schema review only. No public API or redistribution permission. The text is the Berean Standard Bible (public domain) with the Hebrew, Aramaic and Greek of its translation tables.',
        'credit': 'Data marked CC BY needs its credit wherever you use it: ' + BY,
        'changes': 'The lexicon and evidence files are made from those sources, not copies of them: entries are joined to the words of this text, shortened to what is listed here, and counted. For the originals, go to their publishers.', 'endpoints': [{'path': p, 'returns': s, 'about': d, 'licence': l, 'example': '/data' + e} for p, s, d, l, e in ENDS] + [{'path': p, 'about': d, 'licence': l} for p, d, l in FILES], 'openapi': '/data/openapi.json'})
    params = {'book': {'schema': of(S, enum=[b['slug'] for b in load(OUT / 'library.json')])}, 'chapter': {'schema': of(I, minimum=1)}, 'shard': {'schema': of(S, pattern='^[GH]\\d+$'), 'description': 'the letter, then the number without its last digit; 0 for 1 to 9'}}
    paths = {}
    for p, s, d, l, e in ENDS:
        names = [n for n in params if '{' + n + '}' in p]
        paths[p] = {'get': {'summary': d, 'description': f'Licence: {l}. Example: /data{e}', 'parameters': [{'name': n, 'in': 'path', 'required': True, **params[n]} for n in names],
            'responses': {'200': {'description': 'Found', 'content': {'application/json': {'schema': {'$ref': f'#/components/schemas/{s}'}}}}, **({'404': {'description': 'No such book, chapter or number'}} if names else {})}}}
    for p, d, l in FILES:
        kind = 'text/tab-separated-values' if p.endswith('.tsv') else 'application/json'
        paths[p] = {'get': {'summary': d, 'description': f'Licence: {l}.', 'responses': {'200': {'description': 'Found', 'content': {kind: {'schema': of(S) if p.endswith('.tsv') else {}}}}}}}
    dump(OUT / 'openapi.json', {'openapi': '3.1.0', 'info': {'title': 'Atrium', 'version': '1.0.0', 'description': 'Scripture word by word, as static files.'}, 'servers': [{'url': '/data'}], 'paths': paths, 'components': {'schemas': SCHEMAS}})
    # This file is a distribution notice, not a listing of private text endpoints.
    (ROOT / 'static/llms.txt').write_text(
        '# Private review copy\n\nNo public API is enabled. This build includes research material and may not be distributed.\n',
        encoding='utf-8')
    print(f'{len(ENDS)} kinds of file and {len(FILES)} single files described')


if __name__ == '__main__': main()

# Let a missing number and an unavailable shard have distinct outcomes.
(OUT/'word-shards.json').write_text(json.dumps(sorted(f.name for f in (OUT/'word').glob('*.json'))))
