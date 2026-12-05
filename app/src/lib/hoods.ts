import shapesJson from '@/assets/data/sf-shapes.json';

const hoods = (shapesJson as unknown as { hoods: { id: string; knownFor?: string }[] }).hoods;

/** One friendly line per neighborhood ("known for …"). */
export const HOOD_BLURB: Record<string, string> = Object.fromEntries(hoods.map((h) => [h.id, h.knownFor ?? '']));
