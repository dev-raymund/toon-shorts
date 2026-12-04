import React from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, interpolate, random, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT} from '../font';
import {FPS} from '../timing';
import {RIDERS} from './Rider';
import type {AnimeBeat, AnimeEpisode as Ep} from './animeSchema';

export type AnimeProps = {episode: Ep};

const PAD = 0.35;
const END = 3;
const beatSeconds = (b: AnimeBeat) => Math.max(b.audioSeconds ? b.audioSeconds + PAD : b.line.trim() ? b.line.split(/\s+/).length / 2.6 + PAD : 0, b.seconds ?? 0, 1.3);

type Timed = AnimeBeat & {from: number; dur: number; index: number};
export const layoutAnime = (ep: Ep) => {
  let cursor = 0;
  const beats: Timed[] = ep.scenes.flatMap((s) => s.beats).map((b, index) => {
    const dur = Math.round(beatSeconds(b) * FPS);
    const t = {...b, from: cursor, dur, index};
    cursor += dur;
    return t;
  });
  return {beats, endFrom: cursor, total: cursor + END * FPS};
};

const cameraTransform = (b: Timed, local: number, fps: number) => {
  const t = Math.min(1, local / b.dur);
  switch (b.camera) {
    case 'zoomIn':
      return `scale(${interpolate(t, [0, 1], [1.05, 1.18])})`;
    case 'zoomOut':
      return `scale(${interpolate(t, [0, 1], [1.22, 1.05])})`;
    case 'panLeft':
      return `scale(1.2) translateX(${interpolate(t, [0, 1], [50, -50])}px)`;
    case 'panRight':
      return `scale(1.2) translateX(${interpolate(t, [0, 1], [-50, 50])}px)`;
    case 'punchIn':
      return `scale(${interpolate(spring({frame: local, fps, config: {damping: 9, mass: 0.5}}), [0, 1], [1.0, 1.28])})`;
    case 'shake': {
      const k = Math.max(0.25, 1 - local / (fps * 0.8));
      return `scale(1.15) translate(${(random(`x${local}`) - 0.5) * 40 * k}px, ${(random(`y${local}`) - 0.5) * 40 * k}px)`;
    }
    case 'slowZoom':
      return `scale(${interpolate(t, [0, 1], [1.02, 1.1])})`;
  }
};

/** Anime focus lines (shuchusen): thin wedges pointing at the center, redrawn every 2 frames. */
const FocusLines: React.FC<{frame: number; strength: number; color?: string}> = ({frame, strength, color = '#fff'}) => {
  const seed = Math.floor(frame / 2);
  const n = 90;
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{position: 'absolute', inset: 0}}>
      {Array.from({length: n}, (_, i) => {
        if (random(`on${seed}-${i}`) > strength) return null;
        const a = (i / n) * Math.PI * 2 + random(`a${seed}-${i}`) * 0.05;
        const inner = 430 + random(`r${seed}-${i}`) * 260;
        const w = 0.006 + random(`w${seed}-${i}`) * 0.012;
        const cx = 540, cy = 860, far = 1700;
        const p = (r: number, d: number) => `${cx + Math.cos(a + d) * r},${cy + Math.sin(a + d) * r * 1.2}`;
        return <polygon key={i} points={`${p(inner, 0)} ${p(far, -w)} ${p(far, w)}`} fill={color} opacity={0.85} />;
      })}
    </svg>
  );
};

const Boom: React.FC<{text: string; frame: number}> = ({text, frame}) => {
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 8, mass: 0.5}});
  const out = interpolate(frame, [fps * 1.0, fps * 1.3], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', top: 560, left: 0, right: 0, textAlign: 'center', opacity: out, transform: `scale(${p}) rotate(-7deg)`, fontFamily: FONT, fontSize: 140, color: '#FFE14D', WebkitTextStroke: '18px #111', paintOrder: 'stroke fill', textShadow: '0 0 30px rgba(255,80,0,0.8)'}}>
      {text}
    </div>
  );
};

const Subtitle: React.FC<{b: Timed; local: number}> = ({b, local}) => {
  const {fps} = useVideoConfig();
  const r = RIDERS[b.speaker];
  const inP = interpolate(local, [0, 5], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', left: 50, right: 50, bottom: 250, textAlign: 'center', opacity: inP}}>
      <div style={{display: 'inline-block', fontFamily: FONT, fontSize: 38, color: '#111', background: r.captionColor, padding: '4px 22px', borderRadius: 8, transform: 'skewX(-12deg)', marginBottom: 14}}>{r.name.toUpperCase()}</div>
      <div style={{fontFamily: '"Arial Black", Arial, sans-serif', fontWeight: 900, fontSize: 60, lineHeight: 1.2, color: '#fff', WebkitTextStroke: '12px #000', paintOrder: 'stroke fill'}}>{b.line}</div>
      {b.en && <div style={{marginTop: 14, fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: 34, color: '#FFE9A8', WebkitTextStroke: '7px #000', paintOrder: 'stroke fill'}}>{b.en}</div>}
      {void fps}
    </div>
  );
};

