import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { byId, works, type Full, type Node } from '#lib/works.ts';

export const entries = () => works.map((w) => ({ work: w.id }));
export const load: PageLoad = async ({ params, fetch }) => {
	const w = byId.get(params.work);
	if (!w) error(404, 'There is no such work.');
	const read = async <T>(name: string): Promise<T> => { const r = await fetch(`/data/lib/${w.id}/${name}.json`); if (!r.ok) error(r.status, 'This work could not be loaded.'); return r.json(); };
	const [full, toc] = await Promise.all([read<Full>('work'), read<Node[]>('toc')]);
	return { w, full, toc };
};
