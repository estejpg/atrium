import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

export default {
	plugins: [
		sveltekit({
		// verse addresses such as #14-18 are read by the reader, not by the browser
		prerender: { handleMissingId: 'ignore', concurrency: 6 },
			adapter: adapter({ fallback: '404.html' })
		})
	]
};
