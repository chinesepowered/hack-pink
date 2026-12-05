/**
 * Provider-agnostic LLM layer.
 *   LLM_PROVIDER=trustedrouter → qwen/qwen4-max through TrustedRouter's attested gateway with a
 *     fail-closed privacy floor (provider.min_privacy), and the native Decide API for typed decisions.
 *   LLM_PROVIDER=wandb (dev)  → OpenAI-compatible W&B Inference, thinking off; decisions are emulated.
 * Every result carries an honest receipt describing where it ran.
 */
import { env, isTrustedRouter } from './env.js';

export interface Receipt {
  provider: string;
  model: string;
  privateRoute: boolean;
  route: string;
  attested: boolean;
  servedBy?: string;
  ms: number;
  costUsd: number | null;
  stored: false;
}

type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

function receipt(ms: number, extra: Partial<Receipt> = {}): Receipt {
  const tr = isTrustedRouter();
  const floor = env.llm.minPrivacy;
  return {
    provider: tr ? 'TrustedRouter' : env.llm.provider === 'wandb' ? 'W&B Inference' : env.llm.provider,
    model: env.llm.model,
    privateRoute: tr && ['no_store', 'zdr', 'confidential'].includes(floor),
    route: tr ? `attested gateway · min_privacy=${floor} (fails closed)` : 'dev route (not private)',
    attested: tr,
    ms,
    costUsd: null,
    stored: false,
    ...extra,
  };
}

