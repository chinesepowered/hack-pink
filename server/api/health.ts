import { handle, json } from '../lib/http.js';
import { llmInfo } from '../lib/llm.js';

export const GET = handle(async () => json({ ok: true, llm: llmInfo(), time: new Date().toISOString() }));
