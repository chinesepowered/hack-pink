/**
 * Live neighborhood stats from DataSF (Socrata), no API key needed.
 *   Crime: SFPD Incident Reports 2018–present (wg3w-h783), initial reports only, distinct incidents
 *   Poop:  311 Cases (vw6y-z8j6), Street & Sidewalk Cleaning → human_waste_or_urine, needles_less_than_20
 * Scores compare each neighborhood's density (per km²) with the city median, so big
 * neighborhoods aren't punished for being big and parks aren't rewarded for being empty of streets.
 */
import { slugify, HOOD_POP } from './hoods.js';

const CRIME = 'https://data.sf.gov/resource/wg3w-h783.json';
const SR311 = 'https://data.sf.gov/resource/vw6y-z8j6.json';

export type Group = 'violent' | 'property' | 'drugs' | 'disorder';

export const CATEGORY_GROUP: Record<string, Group> = {
  Assault: 'violent',
  Robbery: 'violent',
  Homicide: 'violent',
  Rape: 'violent',
  'Sex Offense': 'violent',
  'Weapons Offense': 'violent',
  'Weapons Offence': 'violent',
  'Weapons Carrying Etc': 'violent',
  'Larceny Theft': 'property',
  Burglary: 'property',
  'Motor Vehicle Theft': 'property',
  'Motor Vehicle Theft?': 'property',
  'Malicious Mischief': 'property',
  Vandalism: 'property',
  Arson: 'property',
  'Stolen Property': 'property',
  'Drug Offense': 'drugs',
  'Drug Violation': 'drugs',
  'Disorderly Conduct': 'disorder',
};

export const CATEGORY_LABEL: Record<string, string> = {
  'Larceny Theft': 'Theft',
  'Malicious Mischief': 'Vandalism',
  'Drug Offense': 'Drug offenses',
  'Drug Violation': 'Drug offenses',
  'Motor Vehicle Theft': 'Car theft',
  'Motor Vehicle Theft?': 'Car theft',
  'Weapons Carrying Etc': 'Weapons',
  'Weapons Offense': 'Weapons',
  'Weapons Offence': 'Weapons',
  'Disorderly Conduct': 'Disorderly conduct',
  'Stolen Property': 'Stolen property',
  'Sex Offense': 'Sex offenses',
};

const WEIGHT: Record<Group, number> = { violent: 3, property: 1, drugs: 1, disorder: 0.5 };
const CAR_BREAK_IN = ["Larceny - From Vehicle", "Theft From Vehicle"];
const SCORED = Object.keys(CATEGORY_GROUP);

export interface CrimeStats {
  total: number;
  violent: number;
  property: number;
  drugs: number;
  disorder: number;
  carBreakIns: number;
  night: number;
  nightShare: number; // 0..1, 8pm–6am
  index: number; // weighted incidents
  perKm2: number;
  per1k: number; // per 1,000 residents (floor 5,000 residents)
  ratio: number; // blended vs city median: sqrt(area ratio × per-resident ratio)
  score: number; // 1 (calm) .. 5 (a lot)
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  lastYear: number;
  trendPct: number | null;
  top: { label: string; n: number; group: Group }[];
}
export interface PoopStats {
  waste: number;
  needles: number;
  index: number;
  perKm2: number;
  per1k: number;
  ratio: number;
  score: number; // 1 (clean) .. 5 (watch your step)
}
export interface HoodStats {
  id: string;
  crime: CrimeStats;
  poop: PoopStats;
}
export interface CityStats {
  city: 'San Francisco';
  updatedAt: string;
  window: { from: string; to: string; days: number };
  sources: { crime: string; poop: string };
  medians: { crimePerKm2: number; crimePer1k: number; poopPerKm2: number; poopPer1k: number };
  totals: { crime: number; violent: number; carBreakIns: number; waste: number; needles: number };
  hoods: Record<string, HoodStats>;
}

const iso = (d: Date) => d.toISOString().slice(0, 19);
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

