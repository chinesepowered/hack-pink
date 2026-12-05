import { ask } from '../lib/features.js';
import { body, handle, json, options } from '../lib/http.js';

/** Private vibe match. The request body is never written to storage or logs. */
export const POST = handle(async (req) => json(await ask(await body<any>(req)), 200, { 'Cache-Control': 'no-store' }));
export const OPTIONS = options;
