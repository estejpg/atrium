import assert from 'node:assert/strict';
/* Neon's helpers, and the same helpers on every New Testament chapter Atrium builds. Needs `npm run data` first.
   Run with:  node --test tests/greek_interlinear.test.ts   (or npm test) */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import type { Token } from '../src/lib/bible.ts';
import {
	checkEditionCompatibility,
	classifyAtriumToken,
	describeDifferences,
	differencesFor,
	formatProvenanceLine,
	inspectVerseInterlinear,
	stripGreekPunctuation,
	type Difference,
	type EditionDifferences,
	type GreekVerseProvenance
} from '../src/lib/greek-interlinear.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = resolve(HERE, '../data/fixtures/greek_interlinear.json');
const DATA = resolve(HERE, '../static/data');
type Chapter = { b: string; c: number; lang: string[]; blocks: { r?: { v: number; t: Token[] }[] }[]; p: Record<string, string> };

describe('greek-interlinear domain helpers', () => {
	const parses: Record<string, string> = {
		'N-NMS': 'Noun - Nominative Masculine Singular',
		'Art-NMS': 'Article - Nominative Masculine Singular',
		'V-IIA-3S': 'Verb - Imperfect Indicative Active - 3rd Person Singular',
		Conj: 'Conjunction',
		Part: 'Particle'
	};

	it('classifies standard, untranslated, carried, unmatched, and unnumbered Atrium tokens', () => {
		const aligned: Token = ['Word', '', ',', 'Λόγος,', 'Logos', 'N-NMS', 'G3056', 4, 0];
		const untranslated: Token = ['', '', '', 'δὲ', 'de', 'Conj', 'G1161', 0, 1];
		const carried: Token = ['', '', '', 'ὁ', 'ho', 'Art-NMS', 'G3588', 3, 2];
		const unmatchedGreek: Token = ['', '', '', 'καί', 'kai', 'Conj', 'G2532', 5, 0];
		const unmatchedEnglish: Token = ['indeed', '', '', '', '', '', '', -1, 0, '[indeed]'];
		const missingLexical: Token = ['behold', '', '', 'ἰδού', 'idou', 'Part', '', 6, 0];

		const rAligned = classifyAtriumToken(aligned, parses);
		assert.equal(rAligned.status, 'aligned');
		assert.equal(rAligned.bareOriginal, 'Λόγος');
		assert.equal(rAligned.parseLabel, parses['N-NMS']);
		assert.equal(rAligned.missingLexicalId, false);

		assert.equal(classifyAtriumToken(untranslated, parses).status, 'untranslated');
		assert.equal(classifyAtriumToken(carried, parses).status, 'carried_by_phrase');
		assert.equal(classifyAtriumToken(unmatchedGreek, parses).status, 'unmatched_greek');

		const rUnmatchedEng = classifyAtriumToken(unmatchedEnglish, parses);
		assert.equal(rUnmatchedEng.status, 'unmatched_english');
		assert.equal(rUnmatchedEng.supplied, true);

		const rMissingLex = classifyAtriumToken(missingLexical, parses);
		assert.equal(rMissingLex.status, 'missing_lexical_id');
		assert.equal(rMissingLex.missingLexicalId, true);
	});

	it('detects unresolved carried phrases and unmatched words in a verse', () => {
		const tokens: Token[] = [
			['', '', '', 'δὲ', 'de', 'Conj', 'G1161', 0, 1],
			['', '', '', 'βασιλέως', 'basileōs', 'N-NMS', 'G0935', 1, 2],
			['', '', '', 'ἰδού', 'idou', 'Part', '', 2, 0],
			['indeed', '', '', '', '', '', '', -1, 0, '[indeed]']
		];

		const report = inspectVerseInterlinear(tokens, parses, {
			ref: 'matthew 2:1',
			baseEdition: 'grc',
			targetEdition: 'bsb',
			alignmentBaseEdition: 'grc'
		});

		assert.equal(report.editionMismatch, false);
		assert.equal(report.untranslatedCount, 1);
		assert.equal(report.unresolvedCarrierCount, 1);
		assert.equal(report.unmatchedGreekCount, 1);
		assert.equal(report.unmatchedEnglishCount, 1);
		assert.equal(report.missingLexicalIdCount, 1);
	});

	it('flags edition mismatches instead of silently applying a foreign alignment layer', () => {
		const tokens: Token[] = [['Word', '', '', 'Λόγος', 'Logos', 'N-NMS', 'G3056', 0, 0]];

		const mismatch = inspectVerseInterlinear(tokens, parses, {
			ref: 'john 1:1',
			baseEdition: 'grc',
			targetEdition: 'bsb',
			alignmentBaseEdition: 'sblgnt'
		});

		assert.equal(mismatch.editionMismatch, true);
		assert.match(mismatch.editionNotice ?? '', /Edition mismatch/);

		const emptyCheck = checkEditionCompatibility('grc', '');
		assert.equal(emptyCheck.compatible, false);
	});

	it('formats separate provenance lines per data layer and stays in sync with the fixture', () => {
		const fixture = JSON.parse(readFileSync(FIXTURE_PATH, 'utf-8'));
		assert.match(fixture.note, /not records/);
		assert.ok(Array.isArray(fixture.source_rights_cases));
		assert.ok(Array.isArray(fixture.edition_refs));
		assert.ok(fixture.source_rights_cases.some((r: { source_id: string }) => r.source_id === 'grc'));

		const provenance: GreekVerseProvenance = {
			baseText: {
				layer: 'base_text',
				sourceId: 'grc',
				editionId: 'grc',
				title: 'Greek New Testament',
				licence: 'Public Domain',
				proof: 'https://berean.bible/licensing.htm',
				commercialStatus: 'allowed'
			},
			annotations: {
				layer: 'annotations',
				sourceId: 'macula-greek',
				editionId: 'macula-greek-n1904',
				title: 'MACULA Greek',
				licence: 'CC BY 4.0',
				proof: 'https://github.com/Clear-Bible/macula-greek/blob/main/LICENSE.md',
				commercialStatus: 'conditional'
			},
			alignment: {
				layer: 'alignment',
				sourceId: 'synthetic-aln',
				editionId: 'synthetic-gnt-a',
				title: 'Synthetic Alignment',
				licence: 'Synthetic',
				proof: '',
				commercialStatus: 'allowed',
				synthetic: true
			},
			lexicon: {
				layer: 'lexicon',
				sourceId: 'abbott-smith',
				editionId: 'abbott-smith-1922-tei',
				title: 'Abbott-Smith',
				licence: 'Public Domain',
				proof: 'https://github.com/translatable-exegetical-tools/Abbott-Smith/blob/master/README.md',
				commercialStatus: 'allowed'
			}
		};

		const line = formatProvenanceLine(provenance);
		assert.match(line, /Text: Greek New Testament \(grc, Public Domain\)/);
		assert.match(line, /Morphology: MACULA Greek \(macula-greek-n1904, CC BY 4\.0\)/);
		assert.match(line, /Alignment: Synthetic Alignment \(synthetic-gnt-a, Synthetic\) \[synthetic fixture\]/);
		assert.match(line, /Lexicon: Abbott-Smith \(abbott-smith-1922-tei, Public Domain\)/);
		assert.equal(stripGreekPunctuation('πολύς;'), 'πολύς');
	});
});

