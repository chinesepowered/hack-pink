import shapes from '../data/sf-shapes.json' with { type: 'json' };
import { HOOD_META, HOOD_POP } from './hoods.js';

interface Shape {
  id: string;
  name: string;
  short: string;
  kind: string;
  knownFor: string;
  path: string;
  label: [number, number];
  bbox: [number, number, number, number];
  areaKm2: number;
}
const S = shapes as unknown as {
  hoods: Shape[];
  projection: { minLon: number; maxLat: number; kx: number; K: number; pad: number };
};

export const HOODS = S.hoods;
export const HOOD_IDS = new Set(HOODS.map((h) => h.id));
export const AREAS: Record<string, number> = Object.fromEntries(HOODS.map((h) => [h.id, h.areaKm2]));
export const hood = (id: string) => HOODS.find((h) => h.id === id);
export const searchTerm = (id: string) => HOOD_META[id]?.search ?? `${hood(id)?.name} San Francisco`;
export const population = (id: string) => HOOD_POP[id] ?? null;

const RINGS: Record<string, number[][][]> = Object.fromEntries(
  HOODS.map((h) => [
    h.id,
    h.path
      .split('M')
      .filter(Boolean)
      .map((seg) =>
        seg
          .replace('Z', '')
          .split('L')
          .map((p) => p.trim().split(' ').map(Number)),
      ),
  ]),
);

/** lon/lat → the same SVG space the app draws in. */
export function project(lon: number, lat: number): [number, number] {
  const { minLon, maxLat, kx, K, pad } = S.projection;
  return [(lon - minLon) * kx * K + pad, (maxLat - lat) * K + pad];
}

/** Is a lat/lng inside this neighborhood (with a small margin, ~one block)? */
export function inHood(id: string, lat: number, lon: number, marginPx = 4): boolean {
  const [x, y] = project(lon, lat);
  const h = hood(id);
  if (!h) return false;
  const [x0, y0, x1, y1] = h.bbox;
  if (x < x0 - marginPx || x > x1 + marginPx || y < y0 - marginPx || y > y1 + marginPx) return false;
  const pts: [number, number][] = [[x, y], [x + marginPx, y], [x - marginPx, y], [x, y + marginPx], [x, y - marginPx]];
  return pts.some(([px, py]) => {
    let hit = false;
    for (const ring of RINGS[id]) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
      }
    }
    return hit;
  });
}

/** Straight-line km between two neighborhoods' label points. */
export function kmBetween(a: string, b: string): number {
  const ha = hood(a);
  const hb = hood(b);
  if (!ha || !hb) return NaN;
  return Math.hypot(ha.label[0] - hb.label[0], ha.label[1] - hb.label[1]) * (111.32 / S.projection.K);
}
