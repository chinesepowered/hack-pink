/**
 * TiDB Cloud Serverless over HTTPS (works in Vercel functions and behind HTTPS-only proxies).
 * Tables:
 *   cache   — JSON blobs for city stats, context.dev lookups and AI takes, with timestamps
 *   ratings — anonymous Poop Factor ratings (one per device per neighborhood)
 */
import { connect } from '@tidbcloud/serverless';
import { env } from './env.js';

let conn: ReturnType<typeof connect> | null = null;
let ready: Promise<void> | null = null;

export function db() {
  if (!env.tidbUrl) throw new Error('TIDB_URL is not set');
  conn ??= connect({ url: env.tidbUrl });
  return conn;
}

export function migrate() {
  ready ??= (async () => {
    const c = db();
    await c.execute(`CREATE TABLE IF NOT EXISTS cache (
      k VARCHAR(191) PRIMARY KEY,
      v LONGTEXT NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    await c.execute(`CREATE TABLE IF NOT EXISTS ratings (
      id BIGINT AUTO_RANDOM PRIMARY KEY,
      hood_id VARCHAR(64) NOT NULL,
      score TINYINT NOT NULL,
      tags JSON,
      relation VARCHAR(16) NOT NULL DEFAULT 'visit',
      note VARCHAR(400) NOT NULL DEFAULT '',
      held BOOLEAN NOT NULL DEFAULT FALSE,
      device_hash CHAR(64) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_hood_time (hood_id, created_at),
      UNIQUE KEY uniq_device_hood (device_hash, hood_id)
    )`);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

const mem = new Map<string, { at: number; v: unknown }>();

/** Memory → TiDB → compute. Failures in the cache layer never break the request. */
export async function cached<T>(key: string, ttlSec: number, compute: () => Promise<T>, opts: { force?: boolean } = {}): Promise<T> {
  const now = Date.now();
  const m = mem.get(key);
  if (!opts.force && m && now - m.at < ttlSec * 1000) return m.v as T;
  if (!opts.force) {
    try {
      await migrate();
      const rows = (await db().execute('SELECT v, UNIX_TIMESTAMP(updated_at) AS t FROM cache WHERE k = ?', [key])) as any[];
      if (rows[0] && now / 1000 - Number(rows[0].t) < ttlSec) {
        const v = JSON.parse(rows[0].v) as T;
        mem.set(key, { at: Number(rows[0].t) * 1000, v });
        return v;
      }
    } catch (e: any) {
      console.warn('[cache] read failed', key, e?.message);
    }
  }
  const v = await compute();
  mem.set(key, { at: now, v });
  try {
    await db().execute('INSERT INTO cache (k, v, updated_at) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE v = VALUES(v), updated_at = NOW()', [key, JSON.stringify(v)]);
  } catch (e: any) {
    console.warn('[cache] write failed', key, e?.message);
  }
  return v;
}

/** Read many cached values by key prefix in one query (no computing). */
export async function peekPrefix<T>(prefix: string, suffix: string): Promise<Record<string, T>> {
  try {
    await migrate();
    const rows = (await db().execute('SELECT k, v FROM cache WHERE k LIKE ?', [`${prefix}%${suffix}`])) as any[];
    return Object.fromEntries(rows.map((r) => [String(r.k).slice(prefix.length, String(r.k).length - suffix.length), JSON.parse(r.v) as T]));
  } catch {
    return {};
  }
}

export async function communityScores(): Promise<Record<string, { avg: number; n: number }>> {
  await migrate();
  const rows = (await db().execute('SELECT hood_id, AVG(score) AS avg, COUNT(*) AS n FROM ratings WHERE held = FALSE GROUP BY hood_id')) as any[];
  return Object.fromEntries(rows.map((r) => [r.hood_id, { avg: Math.round(Number(r.avg) * 10) / 10, n: Number(r.n) }]));
}

export async function hoodRatings(hoodId: string) {
  await migrate();
  const [agg] = (await db().execute('SELECT AVG(score) AS avg, COUNT(*) AS n FROM ratings WHERE hood_id = ? AND held = FALSE', [hoodId])) as any[];
  const recent = (await db().execute(
    'SELECT score, tags, relation, note, created_at FROM ratings WHERE hood_id = ? AND held = FALSE ORDER BY created_at DESC LIMIT 8',
    [hoodId],
  )) as any[];
  return {
    avg: agg?.n > 0 ? Math.round(Number(agg.avg) * 10) / 10 : null,
    n: Number(agg?.n ?? 0),
    recent: recent.map((r) => ({
      score: Number(r.score),
      tags: typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags ?? [],
      relation: r.relation,
      note: r.note || undefined,
      at: new Date(r.created_at + (String(r.created_at).endsWith('Z') ? '' : 'Z')).toISOString(),
    })),
  };
}

export async function upsertRating(r: { hoodId: string; score: number; tags: string[]; relation: string; note: string; held: boolean; deviceHash: string }) {
  await migrate();
  await db().execute(
    `INSERT INTO ratings (hood_id, score, tags, relation, note, held, device_hash) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE score = VALUES(score), tags = VALUES(tags), relation = VALUES(relation), note = VALUES(note), held = VALUES(held), created_at = NOW()`,
    [r.hoodId, r.score, JSON.stringify(r.tags), r.relation, r.note, r.held, r.deviceHash],
  );
}