async function post(url: string, body: unknown, timeoutMs: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: ctl.signal,
      headers: { Authorization: `Bearer ${env.llm.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`LLM ${res.status}: ${JSON.stringify(data?.error ?? data).slice(0, 300)}`);
    return data;
  } finally {
    clearTimeout(t);
  }
}

export function parseJson<T = any>(text: string): T {
  const cleaned = text.replace(/^[\s\S]*?```(?:json)?/i, (m) => (m.includes('```') ? '' : m)).replace(/```[\s\S]*$/, '');
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]) as T;
    throw new Error('Model did not return JSON');
  }
}

export async function chat(messages: Msg[], opts: { maxTokens?: number; json?: boolean; temperature?: number; timeoutMs?: number } = {}) {
  if (!env.llm.key) throw new Error('LLM_API_KEY is not set');
  const t0 = Date.now();
  const body: Record<string, unknown> = {
    model: env.llm.model,
    messages,
    max_tokens: opts.maxTokens ?? 500,
    temperature: opts.temperature ?? 0.4,
  };
  if (opts.json) body.response_format = { type: 'json_object' };
  if (isTrustedRouter()) {
    body.provider = { min_privacy: env.llm.minPrivacy };
    body.reasoning = { enabled: false };
    body.usage = { include: true };
  } else {
    body.chat_template_kwargs = { enable_thinking: false };
  }
  const data = await post(`${env.llm.baseUrl}/chat/completions`, body, opts.timeoutMs ?? 45000);
  const text: string = data?.choices?.[0]?.message?.content ?? '';
  const routing = data?.trustedrouter?.routing;
  return {
    text: text.trim(),
    receipt: receipt(Date.now() - t0, {
      servedBy: routing?.selected_provider ?? data?.provider ?? undefined,
      costUsd: typeof data?.usage?.cost === 'number' ? data.usage.cost : null,
    }),
  };
}

export async function chatJson<T>(messages: Msg[], opts: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {}) {
  const r = await chat(messages, { ...opts, json: true });
  return { data: parseJson<T>(r.text), receipt: r.receipt };
}

/* ---------------- Decide (typed answers with probabilities) ---------------- */

export type Question =
  | { type: 'boolean'; instructions: string; criteria?: { true?: string; false?: string } }
  | { type: 'choice'; instructions?: string; criteria: Record<string, string> }
  | { type: 'score'; instructions?: string; criteria: string[] };

export type Answer =
  | { type: 'boolean'; probability: number }
  | { type: 'choice'; choice: string; probabilities: Record<string, number> }
  | { type: 'score'; score: number; probabilities: Record<string, number> };

/** TrustedRouter's native Decide API when available; otherwise a JSON emulation with the same output shape. */
export async function decide(state: unknown, questions: Record<string, Question>, opts: { timeoutMs?: number } = {}) {
  const t0 = Date.now();
  if (isTrustedRouter()) {
    const base = env.llm.baseUrl.replace(/\/v1$/, '');
    const data = await post(
      `${base}/api/alpha/decide`,
      { model: env.llm.model, state, questions, provider: { min_privacy: env.llm.minPrivacy } },
      opts.timeoutMs ?? 45000,
    );
    return {
      answers: data.answers as Record<string, Answer>,
      receipt: receipt(Date.now() - t0, { servedBy: data?.trustedrouter?.routing?.selected_provider, route: `Decide API · min_privacy=${env.llm.minPrivacy}` }),
      native: true,
    };
  }
  const spec = Object.entries(questions).map(([k, q]) => {
    if (q.type === 'boolean') return `"${k}": boolean — ${q.instructions}${q.criteria ? ` (true = ${q.criteria.true ?? 'yes'}; false = ${q.criteria.false ?? 'no'})` : ''}. Output {"probability": p}`;
    if (q.type === 'choice') return `"${k}": choice — ${q.instructions ?? ''} Options: ${Object.entries(q.criteria).map(([o, d]) => `${o} (${d})`).join('; ')}. Output {"probabilities": {option: p, …}} summing to 1`;
    return `"${k}": score — ${q.instructions ?? ''} Levels low→high: ${q.criteria.map((c, i) => `${i}=${c}`).join(', ')}. Output {"probabilities": {"0": p, …}} summing to 1`;
  });
  const { data } = await chatJson<Record<string, any>>(
    [
      { role: 'system', content: 'You answer typed decision questions about a given state. Reply with one JSON object keyed by question name. Probabilities are numbers between 0 and 1.' },
      { role: 'user', content: `STATE:\n${typeof state === 'string' ? state : JSON.stringify(state)}\n\nQUESTIONS:\n${spec.join('\n')}` },
    ],
    { maxTokens: 120 + 60 * Object.keys(questions).length, temperature: 0, timeoutMs: opts.timeoutMs },
  );
  const answers: Record<string, Answer> = {};
  for (const [k, q] of Object.entries(questions)) {
    const a = data?.[k] ?? {};
    if (q.type === 'boolean') {
      const p = Number(a.probability ?? (a === true ? 1 : 0));
      answers[k] = { type: 'boolean', probability: Math.min(1, Math.max(0, isFinite(p) ? p : 0)) };
    } else {
      const keys = q.type === 'choice' ? Object.keys(q.criteria) : q.criteria.map((_, i) => String(i));
      const raw = keys.map((o) => Math.max(0, Number(a.probabilities?.[o] ?? 0) || 0));
      const sum = raw.reduce((s, x) => s + x, 0) || 1;
      const probs = Object.fromEntries(keys.map((o, i) => [o, raw[i] / sum]));
      if (q.type === 'choice') {
        const choice = keys.reduce((b, o) => (probs[o] > probs[b] ? o : b), keys[0]);
        answers[k] = { type: 'choice', choice, probabilities: probs };
      } else {
        answers[k] = { type: 'score', score: keys.reduce((s, o, i) => s + i * probs[o], 0), probabilities: probs };
      }
    }
  }
  return { answers, receipt: receipt(Date.now() - t0, { route: 'dev route (decide emulated, not private)' }), native: false };
}

export const llmInfo = () => ({
  provider: isTrustedRouter() ? 'TrustedRouter' : env.llm.provider === 'wandb' ? 'W&B Inference' : env.llm.provider,
  model: env.llm.model,
  privateRoute: isTrustedRouter() && ['no_store', 'zdr', 'confidential'].includes(env.llm.minPrivacy),
  note: isTrustedRouter()
    ? `Every AI call goes through the attested gateway with min_privacy=${env.llm.minPrivacy}: if no no-store route is available, the request fails instead of downgrading.`
    : 'Dev mode: AI runs on W&B Inference while we build. The demo build switches to qwen4-max on TrustedRouter’s attested, no-store route.',
});
