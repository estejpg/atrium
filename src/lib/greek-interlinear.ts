import type { Token } from './bible.ts';

/**
 * Typed provenance, edition-identity, and alignment classification helpers for
 * Atrium's Greek New Testament interlinear and word-study layer.
 *
 * Uses type-only imports from `./bible.ts` so it fits Atrium's Token tuple format
 * without altering existing reader files or introducing build-time coupling.
 * Edition ids are those of data/sources.json: `grc` (the Nestle base text in the Berean tables), `n1904`.
 * Strong's numbers are unpadded, as in Atrium's tokens (G26, G2264G).
 */

export type DataLayerKind = 'base_text' | 'annotations' | 'alignment' | 'lexicon';

export type CommercialStatus = 'allowed' | 'conditional' | 'restricted' | 'unknown';

export interface SourceProvenance {
	layer: DataLayerKind;
	sourceId: string;
	editionId: string;
	title: string;
	licence: string;
	proof: string;
	attribution?: string;
	commercialStatus: CommercialStatus;
	shareAlike?: boolean;
	synthetic?: boolean;
}

export interface GreekVerseProvenance {
	baseText: SourceProvenance;
	annotations: SourceProvenance;
	alignment: SourceProvenance;
	lexicon: SourceProvenance;
}

export type AlignmentStatus =
	| 'aligned'
	| 'many_to_one'
	| 'one_to_many'
	| 'many_to_many'
	| 'untranslated'
	| 'carried_by_phrase'
	| 'unresolved_carrier'
	| 'unmatched_greek'
	| 'unmatched_english'
	| 'missing_lexical_id';

export interface ClassifiedToken {
	english: string;
	original: string;
	bareOriginal: string;
	transliteration: string;
	morph: string;
	parseLabel: string;
	strongs: string;
	order: number;
	status: AlignmentStatus;
	missingLexicalId: boolean;
	supplied: boolean;
}

export interface VerseEditionMeta {
	ref: string;
	baseEdition: string;
	targetEdition: string;
	alignmentBaseEdition?: string;
}

export interface EditionCompatibilityResult {
	compatible: boolean;
	expectedEdition: string;
	actualEdition: string;
	reason?: string;
}

export interface VerseInterlinearInspection {
	ref: string;
	baseEdition: string;
	targetEdition: string;
	editionMismatch: boolean;
	editionNotice?: string;
	tokens: ClassifiedToken[];
	unmatchedGreekCount: number;
	unmatchedEnglishCount: number;
	untranslatedCount: number;
	unresolvedCarrierCount: number;
	missingLexicalIdCount: number;
}

const TRAILING_PUNCT = /[׃׀.,;·:;\s]+$/;

export const stripGreekPunctuation = (surface: string): string =>
	surface.normalize('NFC').replace(TRAILING_PUNCT, '').trim();

/**
 * Guard against applying an alignment or annotation payload built for one Greek
 * base edition (e.g. `sblgnt`) onto a chapter rendered from another (`grc`).
 */
export function checkEditionCompatibility(
	expectedEdition: string,
	actualEdition: string
): EditionCompatibilityResult {
	const exp = expectedEdition.trim();
	const act = actualEdition.trim();
	if (!exp || !act) {
		return {
			compatible: false,
			expectedEdition: exp,
			actualEdition: act,
			reason: 'Both expected and actual edition identifiers must be present.'
		};
	}
	if (exp !== act) {
		return {
			compatible: false,
			expectedEdition: exp,
			actualEdition: act,
			reason: `Edition mismatch: expected "${exp}" but received "${act}".`
		};
	}
	return { compatible: true, expectedEdition: exp, actualEdition: act };
}

/**
 * Bridge Atrium's compact `Token` tuple into explicit alignment & lexical
 * classification without mutating the existing tuple format.
 *
 * Atrium Token tuple layout (see `src/lib/bible.ts`):
 *   [0] English, [1] before, [2] after, [3] original, [4] translit,
 *   [5] parsing code, [6] Strong's, [7] original order, [8] state,
 *   [9] supplied?, [10] note?
 */
export function classifyAtriumToken(
	token: Token,
	parses: Record<string, string>
): ClassifiedToken {
	const [english, , , original, translit, morph, strongs, order, state, supplied] = token;
	const cleanEnglish = (english ?? '').trim();
	const cleanOrig = (original ?? '').normalize('NFC').trim();
	const bareOriginal = stripGreekPunctuation(cleanOrig);
	const hasGreek = bareOriginal.length > 0;
	const hasEnglish = cleanEnglish.length > 0;
	const missingLexicalId = hasGreek && !(strongs ?? '').trim();

	let status: AlignmentStatus;
	if (!hasGreek && hasEnglish) {
		status = 'unmatched_english';
	} else if (hasGreek && state === 1) {
		status = 'untranslated';
	} else if (hasGreek && state === 2) {
		status = 'carried_by_phrase';
	} else if (hasGreek && !hasEnglish) {
		status = 'unmatched_greek';
	} else if (missingLexicalId) {
		status = 'missing_lexical_id';
	} else {
		status = 'aligned';
	}

	return {
		english: cleanEnglish,
		original: cleanOrig,
		bareOriginal,
		transliteration: (translit ?? '').normalize('NFC').trim(),
		morph: (morph ?? '').trim(),
		parseLabel: parses[morph] ?? '',
		strongs: (strongs ?? '').trim(),
		order,
		status,
		missingLexicalId,
		supplied: Boolean(supplied && supplied.trim())
	};
}

