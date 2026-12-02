import React from 'react';
import {FONT} from './font';
import {AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CHARACTERS} from './characters';
import {Background} from './components/Background';
import {Captions} from './components/Captions';
import type {Action, CharacterId, Emotion, Episode as EpisodeData} from './schema';
import {planSfx, THEME_MUSIC} from './sfx';
import {layoutEpisode, type TimedBeat} from './timing';

/** music: a file under public/, or 'none'. Defaults to the generated Pip & Gizmo theme. */
export type EpisodeProps = {episode: EpisodeData; music?: string};

const MUSIC_VOLUME = 0.28;
/** Music dips under dialogue so voices stay clear. */
const MUSIC_UNDER_VOICE = 0.16;

const STAGE: Record<CharacterId, {x: number}> = {
  pip: {x: 285},
  gizmo: {x: 795},
};

const actionTransform = (action: Action, frame: number, fps: number) => {
  switch (action) {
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
  const action = speaking ? actionTransform(beat.action, frame, fps) : 'none';

  return (
    <div
      style={{
        position: 'absolute',
        left: STAGE[id].x - 270,
        top: 760,
        width: 540,
        height: 700,
        transformOrigin: '50% 100%',
        transform: `${action} scale(${scale}) scaleY(${breathe})`,
        filter: speaking ? 'none' : 'saturate(0.85)',
      }}
    >
      <Component emotion={emotion} talking={talking} frame={frame} globalFrame={globalFrame} />
    </div>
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

export const Episode: React.FC<EpisodeProps> = ({episode, music = THEME_MUSIC}) => {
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
      <AbsoluteFill style={{transform: `translateX(${camX}px) scale(${punch})`, transformOrigin: '50% 60%'}}>
        <Background kind={scene.background} frame={frame - scene.from} duration={scene.durationInFrames} />
        <Puppet id="pip" beat={beat} frame={local} globalFrame={frame} />
        <Puppet id="gizmo" beat={beat} frame={local} globalFrame={frame} />
      </AbsoluteFill>
      {frame < endCardFrom && <Captions beat={beat} frame={local} />}
      {frame < fps * 3 && <TitleCard title={episode.title} frame={frame} />}
      {frame >= endCardFrom && <EndCard text={episode.endCard} frame={frame - endCardFrom} />}
      {allBeats.map((b, i) =>
        b.audio ? (
          <Sequence key={i} from={b.from} durationInFrames={b.durationInFrames}>
            <Audio src={staticFile(b.audio)} />
          </Sequence>
        ) : null,
      )}
      {planSfx(scenes, endCardFrom, fps).map((cue, i) => (
        <Sequence key={`sfx-${i}`} from={cue.from} layout="none">
          <Audio src={staticFile(`sfx/${cue.name}.wav`)} volume={cue.volume} />
        </Sequence>
      ))}
      {music !== 'none' && (
        <Audio
          src={staticFile(music)}
          loop
          volume={(f) => {
            const b = allBeats.find((x) => f >= x.from && f < x.from + x.durationInFrames);
            const fadeOut = interpolate(f, [endCardFrom + fps * 1.5, endCardFrom + fps * 2.5], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            return (b && f < endCardFrom ? MUSIC_UNDER_VOICE : MUSIC_VOLUME) * fadeOut;
          }}
        />
      )}
    </AbsoluteFill>
  );
};
