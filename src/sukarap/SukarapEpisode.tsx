import React from 'react';
import {AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT} from '../font';
import {FPS} from '../timing';
import {ClimbShot, RideShot} from './ActionShots';
import {DirtBike, MudFront, Place} from './Places';
import {Rider, RIDERS} from './Rider';
import type {Action, Beat, Episode, RiderId, Scene} from './schema';

export type SukarapProps = {episode: Episode; music?: string};

const END_CARD_SECONDS = 2.8;
const PAD = 0.45;
const beatSeconds = (b: Beat) => {
  const spoken = b.audioSeconds ? b.audioSeconds + PAD : b.line.trim() ? Math.max(1.4, b.line.split(/\s+/).length / 2.6 + PAD) : 0;
  return Math.max(spoken, b.seconds ?? 0, b.line.trim() ? 0 : 1.5);
};

type TimedBeat = Beat & {from: number; durationInFrames: number; sceneIndex: number};
type TimedScene = Scene & {from: number; durationInFrames: number; beats: TimedBeat[]};

export const layoutSukarap = (episode: Episode) => {
  let cursor = 0;
  const scenes: TimedScene[] = episode.scenes.map((scene, sceneIndex) => {
    const start = cursor;
    const beats = scene.beats.map((b) => {
      const durationInFrames = Math.round(beatSeconds(b) * FPS);
      const t = {...b, from: cursor, durationInFrames, sceneIndex};
      cursor += durationInFrames;
      return t;
    });
    return {...scene, beats, from: start, durationInFrames: cursor - start};
  });
  return {scenes, endCardFrom: cursor, totalFrames: cursor + Math.round(END_CARD_SECONDS * FPS)};
};

const SLOTS: Record<number, number[]> = {1: [540], 2: [300, 780], 3: [190, 540, 890]};

const actionTransform = (action: Action, frame: number, fps: number) => {
  switch (action) {
    case 'bounce':
      return `translateY(${-Math.abs(Math.sin(frame / 5)) * 30}px)`;
    case 'shake':
      return `translateX(${Math.sin(frame * 1.9) * 14 * Math.max(0, 1 - frame / (fps * 1.2))}px)`;
    case 'jump': {
      const t = Math.min(1, frame / (fps * 0.7));
      return `translateY(${-Math.sin(t * Math.PI) * 160}px)`;
    }
    case 'lean':
      return 'rotate(-6deg)';
    default:
      return 'none';
  }
};

