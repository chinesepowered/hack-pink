// ElevenLabs TTS per segment, with previous/next text for natural flow. Usage: node tts.mjs <voiceId> <segments.json> <outDir> [onlyId]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [, , voice, file, outDir, only] = process.argv;
const segs = JSON.parse(readFileSync(file, 'utf8'));
mkdirSync(outDir, { recursive: true });
for (let i = 0; i < segs.length; i++) {
  const s = segs[i];
  if (only && s.id !== only) continue;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: s.text,
      model_id: process.env.TTS_MODEL ?? 'eleven_v4',
      previous_text: segs[i - 1]?.text,
      next_text: segs[i + 1]?.text,
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  });
  if (!r.ok) { console.log(s.id, 'ERROR', r.status, (await r.text()).slice(0, 300)); continue; }
  writeFileSync(`${outDir}/${s.id}.mp3`, Buffer.from(await r.arrayBuffer()));
  console.log('ok', s.id);
}
