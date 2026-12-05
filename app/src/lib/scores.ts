import type { HippoMood } from '../components/Hippo';
import { SHAPES } from '../components/SFMap';
import type { Lens } from './theme';
import type { CityStats, FitResult } from './types';

export const fmt = (n: number) => n.toLocaleString('en-US');
export const times = (r: number) => (r >= 10 ? `${Math.round(r)}×` : `${r.toFixed(1)}×`);

/** Poop Factor blends official 311 reports with community ratings once there are a few. */
export function poopScore(city: CityStats, id: string) {
  const off = city.hoods[id]?.poop.score ?? null;
  const com = city.community?.[id];
  if (off == null) return null;
  if (!com || com.n < 3) return off;
  return Math.min(5, Math.max(1, Math.round(off * 0.6 + com.avg * 0.4)));
}

export function scoreFor(lens: Lens, city: CityStats, fit: FitResult | null, id: string): number | null {
  if (lens === 'crime') return city.hoods[id]?.crime.score ?? null;
  if (lens === 'poop') return poopScore(city, id);
  return fit?.scores[id] ?? null;
}

export function moodFor(city: CityStats, id: string): HippoMood {
  const h = city.hoods[id];
  if (!h) return 'happy';
  if (h.poop.score >= 5 && h.crime.score >= 5) return 'shocked';
  if (h.poop.score >= 4) return 'stinky';
  if (h.crime.score >= 4) return 'worried';
  if (h.crime.score <= 2 && h.poop.score <= 2) return 'love';
  return 'happy';
}

export const hoodName = (id: string) => SHAPES.hoods.find((h) => h.id === id)?.name ?? id;
export const hoodShort = (id: string) => SHAPES.hoods.find((h) => h.id === id)?.short ?? id;
export const hoodKind = (id: string) => SHAPES.hoods.find((h) => h.id === id)?.kind ?? 'residential';

/** Residential + downtown hoods ranked by a lens (parks/islands excluded from leaderboards). */
export function ranked(city: CityStats, by: 'crime' | 'poop', dir: 'asc' | 'desc') {
  return SHAPES.hoods
    .filter((h) => h.kind === 'residential' || h.kind === 'downtown')
    .map((h) => ({ id: h.id, r: by === 'crime' ? city.hoods[h.id]?.crime.ratio ?? 0 : city.hoods[h.id]?.poop.ratio ?? 0 }))
    .sort((a, b) => (dir === 'asc' ? a.r - b.r : b.r - a.r));
}

export function windowLabel(city: CityStats) {
  const f = new Date(city.window.from);
  const t = new Date(city.window.to);
  const o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${f.toLocaleDateString('en-US', o)} – ${t.toLocaleDateString('en-US', o)}`;
}
