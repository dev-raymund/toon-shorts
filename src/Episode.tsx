import React from 'react';
import {FONT} from './font';
import {AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CHARACTERS} from './characters';
import {Background} from './components/Background';
import {Captions} from './components/Captions';
import {Burst, PROP_BOX, RepairTool, StageProp, STATE_SOUND_WORD} from './components/Props';
import type {Action, CharacterId, Emotion, Episode as EpisodeData} from './schema';
import {layoutEpisode, type TimedBeat} from './timing';

export type EpisodeProps = {episode: EpisodeData; music?: string};

const STAGE: Record<CharacterId, {x: number}> = {
  pip: {x: 285},
  gizmo: {x: 795},
};
// With a prop in the middle, the characters step aside and shrink a little.
const STAGE_WITH_PROP: Record<CharacterId, {x: number}> = {
  pip: {x: 190},
  gizmo: {x: 890},
};
const PROP_SCALE = 0.72;
/** +1 when the prop is to this character's right. */
const towardProp = (id: CharacterId) => (id === 'pip' ? 1 : -1);

const actionTransform = (action: Action, frame: number, fps: number, id: CharacterId, hasProp: boolean) => {
  const dir = towardProp(id);
  const approach = spring({frame, fps, config: {damping: 14}});
  switch (action) {
    case 'repair':
      // Step up to the prop and work on it.
      return hasProp
        ? `translateX(${dir * 70 * approach}px) rotate(${dir * (4 + Math.sin(frame * 0.7) * 6)}deg)`
        : `rotate(${Math.sin(frame * 0.7) * 6}deg)`;
    case 'kick': {
      const t = Math.min(1, frame / (fps * 0.6));
      return `translateX(${dir * (hasProp ? 110 : 60) * Math.sin(t * Math.PI)}px) rotate(${dir * 10 * Math.sin(t * Math.PI)}deg)`;
    }
    case 'inspect':
      return `translateX(${dir * (hasProp ? 50 : 30) * approach}px) rotate(${dir * 8 * approach}deg)`;
    case 'bounce':
      return `translateY(${-Math.abs(Math.sin(frame / 5)) * 34}px)`;
    case 'shake':
      return `translateX(${Math.sin(frame * 1.9) * 14 * Math.max(0, 1 - frame / (fps * 1.2))}px)`;
    case 'jump': {
      const t = Math.min(1, frame / (fps * 0.7));
      return `translateY(${-Math.sin(t * Math.PI) * 180}px)`;
    }
    case 'lean':
      return 'rotate(-6deg)';
    default:
      return 'none';
  }
};

const Puppet: React.FC<{
  id: CharacterId;
  beat: TimedBeat;
  frame: number;
  globalFrame: number;
}> = ({id, beat, frame, globalFrame}) => {
  const {fps} = useVideoConfig();
  const speaking = beat.speaker === id;
  const emotion: Emotion = speaking ? beat.emotion : beat.listenerEmotion;
  const Component = CHARACTERS[id].component;
  const breathe = 1 + Math.sin(globalFrame / 11 + (id === 'pip' ? 0 : 2)) * 0.012;
  const focus = spring({frame, fps, config: {damping: 18}});
  const scale = speaking ? interpolate(focus, [0, 1], [1, 1.07]) : 1;
  const spokenFrames = beat.durationInFrames - Math.round(0.45 * fps);
  const talking = speaking && frame < spokenFrames;
  const hasProp = !!beat.prop;
  const action = speaking ? actionTransform(beat.action, frame, fps, id, hasProp) : 'none';
  const x = (hasProp ? STAGE_WITH_PROP : STAGE)[id].x;
  const size = hasProp ? PROP_SCALE : 1;

  return (
    <div
      style={{
        position: 'absolute',
        left: x - 270 * size,
        top: 760 + 700 * (1 - size),
        width: 540 * size,
        height: 700 * size,
        transformOrigin: '50% 100%',
        transform: `${action} scale(${scale}) scaleY(${breathe})`,
        filter: speaking ? 'none' : 'saturate(0.85)',
      }}
    >
      <Component emotion={emotion} talking={talking} frame={frame} globalFrame={globalFrame} />
    </div>
  );
};

/** Comic sound words for hits and for the prop changing state. */
const ActionBursts: React.FC<{beat: TimedBeat; frame: number}> = ({beat, frame}) => {
  const {fps} = useVideoConfig();
  const top = PROP_BOX.bottom - PROP_BOX.height - 40;
  const side = beat.speaker === 'pip' ? -1 : 1;
  const stateWord = beat.prop?.changedNow ? STATE_SOUND_WORD[beat.prop.state] : undefined;
  const second = Math.round(fps * 1.3);
  return (
    <>
      {beat.action === 'repair' && <Burst text="CLANK!" frame={frame} x={PROP_BOX.x + side * 170} y={top + 120} />}
      {beat.action === 'repair' && frame >= second && <Burst text="CLINK!" frame={frame - second} x={PROP_BOX.x - side * 150} y={top + 40} />}
      {beat.action === 'kick' && frame >= 8 && <Burst text="BONK!" frame={frame - 8} x={PROP_BOX.x} y={top + 100} color="#FF8A3D" />}
      {stateWord && <Burst text={stateWord} frame={frame} x={PROP_BOX.x} y={top - 60} color="#7FD3F5" />}
    </>
  );
};

