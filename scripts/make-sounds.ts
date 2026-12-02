/**
 * Synthesize every sound effect and the background music from math, so the
 * channel never uses anyone else's audio (no licenses, no Content ID claims, $0).
 *
 *   npx tsx scripts/make-sounds.ts          writes public/sfx/*.wav and public/music/*.wav
 *
 * Output is deterministic (seeded noise), so re-running gives identical files.
 */
import {mkdirSync, writeFileSync} from 'node:fs';
import {SFX_NAMES, type SfxName, THEME_MUSIC} from '../src/sfx';

const RATE = 44100;
const TAU = Math.PI * 2;

// ---------- helpers ----------

let seed = 12345;
const noise = () => {
  // Small deterministic PRNG (mulberry32) mapped to -1..1.
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
};

const buffer = (seconds: number) => new Float32Array(Math.ceil(seconds * RATE));

/** Render a sound whose sample at time t (seconds) comes from fn; phase is integrated for sweeps. */
const synth = (seconds: number, freqAt: (t: number) => number, sample: (phase: number, t: number) => number) => {
  const out = buffer(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += freqAt(t) / RATE;
    out[i] = sample(phase, t);
  }
  return out;
};

const sine = (p: number) => Math.sin(TAU * p);
const saw = (p: number) => 2 * (p - Math.floor(p + 0.5));
const tri = (p: number) => 1 - 4 * Math.abs(p - Math.floor(p + 0.5));

/** One-pole low-pass, in place. cutoff can change over time. */
const lowpass = (x: Float32Array, cutoffAt: (t: number) => number) => {
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    const a = 1 - Math.exp((-TAU * cutoffAt(i / RATE)) / RATE);
    y += a * (x[i] - y);
    x[i] = y;
  }
  return x;
};

const highpass = (x: Float32Array, cutoff: number) => {
  const low = lowpass(Float32Array.from(x), () => cutoff);
  for (let i = 0; i < x.length; i++) x[i] -= low[i];
  return x;
};

const mix = (target: Float32Array, src: Float32Array, at = 0, gain = 1, wrap = false) => {
  const start = Math.round(at * RATE);
  for (let i = 0; i < src.length; i++) {
    let j = start + i;
    if (wrap) j %= target.length;
    else if (j >= target.length) break;
    target[j] += src[i] * gain;
  }
  return target;
};

const normalize = (x: Float32Array, peak = 0.85) => {
  let max = 0;
  for (const v of x) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / max;
  return x;
};

/** Short fade in/out to avoid clicks. */
const declick = (x: Float32Array, ms = 4) => {
  const n = Math.min(Math.round((ms / 1000) * RATE), x.length / 2);
  for (let i = 0; i < n; i++) {
    x[i] *= i / n;
    x[x.length - 1 - i] *= i / n;
  }
  return x;
};

const writeWav = (path: string, x: Float32Array) => {
  const data = Buffer.alloc(x.length * 2);
  for (let i = 0; i < x.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), i * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVE', 8);
  head.write('fmt ', 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([head, data]));
};

const note = (n: string) => {
  // "C4", "A#3", "Bb2" → Hz
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) throw new Error(`bad note ${n}`);
  const semis = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11}[m[1] as 'C'] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * 2 ** ((semis - 9) / 12 + (Number(m[3]) - 4));
};

// ---------- sound effects ----------

