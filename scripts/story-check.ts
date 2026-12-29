import type {Beat, Episode} from '../src/schema';

/**
 * Catches episodes that are the same story in new words. similarity.ts compares vocabulary, which
 * let 13 episodes in a row through with the same order of actions and the same kind of joke; this
 * compares their shape. Returns problems in plain words, so they can go back to the writer.
 */
const RECENT = 5;
export const MAX_WORDS = 48;
export const MIN_BEATS = 5;
export const MAX_BEATS = 8;
const STOCK_OPENERS = ['alert', 'warning', 'behold', 'technically', 'disaster', 'nonsense', 'correction', 'forget'];

const beatsOf = (e: Episode): Beat[] => e.scenes.flatMap((s) => s.beats);
const wordsIn = (line: string) => line.trim().split(/\s+/).length;

/** Share of beats with the same action at the same place, ignoring beats where neither one acts. */
const actionOverlap = (a: Beat[], b: Beat[]) => {
  const n = Math.max(a.length, b.length);
  let same = 0;
  let counted = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i]?.action ?? 'none';
    const y = b[i]?.action ?? 'none';
    if (x === 'none' && y === 'none') continue;
    counted++;
    if (x === y) same++;
  }
  return counted ? same / counted : 0;
};

export const storyProblems = (episode: Episode, others: Episode[]): string[] => {
  const beats = beatsOf(episode);
  const recent = others.filter((o) => o.id !== episode.id).slice(-RECENT);
  const problems: string[] = [];

  const words = beats.reduce((sum, b) => sum + wordsIn(b.line), 0);
  if (words > MAX_WORDS) problems.push(`It has ${words} spoken words; cut it to ${MAX_WORDS} or fewer.`);
  if (beats.length < MIN_BEATS || beats.length > MAX_BEATS)
    problems.push(`It has ${beats.length} beats; use ${MIN_BEATS} to ${MAX_BEATS}.`);
  // The voice step cuts one recording into lines and can't find very short ones reliably.
  for (const b of beats) if (b.line.replace(/[^a-z0-9]/gi, '').length < 8) problems.push(`"${b.line}" is too short to voice; use at least 3 words.`);

  const actions = beats.map((b) => b.action);
  if (actions.slice(0, 3).join() === 'repair,inspect,kick') problems.push('It opens with repair, inspect, kick again. Start another way.');
  const twin = recent.find((o) => actionOverlap(beats, beatsOf(o)) > 0.5);
  if (twin) problems.push(`Its order of actions is nearly the same as ${twin.id}. Change who does what, and when.`);

  // Endings: ep016 and ep017 both closed on Gizmo bouncing and giving away cake "anyway".
  const lastWord = (e: Episode) => beatsOf(e).at(-1)?.line.toLowerCase().match(/[a-z']+/g)?.at(-1);
  const echo = recent.find((o) => lastWord(o) === lastWord(episode));
  if (echo) problems.push(`Its last line ends on the same word as ${echo.id} ("${lastWord(episode)}"). Find a different ending.`);
  const previous = recent.at(-1);
  if (previous) {
    const [end, before] = [beats.at(-1), beatsOf(previous).at(-1)];
    if (end?.speaker === before?.speaker && end?.action === before?.action)
      problems.push(`It ends like ${previous.id}, with ${end?.speaker} doing "${end?.action}". Give the last line to the other one, or change the action.`);
    const props = (e: Episode) => e.scenes.flatMap((s) => (s.prop ? [s.prop.kind] : []));
    const again = props(episode).find((k) => props(previous).includes(k));
    if (again) problems.push(`It uses the ${again} again, like ${previous.id}. Use another prop or none.`);
  }

  for (const b of beats) {
    const opener = b.line.toLowerCase().match(/[a-z]+/)?.[0] ?? '';
    if (STOCK_OPENERS.includes(opener)) problems.push(`"${b.line}" starts with the worn-out opener "${opener}". Say it another way.`);
  }
  if (/\b(tests?|builds?|invents?)\b/i.test(episode.endCard))
    problems.push('The end card teases another invention test. Tease a problem between Pip and Gizmo.');
  return problems;
};
