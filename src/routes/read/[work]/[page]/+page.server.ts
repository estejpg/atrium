// @ts-expect-error: runs while the site is built; the project has no types for Node
import { readFileSync } from 'node:fs';
import { works, type Node } from '#lib/works.ts';
import brief from '#lib/works.json';

const pages = (ns: Node[]): string[] => ns.flatMap((n) => [...(n.page ? [n.page] : []), ...pages(n.kids ?? [])]);
/** Every page of every work, from the files pipeline/library/build.py wrote. */
export const entries = () => {
	if ('held' in brief) throw new Error('src/lib/works.json lists held editions. Run npm run library, then build again.');
	return works.filter((w) => w.first).flatMap((w) => pages(JSON.parse(readFileSync(`static/data/lib/${w.id}/toc.json`, 'utf8'))).map((page) => ({ work: w.id, page })));
};
