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
// Continuity: the newest episode is told in full, and its end-card teaser is a promise this
// episode must keep, so the series reads as one ongoing story.
const previous = existing.sort((a, b) => a.id.localeCompare(b.id)).at(-1);
const previousStory = previous
  ? [
      `Previous episode ${previous.id} "${previous.title}":`,
      ...previous.scenes.flatMap((s) => s.beats.map((b) => `  ${b.speaker}: ${b.line}`)),
      `Its end card promised: "${previous.endCard}"`,
    ].join('\n')
  : '';

const prompt = `You write episodes of an original cartoon for YouTube Shorts.

${bible}

Episodes already made (do NOT reuse their premise, twist or punchline):
${past || '- none'}

${previousStory}

${idea ? `Idea to build on: ${idea}\n` : ''}Write episode "${id}" as JSON with exactly the same shape as this example:
${example}

Rules:
- 6 to 10 beats in total, each line under 15 words, spoken aloud naturally.
- The series is ONE continuing story. This episode must be exactly what the previous end card promised
  (same invention, same place), and beat 1 must open with a short callback to how the previous episode ended.
- Beat 1 is also the hook: something surprising happens immediately.
- The story must make sense: every line follows from the one before, the invention and the joke are easy to
  understand without sound, and the punchline pays off the setup.
- A clear setup, a twist, and a punchline in the last beat. The ending must differ from past episodes.
- Use only the speakers, backgrounds, emotions, actions, props and prop states listed in the bible.
- Show the action on screen: give the main scene a prop, use repair, kick or inspect on at least 3 beats,
  and change the prop's state (propState) at least twice so the story is visible without sound.
- Leave out audio, audioSeconds and voiceTag.
- title under 60 characters, no clickbait; endCard is "Next time: ..." and names the exact invention and place of the next episode.
- Return only the JSON.`;

type GeminiResponse = {candidates?: {content?: {parts?: {text?: string}[]}}[]};

// Gemini sometimes hangs or returns 5xx; one bad call used to cost a whole day.
// Each attempt is capped at 2 minutes and retried with backoff.
async function gemini(text: string, temperature: number): Promise<GeminiResponse> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'x-goog-api-key': key ?? ''},
        body: JSON.stringify({
          contents: [{role: 'user', parts: [{text}]}],
          generationConfig: {responseMimeType: 'application/json', temperature},
        }),
        signal: AbortSignal.timeout(120_000),
      });
      if (res.ok) return (await res.json()) as GeminiResponse;
      lastError = new Error(`Gemini API ${res.status}: ${(await res.text()).slice(0, 300)}`);
      if (res.status < 500 && res.status !== 429) throw lastError;
    } catch (err) {
      lastError = err;
      if (err instanceof Error && err.message.startsWith('Gemini API 4') && !err.message.startsWith('Gemini API 429')) throw err;
    }
    console.warn(`Gemini attempt ${attempt} failed: ${String(lastError)}`);
    if (attempt < 4) await new Promise((r) => setTimeout(r, 15_000 * attempt));
  }
  throw lastError;
}

const data = await gemini(prompt, 1.0);
const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
if (!text) throw new Error(`No text in response: ${JSON.stringify(data).slice(0, 500)}`);

let episode = episodeSchema.parse({...JSON.parse(text), id});

// Automatic script review (replaces the human review gate): a second pass checks continuity
// and that the story makes sense, and returns a corrected episode.
const reviewPrompt = `You are a strict script editor for a cartoon series. Check this episode against the rules and
the previous episode, then return the corrected episode JSON (same shape). Fix anything that:
- does not deliver exactly what the previous end card promised, or lacks a callback to it in beat 1,
- does not make sense, has a line that does not follow from the one before, or a punchline that does not pay off,
- breaks the character bible or uses speakers, props, states or actions not listed there.
Keep what already works. Return only the JSON.

${bible}

${previousStory}

Episode to check:
${JSON.stringify(episode, null, 2)}`;
try {
  const reviewed = (await gemini(reviewPrompt, 0.3)).candidates?.[0]?.content?.parts?.[0]?.text;
  const parsed = reviewed ? episodeSchema.safeParse({...JSON.parse(reviewed), id}) : undefined;
  if (parsed?.success) episode = parsed.data;
  else console.warn('Script review returned nothing usable; keeping the first draft.');
} catch (err) {
  console.warn(`Script review failed (${String(err)}); keeping the first draft.`);
}
const similar = mostSimilar(episode, existing);
if (similar && similar.score > 0.45) {
  console.warn(`Warning: very similar to ${similar.id} (score ${similar.score.toFixed(2)}). Rewrite before approving.`);
}
writeFileSync(`episodes/${id}.json`, JSON.stringify(episode, null, 2) + '\n');
console.log(`Episode saved to episodes/${id}.json.`);
