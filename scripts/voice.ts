/**
 * Generate character voices for an episode.
 *   npm run voice -- episodes/ep001.json
 *
 * Two free engines:
 * - gemini (default when GEMINI_API_KEY is set): Gemini text-to-speech on the free tier.
 *   Expressive, follows the emotion of each line. The free tier allows about 3 requests
 *   a minute, so the script waits ~21 s between lines (TTS_DELAY_MS) and a short takes 3 to 4 minutes.
 * - kokoro (VOICE_ENGINE=kokoro, or no key): open-source model, runs on your CPU,
 *   downloads about 90 MB from Hugging Face on first run.
 *
 * Writes public/audio/<id>/<n>.wav and fills audio + audioSeconds in the episode file.
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {episodeSchema, type Beat, type CharacterId} from '../src/schema';
import {lockPitch, toWav, type Clip} from './pitch';

// Each character's voice is locked: same preset voice, same voice profile words, same seed.
// The seed alone did not keep voices steady (Gemini still acts each line from scratch), so:
// - the profile is the same on every line and the line's emotion may only change pace and
//   energy, not the voice itself;
// - every clip is pitch-locked afterwards to the character's band (scripts/pitch.ts).
// A low temperature was tried too, but the TTS model then mostly returned empty audio.
// Don't change these once episodes are out.
const GEMINI_VOICES: Record<CharacterId, {voice: string; profile: string; seed: number}> = {
  pip: {
    voice: 'Puck',
    profile: 'Pip, a young, bright, mid-pitched cartoon hamster inventor with an American accent who talks fast and eagerly',
    seed: 1101,
  },
  gizmo: {
    voice: 'Charon',
    profile: 'Gizmo, a calm, low, monotone toaster robot with an American accent and flat, precise, deadpan delivery',
    seed: 2202,
  },
};
const KOKORO_VOICES: Record<CharacterId, {voice: string; speed: number}> = {
  pip: {voice: 'am_puck', speed: 1.1},
  gizmo: {voice: 'bm_george', speed: 0.9},
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const geminiSpeak = async (beat: Beat): Promise<Clip> => {
  const key = process.env.GEMINI_API_KEY!;
  const model = process.env.GEMINI_TTS_MODEL ?? 'gemini-2.5-flash-preview-tts';
  const {voice, profile, seed} = GEMINI_VOICES[beat.speaker];
  let locked = true; // seed; dropped only if the model rejects it
  const text =
    `Voice: ${profile}. Use exactly this same voice, pitch and accent on every line. ` +
    `The mood is ${beat.emotion}: show it only through pace and energy, never by changing the voice. ` +
    `Say only the line: ${beat.line}`;
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'x-goog-api-key': key},
      body: JSON.stringify({
        contents: [{parts: [{text}]}],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {voiceConfig: {prebuiltVoiceConfig: {voiceName: voice}}},
          ...(locked ? {seed} : {}),
        },
      }),
    });
    if (res.status === 429 || res.status >= 500) {
      console.log(`  rate limited (${res.status}), waiting ${attempt * 30}s`);
      await sleep(attempt * 30_000);
      continue;
    }
    if (res.status === 400 && locked) {
      const body = await res.text();
      if (/seed|temperature/i.test(body)) {
        console.warn(`  model rejected seed/temperature, retrying without them: ${body.slice(0, 200)}`);
        locked = false;
        continue;
      }
      throw new Error(`Gemini TTS 400: ${body}`);
    }
    if (!res.ok) throw new Error(`Gemini TTS ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as {candidates?: {content?: {parts?: {inlineData?: {data: string; mimeType: string}}[]}}[]};
    const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline) {
      // Gemini TTS sometimes returns finishReason OTHER with no audio. It is intermittent, so retry.
      await sleep(10_000);
      continue;
    }
    const rate = Number(/rate=(\d+)/.exec(inline.mimeType)?.[1] ?? 24000);
    const buf = Buffer.from(inline.data, 'base64');
    // A clip far longer than the line means the model also read the style instructions aloud.
    const seconds = buf.byteLength / 2 / rate;
    const maxSeconds = 0.6 * beat.line.split(/\s+/).length + 3;
    if (seconds > maxSeconds) {
      console.warn(`  clip is ${seconds.toFixed(1)}s, longer than ${maxSeconds.toFixed(1)}s for this line, retrying`);
      await sleep(10_000);
      continue;
    }
    return {samples: new Int16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2), sampleRate: rate};
  }
  throw new Error('Gemini TTS kept failing (rate limit or empty audio); try again later or use VOICE_ENGINE=kokoro');
};

const kokoroSpeaker = async () => {
  const {KokoroTTS} = await import('kokoro-js');
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {dtype: 'q8', device: 'cpu'});
  return async (beat: Beat): Promise<Clip> => {
    const {voice, speed} = KOKORO_VOICES[beat.speaker];
    const out = await tts.generate(beat.line, {voice: voice as never, speed});
    const f = out.audio as Float32Array;
    const samples = Int16Array.from(f, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
    return {samples, sampleRate: out.sampling_rate};
  };
};

/** Cut leading and trailing silence so lines don't feel slow; keeps an 80 ms margin. */
const trimSilence = ({samples, sampleRate}: Clip): Clip => {
  const threshold = 600;
  const margin = Math.round(sampleRate * 0.08);
  let start = samples.findIndex((v) => Math.abs(v) > threshold);
  if (start < 0) return {samples, sampleRate};
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) <= threshold) end--;
  start = Math.max(0, start - margin);
  end = Math.min(samples.length, end + margin);
  return {samples: samples.slice(start, end), sampleRate};
};