/**
 * Inspect an Atrium verse token list for unmatched words, unresolved carried phrases
 * (a `state === 2` token when no aligned English carrier exists in the verse), missing
 * lexical IDs, and cross-edition mismatches.
 */
export function inspectVerseInterlinear(
	tokens: Token[],
	parses: Record<string, string>,
	meta: VerseEditionMeta
): VerseInterlinearInspection {
	const alignmentEdition = meta.alignmentBaseEdition ?? meta.baseEdition;
	const compat = checkEditionCompatibility(meta.baseEdition, alignmentEdition);

	const rawClassified = tokens.map((t) => classifyAtriumToken(t, parses));
	const hasEnglishCarrier = rawClassified.some(
		(t) => t.english.length > 0 && (t.status === 'aligned' || t.status === 'missing_lexical_id')
	);

	const classified = rawClassified.map((t): ClassifiedToken => {
		if (t.status === 'carried_by_phrase' && !hasEnglishCarrier) {
			return { ...t, status: 'unresolved_carrier' };
		}
		return t;
	});

	return {
		ref: meta.ref,
		baseEdition: meta.baseEdition,
		targetEdition: meta.targetEdition,
		editionMismatch: !compat.compatible,
		editionNotice: compat.reason,
		tokens: classified,
		unmatchedGreekCount: classified.filter((t) => t.status === 'unmatched_greek').length,
		unmatchedEnglishCount: classified.filter((t) => t.status === 'unmatched_english').length,
		untranslatedCount: classified.filter((t) => t.status === 'untranslated').length,
		unresolvedCarrierCount: classified.filter((t) => t.status === 'unresolved_carrier').length,
		missingLexicalIdCount: classified.filter((t) => t.missingLexicalId).length
	};
}

/**
 * Format separate, transparent provenance lines for base text, annotations,
 * alignment, and lexicon—matching Atrium's minimalist attribution conventions.
 */
export function formatProvenanceLine(provenance: GreekVerseProvenance): string {
	const layers: [string, SourceProvenance][] = [
		['Text', provenance.baseText],
		['Morphology', provenance.annotations],
		['Alignment', provenance.alignment],
		['Lexicon', provenance.lexicon]
	];
	return layers
		.map(([label, src]) => {
			const syn = src.synthetic ? ' [synthetic fixture]' : '';
			return `${label}: ${src.title} (${src.editionId}, ${src.licence})${syn}`;
		})
		.join(' · ');
}

/**
 * Where a chapter's Greek differs in wording from a reference edition, as pipeline/greek.py writes it
 * (static/data/nestle/<book>/<chapter>.json). One entry per run of differences in a verse:
 * [kind, index, count, our words, their words, word before], where index and count place the run among the
 * verse's Greek words in Greek order. kind: 'r' reads other words, 'o' omits, 'v' omits the whole verse,
 * 'a' adds (after `before`, or at the start), 'e' prints Mark's shorter ending after the verse.
 */
export type Difference = [kind: 'r' | 'o' | 'v' | 'a' | 'e', index: number, count: number, ours: string, theirs: string, before: string];

export interface EditionDifferences {
	base: string;
	reference: string;
	v: Record<string, Difference[]>;
}

/** The chapter's differences by verse, or null when the file was built against another base text. */
export function differencesFor(file: EditionDifferences, base: string): Record<string, Difference[]> | null {
	return checkEditionCompatibility(base, file.base).compatible ? file.v : null;
}

/** A note as text, with each run of Greek marked so the page can set its language. */
export type NotePart = { text: string; greek?: true };

export function describeDifferences(reference: string, ds: Difference[]): NotePart[] {
	const g = (text: string): NotePart => ({ text, greek: true });
	const t = (text: string): NotePart => ({ text });
	const parts: NotePart[] = [t(`${reference} `)];
	ds.forEach(([kind, , , ours, theirs, before], i) => {
		if (i) parts.push(t('; '));
		if (kind === 'r') parts.push(t('reads '), g(theirs), t(' for '), g(ours));
		else if (kind === 'o') parts.push(t('omits '), g(ours));
		else if (kind === 'v') parts.push(t('omits this verse'));
		else if (kind === 'a') parts.push(t('adds '), g(theirs), ...(before ? [t(' after '), g(before)] : [t(' at the start')]));
		else parts.push(t('also prints the shorter ending after this verse: '), g(theirs));
	});
	parts.push(t('.'));
	return parts;
}
