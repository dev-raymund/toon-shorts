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

/** Median pitch (Hz) of a stretch of audio, 0 if unvoiced. YIN on 25 ms windows every 10 ms. */
const medianPitch = (samples: Int16Array, sampleRate: number): number => {
  const window = Math.round(sampleRate * 0.025);
  const hop = Math.round(sampleRate * 0.01);
  const minLag = Math.floor(sampleRate / 500);
  const maxLag = Math.ceil(sampleRate / 70);
  const d = new Float64Array(maxLag + 2);
  const found: number[] = [];
  for (let i = 0; i + window + maxLag + 1 <= samples.length; i += hop) {
    let energy = 0;
    for (let j = 0; j < window; j++) energy += samples[i + j] * samples[i + j];
    if (Math.sqrt(energy / window) < 800) continue;
    let running = 0;
    for (let lag = 1; lag <= maxLag + 1; lag++) {
      let sum = 0;
      for (let j = 0; j < window; j++) {
        const diff = samples[i + j] - samples[i + j + lag];
        sum += diff * diff;
      }
      running += sum;
      d[lag] = running ? (sum * lag) / running : 1;
    }
    let lag = minLag;
    while (lag <= maxLag && d[lag] >= 0.25) lag++;
    if (lag > maxLag) continue;
    while (lag + 1 <= maxLag && d[lag + 1] < d[lag]) lag++;
    found.push(sampleRate / lag);
  }
  if (found.length < 3) return 0;
  found.sort((x, y) => x - y);
  return found[Math.floor(found.length / 2)];
};

/**
 * Cut a take into one clip per line. Every clear pause is a possible cut; we pick the set of
 * cuts whose lines best match their expected lengths (each line's share of the take by length
 * of text) and whose speech sounds like the right character (Pip speaks well above
 * Gizmo), favouring longer pauses. This handles a pause inside a line ("Alert. Every...").
 * Returns null when even the best cut looks wrong, so the caller can retry.
 */
export const splitTake = (take: Clip, beats: Beat[]): Clip[] | null => {
  const {samples, sampleRate} = take;
  const n = beats.length;
  const frame = Math.round(sampleRate * 0.02);
  const frames = Math.floor(samples.length / frame);
  const quiet: boolean[] = [];
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let j = f * frame; j < (f + 1) * frame; j++) sum += samples[j] * samples[j];
    quiet.push(Math.sqrt(sum / frame) < 330);
  }
  const first = quiet.findIndex((q) => !q);
  const last = quiet.length - 1 - [...quiet].reverse().findIndex((q) => !q);
  if (first < 0) return null;
  // Pauses of at least 0.2 s inside the take: [middle frame, length in frames].
  const pauses: {mid: number; len: number}[] = [];
  for (let f = first; f <= last; f++) {
    if (!quiet[f]) continue;
    let g = f;
    while (g <= last && quiet[g]) g++;
    if (g - f >= 10) pauses.push({mid: Math.round((f + g) / 2), len: g - f});
    f = g;
  }
  if (n === 1) return [trimSilence(take)];
  if (pauses.length < n - 1) return null;

  const chars = beats.map((b) => Math.max(1, b.line.replace(/[^a-z0-9]/gi, '').length));
  const totalChars = chars.reduce((a, b) => a + b, 0);
  const span = last + 1 - first;
  const expected = chars.map((c) => (span * c) / totalChars);
  // Who seems to be speaking in each stretch between pauses: +1 high voice (Pip), -1 low (Gizmo).
  const edges = [first, ...pauses.map((p) => p.mid), last + 1];
  // The split point between "high" and "low" comes from this take itself (two-group k-means on
  // log pitch), since the model's pitch for each voice moves from take to take.
  const hzOf = edges.slice(0, -1).map((e, k) => medianPitch(samples.subarray(e * frame, edges[k + 1] * frame), sampleRate));
  const logs = hzOf.filter((hz) => hz > 0).map(Math.log);
  let lo = Math.min(...logs);
  let hi = Math.max(...logs);
  for (let it = 0; it < 20; it++) {
    const mid = (lo + hi) / 2;
    const low = logs.filter((v) => v <= mid);
    const high = logs.filter((v) => v > mid);
    if (!low.length || !high.length) break;
    lo = low.reduce((a, b) => a + b, 0) / low.length;
    hi = high.reduce((a, b) => a + b, 0) / high.length;
  }
  // Only trust it when the two groups are clearly apart (more than ~4 semitones).
  const threshold = hi - lo > Math.log(1.25) ? Math.exp((lo + hi) / 2) : 0;
  const voiceOf = hzOf.map((hz) => (hz && threshold ? (hz > threshold ? 1 : -1) : 0));
  const expectVoice = (speaker: CharacterId) => (speaker === 'pip' ? 1 : -1);
  // Stretch index of each edge frame, so a line can be scored on the stretches it covers.
  const stretchAt = new Map(edges.map((e, k) => [e, k]));
  const lineCost = (i: number, fromFrame: number, toFrame: number) => {
    let wrong = 0;
    for (let k = stretchAt.get(fromFrame)!; k < stretchAt.get(toFrame)!; k++)
      if (voiceOf[k] && voiceOf[k] !== expectVoice(beats[i].speaker)) wrong += edges[k + 1] - edges[k];
    return Math.log((toFrame - fromFrame) / expected[i]) ** 2 + (3 * wrong) / (toFrame - fromFrame);
  };
  const pauseBonus = (k: number) => 0.3 * Math.log(pauses[k].len / 10);

  // best[j][k]: lowest cost with cut j (0-based) at pause k; from[j][k]: pause of cut j-1.
  const best = Array.from({length: n - 1}, () => new Array<number>(pauses.length).fill(Infinity));
  const from = Array.from({length: n - 1}, () => new Array<number>(pauses.length).fill(-1));
  for (let k = 0; k < pauses.length; k++) best[0][k] = lineCost(0, first, pauses[k].mid) - pauseBonus(k);
  for (let j = 1; j < n - 1; j++)
    for (let k = j; k < pauses.length; k++)
      for (let p = j - 1; p < k; p++) {
        const cost = best[j - 1][p] + lineCost(j, pauses[p].mid, pauses[k].mid) - pauseBonus(k);
        if (cost < best[j][k]) {
          best[j][k] = cost;
          from[j][k] = p;
        }
      }
  let end = -1;
  let total = Infinity;
  for (let k = n - 2; k < pauses.length; k++) {
    const cost = best[n - 2][k] + lineCost(n - 1, pauses[k].mid, last + 1);
    if (cost < total) {
      total = cost;
      end = k;
    }
  }
  if (end < 0) return null;
  const cutAt: number[] = [];
  for (let j = n - 2, k = end; j >= 0; k = from[j][k], j--) cutAt.unshift(pauses[k].mid);
  const bounds = [0, ...cutAt.map((f) => f * frame), samples.length];
  const clips = beats.map((_, i) => trimSilence({samples: samples.slice(bounds[i], bounds[i + 1]), sampleRate}));

  // Sanity check: no line far off its expected length.
  const seconds = clips.map((c) => c.samples.length / sampleRate);
  const totalSeconds = seconds.reduce((a, b) => a + b, 0);
  for (const [i, s] of seconds.entries()) {
    const ratio = s / ((totalSeconds * chars[i]) / totalChars);
    if (ratio < 0.5 || ratio > 2) {
      console.warn(`  line ${i + 1} is ${s.toFixed(1)}s, ${ratio.toFixed(2)}x its expected length; the cut looks wrong`);
      return null;
    }
  }
  return clips;
};
