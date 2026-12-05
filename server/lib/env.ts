/** All configuration comes from environment variables (Vercel project settings / local .env). Nothing secret is committed. */
export type LlmProvider = 'trustedrouter' | 'wandb' | 'openai-compatible';

const provider = (process.env.LLM_PROVIDER ?? 'wandb') as LlmProvider;

export const env = {
  tidbUrl: process.env.TIDB_URL ?? '',
  contextKey: process.env.CONTEXT_DEV_API_KEY ?? '',
  llm: {
    provider,
    baseUrl: (process.env.LLM_BASE_URL ?? (provider === 'trustedrouter' ? 'https://api.trustedrouter.com/v1' : 'https://api.inference.wandb.ai/v1')).replace(/\/$/, ''),
    key: process.env.LLM_API_KEY ?? '',
    model: process.env.LLM_MODEL ?? (provider === 'trustedrouter' ? 'qwen/qwen4-max' : 'Qwen/Qwen3.8-27B'),
    /** TrustedRouter privacy floor: any | no_store | zdr | confidential. Requests fail closed if no route qualifies. */
    minPrivacy: process.env.TR_MIN_PRIVACY ?? 'no_store',
  },
  deviceSalt: process.env.DEVICE_SALT ?? 'poopeng-dev-salt',
};

export const isTrustedRouter = () => env.llm.provider === 'trustedrouter';
