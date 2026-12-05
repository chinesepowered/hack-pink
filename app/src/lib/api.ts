import snapshot from '@/assets/data/sf-stats.json';
import { Platform } from 'react-native';
import type { CityStats, FitResult, HoodDetail, TrustReport } from './types';

/**
 * Backend base URL, e.g. https://poopeng.vercel.app — set EXPO_PUBLIC_API_URL.
 * The web build falls back to its own origin (app and API deployed together); native without a URL = offline snapshot.
 */
const fromEnv = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
export const API_URL = fromEnv || (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '');

export const SNAPSHOT = snapshot as unknown as CityStats;

async function call<T>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  if (!API_URL) throw new Error('offline');
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), init?.timeoutMs ?? 30000);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
    return body as T;
  } finally {
    clearTimeout(t);
  }
}

export const api = {
  city: () => call<CityStats>('/api/city', { timeoutMs: 20000 }),
  hood: (id: string) => call<HoodDetail>(`/api/hood?id=${encodeURIComponent(id)}`, { timeoutMs: 45000 }),
  rate: (body: { hoodId: string; score: number; tags: string[]; relation: string; note: string; deviceId: string }) =>
    call<{ ok: boolean; cleaned: string; removed: string[]; held: boolean; reason?: string; receipt: FitResult['receipt'] }>('/api/rate', {
      method: 'POST',
      body: JSON.stringify(body),
      timeoutMs: 45000,
    }),
  ask: (body: { about: string; priorities: string[]; workHood?: string | null; lateNights: boolean; hasCar: boolean }) =>
    call<FitResult>('/api/ask', { method: 'POST', body: JSON.stringify(body), timeoutMs: 60000 }),
  trust: () => call<TrustReport>('/api/trust', { timeoutMs: 20000 }),
};
