/**
 * Write a new episode with Google's Gemini API (free tier).
 *   GEMINI_API_KEY=... npm run write -- "optional idea or theme"
 *
 * Each episode takes the story type that was used longest ago (src/story-types.ts), is edited by
 * a second pass, and is then checked in code for repeats (scripts/story-check.ts). Problems go
 * back to the writer, up to 3 drafts. The result is saved to episodes/<id>.json.
 */
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {ACTIONS, BACKGROUNDS, EMOTIONS, episodeSchema, PROP_KINDS, PROP_STATES, type Episode} from '../src/schema';
import {nextStoryType} from '../src/story-types';
import {mostSimilar} from './similarity';
import {MAX_BEATS, MAX_WORDS, MIN_BEATS, storyProblems} from './story-check';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Set GEMINI_API_KEY (free key from https://aistudio.google.com/apikey).');
// When the first model is overloaded, the next ones usually still answer.
const MODELS = [process.env.GEMINI_MODEL ?? 'gemini-flash-latest', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];
const idea = process.argv.slice(2).join(' ').trim();

const existing: Episode[] = readdirSync('episodes')
  .filter((f) => f.endsWith('.json'))
  .map((f) => episodeSchema.parse(JSON.parse(readFileSync(`episodes/${f}`, 'utf8'))))
  .sort((a, b) => a.id.localeCompare(b.id));
const nextNumber = existing.length ? Math.max(...existing.map((e) => Number(e.id.slice(2)))) + 1 : 1;
const id = `ep${String(nextNumber).padStart(3, '0')}`;

const used = existing.map((e) => e.storyType);
const type = nextStoryType(used);
const typeAfter = nextStoryType([...used, type.id]);

const bible = readFileSync('docs/characters.md', 'utf8');
const past = existing.map((e) => `- ${e.id}: ${e.logline}`).join('\n');
// Continuity: the newest episode is told in full, and its end-card teaser is a promise this
// episode must keep, so the series reads as one ongoing story.
const previous = existing.at(-1);
const previousStory = previous
  ? [
      `Previous episode ${previous.id} "${previous.title}":`,
      ...previous.scenes.flatMap((s) => s.beats.map((b) => `  ${b.speaker}: ${b.line}`)),
      `Its end card promised: "${previous.endCard}"`,
    ].join('\n')
  : '';

// The shape only. A finished episode here gets copied beat for beat, so there is no example story.
const shape = `{
  "title": "...", "logline": "one sentence", "hook": "what the viewer sees in the first 2 seconds",
  "scenes": [{
    "background": "${BACKGROUNDS.join(' | ')}",
    "note": "short stage direction",
    "prop": {"kind": "${PROP_KINDS.join(' | ')}", "state": "${PROP_STATES.join(' | ')}"},   // optional
    "beats": [{
      "speaker": "pip | gizmo", "line": "...",
      "emotion": "${EMOTIONS.join(' | ')}",
      "action": "${ACTIONS.join(' | ')}",
      "listenerEmotion": "same list as emotion",
      "propState": "same list as prop state"   // optional, only when the prop changes
    }]
  }],
  "endCard": "Next time: ...", "description": "two short sentences", "tags": ["up to 8 tags"]
}`;

const rules = `- Story type for this episode: ${type.about}
  Opening: ${type.opening}
  Turn: ${type.turn}
  Ending: ${type.ending}
- ${MIN_BEATS} to ${MAX_BEATS} beats and at most ${MAX_WORDS} spoken words in the whole episode. Every line has at least 3 words.
- Short, plain, natural lines, the way two friends talk. No technical jargon.
- Line 1 must hook a stranger who has never seen the show: a strange request, a confession, a fight or a
  problem already happening. No recap and no introductions.
- One of them wants something from the other, and the viewer can tell what by line 2.
- The speakers do not have to take strict turns; one may have two lines in a row.
- The last line must surprise and also be warm or truly funny. It must not be a damage report.
- The series is ONE continuing story. Keep the previous end card's promise (same place, same object), but
  as the setting for this story type, not as an invention demo. Mention the last episode only if it fits in a few words.
- Every line follows from the one before, and the ending pays off the opening.
- Use only the speakers, backgrounds, emotions, actions, props and prop states listed in the bible.
- The picture must match the words: read the on-screen action section and write only what it can show.
- Use an action on most beats, and change the prop's state if there is a prop.
- title under 60 characters, no clickbait.
- endCard is "Next time: ..." under 60 characters. It teases a problem between Pip and Gizmo that suits the next
  story type (${typeAfter.about}) Never an invention test.`;

const prompt = `You write episodes of an original cartoon for YouTube Shorts.

${bible}

Episodes already made (do NOT reuse their premise, twist or punchline):
${past || '- none'}

${previousStory}

${idea ? `Idea to build on: ${idea}\n` : ''}Write episode "${id}" as JSON with this shape:
${shape}

Rules:
${rules}
- Return only the JSON.`;

const reviewPrompt = (episode: Episode, problems: string[]) => `You are a strict comedy editor for a cartoon series. Improve this episode, then return the corrected
episode JSON (same shape). Ask of every line: would a stranger keep watching? Fix anything that:
- breaks one of the rules below,
- does not make sense, or does not follow from the line before,
- is generic, explains the joke, or could be cut,
- has an ending that a viewer could guess, or that does not pay off the opening.
${problems.length ? `Problems that must be fixed:\n${problems.map((p) => `- ${p}`).join('\n')}\n` : ''}Keep what already works. Return only the JSON.

Rules:
${rules}

${bible}

${previousStory}

Episode to check:
${JSON.stringify(episode, null, 2)}`;

type GeminiResponse = {candidates?: {content?: {parts?: {text?: string}[]}}[]};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Gemini sometimes hangs or returns 503 for minutes; one bad call used to cost a whole day.
// Each try is capped at 90 seconds and moves on to the next model.
async function gemini(text: string, temperature: number): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MODELS.length * 2; attempt++) {
    const model = MODELS[attempt % MODELS.length];
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'x-goog-api-key': key ?? ''},
        body: JSON.stringify({
          contents: [{role: 'user', parts: [{text}]}],
          generationConfig: {responseMimeType: 'application/json', temperature},
        }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) throw new Error(`Gemini API ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const answer = ((await res.json()) as GeminiResponse).candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
      if (!answer) throw new Error('Gemini sent no text');
      console.log(`${model} answered.`);
      return answer;
    } catch (err) {
      lastError = err;
      console.warn(`${model} failed: ${String(err)}`);
    }
    await sleep(10_000 * (attempt + 1));
  }
  throw lastError;
}

// The smaller fallback model tends to leave out "hook", which nothing on screen uses.
const parse = (text: string): Episode => {
  const raw = JSON.parse(text);
  return episodeSchema.parse({...raw, hook: raw.hook ?? raw.logline, id, storyType: type.id});
};

const allProblems = (episode: Episode): string[] => {
  const problems = storyProblems(episode, existing);
  const similar = mostSimilar(episode, existing);
  if (similar && similar.score > 0.45) problems.push(`It tells nearly the same story as ${similar.id}. Change the premise and the ending.`);
  return problems;
};

console.log(`Writing ${id} as "${type.id}".`);
const DRAFTS = 3;
let best: {episode: Episode; problems: string[]} | undefined;
const keep = (episode: Episode) => {
  const problems = allProblems(episode);
  if (!best || problems.length <= best.problems.length) best = {episode, problems};
};
let lastError: unknown;
for (let draft = 1; draft <= DRAFTS; draft++) {
  try {
    // The first round writes a story; later rounds repair the best one so far.
    if (!best) keep(parse(await gemini(prompt, 1.0)));
    if (best) keep(parse(await gemini(reviewPrompt(best.episode, best.problems), 0.7)));
  } catch (err) {
    lastError = err;
    console.warn(`Draft ${draft} failed: ${String(err)}`);
  }
  if (best && !best.problems.length) break;
  if (best) console.warn(`Draft ${draft} still has problems:\n${best.problems.map((p) => `  - ${p}`).join('\n')}`);
}
if (!best) throw lastError;
if (best.problems.length) console.warn('Saving the best draft with the problems above.');

writeFileSync(`episodes/${id}.json`, JSON.stringify(best.episode, null, 2) + '\n');
console.log(`Episode saved to episodes/${id}.json.`);