const file = process.argv[2];
if (!file) throw new Error('Usage: npm run voice -- episodes/ep001.json');
const episode = episodeSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
const engine = process.env.VOICE_ENGINE ?? (process.env.GEMINI_API_KEY ? 'gemini' : 'kokoro');
const speak = engine === 'gemini' ? geminiSpeak : await kokoroSpeaker();
console.log(`Voice engine: ${engine}`);

const dir = `public/audio/${episode.id}`;
mkdirSync(dir, {recursive: true});
let n = 0;
let voiced = 0;
// Bump when voice settings change, so older clips are re-voiced.
const VOICE_TAG = `${engine}-locked-v2`;
for (const scene of episode.scenes) {
  for (const beat of scene.beats) {
    n += 1;
    const path = `${dir}/${String(n).padStart(2, '0')}.wav`;
    // Resume: a line already voiced with the current locked settings is kept, so a run that
    // hits the daily quota halfway can finish the rest the next day without redoing lines.
    if ((beat.voiceTag === `${VOICE_TAG}:${beat.line}` || beat.voiceTag === VOICE_TAG) && existsSync(path)) {
      console.log(`${beat.speaker}: kept from earlier run`);
      continue;
    }
    if (engine === 'gemini' && voiced > 0) await sleep(Number(process.env.TTS_DELAY_MS ?? 21_000)); // free tier: about 3 requests a minute
    const locked = lockPitch(trimSilence(await speak(beat)), beat.speaker);
    const clip = locked.clip;
    console.log(`  pitch ${Math.round(locked.before)} Hz -> ${Math.round(locked.after)} Hz`);
    writeFileSync(path, toWav(clip));
    voiced += 1;
    beat.voiceTag = `${VOICE_TAG}:${beat.line}`; // re-voiced if the line text changes
    beat.audio = path.replace(/^public\//, '');
    beat.audioSeconds = Number((clip.samples.length / clip.sampleRate).toFixed(2));
    console.log(`${beat.speaker}: ${beat.line} (${beat.audioSeconds}s)`);
    writeFileSync(file, JSON.stringify(episode, null, 2) + '\n');
  }
}
writeFileSync(file, JSON.stringify(episode, null, 2) + '\n');
console.log(`Voices saved in ${dir}`);