describe('notes on where the Greek differs from Nestle 1904', () => {
	const ds: Difference[] = [
		['r', 1, 1, 'διεστείλατο', 'ἐπετίμησεν', ''],
		['o', 5, 2, 'τοῦ θεοῦ', '', ''],
		['a', 5, 0, '', 'Χριστὸς', 'Ἰησοῦς'],
		['a', 0, 0, '', 'καὶ', ''],
		['v', 0, 6, 'Καὶ ταῦτα εἰπὼν ἀπέλυσεν τὴν ἐκκλησίαν', '', ''],
		['e', 16, 0, '', 'Πάντα δὲ', 'σημείων']
	];

	it('describes each kind of difference, marking the Greek', () => {
		const parts = describeDifferences('Nestle 1904', ds);
		assert.equal(
			parts.map((p) => p.text).join(''),
			'Nestle 1904 reads ἐπετίμησεν for διεστείλατο; omits τοῦ θεοῦ; adds Χριστὸς after Ἰησοῦς; adds καὶ at the start; ' +
				'omits this verse; also prints the shorter ending after this verse: Πάντα δὲ.'
		);
		assert.deepEqual(parts.filter((p) => p.greek).map((p) => p.text), ['ἐπετίμησεν', 'διεστείλατο', 'τοῦ θεοῦ', 'Χριστὸς', 'Ἰησοῦς', 'καὶ', 'Πάντα δὲ']);
	});

	it('refuses notes built against another base text', () => {
		const file: EditionDifferences = { base: 'grc', reference: 'n1904', v: { '33': [ds[1]] } };
		assert.deepEqual(differencesFor(file, 'grc'), file.v);
		assert.equal(differencesFor(file, 'sblgnt'), null);
		assert.equal(differencesFor({ ...file, base: '' }, 'grc'), null);
	});
});

