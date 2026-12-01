/**
 * Generate character voices with Kokoro (open-source, Apache 2.0, runs on CPU, free).
 *   npm run voice -- episodes/ep001.json
 * Writes public/audio/<id>/<n>.wav and fills audio + audioSeconds in the episode file.
 * The model (about 90 MB) downloads from Hugging Face on first run.
 */
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {KokoroTTS} from 'kokoro-js';
import {episodeSchema, type CharacterId} from '../src/schema';

// Voice per character. Listen to a few and change these to taste.
const VOICES: Record<CharacterId, {voice: string; speed: number}> = {
  pip: {voice: 'am_puck', speed: 1.1},
  gizmo: {voice: 'bm_george', speed: 0.9},
};

const file = process.argv[2];
if (!file) throw new Error('Usage: npm run voice -- episodes/ep001.json');
const episode = episodeSchema.parse(JSON.parse(readFileSync(file, 'utf8')));

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {dtype: 'q8', device: 'cpu'});
const dir = `public/audio/${episode.id}`;
mkdirSync(dir, {recursive: true});

let n = 0;
for (const scene of episode.scenes) {
  for (const beat of scene.beats) {
    n += 1;
    const {voice, speed} = VOICES[beat.speaker];
    const audio = await tts.generate(beat.line, {voice: voice as never, speed});
    const path = `${dir}/${String(n).padStart(2, '0')}.wav`;
    await audio.save(path);
    beat.audio = path.replace(/^public\//, '');
    beat.audioSeconds = Number((audio.audio.length / audio.sampling_rate).toFixed(2));
    console.log(`${beat.speaker}: ${beat.line} (${beat.audioSeconds}s)`);
  }
}
writeFileSync(file, JSON.stringify(episode, null, 2) + '\n');
console.log(`Voices saved in ${dir}`);
