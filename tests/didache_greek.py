"""The Didache Greek importer and the review gate, on synthetic inputs only. No network or saved editions."""
import io
import json
import shutil
import sys
import tempfile
import unittest
import unittest.mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / 'pipeline' / sub) for sub in ('library', 'library/importers', '')]
import didache  # noqa: E402
import private  # noqa: E402
import review  # noqa: E402

TEI = ('<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><div type="edition"><pb n="308"/>'
       '<div type="textpart" subtype="chapter" n="1">'
       '<div type="textpart" subtype="section" n="1"><p> Ὁδοὶ δύο εἰσί: <note><bibl>Mt. 7, 12</bibl></note>εὐλογεῖτε <pb n="310"/>'
       'τοὺς <note n="1">The editors usually emend.</note> ἐχθρούς. </p></div>'
       '<div type="textpart" subtype="section" n="2"><p> ἄλλος. </p></div>'
       '</div></div></body></text></TEI>')


class Importer(unittest.TestCase):
    def setUp(self):
        self.rows = didache.read(io.StringIO(TEI))

    def test_sections_pages_and_notes(self):
        self.assertEqual([(c, s, pg) for c, s, pg, *_ in self.rows], [(1, 1, '308'), (1, 2, '310')])
        self.assertEqual(self.rows[0][4], ['Mt. 7, 12', 'The editors usually emend.'])

    def test_raised_dot_and_calls(self):
        text = didache.tidy(self.rows[0][3])
        self.assertEqual(text, 'Ὁδοὶ δύο εἰσί·\ue001εὐλογεῖτε τοὺς\ue001 ἐχθρούς.')

    def test_footnotes_and_margins_kept_apart(self):
        self.assertFalse(didache.FOOTNOTE.match('Mt. 5, 5; Ps. 36, 11'))
        self.assertFalse(didache.FOOTNOTE.match('cf. Mt. 5, 23. 24'))
        self.assertTrue(didache.FOOTNOTE.match('C reads σύ'))
        self.assertTrue(didache.FOOTNOTE.match('<span lang="grc">ἡμῶν</span> C.'))

    def test_corrections_come_from_the_private_folder(self):
        folder = Path(tempfile.mkdtemp())
        try:
            (folder / 'corrections').mkdir()
            (folder / 'corrections/didache.json').write_text(json.dumps({
                'work': 'didache', 'text': [{'page': '1', 'block': 's1', 'from': 'δύο εἰσί', 'to': 'δύο εἰσί,'}],
                'notes': [{'from': 'The editors usually emend.', 'to': 'Editors usually emend.'}],
                'margins': [{'page': '1', 'block': 's2', 'add': ['Mt. 5, 5']}]}))
            with unittest.mock.patch.dict('os.environ', {'ATRIUM_PRIVATE': str(folder)}):
                fix = private.corrections('didache')
            self.assertTrue(fix)
            self.assertEqual(fix.record()['text'], 1)
            out = didache.pages(self.rows, fix)[0]
            self.assertIn('δύο εἰσί,·', out['blocks'][1]['t'])
            self.assertEqual(sorted(out['notes'].values()), ['Editors usually emend.', 'Mt. 5, 5', 'Mt. 7, 12'])
            self.assertTrue(out['blocks'][2]['t'].startswith('<a data-n="m2"></a>'))
        finally:
            shutil.rmtree(folder)

    def test_without_the_file_the_transcription_stands(self):
        with unittest.mock.patch.dict('os.environ', {'ATRIUM_PRIVATE': '/nonexistent'}):
            fix = private.corrections('didache')
        self.assertFalse(fix)
        self.assertIsNone(fix.record())
        self.assertIn('δύο εἰσί·', didache.pages(self.rows, fix)[0]['blocks'][1]['t'])

    def test_the_private_folder_stays_out_of_git(self):
        self.assertIn('/private/', (ROOT / '.gitignore').read_text().split())

class Gate(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        (self.root / 'src/lib').mkdir(parents=True)
        (self.root / 'src/lib/deuterocanon.json').write_text('[]')
        for name in review.NOTICES:
            folder = self.root / 'data/library' / name
            folder.mkdir(parents=True)
            (folder / 'work.json').write_text(json.dumps({'id': name, 'editions': []}))

    def tearDown(self):
        shutil.rmtree(self.root)

    def work(self, status):
        folder = self.root / 'data/library/didache'
        folder.mkdir(parents=True, exist_ok=True)
        (folder / 'work.json').write_text(json.dumps({'id': 'didache', 'editions': [{'id': 'lake-1912-grc', 'status': status}]}))
        (folder / 'lake-1912-grc.json').write_text('{}')
        (self.root / 'data/library/sources').mkdir(exist_ok=True)
        (self.root / 'data/library/sources/first1k-didache.json').write_text('{}')

    def test_notices_alone(self):
        review.review(self.root)

    def test_held_edition_may_be_prepared(self):
        self.work('held')
        review.review(self.root)

    def test_published_edition_is_refused(self):
        self.work('published')
        with self.assertRaises(SystemExit):
            review.review(self.root)

    def test_stray_file_is_refused(self):
        (self.root / 'data/library/notes.txt').write_text('')
        with self.assertRaises(SystemExit):
            review.review(self.root)


if __name__ == '__main__':
    unittest.main()
