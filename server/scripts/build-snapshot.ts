/** Fetches live SF stats and writes a snapshot the app can show offline: ../app/assets/data/sf-stats.json */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCityStats } from '../lib/sfdata.js';

const here = dirname(fileURLToPath(import.meta.url));
const shapes = JSON.parse(readFileSync(resolve(here, '../../app/assets/data/sf-shapes.json'), 'utf8'));
const areas = Object.fromEntries(shapes.hoods.map((h: any) => [h.id, h.areaKm2]));
const t0 = Date.now();
const stats = await buildCityStats(areas, 90);
const out = resolve(here, '../../app/assets/data/sf-stats.json');
writeFileSync(out, JSON.stringify(stats));
console.log(`wrote ${out} in ${Date.now() - t0} ms`);
console.log('window', stats.window, 'medians', stats.medians, 'totals', stats.totals);
const rows = Object.values(stats.hoods).sort((a, b) => b.crime.ratio - a.crime.ratio);
for (const h of rows) console.log(
  h.id.padEnd(32), 'crime', String(h.crime.total).padStart(5), `x${h.crime.ratio}`.padEnd(7), h.crime.grade,
  '| viol', String(h.crime.violent).padStart(4), 'car', String(h.crime.carBreakIns).padStart(4), 'night', h.crime.nightShare, 'trend', h.crime.trendPct,
  '| poop', String(h.poop.waste).padStart(5), 'needles', String(h.poop.needles).padStart(4), `x${h.poop.ratio}`, 'score', h.poop.score);
