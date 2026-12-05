#!/usr/bin/env bash
# Cuts the 25.4s trailer from five Wan 3.0 shots + caption cards. Run from media/.
set -euo pipefail
ffmpeg -loglevel error -y \
 -i raw/shot1.mp4 -i raw/shot2.mp4 -i raw/shot3.mp4 -i raw/shot4.mp4 -i raw/shot5.mp4 \
 -loop 1 -t 25.4 -i raw/cards/cap1.png -loop 1 -t 25.4 -i raw/cards/cap2.png -loop 1 -t 25.4 -i raw/cards/cap3.png -loop 1 -t 25.4 -i raw/cards/cap4.png -loop 1 -t 25.4 -i raw/cards/end.png \
 -filter_complex "\
[0:v]settb=AVTB,fps=30,format=yuv420p[v0];[1:v]settb=AVTB,fps=30,format=yuv420p[v1];[2:v]settb=AVTB,fps=30,format=yuv420p[v2];[3:v]settb=AVTB,fps=30,format=yuv420p[v3];[4:v]settb=AVTB,fps=30,format=yuv420p[v4];\
[v0][v1]xfade=transition=fade:duration=0.4:offset=4.6[x1];[x1][v2]xfade=transition=fade:duration=0.4:offset=9.2[x2];[x2][v3]xfade=transition=fade:duration=0.4:offset=14.8[x3];[x3][v4]xfade=transition=fade:duration=0.4:offset=19.4[xv];\
[5:v]format=rgba,fade=t=in:st=0.4:d=0.35:alpha=1,fade=t=out:st=4.1:d=0.3:alpha=1[c1];\
[6:v]format=rgba,fade=t=in:st=5.0:d=0.35:alpha=1,fade=t=out:st=8.7:d=0.3:alpha=1[c2];\
[7:v]format=rgba,fade=t=in:st=9.6:d=0.35:alpha=1,fade=t=out:st=14.1:d=0.3:alpha=1[c3];\
[8:v]format=rgba,fade=t=in:st=15.2:d=0.35:alpha=1,fade=t=out:st=18.7:d=0.3:alpha=1[c4];\
[9:v]format=rgba,fade=t=in:st=20.0:d=0.5:alpha=1[c5];\
[xv][c1]overlay=enable='between(t,0.4,4.4)'[o1];[o1][c2]overlay=enable='between(t,5.0,9.0)'[o2];[o2][c3]overlay=enable='between(t,9.6,14.4)'[o3];[o3][c4]overlay=enable='between(t,15.2,19.0)'[o4];[o4][c5]overlay=enable='gte(t,20.0)',fade=t=out:st=24.9:d=0.5:color=0xFFE6EF,format=yuv420p[vout];\
[0:a]aresample=48000[a0];[1:a]aresample=48000[a1];[2:a]aresample=48000[a2];[3:a]aresample=48000[a3];[4:a]aresample=48000[a4];\
[a0][a1]acrossfade=d=0.4[y1];[y1][a2]acrossfade=d=0.4[y2];[y2][a3]acrossfade=d=0.4[y3];[y3][a4]acrossfade=d=0.4,afade=t=out:st=24.6:d=0.8,loudnorm=I=-15:TP=-1.5:LRA=11[aout]" \
 -map "[vout]" -map "[aout]" -t 25.4 -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart poopeng_trailer.mp4
