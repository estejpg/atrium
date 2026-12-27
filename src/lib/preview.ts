/** Link previews: what a chat app or social site shows when the address of a page is shared. */

/** The opening words of a text, cut at a word and closed with an ellipsis if they run past `max` characters. */
export function clip(text: string, max = 200): string {
	const t = text.replace(/\s+/g, ' ').trim();
	if (t.length <= max) return t;
	const cut = t.slice(0, max - 1), at = cut.lastIndexOf(' ');
	return (at > max / 2 ? cut.slice(0, at) : cut).replace(/[\s,;:—–-]+$/, '') + '…';
}
