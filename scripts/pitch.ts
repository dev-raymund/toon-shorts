/**
 * Keeps each character's voice at the same pitch on every line and in every episode.
 *
 * Gemini TTS "acts" every line from scratch, and the fixed seed does not stop that: measured
 * over ep001 to ep009, Pip's lines ranged from about 140 Hz to 370 Hz (deep one line, squeaky
 * the next) and Gizmo's from 90 Hz to 160 Hz. So after a clip comes back we measure its middle
 * pitch and shift it, without changing its speed, into a narrow band around the character's
 * target. Emotion still comes through in pace, loudness and intonation within the line.
 */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import type {CharacterId} from '../src/schema';

export type Clip = {samples: Int16Array; sampleRate: number};

/** 16-bit mono WAV bytes for a clip. */
export const toWav = ({samples, sampleRate}: Clip) => {
  const header = Buffer.alloc(44);
  const dataBytes = samples.length * 2;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataBytes, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataBytes, 40);
  return Buffer.concat([header, Buffer.from(samples.buffer, samples.byteOffset, dataBytes)]);
};

/** Middle pitch of each character, in Hz, and how far a line may sit from it. */
export const PITCH_TARGETS: Record<CharacterId, {hz: number; band: number}> = {
  pip: {hz: 225, band: 0.06},
  gizmo: {hz: 112, band: 0.05},
};

/**
 * Median pitch (Hz) of the voiced parts of a clip, or 0 when too little is voiced.
 * Measured with Praat (scripts/pitch.py), the standard tool for this; a home-made detector
 * was tried first and was off by 10% or more on a quarter of the lines.
 */
export const medianPitch = (clip: Clip): number => {
  const dir = mkdtempSync(join(tmpdir(), 'pitch-'));
  try {
    const path = join(dir, 'clip.wav');
    writeFileSync(path, toWav(clip));
    const python = process.env.PYTHON ?? 'python3';
    const script = fileURLToPath(new URL('./pitch.py', import.meta.url));
    return Number(execFileSync(python, [script, path], {encoding: 'utf8'}).trim()) || 0;
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
};

/** Pitch factor that brings a line into its character's band (1 means leave it alone). */
export const pitchFactor = (speaker: CharacterId, hz: number) => {
  if (!hz) return 1;
  const {hz: target, band} = PITCH_TARGETS[speaker];
  const lo = target * (1 - band);
  const hi = target * (1 + band);
  const goal = Math.min(hi, Math.max(lo, hz));
  return goal / hz;
};

let rubberband: boolean | undefined;
const hasRubberband = () =>
  (rubberband ??= (() => {
    try {
      return /\brubberband\b/.test(execFileSync('ffmpeg', ['-hide_banner', '-filters'], {encoding: 'utf8'}));
    } catch {
      return false;
    }
  })());

/** Shift pitch by factor, keeping the length. Uses ffmpeg (rubberband when built in, else resample + tempo). */
export const shiftPitch = (clip: Clip, factor: number): Clip => {
  if (Math.abs(factor - 1) < 0.01) return clip;
  const sr = clip.sampleRate;
  const filter = hasRubberband()
    ? `rubberband=pitch=${factor.toFixed(4)}:formant=preserved:pitchq=quality`
    : `asetrate=${Math.round(sr * factor)},aresample=${sr},atempo=${(1 / factor).toFixed(4)}`;
  const out = execFileSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', String(sr), '-ac', '1', '-i', 'pipe:0',
      '-af', filter, '-f', 's16le', '-ar', String(sr), '-ac', '1', 'pipe:1'],
    {input: Buffer.from(clip.samples.buffer, clip.samples.byteOffset, clip.samples.byteLength), maxBuffer: 64 * 1024 * 1024},
  );
  const copy = new Int16Array(out.byteLength / 2);
  copy.set(new Int16Array(out.buffer, out.byteOffset, copy.length));
  return {samples: copy, sampleRate: sr};
};

/**
 * Measure a line and pull it into the character's pitch band. Big shifts land a little off
 * (the measured middle moves with the shift), so the result is measured again and the original
 * is re-shifted once with the corrected factor.
 */
export const lockPitch = (clip: Clip, speaker: CharacterId) => {
  const before = medianPitch(clip);
  let factor = pitchFactor(speaker, before);
  let out = shiftPitch(clip, factor);
  if (factor !== 1) {
    const residual = pitchFactor(speaker, medianPitch(out));
    if (residual !== 1) {
      factor *= residual;
      out = shiftPitch(clip, factor);
    }
  }
  return {clip: out, before, after: medianPitch(out)};
};
