import type {Episode} from '../src/schema';

const STOP = new Set('a an the and or but to of in on at for with is it its be pip gizmo s that this his her their'.split(' '));

const words = (e: Episode) =>
  new Set(
    [e.logline, e.title, ...e.scenes.flatMap((s) => s.beats.slice(-2).map((b) => b.line))]
      .join(' ')
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );

/** Jaccard overlap of premise and ending words: a cheap guard against repeating an episode. */
export const mostSimilar = (episode: Episode, others: Episode[]) => {
  const a = words(episode);
  let best: {id: string; score: number} | undefined;
  for (const o of others) {
    if (o.id === episode.id) continue;
    const b = words(o);
    const inter = [...a].filter((w) => b.has(w)).length;
    const score = inter / (a.size + b.size - inter || 1);
    if (!best || score > best.score) best = {id: o.id, score};
  }
  return best;
};