const SFX: Record<SfxName, () => Float32Array> = {
  // Springy cartoon jump.
  boing: () =>
    synth(
      0.7,
      (t) => 140 + 420 * Math.min(t, 0.25) + 70 * Math.sin(TAU * 14 * t) * Math.exp(-4 * t),
      (p, t) => (0.8 * sine(p) + 0.2 * tri(p * 2)) * Math.exp(-5 * t),
    ),

  // Quick rising blip for little hops.
  bloop: () => synth(0.16, (t) => 320 + 5200 * t, (p, t) => sine(p) * Math.min(1, t * 200) * Math.exp(-14 * t)),

  // Nervous metal rattle (a toaster shaking).
  rattle: () => {
    const x = buffer(0.6);
    for (let i = 0; i < x.length; i++) {
      const t = i / RATE;
      const tick = (t * 28) % 1; // 28 hits a second
      x[i] = noise() * Math.exp(-tick * 18) * Math.exp(-2.5 * t);
    }
    highpass(x, 1800);
    return mix(x, synth(0.6, () => 830, (p, t) => saw(p) * 0.15 * Math.exp(-6 * t)));
  },

  // Air swoosh for leans and scene changes.
  whoosh: () => {
    const x = buffer(0.5);
    for (let i = 0; i < x.length; i++) {
      const t = i / 0.5 / RATE;
      x[i] = noise() * Math.sin(Math.PI * t) ** 2;
    }
    lowpass(x, (t) => 400 + 3200 * Math.sin((Math.PI * t) / 0.5));
    return highpass(x, 250);
  },

  // Bubble pop for the title.
  pop: () => {
    const body = synth(0.09, (t) => 900 - 6000 * t, (p, t) => sine(p) * Math.exp(-40 * t));
    const click = buffer(0.01).map(() => noise() * 0.4);
    return mix(body, click);
  },

  // Toaster bell: Gizmo's signature sound.
  ding: () => {
    const f = 1568; // G6
    return synth(
      1.4,
      () => f,
      (p, t) =>
        sine(p) * Math.exp(-3 * t) +
        0.5 * sine(p * 2.76) * Math.exp(-6 * t) +
        0.25 * sine(p * 5.4) * Math.exp(-10 * t) +
        (t < 0.004 ? noise() * 0.6 : 0),
    );
  },

  // Dramatic two-hit sting for shocked faces.
  sting: () => {
    const hit = (hz: number, len: number) => {
      const x = synth(len, () => hz, (p, t) => (saw(p) + 0.5 * saw(p * 1.005) + 0.4 * sine(p / 2)) * Math.exp(-2.2 * t));
      return lowpass(x, (t) => 2400 * Math.exp(-3 * t) + 300);
    };
    const out = buffer(1.0);
    mix(out, hit(note('E3'), 0.18), 0);
    mix(out, hit(note('C3'), 0.8), 0.2);
    return out;
  },

  // Descending "womp womp" for sad moments.
  womp: () => {
    const notes = ['G3', 'F#3', 'F3', 'E3'];
    const out = buffer(1.6);
    notes.forEach((n, i) => {
      const last = i === notes.length - 1;
      const len = last ? 0.75 : 0.28;
      const hz = note(n);
      const x = synth(
        len,
        (t) => hz * (1 + (last ? 0.03 * Math.sin(TAU * 6 * t) * Math.min(1, t * 4) : 0)),
        (p, t) => (saw(p) * 0.7 + sine(p) * 0.3) * Math.min(1, t * 30) * (last ? Math.exp(-1.6 * t) : Math.exp(-2 * t)),
      );
      lowpass(x, () => 1300);
      mix(out, declick(x), i * 0.3);
    });
    return out;
  },

  // Steam hiss for angry / overheating.
  hiss: () => {
    const x = buffer(0.9);
    for (let i = 0; i < x.length; i++) {
      const t = i / RATE;
      x[i] = noise() * Math.min(1, t * 20) * Math.exp(-2.4 * t);
    }
    highpass(x, 3500);
    return mix(x, synth(0.9, (t) => 2300 + 300 * t, (p, t) => sine(p) * 0.12 * Math.min(1, t * 8) * Math.exp(-3 * t)));
  },
};

// ---------- music ----------

/** Plucked string (Karplus-Strong): a ukulele-ish strum. */
const pluck = (hz: number, seconds: number, bright = 0.5) => {
  const out = buffer(seconds);
  const period = Math.round(RATE / hz);
  const ring = new Float32Array(period).map(() => noise());
  let prev = 0;
  for (let i = 0; i < out.length; i++) {
    const k = i % period;
    const v = ring[k];
    ring[k] = 0.996 * (bright * v + (1 - bright) * prev);
    prev = v;
    out[i] = v;
  }
  return lowpass(out, () => 3500);
};

const marimba = (hz: number) =>
  synth(0.6, () => hz, (p, t) => (sine(p) + 0.25 * sine(p * 4) * Math.exp(-20 * t)) * Math.exp(-7 * t) * Math.min(1, t * 400));