const Captions: React.FC<{beat: TimedBeat; frame: number}> = ({beat, frame}) => {
  const {fps} = useVideoConfig();
  const words = beat.line.split(/\s+/);
  const spoken = beat.durationInFrames - Math.round(PAD * fps);
  const perWord = spoken / words.length;
  const color = RIDERS[beat.speaker].captionColor;
  const pop = spring({frame, fps, config: {damping: 14, mass: 0.6}});
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: 1490, textAlign: 'center', transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`, fontFamily: FONT}}>
      <div style={{fontSize: 40, color, marginBottom: 10, WebkitTextStroke: '10px #111', paintOrder: 'stroke fill'}}>{RIDERS[beat.speaker].name.toUpperCase()}</div>
      <div style={{fontSize: 66, lineHeight: 1.16, letterSpacing: 1}}>
        {words.map((word, i) => {
          const start = i * perWord;
          const active = frame >= start && frame < start + perWord;
          return (
            <span key={i} style={{display: 'inline-block', margin: '0 9px', color: active ? color : '#fff', opacity: frame >= start ? 1 : 0.35, transform: active ? 'scale(1.1)' : 'none', WebkitTextStroke: '12px #111', paintOrder: 'stroke fill'}}>
              {word}
            </span>
          );
        })}
      </div>
      {beat.en && (
        <div style={{marginTop: 18, fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: 36, color: '#fff', background: 'rgba(0,0,0,0.55)', borderRadius: 14, padding: '8px 18px', display: 'inline-block'}}>
          {beat.en}
        </div>
      )}
    </div>
  );
};

const Boom: React.FC<{text: string; frame: number}> = ({text, frame}) => {
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 8, mass: 0.5}});
  const out = interpolate(frame, [fps * 1.1, fps * 1.4], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const pts = Array.from({length: 24}, (_, i) => {
    const r = i % 2 ? 150 : 250;
    const a = (i / 24) * Math.PI * 2;
    return `${Math.cos(a) * r},${Math.sin(a) * r * 0.7}`;
  }).join(' ');
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 420, height: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: out, transform: `scale(${p}) rotate(-8deg)`}}>
      <svg viewBox="-260 -190 520 380" width={620} height={450} style={{position: 'absolute'}}>
        <polygon points={pts} fill="#FFD166" stroke="#111" strokeWidth={10} strokeLinejoin="round" />
      </svg>
      <div style={{position: 'relative', fontFamily: FONT, fontSize: 110, color: '#E63946', WebkitTextStroke: '14px #111', paintOrder: 'stroke fill'}}>{text}</div>
    </div>
  );
};

const SlowMo: React.FC<{frame: number}> = ({frame}) => {
  const bar = interpolate(frame, [0, 8], [0, 170], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: bar, background: '#000'}} />
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: bar, background: '#000'}} />
      <div style={{position: 'absolute', top: 190, left: 50, fontFamily: FONT, fontSize: 46, color: '#fff', WebkitTextStroke: '8px #111', paintOrder: 'stroke fill', opacity: Math.floor(frame / 12) % 2 ? 0.6 : 1}}>● SLOW MO</div>
    </AbsoluteFill>
  );
};

const Title: React.FC<{title: string; frame: number}> = ({title, frame}) => {
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 12}});
  const out = interpolate(frame, [fps * 2.2, fps * 2.6], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', top: 140, left: 40, right: 40, textAlign: 'center', opacity: out, transform: `translateY(${interpolate(p, [0, 1], [-60, 0])}px)`, fontFamily: FONT}}>
      <div style={{fontSize: 44, color: '#fff', WebkitTextStroke: '10px #111', paintOrder: 'stroke fill'}}>SUKARAP SQUAD</div>
      <div style={{fontSize: 84, color: '#FFD166', WebkitTextStroke: '14px #111', paintOrder: 'stroke fill', lineHeight: 1.05}}>{title}</div>
    </div>
  );
};

const EndCard: React.FC<{text: string; frame: number}> = ({text, frame}) => {
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 13}});
  return (
    <AbsoluteFill style={{background: 'rgba(25,18,12,0.75)', alignItems: 'center', justifyContent: 'center'}}>
      <div style={{transform: `scale(${p})`, textAlign: 'center', padding: '0 70px', fontFamily: FONT, fontSize: 70, color: '#fff', WebkitTextStroke: '12px #111', paintOrder: 'stroke fill', lineHeight: 1.15}}>
        {text}
        <div style={{marginTop: 40, fontSize: 60, color: '#FFD166'}}>Sukarap Squad</div>
        <div style={{marginTop: 16, fontSize: 34, color: '#fff'}}>Helmet lagi. Ingat sa trail!</div>
      </div>
    </AbsoluteFill>
  );
};

export const SukarapEpisode: React.FC<SukarapProps> = ({episode, music}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {scenes, endCardFrom} = layoutSukarap(episode);
  const all = scenes.flatMap((s) => s.beats);
  const beat = all.find((b) => frame >= b.from && frame < b.from + b.durationInFrames) ?? all[all.length - 1];
  const scene = scenes[beat.sceneIndex];
  const local = frame - beat.from;
  const slots = SLOTS[scene.cast.length];
  const speakerX = slots[Math.max(0, scene.cast.indexOf(beat.speaker))];
  const talking = !!beat.line.trim() && local < beat.durationInFrames - Math.round(PAD * fps);
  const hit = beat.shot === 'slide' ? local - Math.round(beat.durationInFrames * 0.45) : beat.sfx === 'crash' ? local : -1;
  const shake = hit >= 0 && hit < 18 ? Math.sin(hit * 2.3) * 26 * (1 - hit / 18) : beat.shot === 'climb' ? Math.sin(frame * 2.1) * 3 : 0;
  const camX = interpolate(spring({frame: local, fps, config: {damping: 20}}), [0, 1], [0, (540 - speakerX) * 0.12]);
  const punch = beat.emotion === 'shocked' ? interpolate(spring({frame: local, fps, config: {damping: 10}}), [0, 1], [1, 1.1]) : 1;
  const size = scene.cast.length === 3 ? 360 : 460;
  const sceneIn = interpolate(frame - scene.from, [0, 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{backgroundColor: '#111'}}>
      {beat.shot === 'ride' && (
        <AbsoluteFill style={{transform: `scale(${1.04 * punch}) translateY(${Math.sin(frame * 1.3) * 4}px)`, opacity: sceneIn}}>
          <RideShot riders={[beat.subject ?? beat.speaker, ...scene.cast.filter((c) => c !== (beat.subject ?? beat.speaker))]} speaker={beat.speaker} emotion={beat.emotion} talking={talking} frame={local} globalFrame={frame} />
        </AbsoluteFill>
      )}
      {(beat.shot === 'climb' || beat.shot === 'slide' || beat.shot === 'summit') && (
        <AbsoluteFill style={{transform: `scale(${(beat.slowmo ? 1.12 : 1.04) * punch}) translate(${shake}px, ${shake * 0.6}px)`, opacity: sceneIn}}>
          <ClimbShot id={beat.subject ?? beat.speaker} mode={beat.shot} emotion={beat.subject && beat.subject !== beat.speaker ? 'shocked' : beat.emotion} talking={talking && (beat.subject ?? beat.speaker) === beat.speaker} frame={local} duration={beat.durationInFrames} globalFrame={frame} />
        </AbsoluteFill>
      )}
      {beat.shot === 'talk' && (
      <AbsoluteFill style={{transform: `translateX(${camX}px) scale(${1.09 * punch})`, transformOrigin: '50% 60%', opacity: sceneIn}}>
        <Place kind={scene.place} frame={frame - scene.from} />
        {/* listeners first, speaker last so they are drawn in front */}
        {[...scene.cast].sort((a, b) => Number(a === beat.speaker) - Number(b === beat.speaker)).map((id: RiderId) => {
          const speaking = id === beat.speaker;
          const x = slots[scene.cast.indexOf(id)];
          const breathe = 1 + Math.sin(frame / 11 + x) * 0.012;
          const focus = spring({frame: local, fps, config: {damping: 18}});
          const scale = speaking ? interpolate(focus, [0, 1], [1, 1.08]) : 1;
          const riderTalking = speaking && talking;
          return (
            <div key={id} style={{position: 'absolute', left: x - size / 2, top: 1380 - size * 1.6, width: size, height: size * 1.6, transformOrigin: '50% 100%', transform: `${speaking ? actionTransform(beat.action, local, fps) : 'none'} scale(${scale}) scaleY(${breathe})`, filter: speaking ? 'none' : 'saturate(0.85)'}}>
              <Rider id={id} emotion={speaking ? beat.emotion : beat.listenerEmotion} talking={riderTalking} frame={local} globalFrame={frame} muddy={scene.muddy.includes(id)} />
            </div>
          );
        })}
        {/* each rider stands behind their own bike */}
        <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{position: 'absolute', inset: 0}}>
          {scene.cast.map((id, i) => {
            const b = RIDERS[id].bike;
            return <DirtBike key={id} x={slots[i] + (scene.cast.length === 3 ? 10 : 30)} y={1418} color={b.body} trim={b.trim} trim2={b.trim2} style={b.style} scale={scene.cast.length === 3 ? 1.0 : 1.25} flip={i < scene.cast.length / 2} />;
          })}
        </svg>
        {scene.place === 'mudpit' && <MudFront frame={frame} />}
      </AbsoluteFill>
      )}
      {beat.slowmo && <SlowMo frame={local} />}
      {beat.boom && <Boom text={beat.boom} frame={local} />}
      {frame < endCardFrom && beat.line.trim() && <Captions beat={beat} frame={local} />}
      {beat.shot === 'slide' && hit >= 0 && hit < 5 && <AbsoluteFill style={{background: '#fff', opacity: 1 - hit / 5}} />}
      {frame < fps * 3 && <Title title={episode.title} frame={frame} />}
      {frame >= endCardFrom && <EndCard text={episode.endCard} frame={frame - endCardFrom} />}
      {all.map((b, i) =>
        b.audio ? (
          <Sequence key={i} from={b.from} durationInFrames={b.durationInFrames}>
            <Audio src={staticFile(b.audio)} />
          </Sequence>
        ) : null,
      )}
      {all.map((b, i) =>
        b.sfx ? (
          <Sequence key={`fx${i}`} from={b.shot === 'slide' && b.sfx === 'crash' ? b.from + Math.round(b.durationInFrames * 0.45) : b.from} durationInFrames={Math.max(b.durationInFrames, 60)}>
            <Audio src={staticFile(`sfx/sukarap/${b.sfx}.wav`)} volume={b.sfx === 'engine' ? 0.35 : 0.5} />
          </Sequence>
        ) : null,
      )}
      {music && <Audio src={staticFile(music)} volume={0.1} loop />}
    </AbsoluteFill>
  );
};
