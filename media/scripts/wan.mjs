// Generate a video with Runware Wan 3.0 (alibaba:wan@3.0) — async submit + poll + download.
// Usage: node wan.mjs <out.mp4> <seconds> <prompt-file> [refImagePath] [seed]
import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const [, , out, seconds, promptFile, refImage, seed] = process.argv;
const KEY = process.env.RUNWARE_API_KEY;
const API = 'https://api.runware.ai/v1';
const prompt = readFileSync(promptFile, 'utf8').trim();
const taskUUID = randomUUID();
const task = {
  taskType: 'videoInference',
  taskUUID,
  model: 'alibaba:wan@3.0',
  positivePrompt: prompt,
  duration: Number(seconds),
  outputFormat: 'MP4',
  deliveryMethod: 'async',
  includeCost: true,
  settings: { audio: true, promptExtend: false },
};
if (seed) task.seed = Number(seed);
if (refImage) {
  const b64 = readFileSync(refImage).toString('base64');
  task.inputs = { referenceImages: [`data:image/png;base64,${b64}`] };
}
// Always ask for 16:9 1080p explicitly (a 'resolution' preset would copy the reference image's aspect ratio).
task.width = 1920;
task.height = 1080;
const call = async (body) => {
  const r = await fetch(API, { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (j.errors?.length) throw new Error(JSON.stringify(j.errors));
  return j;
};
const t0 = Date.now();
await call([task]);
console.log('submitted', taskUUID);
for (;;) {
  await new Promise((r) => setTimeout(r, 6000));
  const j = await call([{ taskType: 'getResponse', taskUUID }]);
  const d = (j.data ?? []).find((x) => x.taskUUID === taskUUID) ?? j.data?.[0];
  if (d?.videoURL) {
    const v = await fetch(d.videoURL);
    writeFileSync(out, Buffer.from(await v.arrayBuffer()));
    console.log(JSON.stringify({ out, seconds: (Date.now() - t0) / 1000, cost: d.cost, seed: d.seed }));
    break;
  }
  if (d?.status === 'error') throw new Error(JSON.stringify(d));
  process.stdout.write('.');
}
