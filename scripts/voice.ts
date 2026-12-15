/**
 * Generate character voices for an episode.
 *   npm run voice -- episodes/ep001.json
 *
 * Two free engines:
 * - gemini (default when GEMINI_API_KEY is set): Gemini text-to-speech on the free tier.
 *   The whole episode is voiced in ONE multi-speaker request and cut into lines
 *   (scripts/one-take.ts), so Pip and Gizmo keep the same voices from line to line.
 * - kokoro (VOICE_ENGINE=kokoro, or no key): open-source model, runs on your CPU,
 *   downloads about 90 MB from Hugging Face on first run.
 *
 * Writes public/audio/<id>/<n>.wav and fills audio + audioSeconds in the episode file.
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {episodeSchema, type CharacterId} from '../src/schema';
import {toWav, trimSilence, type Clip} from './audio';
import {geminiTake, splitTake} from './one-take';

const KOKORO_VOICES: Record<CharacterId, {voice: string; speed: number}> = {
  pip: {voice: 'am_puck', speed: 1.1},
  gizmo: {voice: 'bm_george', speed: 0.9},
};

const file = process.argv[2];
if (!file) throw new Error('Usage: npm run voice -- episodes/ep001.json');
const episode = episodeSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
const engine = process.env.VOICE_ENGINE ?? (process.env.GEMINI_API_KEY ? 'gemini' : 'kokoro');
console.log(`Voice engine: ${engine}`);

const dir = `public/audio/${episode.id}`;
mkdirSync(dir, {recursive: true});
const beats = episode.scenes.flatMap((s) => s.beats);
const paths = beats.map((_, i) => `${dir}/${String(i + 1).padStart(2, '0')}.wav`);
// Bump when voice settings change, so older clips are re-voiced.
const VOICE_TAG = engine === 'gemini' ? 'gemini-onetake-v1' : `${engine}-v1`;

const done = beats.every((b, i) => b.voiceTag === `${VOICE_TAG}:${b.line}` && existsSync(paths[i]));
if (done) {
  console.log('All lines already voiced with the current settings.');
  process.exit(0);
}

let clips: Clip[];
if (engine === 'gemini') {
  // A take whose cut looks wrong is retried; each try is one free request.
  let split: Clip[] | null = null;
  for (let attempt = 1; attempt <= 3 && !split; attempt++) {
    console.log(`Voicing all ${beats.length} lines in one take (try ${attempt})`);
    const take = await geminiTake(beats);
    // VOICE_KEEP_TAKES=<folder> keeps every raw take, to check a bad cut by ear.
    const keep = process.env.VOICE_KEEP_TAKES;
    if (keep) {
      mkdirSync(keep, {recursive: true});
      writeFileSync(`${keep}/${episode.id}-take${attempt}.wav`, toWav(take));
    }
    split = splitTake(take, beats);
  }
  if (!split) throw new Error('Could not cut the take into lines after 3 tries; voicing is retried on the next run');
  clips = split;
} else {
  const {KokoroTTS} = await import('kokoro-js');
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {dtype: 'q8', device: 'cpu'});
  clips = [];
  for (const beat of beats) {
    const {voice, speed} = KOKORO_VOICES[beat.speaker];
    const out = await tts.generate(beat.line, {voice: voice as never, speed});
    const f = out.audio as Float32Array;
    const samples = Int16Array.from(f, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
    clips.push(trimSilence({samples, sampleRate: out.sampling_rate}));
  }
}

for (const [i, beat] of beats.entries()) {
  writeFileSync(paths[i], toWav(clips[i]));
  beat.voiceTag = `${VOICE_TAG}:${beat.line}`; // re-voiced if the line text changes
  beat.audio = paths[i].replace(/^public\//, '');
  beat.audioSeconds = Number((clips[i].samples.length / clips[i].sampleRate).toFixed(2));
  console.log(`${beat.speaker}: ${beat.line} (${beat.audioSeconds}s)`);
}
writeFileSync(file, JSON.stringify(episode, null, 2) + '\n');
console.log(`Voices saved in ${dir}`);
