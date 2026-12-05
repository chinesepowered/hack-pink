/** The research brief the sub-agent writes to out/brief.json inside its sandbox. */
export interface ResearchBrief {
  hoodId: string;
  name: string;
  generatedAt: string;
  summary: string;
  safetyTrend: { direction: 'improving' | 'worsening' | 'steady' | 'unclear'; evidence: string; sources: string[] };
  whatsChanging: { item: string; date?: string; source: string }[];
  livingTips: { tip: string; source: string }[];
  bestFor: string[];
  watchOutFor: string[];
  sources: { url: string; title: string; kind: 'news' | 'reddit' | 'city' | 'web'; date?: string }[];
  receipt: { model: string; gateway: string; minPrivacy: string; steps: number; droppedUnseenUrls: number };
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isArr = (v: unknown): v is unknown[] => Array.isArray(v);

/** Light structural validation; the agent already drops sources it never actually opened. */
export function validateBrief(raw: unknown, hoodId: string): { ok: true; brief: ResearchBrief } | { ok: false; errors: string[] } {
  const b = raw as Partial<ResearchBrief>;
  const errors: string[] = [];
  if (!b || typeof b !== 'object') return { ok: false, errors: ['not an object'] };
  if (b.hoodId !== hoodId) errors.push(`hoodId ${b.hoodId} ≠ ${hoodId}`);
  if (!isStr(b.summary)) errors.push('summary missing');
  if (!b.safetyTrend || !['improving', 'worsening', 'steady', 'unclear'].includes(b.safetyTrend.direction)) errors.push('safetyTrend.direction invalid');
  for (const k of ['whatsChanging', 'livingTips', 'bestFor', 'watchOutFor', 'sources'] as const) if (!isArr(b[k])) errors.push(`${k} must be an array`);
  if (isArr(b.sources) && b.sources.length === 0) errors.push('no verified sources');
  if (isArr(b.sources)) for (const s of b.sources as ResearchBrief['sources']) if (!/^https?:\/\//.test(s?.url ?? '')) errors.push(`bad source url ${s?.url}`);
  return errors.length ? { ok: false, errors } : { ok: true, brief: b as ResearchBrief };
}
