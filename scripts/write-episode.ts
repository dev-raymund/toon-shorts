/**
 * Draft a new episode with Google's Gemini API (free tier) and save it for review.
 *   GEMINI_API_KEY=... npm run write -- "optional idea or theme"
 *
 * The draft is written to episodes/<id>.json. Read and edit it before rendering:
 * that edit is the script review gate.
 */
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {episodeSchema, type Episode} from '../src/schema';
import {mostSimilar} from './similarity';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Set GEMINI_API_KEY (free key from https://aistudio.google.com/apikey).');
const model = process.env.GEMINI_MODEL ?? 'gemini-flash-latest';
const idea = process.argv.slice(2).join(' ').trim();

const existing: Episode[] = readdirSync('episodes')
  .filter((f) => f.endsWith('.json'))
  .map((f) => episodeSchema.parse(JSON.parse(readFileSync(`episodes/${f}`, 'utf8'))));
const nextNumber = existing.length ? Math.max(...existing.map((e) => Number(e.id.slice(2)))) + 1 : 1;
const id = `ep${String(nextNumber).padStart(3, '0')}`;

const bible = readFileSync('docs/characters.md', 'utf8');
// ep002 shows the on-screen prop and actions, so it is the example the model copies.
const example = readFileSync('episodes/ep002.json', 'utf8');
const past = existing.map((e) => `- ${e.id}: ${e.logline}`).join('\n');

const prompt = `You write episodes of an original cartoon for YouTube Shorts.

${bible}

Episodes already made (do NOT reuse their premise, twist or punchline):
${past || '- none'}

${idea ? `Idea to build on: ${idea}\n` : ''}Write episode "${id}" as JSON with exactly the same shape as this example:
${example}

Rules:
- 6 to 10 beats in total, each line under 15 words, spoken aloud naturally.
- Beat 1 is the hook: something surprising happens immediately.
- A clear setup, a twist, and a punchline in the last beat. The ending must differ from past episodes.
- Use only the speakers, backgrounds, emotions, actions, props and prop states listed in the bible.
- Show the action on screen: give the main scene a prop, use repair, kick or inspect on at least 3 beats,
  and change the prop's state (propState) at least twice so the story is visible without sound.
- Leave out audio, audioSeconds and voiceTag.
- title under 60 characters, no clickbait; endCard teases a different next episode.
- Return only the JSON.`;

const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
  method: 'POST',
  headers: {'Content-Type': 'application/json', 'x-goog-api-key': key},
  body: JSON.stringify({
    contents: [{role: 'user', parts: [{text: prompt}]}],
    generationConfig: {responseMimeType: 'application/json', temperature: 1.0},
  }),
});
if (!res.ok) throw new Error(`Gemini API ${res.status}: ${await res.text()}`);
const data = (await res.json()) as {candidates?: {content?: {parts?: {text?: string}[]}}[]};
const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
if (!text) throw new Error(`No text in response: ${JSON.stringify(data).slice(0, 500)}`);

const episode = episodeSchema.parse({...JSON.parse(text), id});
const similar = mostSimilar(episode, existing);
if (similar && similar.score > 0.45) {
  console.warn(`Warning: very similar to ${similar.id} (score ${similar.score.toFixed(2)}). Rewrite before approving.`);
}
writeFileSync(`episodes/${id}.json`, JSON.stringify(episode, null, 2) + '\n');
console.log(`Draft saved to episodes/${id}.json. Review and edit it, then run the voice and render steps.`);
