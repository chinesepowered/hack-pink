# Assembles the demo video: intro (trailer shot 1) → six phone segments → outro (shot 5 + end card), with VO.
import json, subprocess, os, sys
os.chdir('/home/user/hack-pink/media')
VO_DIR = sys.argv[1] if len(sys.argv) > 1 else 'raw/vo_stacy'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'poopeng_demo.mp4'
GAP, INTRO, TAIL = 0.4, 5.0, 2.5
dur = json.load(open('demo/durations.json'))
starts = {'s1_hook': 0.81, 's2_crime': 0.72}
for f in os.listdir('raw/rec'):
    if f.startswith('meta_') and f.endswith('.json'):
        for k, v in json.load(open(f'raw/rec/{f}')).items(): starts[k] = v['start']
segs = ['s1_hook', 's2_crime', 's3_poop', 's4_receipts', 's5_match', 's6_private']
run = lambda args: subprocess.run(args, check=True)
os.makedirs('raw/demo_parts', exist_ok=True)
parts = []
# intro
run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'raw/shot1.mp4', '-loop', '1', '-t', str(INTRO), '-i', 'raw/cards/cap1.png', '-filter_complex',
     f"[0:v]trim=0:{INTRO},setpts=PTS-STARTPTS,fps=30,format=yuv420p[v];[1:v]format=rgba,fade=t=in:st=0.3:d=0.4:alpha=1[c];[v][c]overlay,format=yuv420p",
     '-an', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', 'raw/demo_parts/00_intro.mp4'])
parts.append('raw/demo_parts/00_intro.mp4')
for i, s in enumerate(segs, 1):
    d = dur[s] + GAP - (INTRO if s == 's1_hook' else 0)
    st = starts[s] + 0.3
    run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', f'color=c=0x2B0F1E:s=1920x1080:d={d}:r=30',
         '-ss', f'{st:.2f}', '-t', f'{d:.2f}', '-i', f'raw/rec/{s}.webm', '-loop', '1', '-t', f'{d:.2f}', '-i', f'raw/cards/demo_{s}.png',
         '-filter_complex', '[1:v]fps=30,scale=434:940:flags=lanczos,setsar=1[r];[0:v][r]overlay=300:70:eof_action=repeat[b];[b][2:v]overlay=0:0,format=yuv420p',
         '-t', f'{d:.2f}', '-an', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', f'raw/demo_parts/{i:02d}_{s}.mp4'])
    parts.append(f'raw/demo_parts/{i:02d}_{s}.mp4')
# outro
od = dur['s7_close'] + TAIL
run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'raw/shot5.mp4', '-loop', '1', '-t', f'{od:.2f}', '-i', 'raw/cards/end.png', '-filter_complex',
     f"[0:v]trim=0:{min(od,6):.2f},setpts=PTS-STARTPTS,fps=30,tpad=stop_mode=clone:stop_duration=1,format=yuv420p[v];[1:v]format=rgba,fade=t=in:st=0.2:d=0.5:alpha=1[c];[v][c]overlay,fade=t=out:st={od-0.6:.2f}:d=0.6:color=0xFFE6EF,format=yuv420p",
     '-t', f'{od:.2f}', '-an', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', 'raw/demo_parts/99_outro.mp4'])
parts.append('raw/demo_parts/99_outro.mp4')
open('raw/demo_parts/list.txt', 'w').write(''.join(f"file '{os.path.basename(p)}'\n" for p in parts))
run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'raw/demo_parts/list.txt', '-c', 'copy', 'raw/demo_parts/video.mp4'])
# narration: segments with gaps, then tail
order = segs + ['s7_close']
inputs, filt = [], []
for k, s in enumerate(order):
    inputs += ['-i', f'{VO_DIR}/{s}.mp3']
    filt.append(f'[{k}:a]aresample=48000,apad=pad_dur={GAP if s != "s7_close" else TAIL}[a{k}]')
filt.append(''.join(f'[a{k}]' for k in range(len(order))) + f'concat=n={len(order)}:v=0:a=1,loudnorm=I=-16:TP=-1.5:LRA=9[vo]')
run(['ffmpeg', '-loglevel', 'error', '-y', *inputs, '-filter_complex', ';'.join(filt), '-map', '[vo]', '-c:a', 'pcm_s16le', 'raw/demo_parts/vo.wav'])
run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'raw/demo_parts/video.mp4', '-i', 'raw/demo_parts/vo.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT])
print('done', OUT)
