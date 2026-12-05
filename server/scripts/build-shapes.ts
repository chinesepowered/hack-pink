/**
 * Builds the illustrated SF map data for the app:
 *   - fetches the 41 official "Analysis Neighborhoods" polygons from DataSF
 *   - simplifies them so the whole city is a few dozen KB
 *   - projects lon/lat into an SVG viewBox and finds a label point inside each shape
 * Output: ../app/assets/data/sf-shapes.json
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import simplify from '@turf/simplify';
import area from '@turf/area';
import polylabel from 'polylabel';
import { HOOD_META, slugify } from '../lib/hoods.js';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, '../../app/assets/data/sf-shapes.json');
const SERVER_OUT = resolve(here, '../data/sf-shapes.json');
const SRC = 'https://data.sf.gov/resource/j2bu-swwd.geojson?$limit=100';

type Ring = number[][];
type Poly = Ring[];

const res = await fetch(SRC);
if (!res.ok) throw new Error(`DataSF shapes: HTTP ${res.status}`);
const fc = (await res.json()) as any;

const features = fc.features.filter((f: any) => f.geometry);
console.log('features:', features.length);

// bounds over all coordinates
let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
const polysOf = (g: any): Poly[] => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
for (const f of features) for (const p of polysOf(f.geometry)) for (const [lon, lat] of p[0]) {
  minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
  minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
}
const lat0 = (minLat + maxLat) / 2;
const kx = Math.cos((lat0 * Math.PI) / 180);
const PAD = 12;
const W = 1000;
const K = (W - 2 * PAD) / ((maxLon - minLon) * kx);
const H = Math.round((maxLat - minLat) * K + 2 * PAD);
const proj = ([lon, lat]: number[]) => [
  Math.round(((lon - minLon) * kx * K + PAD) * 10) / 10,
  Math.round(((maxLat - lat) * K + PAD) * 10) / 10,
];

const hoods = features.map((f: any) => {
  const name: string = f.properties.nhood;
  const id = slugify(name);
  const meta = HOOD_META[id];
  if (!meta) console.warn('no meta for', id);
  const areaKm2 = area(f) / 1e6;
  const simple = simplify(f, { tolerance: 0.00022, highQuality: true });
  const polys = polysOf(simple.geometry)
    .map((p) => p.map((ring) => ring.map(proj)))
    .filter((p) => p[0].length >= 4);

  // drop tiny slivers but keep the main islands of multipolygons
  const ringArea = (r: number[][]) => Math.abs(r.reduce((s, [x, y], i) => {
    const [x2, y2] = r[(i + 1) % r.length];
    return s + (x * y2 - x2 * y);
  }, 0) / 2);
  const biggest = Math.max(...polys.map((p) => ringArea(p[0])));
  const kept = polys.filter((p) => ringArea(p[0]) > biggest * 0.02);

  const path = kept
    .map((p) => p.map((ring) => 'M' + ring.slice(0, -1).map(([x, y]) => `${x} ${y}`).join('L') + 'Z').join(''))
    .join('');
  const main = kept.reduce((a, b) => (ringArea(b[0]) > ringArea(a[0]) ? b : a));
  const lp = polylabel(main as any, 0.5);
  const xs = kept.flatMap((p) => p[0].map((c) => c[0]));
  const ys = kept.flatMap((p) => p[0].map((c) => c[1]));
  return {
    id,
    name,
    short: meta?.short ?? name,
    kind: meta?.kind ?? 'residential',
    knownFor: meta?.knownFor ?? '',
    path,
    label: [Math.round(lp[0]), Math.round(lp[1])],
    bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    areaKm2: Math.round(areaKm2 * 100) / 100,
  };
});

hoods.sort((a: any, b: any) => a.name.localeCompare(b.name));
const out = {
  source: 'DataSF Analysis Neighborhoods (j2bu-swwd)',
  generatedAt: new Date().toISOString(),
  viewBox: [0, 0, W, H],
  projection: { minLon, maxLon, minLat, maxLat, kx, K, pad: PAD },
  hoods,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out));
writeFileSync(SERVER_OUT, JSON.stringify(out));
const bytes = Buffer.byteLength(JSON.stringify(out));
console.log(`wrote ${OUT} — ${hoods.length} hoods, ${(bytes / 1024).toFixed(1)} KB, viewBox 0 0 ${W} ${H}`);
