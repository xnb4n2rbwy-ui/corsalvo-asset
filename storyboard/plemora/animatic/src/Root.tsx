import React from 'react';
import {
  AbsoluteFill, Audio, Composition, Img, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import plan from '../../plan.json';
import voices from '../../voices/lines.json';
import sfxList from '../../audio/sfx_list.json';

// Animatic of the storyboard: every keyframe held for its time range from the voice
// timeline (voices/lines.json), with a slow push-in, crossfades, running timecode,
// scene label, overlays, the Italian voice track and captions synced to each line.

const FPS = 30;
const FADE = 8; // frames of crossfade into the next keyframe
const W = 480;
const H = 854;

type Frame = (typeof plan.frames)[number];

type VoiceLine = (typeof voices.lines)[number];
const TL = Object.fromEntries(voices.timeline.map((x) => [x.id, x]));
const range = (f: Frame) => [TL[f.id].start, TL[f.id].end] as [number, number];
const voiceLinesOf = (f: Frame): VoiceLine[] => voices.lines.filter((l) => l.id.slice(0, 3) === f.id);

const NAMES: Record<string, string> = {
  capello_crespo: 'CAPELLO CRESPO', capello_crespo_after: 'CAPELLO', capello_scienziato: 'CAPELLO SCIENZIATO',
  mea_18: '18-MEA', glicerina: 'GLICERINA', dimeticone: 'DIMETICONE', maschera: 'MASCHERA', proprietaria: 'PROPRIETARIA',
};

type Line = {speaker: string; text: string};

// "SPEAKER: «text» SPEAKER2: «text»" -> lines. A bare «text» belongs to the frame's first character.
const parseDialogue = (f: Frame): Line[] => {
  const out: Line[] = [];
  const re = /(?:([A-ZÀ-Ü0-9][A-ZÀ-Ü0-9 \-]*?):\s*)?«([^»]+)»/g;
  let m: RegExpExecArray | null;
  const fallback = NAMES[f.characters.find((c) => c !== 'proprietaria' && c !== 'phon') ?? f.characters[0]] ?? '';
  while ((m = re.exec(f.dialogue))) out.push({speaker: (m[1] ?? fallback).trim(), text: m[2].replace(/\s*\([^)]*\)/g, '').trim()});
  return out;
};

type Chunk = {speaker: string; text: string; from: number; to: number};

