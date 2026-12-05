#!/usr/bin/env bash
# Re-records the app segments and rebuilds the 2-minute pitch video (e.g. after switching the API to TrustedRouter).
# Needs: Expo web on :8081 pointing at the API, the API on :8787, and server/.env.
set -euo pipefail
cd "$(dirname "$0")/.."
for seg in p2_solution p3_crime p4_poop p5_receipts p6_match p7_private; do
  node scripts/record.cjs http://localhost:8081 raw/rec_pitch demo/pitch_durations.json "$seg"
done
(cd ../server && npx tsx --env-file=.env scripts/delete-demo-ratings.ts)
python3 -I scripts/pitch_compose.py raw/vo_pitch poopeng_pitch.mp4
ffmpeg -loglevel error -y -i poopeng_pitch.mp4 -c:v libx264 -preset slow -crf 27 -vf scale=1280:-2 -c:a aac -b:a 128k -movflags +faststart ../docs/media/poopeng_demo.mp4
echo "pitch video rebuilt: media/poopeng_pitch.mp4 and docs/media/poopeng_demo.mp4"