describe('on every New Testament chapter Atrium builds', () => {
	const chapters: Chapter[] = [];
	if (!existsSync(`${DATA}/bible/matthew/1.json`)) throw new Error('run `npm run data` first: these tests read the built chapters');
	const ids = JSON.parse(readFileSync(`${DATA}/library.json`, 'utf8')).map((b:{slug:string}) => b.slug);
	assert.equal(ids.length, 66);
	for (const slug of ids) {
		for (const f of readdirSync(`${DATA}/bible/${slug}`)) {
			const ch = JSON.parse(readFileSync(`${DATA}/bible/${slug}/${f}`, 'utf-8')) as Chapter;
			if (ch.lang.includes('grc')) chapters.push(ch);
		}
	}

	it('reads the token tuple of all 260 chapters, with no carried phrase left without English', () => {
		assert.equal(chapters.length, 260);
		const counts: Record<string, number> = {};
		const blank: string[] = [];
		let verses = 0, unresolved = 0;
		for (const ch of chapters) {
			const byVerse = new Map<number, Token[]>();
			for (const k of ch.blocks) for (const r of k.r ?? []) byVerse.set(r.v, [...(byVerse.get(r.v) ?? []), ...r.t]);
			for (const [v, ts] of byVerse) {
				verses++;
				const report = inspectVerseInterlinear(ts, ch.p, { ref: `${ch.b} ${ch.c}:${v}`, baseEdition: 'grc', targetEdition: 'bsb' });
				unresolved += report.unresolvedCarrierCount;
				for (const t of report.tokens) {
					counts[t.status] = (counts[t.status] ?? 0) + 1;
					if (t.status === 'unmatched_greek') blank.push(`${ch.b} ${ch.c}:${v} ${t.bareOriginal}`);
				}
			}
		}
		assert.equal(verses, 7941);
		assert.equal(unresolved, 0);
		assert.ok(counts.aligned > 100000 && counts.untranslated > 10000 && counts.carried_by_phrase > 5000, JSON.stringify(counts));
		// Six Greek words whose English the Berean tables leave blank without marking them untranslated.
		// They show a blank gloss in the interlinear; a fix in pipeline/build.py would bring this list to none.
		assert.deepEqual(blank.sort(), [
			'2-corinthians 12:4 καὶ', 'acts 4:25 τοῦ', 'luke 11:14 καὶ', 'luke 17:31 καὶ', 'mark 2:25 Καὶ', 'romans 3:25 τῇ'
		]);
	});

	it('has notes for every chapter, built against grc, and finds Matthew 6:33 without τοῦ θεοῦ in Nestle 1904', () => {
		let notes = 0;
		for (const ch of chapters) {
			const file = JSON.parse(readFileSync(`${DATA}/nestle/${ch.b}/${ch.c}.json`, 'utf-8')) as EditionDifferences;
			const v = differencesFor(file, 'grc');
			assert.ok(v, `${ch.b} ${ch.c}`);
			notes += Object.values(v).flat().length;
		}
		assert.ok(notes > 700, String(notes));
		const mt6 = differencesFor(JSON.parse(readFileSync(`${DATA}/nestle/matthew/6.json`, 'utf-8')), 'grc')!;
		assert.equal(describeDifferences('Nestle 1904', mt6['33']).map((p) => p.text).join(''), 'Nestle 1904 omits τοῦ θεοῦ.');
	});
});
