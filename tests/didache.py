"""Run after npm run data. Check fidelity, attribution and rejection of mismatched witnesses."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from pipeline.didache import OUTPUT, build, extract, pinned


class Didache(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        sources = {s['id']: s for s in json.loads((ROOT / 'data/sources.json').read_text())}
        cls.source = sources['didache-lake-1912-en']
        cls.wiki = pinned(cls.source).decode()
        cls.other = pinned(sources['didache-lake-check']).decode('iso-8859-1')

    def test_exact_excerpt(self):
        reading = build()
        self.assertEqual(json.loads(OUTPUT.read_text()), reading)
        self.assertEqual((reading['work'], reading['editionId'], reading['language'], reading['excerpt']),
                         ('didache', 'didache-lake-1912-en', 'en', True))
        self.assertEqual(reading['edition'], 'Kirsopp Lake, The Apostolic Fathers, vol. I (1912)')
        self.assertTrue(reading['proof'].endswith('/14662157'))
        self.assertIn('US public domain', reading['licence'])
        self.assertIn('CC BY-SA 4.0', self.source['note'])
        chapter = reading['chapter']
        self.assertEqual((chapter['number'], chapter['heading']), (1, 'Chapter I'))
        section, = chapter['sections']
        self.assertEqual((section['number'], section['marginalHeading']), (1, 'The two Ways'))
        self.assertEqual(hashlib.sha256(section['text'].encode()).hexdigest(),
                         '1d58eb29a32972cc2623426c6453ee514a37b02350c88e3c7f95812e8f56c944')

    def test_wrong_checksum(self):
        file, = self.source['files']
        with self.assertRaisesRegex(ValueError, 'Checksum'):
            pinned({**self.source, 'files': [{**file, 'sha256': '0' * 64}]})

    def test_wrong_edition_or_structure(self):
        for key in ['Kirsopp Lake', 'Chapter I', 'chapter=1|verse=1']:
            with self.subTest(key=key), self.assertRaises(ValueError):
                extract(self.wiki.replace(key, 'changed', 1), self.other)

    def test_text_and_margin_must_each_match(self):
        for key in ['There are two Ways', 'The two Ways --']:
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'differs'):
                extract(self.wiki, self.other.replace(key, key.lower(), 1))


if __name__ == '__main__':
    unittest.main()