// Split each line into ~7-word caption chunks, timed inside that line's real audio
// (word count proportional), relative to the start of the frame.
const chunksFor = (f: Frame): Chunk[] => {
  const [a] = range(f);
  const vls = voiceLinesOf(f);
  const out: Chunk[] = [];
  parseDialogue(f).forEach((line, li) => {
    const vl = vls[li];
    if (!vl) return;
    const pieces: {text: string; words: number}[] = [];
    const sentences = line.text.match(/[^.!?…]+[.!?…]+["'»]?|[^.!?…]+$/g) ?? [line.text];
    for (const s of sentences) {
      const words = s.trim().split(/\s+/).filter(Boolean);
      if (!words.length) continue;
      const n = Math.ceil(words.length / 7);
      const size = Math.ceil(words.length / n);
      for (let i = 0; i < words.length; i += size) {
        const w = words.slice(i, i + size);
        pieces.push({text: w.join(' '), words: w.length});
      }
    }
    const total = pieces.reduce((acc, p) => acc + p.words, 0) || 1;
    let t = (vl.start - a) * FPS;
    const span = vl.dur_proc * FPS;
    pieces.forEach((p, i) => {
      const len = (p.words / total) * span;
      const last = i === pieces.length - 1;
      out.push({speaker: line.speaker, text: p.text, from: Math.round(t), to: Math.round(t + len + (last ? 6 : 0))});
      t += len;
    });
  });
  return out;
};

const OVERLAYS: Record<string, {text: string; small?: boolean}> = {
  F06: {text: 'Tokunaga et al. – 18-MEA and hair appearance · PubMed 20447366', small: true},
  F13: {text: 'VELO COMPENSATIVO™ · IDRATA E SIGILLA'},
};

const Caption: React.FC<{c: Chunk}> = ({c}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pop = spring({frame, fps, config: {damping: 14, stiffness: 180}});
  return (
    <div style={{position: 'absolute', left: 22, right: 22, top: H * 0.6, textAlign: 'center', transform: `scale(${0.9 + 0.1 * pop})`}}>
      <div style={{display: 'inline-block', fontSize: 13, fontWeight: 700, letterSpacing: 1, color: '#2b1f10',
        background: '#f3d48a', padding: '3px 9px', borderRadius: 6, marginBottom: 6}}>{c.speaker}</div>
      <div style={{fontSize: 27, lineHeight: 1.18, fontWeight: 900, color: '#fff',
        textShadow: '0 2px 0 #000, 0 0 10px rgba(0,0,0,.85), 2px 2px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000'}}>
        {c.text}
      </div>
    </div>
  );
};

const Shot: React.FC<{f: Frame; dur: number; first: boolean}> = ({f, dur, first}) => {
  const frame = useCurrentFrame();
  const opacity = first ? 1 : interpolate(frame, [0, FADE], [0, 1], {extrapolateRight: 'clamp'});
  const zoom = interpolate(frame, [0, dur + FADE], [1.0, 1.08]);
  const ov = OVERLAYS[f.id];
  const ovIn = interpolate(frame, [12, 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity, backgroundColor: '#000'}}>
      <Img src={staticFile(`frames/${f.id}.png`)} style={{width: W, height: H, objectFit: 'cover', transform: `scale(${zoom})`}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 16%, rgba(0,0,0,0) 52%, rgba(0,0,0,.55) 100%)'}} />
      <div style={{position: 'absolute', top: 16, right: 16, textAlign: 'right', color: '#fff', fontSize: 12, lineHeight: 1.35}}>
        <div style={{fontWeight: 800}}>{f.id} · SCENA {f.scene}</div>
        <div style={{color: '#f3d48a', fontWeight: 800}}>{f.beat}</div>
      </div>
      {ov && (
        <div style={{position: 'absolute', left: 18, right: 18, top: ov.small ? 92 : 120, opacity: ovIn, textAlign: 'center',
          fontSize: ov.small ? 11 : 24, fontWeight: ov.small ? 600 : 900, color: ov.small ? '#e8e1cf' : '#fff',
          letterSpacing: ov.small ? 0 : 1, textShadow: '0 2px 6px rgba(0,0,0,.9)'}}>{ov.text}</div>
      )}
      {f.id === 'F16' && (
        <div style={{position: 'absolute', left: 60, right: 60, bottom: 74, opacity: ovIn, textAlign: 'center', background: '#2f5d3a',
          color: '#fff', fontWeight: 800, fontSize: 18, padding: '12px 0', borderRadius: 12, boxShadow: '0 4px 14px rgba(0,0,0,.4)'}}>
          Scopri il Velo Compensativo ›
        </div>
      )}
      {chunksFor(f).map((c, i) => (
        <Sequence key={i} from={c.from} durationInFrames={c.to - c.from} layout="none">
          <Caption c={c} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Clock: React.FC = () => {
  const frame = useCurrentFrame();
  const s = Math.floor(frame / FPS);
  const mm = String(Math.floor(s / 60));
  const ss = String(s % 60).padStart(2, '0');
  return (
    <div style={{position: 'absolute', top: 16, left: 16, background: 'rgba(15,22,17,.8)', color: '#f3e2b8',
      fontSize: 13, fontWeight: 800, padding: '3px 8px', borderRadius: 6}}>{mm}:{ss} · ANIMATIC</div>
  );
};

const Animatic: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: '#000', fontFamily: "'DejaVu Sans', Arial, sans-serif"}}>
    {plan.frames.map((f, i) => {
      const [a, b] = range(f);
      const from = Math.round(a * FPS);
      const dur = Math.round((b - a) * FPS);
      const last = i === plan.frames.length - 1;
      return (
        <Sequence key={f.id} from={from} durationInFrames={dur + (last ? 0 : FADE)}>
          <Shot f={f} dur={dur} first={i === 0} />
        </Sequence>
      );
    })}
    {voices.lines.map((l) => (
      <Sequence key={l.id} from={Math.round(l.start * FPS)} layout="none">
        <Audio src={staticFile(`voices/${l.id}.wav`)} />
      </Sequence>
    ))}
    <Clock />
  </AbsoluteFill>
);


// ---------- Final ad: animated clips (anim/clips) with cuts, voices, music, SFX, captions, motion graphics ----------
const FS = 1.5; // final is rendered at 720x1280; the 480x854 layout is scaled up (text stays sharp)
const FW = 720;
const FH = 1280;
const GOLD = '#f3d48a';
const STROKE = '0 2px 0 #000, 0 0 10px rgba(0,0,0,.85), 2px 2px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000';
const CLIP_LEN: Record<string, number> = {F01: 4.04, F02: 5.04, F03: 9.04, F04: 5.04, F05: 9.04, F06: 12.04, F07: 9.04, F08: 7.04,
  F09: 7.04, F10: 5.04, F11: 8.04, F12: 10.04, F13: 8.04, F14: 8.04, F15: 4.04, F16: 10.04};
const FLASH = new Set(['F04', 'F06', 'F12', 'F16']);
// Cutaway inserts (B-roll) played over the shot while the voice keeps going: [start s, length s].
const INSERTS: Record<string, [string, number, number]> = {
  F03: ['I03', 3.3, 3.0], F06: ['I06', 2.2, 3.6], F09: ['I09', 3.0, 2.9], F12: ['I12', 5.6, 3.0],
};
const Insert: React.FC<{name: string; len: number}> = ({name, len}) => {
  const frame = useCurrentFrame();
  const n = Math.round(len * FPS);
  const op = interpolate(frame, [0, 4, n - 4, n], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const z = interpolate(frame, [0, n], [1.08, 1.0]);
  return (
    <AbsoluteFill style={{opacity: op, transform: `scale(${z})`}}>
      <OffthreadVideo src={staticFile(`clips/${name}.mp4`)} startFrom={6} muted style={{width: W, height: H, objectFit: 'cover'}} />
    </AbsoluteFill>
  );
};

// Word-by-word karaoke caption, no speaker label.
const WordCaption: React.FC<{c: Chunk}> = ({c}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pop = spring({frame, fps, config: {damping: 13, stiffness: 200}});
  const words = c.text.split(' ');
  const span = Math.max(1, c.to - c.from - 6);
  const active = Math.min(words.length - 1, Math.floor((frame / span) * words.length));
  return (
    <div style={{position: 'absolute', left: 20, right: 20, top: H * 0.62, textAlign: 'center',
      transform: `translateY(${(1 - pop) * 14}px) scale(${0.85 + 0.15 * pop})`, opacity: pop}}>
      <div style={{fontSize: 28, lineHeight: 1.2, fontWeight: 900, color: '#fff', textShadow: STROKE}}>
        {words.map((w, i) => (
          <span key={i} style={{display: 'inline-block', margin: '0 6px', color: i === active ? GOLD : '#fff',
            transform: `scale(${i === active ? 1.06 : 1})`}}>{w}</span>
        ))}
      </div>
    </div>
  );
};

const Pill: React.FC<{text: string; at: number}> = ({text, at}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - at, fps, config: {damping: 10, stiffness: 160}});
  if (frame < at) return null;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center'}}>
      <span style={{display: 'inline-block', transform: `scale(${p}) rotate(${(1 - p) * -8}deg)`, background: GOLD, color: '#2b1f10',
        fontWeight: 900, fontSize: 30, padding: '6px 18px', borderRadius: 14, boxShadow: '0 6px 18px rgba(0,0,0,.45)', letterSpacing: 1}}>{text}</span>
    </div>
  );
};

const TitleWords: React.FC<{text: string}> = ({text}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = text.split(' ');
  const line = interpolate(frame, [10 + words.length * 4, 30 + words.length * 4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', left: 16, right: 16, top: 104, textAlign: 'center'}}>
      <div style={{fontSize: 25, fontWeight: 900, color: '#fff', letterSpacing: 1, textShadow: STROKE}}>
        {words.map((w, i) => {
          const p = spring({frame: frame - 8 - i * 4, fps, config: {damping: 12, stiffness: 180}});
          return <span key={i} style={{display: 'inline-block', margin: '0 5px', opacity: p, transform: `translateY(${(1 - p) * 18}px) scale(${0.7 + 0.3 * p})`,
            color: w === '·' ? GOLD : '#fff'}}>{w}</span>;
        })}
      </div>
      <div style={{height: 4, margin: '6px auto 0', width: `${line * 70}%`, background: GOLD, borderRadius: 2}} />
    </div>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const at = 18;
  const p = spring({frame: frame - at, fps, config: {damping: 11, stiffness: 150}});
  const pulse = frame > at + 20 ? 1 + 0.04 * Math.sin((frame - at) / 5) : 1;
  const bob = Math.sin(frame / 4) * 5;
  const brand = interpolate(frame, [4, 22], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 46, textAlign: 'center', opacity: brand,
        fontSize: 30, fontWeight: 900, color: '#fff', letterSpacing: interpolate(brand, [0, 1], [14, 6]), textShadow: '0 2px 10px rgba(0,0,0,.6)'}}>PLEMORA</div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 128, textAlign: 'center', opacity: p, color: GOLD, fontSize: 22,
        transform: `translateY(${bob}px)`, textShadow: '0 2px 6px rgba(0,0,0,.8)'}}>▼</div>
      <div style={{position: 'absolute', left: 56, right: 56, bottom: 70, textAlign: 'center', background: '#2f5d3a', color: '#fff',
        fontWeight: 800, fontSize: 18, padding: '13px 0', borderRadius: 14, boxShadow: '0 6px 18px rgba(0,0,0,.45)', border: `2px solid ${GOLD}`,
        opacity: p, transform: `translateY(${(1 - p) * 40}px) scale(${pulse})`}}>
        Scopri il Velo Compensativo ›
      </div>
    </>
  );
};

