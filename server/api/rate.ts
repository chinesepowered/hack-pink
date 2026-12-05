import { rate } from '../lib/features.js';
import { body, handle, HttpError, json, options } from '../lib/http.js';

export const POST = handle(async (req) => {
  const input = await body<any>(req);
  try {
    return json(await rate(input));
  } catch (e: any) {
    if (e?.status === 400) throw new HttpError(400, e.message);
    throw e;
  }
});
export const OPTIONS = options;
