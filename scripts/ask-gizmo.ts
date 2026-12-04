/**
 * "Ask Gizmo": find the best viewer question in Honest Toaster's comments and draft an
 * episode where Gizmo (who cannot lie) answers it.
 *   YT_API_KEY=... GEMINI_API_KEY=... npm run ask-gizmo
 *   npm run ask-gizmo -- --dry-run                       # only list the ranked questions
 *   npm run ask-gizmo -- --comments-file sample.json     # use saved API output instead of YouTube
 *   npm run ask-gizmo -- --comment-id Ugx...             # answer one specific comment
 *
 * Reading public comments needs either YT_API_KEY (an API key from the same Google Cloud
 * project, YouTube Data API enabled) or the YT_CLIENT_ID/SECRET/REFRESH_TOKEN sign-in made
 * with the youtube.force-ssl scope. Nothing is posted to YouTube.
 *
 * The draft lands in episodes/<id>.json like any other, so the usual script review applies.
 * Every comment used or skipped is recorded in data/questions.json and never picked again.
 */
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {draftEpisode, type ViewerQuestion} from './lib/writer';

const CHANNEL_ID = process.env.YT_CHANNEL_ID ?? 'UCkJRuNHQhLdWcOUTVg6YETw'; // Honest Toaster
const LOG = 'data/questions.json';
const MAX_TRIES = 3; // candidates sent to the writer before giving up (each is one Gemini call)

type QuestionLog = Record<
  string,
  {status: 'drafted' | 'skipped'; question: string; episode?: string; reason?: string; at: string}
>;

type Thread = {
  snippet: {
    totalReplyCount?: number;
    topLevelComment: {
      id: string;
      snippet: {
        textOriginal: string;
        authorDisplayName: string;
        authorChannelId?: {value: string};
        likeCount: number;
        publishedAt: string;
        videoId?: string;
      };
    };
  };
};

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const dryRun = args.includes('--dry-run');

const log: QuestionLog = existsSync(LOG) ? JSON.parse(readFileSync(LOG, 'utf8')) : {};

async function accessToken(): Promise<string | undefined> {
  const {YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN} = process.env;
  if (!YT_CLIENT_ID || !YT_CLIENT_SECRET || !YT_REFRESH_TOKEN) return undefined;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({
      client_id: YT_CLIENT_ID,
      client_secret: YT_CLIENT_SECRET,
      refresh_token: YT_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  });
  const t = (await res.json()) as {access_token?: string; error?: string};
  if (!t.access_token) throw new Error(`Could not get an access token: ${t.error}`);
  return t.access_token;
}

async function fetchThreads(): Promise<Thread[]> {
  const file = flag('--comments-file');
  if (file) {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    return Array.isArray(saved) ? saved : saved.items;
  }
  const apiKey = process.env.YT_API_KEY;
  const token = apiKey ? undefined : await accessToken();
  if (!apiKey && !token) {
    throw new Error('Set YT_API_KEY, or YT_CLIENT_ID/YT_CLIENT_SECRET/YT_REFRESH_TOKEN (see docs/ask-gizmo.md).');
  }
  const threads: Thread[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 5; page++) {
    const url = new URL('https://www.googleapis.com/youtube/v3/commentThreads');
    url.search = new URLSearchParams({
      part: 'snippet',
      allThreadsRelatedToChannelId: CHANNEL_ID,
      maxResults: '100',
      textFormat: 'plainText',
      ...(apiKey ? {key: apiKey} : {}),
      ...(pageToken ? {pageToken} : {}),
    }).toString();
    const res = await fetch(url, {headers: token ? {Authorization: `Bearer ${token}`} : {}});
    if (!res.ok) {
      const body = await res.text();
      const hint = res.status === 403 && token ? ' The sign-in may lack the youtube.force-ssl scope: rerun npm run youtube-auth, or use YT_API_KEY.' : '';
      throw new Error(`YouTube comments ${res.status}: ${body.slice(0, 400)}${hint}`);
    }
    const data = (await res.json()) as {items: Thread[]; nextPageToken?: string};
    threads.push(...data.items);
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return threads;
}

// First-pass filter. The writer does the real judgement and can still skip a question.
const BLOCKED = /https?:\/\/|www\.|\b(sub4sub|subscribe to me|check my channel|kill|suicide|sex|porn|nude|drugs?|weed|gun|nazi|hitler|trump|biden|election|religion|god|bitcoin|crypto|invest|stock|doctor|medicine|lawyer)\b/i;

export const candidates = (threads: Thread[]) =>
  threads
    .map((t) => {
      const c = t.snippet.topLevelComment;
      const text = c.snippet.textOriginal.replace(/\s+/g, ' ').trim();
      const mentionsGizmo = /\bgizmo\b/i.test(text);
      const score =
        c.snippet.likeCount * 3 +
        (t.snippet.totalReplyCount ?? 0) * 2 +
        (mentionsGizmo ? 5 : 0) +
        // A small nudge toward recent comments so the channel answers people who are still around.
        Math.max(0, 3 - (Date.now() - Date.parse(c.snippet.publishedAt)) / 86_400_000 / 7);
      return {
        commentId: c.id,
        question: text,
        asker: c.snippet.authorDisplayName.slice(0, 60),
        authorChannelId: c.snippet.authorChannelId?.value,
        videoId: c.snippet.videoId,
        mentionsGizmo,
        score,
      };
    })
    .filter((c) => c.authorChannelId !== CHANNEL_ID) // not our own comments
    .filter((c) => c.question.length >= 8 && c.question.length <= 200)
    .filter((c) => c.question.includes('?') || c.mentionsGizmo)
    .filter((c) => !BLOCKED.test(c.question))
    .filter((c) => !log[c.commentId])
    .sort((a, b) => b.score - a.score);

const threads = await fetchThreads();
let ranked = candidates(threads);
const only = flag('--comment-id');
if (only) ranked = ranked.filter((c) => c.commentId === only);

console.log(`${threads.length} comment threads, ${ranked.length} usable questions.`);
for (const c of ranked.slice(0, 10)) console.log(`  [${c.score.toFixed(1)}] ${c.asker}: ${c.question}`);
if (dryRun) process.exit(0);
if (!ranked.length) {
  console.log('No new viewer questions yet. Write a regular episode with `npm run write` instead.');
  process.exit(0);
}

for (const c of ranked.slice(0, MAX_TRIES)) {
  const ask: ViewerQuestion = {question: c.question, asker: c.asker, commentId: c.commentId, videoId: c.videoId};
  const result = await draftEpisode({ask});
  const at = new Date().toISOString();
  if ('skip' in result) {
    console.log(`Skipped "${c.question}": ${result.skip}`);
    log[c.commentId] = {status: 'skipped', question: c.question, reason: result.skip, at};
    writeFileSync(LOG, JSON.stringify(log, null, 2) + '\n');
    continue;
  }
  if (result.warning) console.warn(`Warning: ${result.warning}`);
  const {episode} = result;
  writeFileSync(`episodes/${episode.id}.json`, JSON.stringify(episode, null, 2) + '\n');
  log[c.commentId] = {status: 'drafted', question: c.question, episode: episode.id, at};
  writeFileSync(LOG, JSON.stringify(log, null, 2) + '\n');
  console.log(`Draft saved to episodes/${episode.id}.json, answering ${c.asker}: "${c.question}"`);
  console.log('Review and edit it, then run the voice and render steps.');
  process.exit(0);
}
console.log('The writer skipped every candidate. Write a regular episode with `npm run write` instead.');
