import React from 'react';
import {
  AbsoluteFill, Audio, Composition, Img, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import plan from '../../plan.json';
import voices from '../../voices/lines.json';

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
  while ((m = re.exec(f.dialogue))) out.push({speaker: (m[1] ?? fallback).trim(), text: m[2].trim()});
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


// ---------- Final ad: animated clips (anim/clips) with hard cuts, voices, captions, overlays, CTA ----------
const FS = 1.5; // final is rendered at 720x1280; the 480x854 layout is scaled up (text stays sharp)
const FW = 720;
const FH = 1280;

const FinalShot: React.FC<{f: Frame}> = ({f}) => {
  const frame = useCurrentFrame();
  const ov = OVERLAYS[f.id];
  const ovIn = interpolate(frame, [12, 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <OffthreadVideo src={staticFile(`clips/${f.id}.mp4`)} muted style={{width: W, height: H, objectFit: 'cover'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,.25) 0%, rgba(0,0,0,0) 14%, rgba(0,0,0,0) 55%, rgba(0,0,0,.45) 100%)'}} />
      {ov && (
        <div style={{position: 'absolute', left: 18, right: 18, top: ov.small ? 40 : 110, opacity: ovIn, textAlign: 'center',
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
            <FinalShot f={f} />
          </Sequence>
        );
      })}
    </div>
    {voices.lines.map((l) => (
      <Sequence key={l.id} from={Math.round(l.start * FPS)} layout="none">
        <Audio src={staticFile(`voices/${l.id}.wav`)} />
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
