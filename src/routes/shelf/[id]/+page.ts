import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { shelves } from '#lib/works.ts';

export const entries = () => shelves.map(({ id }) => ({ id }));
export const load: PageLoad = ({ params }) => ({ shelf: shelves.find((s) => s.id === params.id) ?? error(404, 'There is no such shelf.') });
