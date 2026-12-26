/** Puts the evidence for one word (pipeline/words.py) into plain sentences. Nothing is settled here: where sources differ, both are said. */
import type { Evidence, Row } from './data.ts';

export const SOURCE = { n1904: 'Nestle 1904', oshb: 'Open Scriptures', step: 'STEPBible' } as const;
export const EDITION: Record<string, string> = { NA28: 'Nestle-Aland 28', NA27: 'Nestle-Aland 27', Tyn: 'Tyndale House', SBL: 'SBL', WH: 'Westcott and Hort', Treg: 'Tregelles', TR: 'Textus Receptus', Byz: 'Byzantine' };

/** A Hebrew word taken apart: each piece as written, with what it is. */
export function pieces(row: Row, ev: Evidence): { text: string; is: string }[] {
	if (!row[1]) return [];
	const text = row[1][0].split('/'), is = (ev.parsing[row[1][2]] ?? '').split(' + ');
	return text.length > 1 && text.length === is.length ? text.map((t, i) => ({ text: t, is: is[i] })) : [];
}

/** Which printed Greek editions have the word. Null when STEPBible's table was not matched to it. */
export function printed(row: Row, ev: Evidence): { have: string[]; lack: string[] } | null {
	if (!ev.editions || !row[4]) return null;
	const bits = row[4];
	const have = ev.editions.filter((_, i) => bits & (1 << i)), lack = ev.editions.filter((_, i) => !(bits & (1 << i)));
	return { have, lack };
}

export type Check = { ok: boolean; text: string };
/** What the separate sources say of the parsing and the number: agreement, a broader label, or a conflict. */
export function checks(row: Row, ev: Evidence, s: string): Check[] {
	const out: Check[] = [], name = ev.editions ? SOURCE.n1904 : SOURCE.oshb, p = row[3], other = row[2] || {};
	if (p === 1) out.push({ ok: true, text: `${name} parses it the same way.` });
	else if (Array.isArray(p)) out.push({ ok: false, text: `${name} ${p[0] === 2 ? 'files it differently' : 'parses it otherwise'}: ${ev.parsing[p[1]] || p[1]}.` });
	else out.push({ ok: false, text: `Not found in ${name}, so its parsing rests on the Berean table alone.` });
	const differ = (Object.keys(other) as (keyof typeof SOURCE)[]).filter((k) => other[k]);
	for (const k of differ) out.push({ ok: false, text: `${SOURCE[k]} numbers it ${plain(other[k]!)}.` });
	if (s && !differ.length && p) out.push({ ok: true, text: `${name}${row[0] ? ' and STEPBible give' : ' gives'} it the same Strong’s number.` });
	return out;
}
/** G0025 as the reader writes it, G25. */
export const plain = (n: string) => n.split('+').map((x) => x.replace(/^([GH])0+/, '$1')).join(' + ');

/** How the English of the verse carries a word that has none of its own. */
export function carried(state: number, row: Row | undefined): string {
	const tie = row?.[5] ? `“${row[5][0]}”` : '';
	if (state === 1) return tie ? `The Berean table marks it untranslated; Clear Bible’s links tie it to ${tie}.` : 'Not translated in the BSB.';
	if (state === 2) return tie ? `Carried by a neighbouring word’s English. Clear Bible’s hand-made links tie it to ${tie}.` : 'Carried by the English of a neighbouring word. Which one is not recorded.';
	if (state === 3) return tie ? `The Berean table leaves its English blank; Clear Bible’s links tie it to ${tie}.` : 'The Berean table leaves its English blank, so how the BSB renders it is not known.';
	return '';
}
