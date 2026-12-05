# Pitch cut: problem (trailer + card) → solution & features (phone) → sponsors → close. ~2:00 with narration.
import json, subprocess, os, sys
os.chdir('/home/user/hack-pink/media')
VO = sys.argv[1] if len(sys.argv) > 1 else 'raw/vo_pitch'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'poopeng_pitch.mp4'
GAP, TAIL = 0.35, 2.0
TEMPO = 1.025  # narration 2.5% faster (inaudible) keeps the cut under 2:00
dur = json.load(open('demo/pitch_durations.json'))
order = ['p1_problem', 'p2_solution', 'p3_crime', 'p4_poop', 'p5_receipts', 'p6_match', 'p7_private', 'p8_sponsors', 'p9_close']
D = {s: dur[s] / TEMPO + (TAIL if s == 'p9_close' else GAP) for s in order}
starts = {}
for f in os.listdir('raw/rec_pitch'):
    if f.startswith('meta_'):
        for k, v in json.load(open(f'raw/rec_pitch/{f}')).items(): starts[k] = v['start']
run = lambda a: subprocess.run(a, check=True)
P = 'raw/pitch_parts'; os.makedirs(P, exist_ok=True)
enc = ['-an', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', '30']
parts = []
# p1: shot1 + caption, shot2 + caption, problem card
p1 = D['p1_problem']
run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'raw/shot1.mp4', '-i', 'raw/shot2.mp4',
     '-loop', '1', '-t', '5', '-i', 'raw/cards/cap1.png', '-loop', '1', '-t', '5', '-i', 'raw/cards/pitch_cap_safe.png',
     '-loop', '1', '-t', f'{p1 - 10:.2f}', '-i', 'raw/cards/pitch_problem.png', '-filter_complex',
     '[0:v]trim=0:5,setpts=PTS-STARTPTS,fps=30,format=yuv420p[a];[2:v]format=rgba,fade=t=in:st=0.4:d=0.4:alpha=1[ca];[a][ca]overlay[A];'
     '[1:v]trim=0:5,setpts=PTS-STARTPTS,fps=30,format=yuv420p[b];[3:v]format=rgba,fade=t=in:st=0.3:d=0.4:alpha=1[cb];[b][cb]overlay[B];'
     '[4:v]fps=30,format=yuv420p,fade=t=in:st=0:d=0.35[Cc];[A][B][Cc]concat=n=3:v=1:a=0,format=yuv420p', *enc, f'{P}/01.mp4'])
parts.append(f'{P}/01.mp4')
# phone segments
for i, s in enumerate(['p2_solution', 'p3_crime', 'p4_poop', 'p5_receipts', 'p6_match', 'p7_private'], 2):
    d = D[s]; st = starts[s] + 0.3
    run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', f'color=c=0x2B0F1E:s=1920x1080:d={d}:r=30',
         '-ss', f'{st:.2f}', '-t', f'{d:.2f}', '-i', f'raw/rec_pitch/{s}.webm', '-loop', '1', '-t', f'{d:.2f}', '-i', f'raw/cards/pitch_{s}.png',
         '-filter_complex', '[1:v]fps=30,scale=434:940:flags=lanczos,setsar=1[r];[0:v][r]overlay=300:70:eof_action=repeat[b];[b][2:v]overlay=0:0,format=yuv420p',
         '-t', f'{d:.2f}', *enc, f'{P}/{i:02d}.mp4'])
    parts.append(f'{P}/{i:02d}.mp4')
# sponsors over shot3 → shot4
d8 = D['p8_sponsors']
run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'raw/shot3.mp4', '-i', 'raw/shot4.mp4', '-loop', '1', '-t', f'{d8:.2f}', '-i', 'raw/cards/pitch_sponsors.png',
     '-filter_complex', f'[0:v]fps=30,format=yuv420p[a];[1:v]fps=30,format=yuv420p[b];[a][b]concat=n=2:v=1:a=0,trim=0:{d8:.2f},setpts=PTS-STARTPTS[bg];'
     '[2:v]format=rgba,fade=t=in:st=0:d=0.4:alpha=1[c];[bg][c]overlay,format=yuv420p', '-t', f'{d8:.2f}', *enc, f'{P}/08.mp4'])
parts.append(f'{P}/08.mp4')
# close
d9 = D['p9_close']
run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'raw/shot5.mp4', '-loop', '1', '-t', f'{d9:.2f}', '-i', 'raw/cards/pitch_end.png', '-filter_complex',
     f'[0:v]trim=0:{min(d9, 6):.2f},setpts=PTS-STARTPTS,fps=30,tpad=stop_mode=clone:stop_duration=1,format=yuv420p[v];[1:v]format=rgba,fade=t=in:st=0.2:d=0.5:alpha=1[c];[v][c]overlay,fade=t=out:st={d9 - 0.6:.2f}:d=0.6:color=0xFFE6EF,format=yuv420p',
     '-t', f'{d9:.2f}', *enc, f'{P}/09.mp4'])
parts.append(f'{P}/09.mp4')
open(f'{P}/list.txt', 'w').write(''.join(f"file '{os.path.basename(p)}'\n" for p in parts))
run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{P}/list.txt', '-c', 'copy', f'{P}/video.mp4'])
# narration
ins, flt = [], []
for k, s in enumerate(order):
    ins += ['-i', f'{VO}/{s}.mp3']
    flt.append(f'[{k}:a]aresample=48000,atempo={TEMPO},apad=pad_dur={TAIL if s == "p9_close" else GAP}[a{k}]')
flt.append(''.join(f'[a{k}]' for k in range(len(order))) + f'concat=n={len(order)}:v=0:a=1,loudnorm=I=-16:TP=-1.5:LRA=9[vo]')
run(['ffmpeg', '-loglevel', 'error', '-y', *ins, '-filter_complex', ';'.join(flt), '-map', '[vo]', '-c:a', 'pcm_s16le', f'{P}/vo.wav'])
# quiet Wan ambience bed under the cinematic parts
T = {}; t = 0.0
for s in order: T[s] = t; t += D[s]
bed = [('raw/shot1.mp4', 0, 5), ('raw/shot2.mp4', 5, 5), ('raw/shot3.mp4', T['p8_sponsors'], 6), ('raw/shot4.mp4', T['p8_sponsors'] + 6, D['p8_sponsors'] - 6), ('raw/shot5.mp4', T['p9_close'], min(6, D['p9_close']))]
ins2, f2 = ['-i', f'{P}/vo.wav'], []
for k, (f, at, ln) in enumerate(bed, 1):
    ins2 += ['-i', f]
    # input 0 = video.mp4, input 1 = narration, inputs 2.. = Wan shots
    f2.append(f'[{k + 1}:a]atrim=0:{ln:.2f},asetpts=PTS-STARTPTS,aresample=48000,volume=0.16,adelay={int(at*1000)}|{int(at*1000)}[b{k}]')
f2.append('[1:a]' + ''.join(f'[b{k}]' for k in range(1, len(bed) + 1)) + f'amix=inputs={len(bed)+1}:duration=first:normalize=0[mix]')
run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{P}/video.mp4', *ins2, '-filter_complex', ';'.join(f2), '-map', '0:v', '-map', '[mix]',
     '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT])
print('done', OUT, f'{t:.1f}s')
