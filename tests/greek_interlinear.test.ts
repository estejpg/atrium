import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import type { Token } from '../src/lib/bible.ts';
import {
	checkEditionCompatibility,
	classifyAtriumToken,
	formatProvenanceLine,
	inspectVerseInterlinear,
	stripGreekPunctuation,
	type GreekVerseProvenance
} from '../src/lib/greek-interlinear.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = resolve(HERE, '../data/fixtures/greek_interlinear_synthetic.json');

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
			baseEdition: 'berean-gnt-nestle',
			targetEdition: 'bsb',
			alignmentBaseEdition: 'berean-gnt-nestle'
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
			baseEdition: 'berean-gnt-nestle',
			targetEdition: 'bsb',
			alignmentBaseEdition: 'sblgnt-v1.2'
		});

		assert.equal(mismatch.editionMismatch, true);
		assert.match(mismatch.editionNotice ?? '', /Edition mismatch/);

		const emptyCheck = checkEditionCompatibility('berean-gnt-nestle', '');
		assert.equal(emptyCheck.compatible, false);
	});

	it('formats separate provenance lines per data layer and stays in sync with synthetic fixture', () => {
		const fixture = JSON.parse(readFileSync(FIXTURE_PATH, 'utf-8'));
		assert.equal(fixture.synthetic, true);
		assert.ok(Array.isArray(fixture.source_rights_cases));
		assert.ok(Array.isArray(fixture.edition_comparisons));

		const provenance: GreekVerseProvenance = {
			baseText: {
				layer: 'base_text',
				sourceId: 'bsb-bgb',
				editionId: 'berean-gnt-nestle',
				title: 'Berean Greek Bible',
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
		assert.match(line, /Text: Berean Greek Bible \(berean-gnt-nestle, Public Domain\)/);
		assert.match(line, /Morphology: MACULA Greek \(macula-greek-n1904, CC BY 4\.0\)/);
		assert.match(line, /Alignment: Synthetic Alignment \(synthetic-gnt-a, Synthetic\) \[synthetic fixture\]/);
		assert.match(line, /Lexicon: Abbott-Smith \(abbott-smith-1922-tei, Public Domain\)/);
		assert.equal(stripGreekPunctuation('πολύς;'), 'πολύς');
	});
});
