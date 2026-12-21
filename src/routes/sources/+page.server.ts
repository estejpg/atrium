import sources from '../../../data/sources.json';
import report from '../../../docs/verification.json';

type File = { url: string; file: string; sha256?: string; files?: Record<string, string> };
type Source = { id: string; title: string; what: string; edition: string; licence: string; proof: string; note: string; status: string; retrieved: string; files: File[] };
type Check = { match?: number; of?: number; percent?: number; count?: number };
export const load = () => ({
	sources: sources as unknown as Source[],
	// the list of differences stays in the repository; the page needs the totals
	checks: Object.entries(report as Record<string, Check>).map(([name, r]) => ({ name, match: r.match, of: r.of, percent: r.percent, count: r.count }))
});