const CLIP_SECONDS = 49 / 24;

/** One animated clip per panel. A panel can span several beats: the clip plays once across all of them,
 *  slowed down (to at most half speed) when the beats run longer, then holds on its last frame. */
const PanelClip: React.FC<{episode: Ep; beats: Timed[]; b: Timed}> = ({episode, beats, b}) => {
  let first = b.index;
  while (first > 0 && beats[first - 1].panel === b.panel) first--;
  let last = b.index;
  while (last < beats.length - 1 && beats[last + 1].panel === b.panel) last++;
  const start = beats[first].from;
  const span = beats[last].from + beats[last].dur - start;
  const rate = Math.max(0.5, Math.min(1, (CLIP_SECONDS * FPS) / span));
  return (
    <Sequence from={start} durationInFrames={span} layout="none">
      <OffthreadVideo src={staticFile(`video/sukarap/${episode.id}/${b.panel}.mp4`)} playbackRate={rate} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    </Sequence>
  );
};

export const AnimeEpisode: React.FC<AnimeProps> = ({episode}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {beats, endFrom} = layoutAnime(episode);
  const b = beats.find((x) => frame >= x.from && frame < x.from + x.dur) ?? beats[beats.length - 1];
  const local = frame - b.from;
  const prev = beats[b.index - 1];
  const newPanel = !prev || prev.panel !== b.panel;
  const src = (panel: string) => staticFile(`art/sukarap/${episode.id}/${panel}.png`);
  const ending = frame >= endFrom;
  const flash = (b.fx === 'impact' && local < 6 ? 1 - local / 6 : 0) + (newPanel && local < 3 ? 0.5 * (1 - local / 3) : 0);

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <AbsoluteFill style={{transform: cameraTransform(b, local, fps), filter: b.fx === 'slowmo' ? 'saturate(0.7) contrast(1.1)' : 'saturate(1.12) contrast(1.05)'}}>
        {episode.animated ? (
          <PanelClip episode={episode} beats={beats} b={b} />
        ) : (
          <Img src={src(b.panel)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        )}
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)'}} />
      {!ending && b.fx === 'speedlines' && <FocusLines frame={frame} strength={0.75} />}
      {!ending && b.fx === 'focus' && <FocusLines frame={frame} strength={0.45} color="#000" />}
      {!ending && b.fx === 'slowmo' && (
        <>
          <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 180, background: '#000'}} />
          <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 180, background: '#000'}} />
        </>
      )}
      {flash > 0 && <AbsoluteFill style={{background: '#fff', opacity: flash}} />}
      {/* bottom shade so subtitles read on any art */}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 760, background: 'linear-gradient(transparent, rgba(0,0,0,0.75))'}} />
      {!ending && b.line.trim() && <Subtitle b={b} local={local} />}
      {!ending && b.boom && <Boom text={b.boom} frame={local} />}
      {frame < fps * 2.6 && (
        <div style={{position: 'absolute', top: 150, left: 0, right: 0, textAlign: 'center', opacity: interpolate(frame, [fps * 2.1, fps * 2.6], [1, 0], {extrapolateLeft: 'clamp'})}}>
          <div style={{fontFamily: FONT, fontSize: 46, color: '#fff', WebkitTextStroke: '10px #000', paintOrder: 'stroke fill', letterSpacing: 4}}>SUKARAP SQUAD</div>
          <div style={{fontFamily: FONT, fontSize: 110, color: '#FFE14D', WebkitTextStroke: '16px #000', paintOrder: 'stroke fill', transform: `scale(${spring({frame, fps, config: {damping: 10}})})`}}>{episode.title}</div>
        </div>
      )}
      {ending && (
        <AbsoluteFill style={{background: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: '0 70px', textAlign: 'center'}}>
          <div style={{fontFamily: FONT, fontSize: 70, color: '#fff', WebkitTextStroke: '12px #000', paintOrder: 'stroke fill', transform: `scale(${spring({frame: frame - endFrom, fps, config: {damping: 12}})})`}}>
            {episode.endCard}
            <div style={{marginTop: 40, fontSize: 58, color: '#FFE14D'}}>Sukarap Squad</div>
            <div style={{marginTop: 14, fontSize: 32}}>Helmet lagi. Ingat sa trail!</div>
          </div>
        </AbsoluteFill>
      )}
      {beats.map((x, i) =>
        x.audio ? (
          <Sequence key={i} from={x.from} durationInFrames={x.dur}>
            <Audio src={staticFile(x.audio)} />
          </Sequence>
        ) : null,
      )}
      {beats.map((x, i) =>
        x.sfx ? (
          <Sequence key={`fx${i}`} from={x.from} durationInFrames={Math.max(x.dur, 60)}>
            <Audio src={staticFile(`sfx/sukarap/${x.sfx}.wav`)} volume={x.sfx === 'engine' ? 0.3 : 0.5} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};