const TitleCard: React.FC<{title: string; frame: number}> = ({title, frame}) => {
  const {fps} = useVideoConfig();
  const inP = spring({frame, fps, config: {damping: 12}});
  const out = interpolate(frame, [fps * 2.2, fps * 2.6], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div
      style={{
        position: 'absolute',
        top: 150,
        left: 60,
        right: 60,
        textAlign: 'center',
        opacity: out,
        transform: `translateY(${interpolate(inP, [0, 1], [-60, 0])}px)`,
        fontFamily: FONT,
        fontSize: 72,
        color: '#FFE45E',
        WebkitTextStroke: '14px #111',
        paintOrder: 'stroke fill',
        lineHeight: 1.1,
      }}
    >
      {title}
    </div>
  );
};

/** "Ask Gizmo" episodes open on the viewer's comment, styled like a reply-to-comment Short. */
const AskCard: React.FC<{asker: string; question: string; frame: number}> = ({asker, question, frame}) => {
  const {fps} = useVideoConfig();
  const inP = spring({frame, fps, config: {damping: 13}});
  const out = interpolate(frame, [fps * 3.6, fps * 4], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div
      style={{
        position: 'absolute',
        top: 140,
        left: 70,
        right: 70,
        opacity: out,
        transform: `scale(${interpolate(inP, [0, 1], [0.7, 1])})`,
        transformOrigin: '20% 0%',
        background: '#fff',
        borderRadius: 36,
        border: '8px solid #111',
        boxShadow: '0 14px 0 #111',
        padding: '28px 36px',
        fontFamily: FONT,
      }}
    >
      <div style={{fontSize: 38, color: '#E0533D', marginBottom: 10}}>ASK GIZMO · {asker}</div>
      <div style={{fontSize: question.length > 90 ? 46 : 56, color: '#111', lineHeight: 1.15}}>{question}</div>
    </div>
  );
};

const EndCard: React.FC<{text: string; frame: number}> = ({text, frame}) => {
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 13}});
  return (
    <AbsoluteFill style={{background: 'rgba(20,18,30,0.72)', alignItems: 'center', justifyContent: 'center'}}>
      <div
        style={{
          transform: `scale(${p})`,
          textAlign: 'center',
          padding: '0 80px',
          fontFamily: FONT,
          fontSize: 76,
          color: '#fff',
          WebkitTextStroke: '12px #111',
          paintOrder: 'stroke fill',
          lineHeight: 1.15,
        }}
      >
        {text}
        <div style={{marginTop: 40, fontSize: 52, color: '#FFE45E'}}>Pip &amp; Gizmo</div>
      </div>
    </AbsoluteFill>
  );
};

export const Episode: React.FC<EpisodeProps> = ({episode, music}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {scenes, endCardFrom} = layoutEpisode(episode);
  const allBeats = scenes.flatMap((s) => s.beats);
  const beat = allBeats.find((b) => frame >= b.from && frame < b.from + b.durationInFrames) ?? allBeats[allBeats.length - 1];
  const scene = scenes[beat.sceneIndex];
  const local = frame - beat.from;

  // Camera: drift toward whoever is talking; punch in on shocked beats.
  const camX = interpolate(spring({frame: local, fps, config: {damping: 20}}), [0, 1], [0, beat.speaker === 'pip' ? 40 : -40]);
  const punch = beat.emotion === 'shocked' ? interpolate(spring({frame: local, fps, config: {damping: 10}}), [0, 1], [1, 1.12]) : 1;

  return (
    <AbsoluteFill style={{backgroundColor: '#111'}}>
      <AbsoluteFill style={{transform: `translateX(${camX}px) scale(${punch * 1.08})`, transformOrigin: '50% 60%'}}>
        <Background kind={scene.background} frame={frame - scene.from} duration={scene.durationInFrames} />
        {beat.prop && (
          <StageProp
            kind={beat.prop.kind}
            state={beat.prop.state}
            sinceChange={frame - beat.prop.changedAt}
            frame={local}
            globalFrame={frame}
            hit={(beat.action === 'repair' || (beat.action === 'kick' && local < fps * 0.7))}
          />
        )}
        <Puppet id="pip" beat={beat} frame={local} globalFrame={frame} />
        <Puppet id="gizmo" beat={beat} frame={local} globalFrame={frame} />
        {beat.prop && beat.action === 'repair' && (
          <RepairTool side={beat.speaker === 'pip' ? 'left' : 'right'} frame={local} />
        )}
        {beat.prop && <ActionBursts beat={beat} frame={local} />}
      </AbsoluteFill>
      {frame < endCardFrom && <Captions beat={beat} frame={local} />}
      {episode.ask
        ? frame < fps * 4 && <AskCard asker={episode.ask.asker} question={episode.ask.question} frame={frame} />
        : frame < fps * 3 && <TitleCard title={episode.title} frame={frame} />}
      {frame >= endCardFrom && <EndCard text={episode.endCard} frame={frame - endCardFrom} />}
      {allBeats.map((b, i) =>
        b.audio ? (
          <Sequence key={i} from={b.from} durationInFrames={b.durationInFrames}>
            <Audio src={staticFile(b.audio)} />
          </Sequence>
        ) : null,
      )}
      {music && <Audio src={staticFile(music)} volume={0.12} loop />}
    </AbsoluteFill>
  );
};
