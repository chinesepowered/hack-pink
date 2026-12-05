/** Local stand-in for Vercel: routes /api/<name> to api/<name>.ts handlers (GET/POST/OPTIONS). */
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 8787);
createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const m = url.pathname.match(/^\/api\/([a-z-]+)$/);
  if (!m) return res.writeHead(404).end('not found');
  try {
    const mod: any = await import(`./api/${m[1]}.ts`);
    const fn = mod[req.method ?? 'GET'];
    if (!fn) return res.writeHead(405).end('method not allowed');
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const request = new Request(url, { method: req.method, headers: req.headers as any, body: chunks.length ? Buffer.concat(chunks) : undefined });
    const t0 = Date.now();
    const out: Response = await fn(request);
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
    console.log(req.method, url.pathname + url.search, out.status, `${Date.now() - t0}ms`);
  } catch (e: any) {
    console.error(e);
    res.writeHead(500).end(String(e?.message ?? e));
  }
}).listen(PORT, () => console.log(`poopeng api on http://localhost:${PORT}`));
