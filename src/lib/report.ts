/** A reader's way back to the editors: GitHub's "Report a wrong word" form (.github/ISSUE_TEMPLATE/wrong-word.yml),
 *  opened with the passage and what Atrium shows already filled in, so the report can be checked against the page scan. */

export const REPO = 'https://github.com/estejpg/atrium';
/** GitHub's form takes about 8,000 characters in its address; a long passage is cut well short of that. */
const MOST = 1500;

export function reportUrl(r: { title: string; where: string; shows?: string }): string {
	const u = new URL(`${REPO}/issues/new`);
	u.searchParams.set('template', 'wrong-word.yml');
	u.searchParams.set('title', `Wrong word: ${r.title}`);
	u.searchParams.set('where', r.where);
	if (r.shows) u.searchParams.set('shows', r.shows.length > MOST ? r.shows.slice(0, MOST - 1).trimEnd() + '…' : r.shows);
	return u.href;
}
