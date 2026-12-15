/**
 * Voice a whole episode in ONE Gemini multi-speaker TTS request, then cut it into lines.
 *
 * Voicing line by line lets Gemini re-invent each character on every line, so Pip and Gizmo
 * sounded like different people from line to line and episode to episode (a fixed seed and a
 * pitch lock did not help). In one take the model keeps each character's voice for the whole
 * dialogue. Tested on ep009 with a speaker-matching model: same-person score Pip 0.84 and
 * Gizmo 0.88 in one take, against 0.76 and 0.74 line by line. It also uses 1 free request
 * per episode instead of one per line.
 */
import type {Beat, CharacterId} from '../src/schema';
import type {Clip} from './audio';
import {trimSilence} from './audio';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Don't change these once episodes are out.
const CAST: Record<CharacterId, {name: string; voice: string; profile: string}> = {
  pip: {voice: 'Puck', name: 'Pip', profile: 'a young, bright, fast-talking, eager hamster inventor'},
  gizmo: {voice: 'Charon', name: 'Gizmo', profile: 'a calm, low, monotone, deadpan toaster robot'},
};

const prompt = (beats: Beat[]) =>
  'Read this cartoon dialogue. ' +
  Object.values(CAST)
    .map((c) => `${c.name} is ${c.profile}.`)
    .join(' ') +
  ' Both have American accents. Leave a short pause between lines. Say only the dialogue lines:\n\n' +
  beats.map((b) => `${CAST[b.speaker].name}: ${b.line}`).join('\n');

/** One request for the whole dialogue. Returns the raw take, or throws after retries. */
export const geminiTake = async (beats: Beat[]): Promise<Clip> => {
  const model = process.env.GEMINI_TTS_MODEL ?? 'gemini-2.5-flash-preview-tts';
  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY!},
      body: JSON.stringify({
        contents: [{parts: [{text: prompt(beats)}]}],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: Object.values(CAST).map((c) => ({
                speaker: c.name,
                voiceConfig: {prebuiltVoiceConfig: {voiceName: c.voice}},
              })),
            },
          },
        },
      }),
      signal: AbortSignal.timeout(180_000),
    }).catch((e: Error) => e);
    if (res instanceof Error || res.status === 429 || res.status >= 500) {
      console.log(`  attempt ${attempt}: ${res instanceof Error ? res.message : res.status}, waiting ${attempt * 30}s`);
      await sleep(attempt * 30_000);
      continue;
    }
    if (!res.ok) throw new Error(`Gemini TTS ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as {candidates?: {content?: {parts?: {inlineData?: {data: string; mimeType: string}}[]}}[]};
    const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline) {
      console.log(`  attempt ${attempt}: no audio, retrying`);
      await sleep(10_000);
      continue;
    }
    const rate = Number(/rate=(\d+)/.exec(inline.mimeType)?.[1] ?? 24000);
    const buf = Buffer.from(inline.data, 'base64');
    const samples = new Int16Array(buf.byteLength / 2);
    samples.set(new Int16Array(buf.buffer, buf.byteOffset, samples.length));
    return {samples, sampleRate: rate};
  }
  throw new Error('Gemini TTS kept failing (rate limit or empty audio); try again later');
};

/**
 * Cut a take into one clip per line at its longest pauses. Returns null when the cut does
 * not look right (a line far too short or long for its words), so the caller can retry.
 */
export const splitTake = (take: Clip, beats: Beat[]): Clip[] | null => {
  const {samples, sampleRate} = take;
  const frame = Math.round(sampleRate * 0.02);
  const frames = Math.floor(samples.length / frame);
  const quiet: boolean[] = [];
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let j = f * frame; j < (f + 1) * frame; j++) sum += samples[j] * samples[j];
    quiet.push(Math.sqrt(sum / frame) < 330);
  }
  // Pauses inside the take (not at its very start or end), longest first.
  const pauses: {start: number; end: number}[] = [];
  let first = quiet.findIndex((q) => !q);
  let last = quiet.length - 1 - [...quiet].reverse().findIndex((q) => !q);
  if (first < 0) return null;
  for (let f = first; f <= last; f++) {
    if (!quiet[f]) continue;
    let g = f;
    while (g <= last && quiet[g]) g++;
    pauses.push({start: f, end: g});
    f = g;
  }
  const cuts = pauses
    .sort((a, b) => b.end - b.start - (a.end - a.start))
    .slice(0, beats.length - 1)
    .sort((a, b) => a.start - b.start);
  if (cuts.length !== beats.length - 1) return null;
  if (cuts.some((c) => (c.end - c.start) * 0.02 < 0.2)) return null; // no clear pause between two lines
  const bounds = [0, ...cuts.map((c) => Math.round((c.start + c.end) / 2) * frame), samples.length];
  const clips = beats.map((_, i) => trimSilence({samples: samples.slice(bounds[i], bounds[i + 1]), sampleRate}));
  // Each line should take roughly its share of the take, by length of text.
  const chars = beats.map((b) => b.line.replace(/[^a-z0-9]/gi, '').length);
  const totalChars = chars.reduce((a, b) => a + b, 0);
  const seconds = clips.map((c) => c.samples.length / sampleRate);
  const totalSeconds = seconds.reduce((a, b) => a + b, 0);
  for (const [i, s] of seconds.entries()) {
    const ratio = s / ((totalSeconds * chars[i]) / totalChars);
    if (ratio < 0.6 || ratio > 1.6) {
      console.warn(`  line ${i + 1} is ${s.toFixed(1)}s, ${ratio.toFixed(2)}x its expected length; the cut looks wrong`);
      return null;
    }
  }
  return clips;
};