const FinalShot: React.FC<{f: Frame; dur: number}> = ({f, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const slack = Math.max(0, Math.floor((CLIP_LEN[f.id] - dur / FPS - 0.05) * FPS));
  const trimIn = Math.min(8, slack); // skip the still-looking first frames of each clip
  const punch = 1 + 0.07 * (1 - spring({frame, fps, config: {damping: 20, stiffness: 140}}));
  const drift = interpolate(frame, [0, dur], [1, 1.035]);
  let sx = 0, sy = 0;
  const shakeOn = (f.id === 'F04' && frame < 40) || (f.id === 'F01' && frame < 30) || (f.id === 'F11' && frame > 4 * FPS && frame < 6 * FPS);
  if (shakeOn) { sx = Math.sin(frame * 2.1) * 4; sy = Math.cos(frame * 2.7) * 3; }
  const flash = FLASH.has(f.id) ? interpolate(frame, [0, 7], [0.55, 0], {extrapolateRight: 'clamp'}) : 0;
  const chunks = chunksFor(f);
  const meaChunk = f.id === 'F06' ? chunks.find((c) => c.text.includes('18-MEA')) : undefined;
  const citeIn = interpolate(frame, [10, 26], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{backgroundColor: '#000', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translate(${sx}px, ${sy}px) scale(${punch * drift})`}}>
        <OffthreadVideo src={staticFile(`clips/${f.id}.mp4`)} startFrom={trimIn} muted style={{width: W, height: H, objectFit: 'cover'}} />
      </AbsoluteFill>
      {INSERTS[f.id] && (
        <Sequence from={Math.round(INSERTS[f.id][1] * FPS)} durationInFrames={Math.round(INSERTS[f.id][2] * FPS)} layout="none">
          <Insert name={INSERTS[f.id][0]} len={INSERTS[f.id][2]} />
        </Sequence>
      )}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,.38) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0) 50%, rgba(0,0,0,.45) 100%)'}} />
      {f.id === 'F06' && (
        <div style={{position: 'absolute', left: 14, right: 14, top: 40, textAlign: 'center', opacity: citeIn,
          transform: `translateX(${(1 - citeIn) * -30}px)`, fontSize: 11, fontWeight: 600, color: '#e8e1cf', textShadow: '0 2px 6px rgba(0,0,0,.9)'}}>
          Tokunaga et al. – 18-MEA and hair appearance · PubMed 20447366
        </div>
      )}
      {meaChunk && <Pill text="18-MEA" at={meaChunk.from} />}
      {f.id === 'F13' && <TitleWords text="VELO COMPENSATIVO™ · IDRATA E SIGILLA" />}
      {f.id === 'F16' && <EndCard />}
      {chunks.map((c, i) => (
        <Sequence key={i} from={c.from} durationInFrames={Math.max(1, c.to - c.from)} layout="none">
          <WordCaption c={c} />
        </Sequence>
      ))}
      {flash > 0 && <AbsoluteFill style={{backgroundColor: '#fff', opacity: flash}} />}
    </AbsoluteFill>
  );
};

// Music ducks under the voices.
const VOICE_IV = voices.lines.map((l) => [l.start * FPS, (l.start + l.dur_proc) * FPS] as [number, number]);
const TOTAL_F = Math.round(voices.total * FPS);
const musicVolume = (f: number) => {
  let d = Infinity;
  for (const [a, b] of VOICE_IV) d = Math.min(d, f < a ? a - f : f > b ? f - b : 0);
  const duck = interpolate(d, [0, 10], [0.09, 0.2], {extrapolateRight: 'clamp'});
  const end = interpolate(f, [TOTAL_F - 75, TOTAL_F - 50, TOTAL_F - 12, TOTAL_F], [1, 1.6, 1.6, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const start = interpolate(f, [0, 10], [0, 1], {extrapolateRight: 'clamp'});
  return duck * end * start;
};

type Sfx = [string, number, string, string, number, number];
const SCENE_CUTS = plan.frames.filter((f, i) => i > 0 && f.scene !== plan.frames[i - 1].scene).map((f) => f.id);

const FinalAd: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: '#000'}}>
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${FS})`, transformOrigin: '0 0',
      fontFamily: "'DejaVu Sans', Arial, sans-serif", overflow: 'hidden'}}>
      {plan.frames.map((f) => {
        const [a, b] = range(f);
        const from = Math.round(a * FPS);
        const dur = Math.round(b * FPS) - from;
        return (
          <Sequence key={f.id} from={from} durationInFrames={dur}>
            <FinalShot f={f} dur={dur} />
          </Sequence>
        );
      })}
    </div>
    <Audio src={staticFile('music/bed.mp3')} volume={musicVolume} />
    {voices.lines.map((l) => (
      <Sequence key={l.id} from={Math.round(l.start * FPS)} layout="none">
        <Audio src={staticFile(`voices/${l.id}.wav`)} />
      </Sequence>
    ))}
    {(sfxList as Sfx[]).filter((x) => x[0] !== 'CUT').map(([fid, off, name, , , vol], i) => (
      <Sequence key={`s${i}`} from={Math.round((TL[fid].start + off) * FPS)} layout="none">
        <Audio src={staticFile(`sfx/${name}.mp3`)} volume={vol} />
      </Sequence>
    ))}
    {SCENE_CUTS.map((fid) => (
      <Sequence key={`c${fid}`} from={Math.max(0, Math.round(TL[fid].start * FPS) - 6)} layout="none">
        <Audio src={staticFile('sfx/soft_whoosh.mp3')} volume={0.25} />
      </Sequence>
    ))}
  </AbsoluteFill>
);

const total = Math.round(voices.total * FPS);

export const Root: React.FC = () => (
  <>
    <Composition id="Animatic" component={Animatic} durationInFrames={total} fps={FPS} width={W} height={H} />
    <Composition id="FinalAd" component={FinalAd} durationInFrames={total} fps={FPS} width={FW} height={FH} />
  </>
);
