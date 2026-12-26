import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import catalog from './src/lib/works.json' with { type: 'json' };

export default {
	plugins: [
		sveltekit({
			prerender: {
				// The reader resolves verse ranges such as #14-18.
				handleMissingId: 'ignore',
				concurrency: 6,
				handleUnseenRoutes({ routes, message }) {
					// Catalog notices have contents but no readable pages.
					if (routes.length !== 1 || routes[0] !== '/read/[work]/[page]' ||
						catalog.works.some((w) => w.n || 'first' in w || w.eds.length)) {
						throw new Error(message);
					}
				}
			},
			adapter: adapter({ fallback: '404.html' })
		})
	]
};
