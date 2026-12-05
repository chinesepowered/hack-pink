import { hoodDetail } from '../lib/features.js';
import { HOOD_IDS } from '../lib/geo.js';
import { handle, HttpError, json, options } from '../lib/http.js';

export const GET = handle(async (req) => {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!HOOD_IDS.has(id)) throw new HttpError(400, 'Unknown neighborhood');
  return json(await hoodDetail(id));
});
export const OPTIONS = options;
