import { handle, json, options } from '../lib/http.js';
import { verifyGateway } from '../lib/trust.js';

export const GET = handle(async () => json(await verifyGateway(), 200, { 'Cache-Control': 'no-store' }));
export const OPTIONS = options;
