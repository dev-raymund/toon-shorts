import type {Emotion} from '../schema';

export type PuppetProps = {
  emotion: Emotion;
  talking: boolean;
  /** Frame counter local to the current beat; drives mouth and blinks. */
  frame: number;
  /** Absolute frame, used for blinks so they don't reset each beat. */
  globalFrame: number;
};

/** Mouth openness 0..1 while talking, a simple syllable-like flap. */
export const mouthOpen = (talking: boolean, frame: number) =>
  talking ? 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.55) * Math.cos(frame * 0.21)) : 0;

/** True for ~4 frames every ~3.3 seconds, offset per character. */
export const isBlinking = (globalFrame: number, offset: number) => (globalFrame + offset) % 100 < 4;