const kick = () => synth(0.25, (t) => 50 + 120 * Math.exp(-30 * t), (p, t) => sine(p) * Math.exp(-14 * t));

const clap = () => {
  const x = buffer(0.15);
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    x[i] = noise() * Math.exp(-28 * t);
  }
  return highpass(x, 1200);
};

const shaker = () => {
  const x = buffer(0.05);
  for (let i = 0; i < x.length; i++) x[i] = noise() * Math.exp((-70 * i) / RATE);
  return highpass(x, 6000);
};

/** A bouncy, loopable 8-bar theme in C major at 112 BPM (about 17 seconds). */
const theme = () => {
  const bpm = 112;
  const beat = 60 / bpm;
  const bar = beat * 4;
  const chords: {root: string; tones: string[]}[] = [
    {root: 'C2', tones: ['C4', 'E4', 'G4']},
    {root: 'A1', tones: ['A3', 'C4', 'E4']},
    {root: 'F1', tones: ['F3', 'A3', 'C4']},
    {root: 'G1', tones: ['G3', 'B3', 'D4']},
  ];
  // Melody per bar: [beat offset, note]; second half answers the first.
  const melody: [number, string][][] = [
    [[0, 'E5'], [1, 'G5'], [1.5, 'E5'], [2, 'C5'], [3, 'D5']],
    [[0, 'C5'], [0.5, 'E5'], [1, 'A4'], [2.5, 'C5'], [3, 'E5']],
    [[0, 'F5'], [1, 'E5'], [1.5, 'C5'], [2, 'A4'], [3, 'C5']],
    [[0, 'D5'], [1, 'B4'], [2, 'G4'], [3, 'B4'], [3.5, 'D5']],
    [[0, 'G5'], [0.5, 'E5'], [1, 'C5'], [2, 'E5'], [3, 'G5']],
    [[0, 'A5'], [1, 'E5'], [1.5, 'C5'], [2, 'E5'], [3, 'A4']],
    [[0, 'F5'], [0.5, 'A5'], [1, 'F5'], [2, 'C5'], [3, 'A4']],
    [[0, 'G5'], [1, 'F5'], [1.5, 'D5'], [2, 'B4'], [3, 'G4']],
  ];
  const bars = 8;
  const out = new Float32Array(Math.round(bars * bar * RATE));
  for (let b = 0; b < bars; b++) {
    const c = chords[b % 4];
    const t0 = b * bar;
    // Bass: root on 1 and 3, fifth-ish bounce on the "and" of 2 and 4.
    const root = note(c.root);
    [0, 2].forEach((k) => mix(out, synth(0.4, () => root, (p, t) => tri(p) * Math.exp(-5 * t)), t0 + k * beat, 0.55, true));
    [1.5, 3.5].forEach((k) => mix(out, synth(0.2, () => root * 1.5, (p, t) => tri(p) * Math.exp(-9 * t)), t0 + k * beat, 0.35, true));
    // Strums on the off-beats.
    [0.5, 1.5, 2.5, 3.5].forEach((k) =>
      c.tones.forEach((n, j) => mix(out, pluck(note(n), 0.5), t0 + k * beat + j * 0.012, 0.16, true)),
    );
    // Melody.
    for (const [k, n] of melody[b]) mix(out, marimba(note(n)), t0 + k * beat, 0.32, true);
    // Drums.
    [0, 2].forEach((k) => mix(out, kick(), t0 + k * beat, 0.6, true));
    [1, 3].forEach((k) => mix(out, clap(), t0 + k * beat, 0.18, true));
    for (let k = 0; k < 8; k++) mix(out, shaker(), t0 + k * (beat / 2), k % 2 ? 0.08 : 0.05, true);
  }
  return normalize(out, 0.8);
};

// ---------- write ----------

mkdirSync('public/sfx', {recursive: true});
mkdirSync('public/music', {recursive: true});
for (const name of SFX_NAMES) {
  writeWav(`public/sfx/${name}.wav`, declick(normalize(SFX[name]())));
}
writeWav(`public/${THEME_MUSIC}`, theme());
console.log(`Wrote ${SFX_NAMES.length} sound effects to public/sfx and the theme to public/${THEME_MUSIC}`);
