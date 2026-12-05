/** Pre-fetch every neighborhood's detail (context.dev lookups + AI take) so the demo is instant. */
import shapes from '../data/sf-shapes.json' with { type: 'json' };

const API = process.env.API_URL ?? 'http://localhost:8787';
const ids = (shapes as any).hoods.map((h: any) => h.id) as string[];
let i = 0;
async function worker() {
  while (i < ids.length) {
    const id = ids[i++];
    const t0 = Date.now();
    try {
      const r = await fetch(`${API}/api/hood?id=${id}`);
      const d: any = await r.json();
      console.log(`${id.padEnd(32)} ${r.status} ${String(Date.now() - t0).padStart(6)}ms  reddit ${d.locals?.length ?? '-'}  spots ${d.spots?.length ?? '-'}  news ${d.news?.length ?? '-'}  take ${d.take ? 'yes' : 'no'}`);
    } catch (e: any) {
      console.log(`${id.padEnd(32)} ERROR ${e.message}`);
    }
  }
}
await Promise.all([worker(), worker()]);
