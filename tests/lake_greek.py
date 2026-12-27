"""The Apostolic Fathers importer, on synthetic inputs only. No network or saved editions."""
import io
import os
import unittest.mock
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / 'pipeline' / sub) for sub in ('library', 'library/importers')]
import lake  # noqa: E402
import private  # noqa: E402

TEI = ('<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><div type="edition"><pb n="172"/>'
       '<div type="textpart" subtype="epistle" n="1"><head>ΠΡΟΣ ΕΦΕΣΙΟΥΣ</head>'
       '<div type="textpart" subtype="chapter" n="praef"><div type="textpart" subtype="section" n="1"><p> Ἰγνάτιος: χαίρειν. </p></div></div>'
       '<div type="textpart" subtype="chapter" n="1"><div type="textpart" subtype="section" n="1"><p> δἰ αὐτοῦ <note>Rom. 8, 5</note>καὶ <pb n="174"/>'
       'ἵν᾽ ἔλθω. </p></div></div></div></div></body></text></TEI>')


class Importer(unittest.TestCase):
    def test_letters_greetings_and_pages(self):
        rows, heads = lake.chapters(io.StringIO(TEI))
        self.assertEqual(heads, {'1': 'ΠΡΟΣ ΕΦΕΣΙΟΥΣ'})
        self.assertEqual([(l, c, [(s, pg) for s, pg, *_ in secs]) for l, c, secs in rows], [('1', 'praef', [('1', '172')]), ('1', '1', [('1', '172')])])
        self.assertEqual(lake.pid('praef'), '0')

    def test_marks_typed_for_elision(self):
        rows, _ = lake.chapters(io.StringIO(TEI))
        self.assertEqual(lake.tidy(rows[1][2][0][2]), 'δι’ αὐτοῦ\ue001καὶ ἵν’ ἔλθω.')
        self.assertEqual(lake.tidy('Ἰγνάτιος: καθ\u0313 ἡμέραν, παῤ ὑμῶν'), 'Ἰγνάτιος· καθ’ ἡμέραν, παρ’ ὑμῶν')
        self.assertEqual(lake.tidy('Ἰγνάτιος, ἵν\u1fbd, ἐάν'), 'Ἰγνάτιος, ἵν’, ἐάν')

    def test_beta_code_in_notes(self):
        self.assertEqual(lake.greek_notes('e)n h(mw=n qeo/s Sg, *)ihsou=s'), 'ἐν ἡμῶν θεός Sg, Ἰησοῦς')
        self.assertEqual(lake.greek_notes('(which omits v. 20) and A) B(c)'), '(which omits v. 20) and A) B(c)')
        # a capital typed with its marks after the letter, as the transcriber often did
        self.assertEqual(lake.greek_notes('τῷ *mwush=| NC; *xristo\\s υἱὸς *dauei/d; *a and *sg'), 'τῷ Μωυσῇ NC; Χριστὸς υἱὸς Δαυείδ; *a and *sg')

    def test_margins_and_footnotes(self):
        for note in ('Mt. 5, 5; Ps. 36, 11', 'I Pet. 1, 8', 'cf. Mt. 5, 23. 24', 'Cf. Phil. 4, 15', 'Barnabas iv. 9'):
            self.assertTrue(lake.MARGIN.match(note), note)
        for note in ('So A and a quotation in Severus.', 'ἡμῶν C.', 'C reads σύ'):
            self.assertFalse(lake.MARGIN.match(note), note)

    def test_latin_typed_on_a_greek_keyboard(self):
        word = 'σε#3υιμινι'.replace('#3', 'q').translate(lake.LATIN)
        self.assertEqual(word, 'sequimini')
        self.assertEqual('Ωαλεντε θυι ξοντριστατυς'.translate(lake.LATIN), 'Valente qui contristatus')


    def test_corrections_are_not_in_the_importer(self):
        self.assertFalse(hasattr(lake, 'CORRECTIONS'))
        with unittest.mock.patch.dict(os.environ, {'ATRIUM_PRIVATE': '/nonexistent'}):
            self.assertFalse(private.available())
            self.assertFalse(private.corrections('ignatius'))


if __name__ == '__main__':
    unittest.main()