async function soql(base: string, params: Record<string, string>, timeoutMs = 25000): Promise<any[]> {
  const url = new URL(base);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`DataSF ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return (await res.json()) as any[];
  } finally {
    clearTimeout(t);
  }
}

const scoreFromRatio = (r: number) => (r < 0.45 ? 1 : r < 0.85 ? 2 : r < 1.6 ? 3 : r < 3.2 ? 4 : 5);
const GRADES = ['A', 'B', 'C', 'D', 'F'] as const;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** areaKm2 by hood id comes from the shapes file (app/assets/data/sf-shapes.json). */
export async function buildCityStats(areas: Record<string, number>, days = 90, now = new Date()): Promise<CityStats> {
  const to = now;
  const from = new Date(now.getTime() - days * 86400e3);
  const toLY = new Date(to.getTime() - 365 * 86400e3);
  const fromLY = new Date(from.getTime() - 365 * 86400e3);
  const initial = `report_type_code in ('II','VI')`;
  const inWindow = (a: Date, b: Date, col: string) => `${col} between '${iso(a)}' and '${iso(b)}'`;
  const scoredIn = `incident_category in (${SCORED.map(q).join(',')})`;

  const [byCat, carRows, nightRows, lyRows, poopRows] = await Promise.all([
    soql(CRIME, {
      $select: 'analysis_neighborhood, incident_category, count(distinct incident_id) as n',
      $where: `${inWindow(from, to, 'incident_datetime')} AND ${initial} AND ${scoredIn}`,
      $group: 'analysis_neighborhood, incident_category',
      $limit: '5000',
    }),
    soql(CRIME, {
      $select: 'analysis_neighborhood, count(distinct incident_id) as n',
      $where: `${inWindow(from, to, 'incident_datetime')} AND ${initial} AND incident_subcategory in (${CAR_BREAK_IN.map(q).join(',')})`,
      $group: 'analysis_neighborhood',
      $limit: '500',
    }),
    soql(CRIME, {
      $select: 'analysis_neighborhood, count(distinct incident_id) as n',
      $where: `${inWindow(from, to, 'incident_datetime')} AND ${initial} AND ${scoredIn} AND (date_extract_hh(incident_datetime) >= 20 OR date_extract_hh(incident_datetime) < 6)`,
      $group: 'analysis_neighborhood',
      $limit: '500',
    }),
    soql(CRIME, {
      $select: 'analysis_neighborhood, count(distinct incident_id) as n',
      $where: `${inWindow(fromLY, toLY, 'incident_datetime')} AND ${initial} AND ${scoredIn}`,
      $group: 'analysis_neighborhood',
      $limit: '500',
    }),
    soql(SR311, {
      $select: 'analysis_neighborhood, service_details, count(*) as n',
      $where: `${inWindow(from, to, 'requested_datetime')} AND service_name='Street and Sidewalk Cleaning' AND service_details in ('human_waste_or_urine','needles_less_than_20')`,
      $group: 'analysis_neighborhood, service_details',
      $limit: '500',
    }),
  ]);

  const blankCrime = (): CrimeStats => ({
    total: 0, violent: 0, property: 0, drugs: 0, disorder: 0, carBreakIns: 0, night: 0, nightShare: 0,
    index: 0, perKm2: 0, per1k: 0, ratio: 0, score: 1, grade: 'A', lastYear: 0, trendPct: null, top: [],
  });
  const hoods: Record<string, HoodStats> = {};
  for (const id of Object.keys(areas)) {
    hoods[id] = { id, crime: blankCrime(), poop: { waste: 0, needles: 0, index: 0, perKm2: 0, per1k: 0, ratio: 0, score: 1 } };
  }
  const get = (name?: string) => (name ? hoods[slugify(name)] : undefined);

  const topByHood: Record<string, Record<string, { n: number; group: Group }>> = {};
  for (const r of byCat) {
    const h = get(r.analysis_neighborhood);
    if (!h) continue;
    const n = Number(r.n);
    const group = CATEGORY_GROUP[r.incident_category];
    h.crime[group] += n;
    h.crime.total += n;
    const label = CATEGORY_LABEL[r.incident_category] ?? r.incident_category;
    const bucket = (topByHood[h.id] ??= {});
    bucket[label] = { n: (bucket[label]?.n ?? 0) + n, group };
  }
  for (const r of carRows) { const h = get(r.analysis_neighborhood); if (h) h.crime.carBreakIns = Number(r.n); }
  for (const r of nightRows) { const h = get(r.analysis_neighborhood); if (h) h.crime.night = Number(r.n); }
  for (const r of lyRows) { const h = get(r.analysis_neighborhood); if (h) h.crime.lastYear = Number(r.n); }
  for (const r of poopRows) {
    const h = get(r.analysis_neighborhood);
    if (!h) continue;
    if (r.service_details === 'human_waste_or_urine') h.poop.waste = Number(r.n);
    else h.poop.needles = Number(r.n);
  }

  for (const h of Object.values(hoods)) {
    const km2 = Math.max(areas[h.id] ?? 1, 0.2);
    const residents = Math.max(HOOD_POP[h.id] ?? 5000, 5000);
    const c = h.crime;
    c.index = c.violent * WEIGHT.violent + c.property * WEIGHT.property + c.drugs * WEIGHT.drugs + c.disorder * WEIGHT.disorder;
    c.perKm2 = c.index / km2;
    c.per1k = (c.index / residents) * 1000;
    c.nightShare = c.total ? c.night / c.total : 0;
    c.trendPct = c.lastYear >= 20 ? Math.round(((c.total - c.lastYear) / c.lastYear) * 100) : null;
    c.top = Object.entries(topByHood[h.id] ?? {})
      .map(([label, v]) => ({ label, n: v.n, group: v.group }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 5);
    const p = h.poop;
    p.index = p.waste + p.needles * 2;
    p.perKm2 = p.index / km2;
    p.per1k = (p.index / residents) * 1000;
  }

  const list = Object.values(hoods);
  const crimeMed = median(list.map((h) => h.crime.perKm2)) || 1;
  const crimeMedCap = median(list.map((h) => h.crime.per1k)) || 1;
  const poopMed = median(list.map((h) => h.poop.perKm2)) || 1;
  const poopMedCap = median(list.map((h) => h.poop.per1k)) || 1;
  const r2 = (x: number) => Math.round(x * 100) / 100;
  for (const h of list) {
    h.crime.ratio = r2(Math.sqrt((h.crime.perKm2 / crimeMed) * (h.crime.per1k / crimeMedCap)));
    h.crime.score = scoreFromRatio(h.crime.ratio);
    h.crime.grade = GRADES[h.crime.score - 1];
    h.poop.ratio = r2(Math.sqrt((h.poop.perKm2 / poopMed) * (h.poop.per1k / poopMedCap)));
    h.poop.score = scoreFromRatio(h.poop.ratio);
    h.crime.perKm2 = Math.round(h.crime.perKm2 * 10) / 10;
    h.crime.per1k = Math.round(h.crime.per1k * 10) / 10;
    h.poop.perKm2 = Math.round(h.poop.perKm2 * 10) / 10;
    h.poop.per1k = Math.round(h.poop.per1k * 10) / 10;
    h.crime.nightShare = r2(h.crime.nightShare);
  }

  const sum = (f: (h: HoodStats) => number) => list.reduce((s, h) => s + f(h), 0);
  return {
    city: 'San Francisco',
    updatedAt: new Date().toISOString(),
    window: { from: iso(from), to: iso(to), days },
    sources: {
      crime: 'SFPD Incident Reports via DataSF (wg3w-h783), initial reports, distinct incidents',
      poop: 'SF 311 Street & Sidewalk Cleaning via DataSF (vw6y-z8j6): human waste/urine and needle reports',
    },
    medians: {
      crimePerKm2: Math.round(crimeMed * 10) / 10,
      crimePer1k: Math.round(crimeMedCap * 10) / 10,
      poopPerKm2: Math.round(poopMed * 10) / 10,
      poopPer1k: Math.round(poopMedCap * 10) / 10,
    },
    totals: {
      crime: sum((h) => h.crime.total),
      violent: sum((h) => h.crime.violent),
      carBreakIns: sum((h) => h.crime.carBreakIns),
      waste: sum((h) => h.poop.waste),
      needles: sum((h) => h.poop.needles),
    },
    hoods,
  };
}
