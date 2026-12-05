import { cityStats } from '../lib/features.js';
import { handle, json, options } from '../lib/http.js';

export const GET = handle(async (req) => {
  const force = new URL(req.url).searchParams.get('refresh') === '1';
  return json(await cityStats(force), 200, { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' });
});
export const OPTIONS = options;
