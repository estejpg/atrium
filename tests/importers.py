"""Exercise collection tooling on synthetic inputs only. No network or saved editions."""
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / 'pipeline' / sub) for sub in ('library', 'library/importers', '')]
import collate, ocr, services, tei, witness


class EditorialTools(unittest.TestCase):
    def test_tei(self):
        source = io.StringIO('<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body>'
                             '<div subtype="section" n="3"><p>Ink &amp; paper</p></div>'
                             '</body></text></TEI>')
        [(reference, blocks)] = tei.Reader(source).walk()
        self.assertEqual(reference, ('3',))
        self.assertEqual(blocks[0]['t'], 'Ink &amp; paper')

    def test_block_ids(self):
        pages = [{'id': '3', 'blocks': [{'k': 'p', 'id': 'b7', 't': 'One <b>blue</b> pen.'}]}]
        rows = collate.words_of(pages)
        self.assertEqual([r['w'] for r in rows], ['One', 'blue', 'pen.'])
        self.assertTrue(all(r['page'] == '3' and r['id'] == 'b7' for r in rows))

    def test_witness_agreement(self):
        left = 'one two three four five six seven eight nine ten eleven'.split()
        right = left.copy()
        right[5] = '60'
        self.assertEqual(ocr.score(left, left)[0], len(left))
        self.assertEqual(ocr.disputes(left, {'a': right}), [])
        self.assertEqual(len(ocr.disputes(left, {'a': right, 'b': right})), 1)
        self.assertEqual(witness.suspects(left, [right, left]), [])
        self.assertEqual(witness.suspects(left, [right, right]), [(5, 'six', ['60', '60'])])

    def test_service_registry_offline(self):
        registry = json.loads((ROOT / 'data/services.json').read_text())
        self.assertEqual(len(registry), len({r['id'] for r in registry}))
        with patch('urllib.request.urlopen') as request:
            response = request.return_value.__enter__.return_value
            response.status = 200
            response.headers = {}
            for r in registry:
                self.assertTrue(r['probe'].startswith('https://'))
                response.read.return_value = r['expect'].encode()
                name, status = services.ask(r)
                self.assertEqual((name, status['answer']), (r['id'], 'works'))


if __name__ == '__main__':
    unittest.main()
