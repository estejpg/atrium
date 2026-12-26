// Only the prerender path reads files. The client uses Web Crypto.
declare module 'node:fs/promises' {
	export function readFile(path: string, encoding: 'utf8'): Promise<string>;
}
