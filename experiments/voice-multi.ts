/**
 * Experiment: voice a whole episode in ONE Gemini multi-speaker TTS request, so each
 * character keeps one voice for the whole take. Writes experiments/out/<id>-multi.wav (raw take).
 *   npx tsx experiments/voice-multi.ts episodes/ep009.json
 */
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {episodeSchema} from '../src/schema';
import {toWav} from '../scripts/pitch';

const file = process.argv[2];
const episode = episodeSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
const name = {pip: 'Pip', gizmo: 'Gizmo'} as const;
const lines = episode.scenes.flatMap((s) => s.beats).map((b) => `${name[b.speaker]}: ${b.line}`);
const text =
  'Read this cartoon dialogue. Pip is a young, bright, fast-talking, eager hamster inventor. ' +
  'Gizmo is a calm, low, monotone, deadpan toaster robot. Both have American accents. ' +
  'Leave a short pause between lines. Say only the dialogue lines:\n\n' + lines.join('\n');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const model = process.env.GEMINI_TTS_MODEL ?? 'gemini-2.5-flash-preview-tts';
for (let attempt = 1; attempt <= 5; attempt++) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY!},
    body: JSON.stringify({
      contents: [{parts: [{text}]}],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              {speaker: 'Pip', voiceConfig: {prebuiltVoiceConfig: {voiceName: 'Puck'}}},
              {speaker: 'Gizmo', voiceConfig: {prebuiltVoiceConfig: {voiceName: 'Charon'}}},
            ],
          },
        },
      },
    }),
  });
  if (!res.ok) {
    console.log(`attempt ${attempt}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    await sleep(attempt * 30_000);
    continue;
  }
  const data = (await res.json()) as any;
  const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline) {
    console.log(`attempt ${attempt}: no audio`, JSON.stringify(data).slice(0, 300));
    await sleep(10_000);
    continue;
  }
  const rate = Number(/rate=(\d+)/.exec(inline.mimeType)?.[1] ?? 24000);
  const buf = Buffer.from(inline.data, 'base64');
  mkdirSync('experiments/out', {recursive: true});
  writeFileSync(`experiments/out/${episode.id}-multi.wav`, toWav({samples: new Int16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2), sampleRate: rate}));
  console.log(`saved ${(buf.byteLength / 2 / rate).toFixed(1)}s`);
  process.exit(0);
}
process.exit(1);
