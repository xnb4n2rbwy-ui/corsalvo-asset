"""Pulisce le battute TTS (voices/*.mp3) -> voices/proc/*.wav e calcola la nuova timeline.
Uso: python3 voices/process_voices.py  (da storyboard/plemora)"""
import json, subprocess
TEMPO = {'capello_crespo': 1.05, 'mea_18': 1.15, 'capello_scienziato': 1.13,
         'maschera': 1.12, 'glicerina': 1.12, 'dimeticone': 1.1}
LEAD, GAP, TAIL = 0.12, 0.25, 0.22          # secondi
EXTRA = {'F01': -0.12, 'F04': 0.6, 'F13': 0.5, 'F16': 1.6}   # respiro per SFX / titoli / CTA

def dur(p):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                 '-of', 'csv=p=0', p], capture_output=True, text=True).stdout)

d = json.load(open('voices/lines.json'))
for l in d['lines']:
    t = TEMPO[l['speaker']]
    af = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,"
          "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,"
          "silenceremove=stop_periods=-1:stop_threshold=-45dB:stop_duration=0.32:stop_silence=0.32,"
          f"atempo={t},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000")
    out = f"voices/proc/{l['id']}.wav"
    subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', 'voices/' + l['file'],
                    '-af', af, '-ac', '1', out], check=True)
    l['tempo'] = t
    l['dur_proc'] = round(dur(out), 3)

# timeline: frame = lead + battute (+gap) + tail
frames = {}
for l in d['lines']:
    frames.setdefault(l['id'][:3], []).append(l)
t = 0.0
timeline = []
for fid, ls in frames.items():
    start = t
    cur = t + LEAD + EXTRA.get(fid, 0) * (fid == 'F01')
    for i, l in enumerate(ls):
        if i: cur += GAP
        l['start'] = round(cur, 3)
        cur += l['dur_proc']
    end = cur + TAIL + (EXTRA.get(fid, 0) if fid != 'F01' else 0)
    timeline.append({'id': fid, 'start': round(start, 3), 'end': round(end, 3)})
    t = end
d['timeline'] = timeline
d['total'] = round(t, 3)
json.dump(d, open('voices/lines.json', 'w'), ensure_ascii=False, indent=1)
for x in timeline:
    print(x['id'], x['start'], x['end'], round(x['end'] - x['start'], 2))
print('TOTALE', round(t, 2), 's')
