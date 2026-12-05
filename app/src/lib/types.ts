export type Group = 'violent' | 'property' | 'drugs' | 'disorder';

export interface HoodShape {
  id: string;
  name: string;
  short: string;
  kind: 'residential' | 'downtown' | 'park' | 'island';
  knownFor?: string;
  path: string;
  label: [number, number];
  bbox: [number, number, number, number];
  areaKm2: number;
}

export interface Shapes {
  viewBox: [number, number, number, number];
  hoods: HoodShape[];
}

export interface CrimeStats {
  total: number;
  violent: number;
  property: number;
  drugs: number;
  disorder: number;
  carBreakIns: number;
  night: number;
  nightShare: number;
  perKm2: number;
  per1k: number;
  ratio: number;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  lastYear: number;
  trendPct: number | null;
  top: { label: string; n: number; group: Group }[];
}

export interface PoopStats {
  waste: number;
  needles: number;
  perKm2: number;
  per1k: number;
  ratio: number;
  score: number;
}

export interface CityStats {
  city: string;
  updatedAt: string;
  window: { from: string; to: string; days: number };
  sources: { crime: string; poop: string };
  medians: { crimePerKm2: number; crimePer1k: number; poopPerKm2: number; poopPer1k: number };
  totals: { crime: number; violent: number; carBreakIns: number; waste: number; needles: number };
  hoods: Record<string, { id: string; crime: CrimeStats; poop: PoopStats }>;
  community?: Record<string, { avg: number; n: number }>;
}

/** Honest label of where an AI answer was computed. */
export interface Receipt {
  provider: 'trustedrouter' | 'wandb' | string;
  model: string;
  privateRoute: boolean; // true only for TrustedRouter with a no-store (or stricter) floor
  route?: string;
  attested?: boolean;
  ms?: number;
  costUsd?: number | null;
  stored: boolean;
}

export interface RedditPost {
  title: string;
  url: string;
  subreddit: string;
  score: number;
  comments: number;
  postedAt?: string;
  snippet?: string;
}
export interface Place {
  name: string;
  rating: number | null;
  reviews: number;
  category?: string;
  image?: string | null;
  url: string;
  price?: string | null;
}
export interface NewsItem {
  title: string;
  url: string;
  source?: string;
  publishedAt?: string;
}

export interface HoodDetail {
  id: string;
  locals: RedditPost[];
  spots: Place[];
  news: NewsItem[];
  take?: { text: string; receipt: Receipt } | null;
  ratings: { avg: number | null; n: number; recent: { score: number; tags: string[]; relation: string; note?: string; at: string }[] };
  sources: { locals: string; spots: string; news: string };
}

export interface FitResult {
  createdAt: string;
  summary: string;
  scores: Record<string, number>; // hood id -> 1..5
  top: { id: string; why: string }[];
  receipt: Receipt;
}

export interface TrustReport {
  ok: boolean;
  checkedAt: string;
  gateway: string;
  checks: { label: string; ok: boolean; detail?: string }[];
  digest?: string;
  release?: string;
  llm: { provider: string; model: string; privateRoute: boolean; note: string };
}
