import type {Beat, Episode, Scene} from './schema';

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const END_CARD_SECONDS = 2.5;

/** Speaking rate used when a beat has no voice clip yet (words per second). */
const WORDS_PER_SECOND = 2.7;
const BEAT_PADDING_SECONDS = 0.45;

export const beatSeconds = (beat: Beat): number => {
  if (beat.audioSeconds) return beat.audioSeconds + BEAT_PADDING_SECONDS;
  const words = beat.line.trim().split(/\s+/).length;
  return Math.max(1.4, words / WORDS_PER_SECOND + BEAT_PADDING_SECONDS);
};

export type TimedBeat = Beat & {from: number; durationInFrames: number; sceneIndex: number};
export type TimedScene = Scene & {from: number; durationInFrames: number; beats: TimedBeat[]};

export const layoutEpisode = (episode: Episode) => {
  let cursor = 0;
  const scenes: TimedScene[] = episode.scenes.map((scene, sceneIndex) => {
    const sceneStart = cursor;
    const beats: TimedBeat[] = scene.beats.map((beat) => {
      const durationInFrames = Math.round(beatSeconds(beat) * FPS);
      const timed = {...beat, from: cursor, durationInFrames, sceneIndex};
      cursor += durationInFrames;
      return timed;
    });
    return {...scene, beats, from: sceneStart, durationInFrames: cursor - sceneStart};
  });
  const endCardFrom = cursor;
  const totalFrames = cursor + Math.round(END_CARD_SECONDS * FPS);
  return {scenes, endCardFrom, totalFrames};
};
