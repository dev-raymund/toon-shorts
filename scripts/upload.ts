/**
 * Upload a rendered, approved episode to YouTube and schedule it.
 *   YT_CLIENT_ID=... YT_CLIENT_SECRET=... YT_REFRESH_TOKEN=... \
 *   npm run upload -- episodes/ep002.json [--at 2026-12-04T22:00:00Z]
 *
 * The video goes up as private with a publish time, so it stays hidden until then and
 * you can still delete it in YouTube Studio. Without --at it takes the next free daily
 * slot at 22:00 UTC (5 PM US Eastern in winter, 6 AM Manila).
 * Every upload is recorded in data/uploads.json, and an episode is never uploaded twice.
 */
import {readFileSync, statSync, writeFileSync} from 'node:fs';
import {episodeSchema} from '../src/schema';

const LOG = 'data/uploads.json';
const SLOT_HOUR_UTC = 22;

type UploadLog = Record<string, {videoId: string | null; publishAt: string; method: 'api' | 'manual'}>;

const args = process.argv.slice(2);
const file = args[0];
if (!file) throw new Error('Usage: npm run upload -- episodes/ep002.json [--at ISO-time]');
const atIdx = args.indexOf('--at');
const atArg = atIdx >= 0 ? args[atIdx + 1] : process.env.PUBLISH_AT || undefined;

const episode = episodeSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
const log: UploadLog = JSON.parse(readFileSync(LOG, 'utf8'));
if (log[episode.id]) throw new Error(`${episode.id} was already uploaded (${JSON.stringify(log[episode.id])}).`);

const missingVoice = episode.scenes.flatMap((s) => s.beats).filter((b) => !b.audio);
if (missingVoice.length) throw new Error(`${missingVoice.length} lines have no voice yet. Run the voice step first.`);

const video = `out/${episode.id}.mp4`;
statSync(video); // throws if it hasn't been rendered

const nextSlot = (): Date => {
  const taken = new Set(Object.values(log).map((u) => u.publishAt.slice(0, 10)));
  const d = new Date();
  d.setUTCHours(SLOT_HOUR_UTC, 0, 0, 0);
  // At least 1 hour from now, on a day with no other episode.
  while (d.getTime() < Date.now() + 3600_000 || taken.has(d.toISOString().slice(0, 10))) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d;
};
const publishAt = atArg ? new Date(atArg) : nextSlot();
if (Number.isNaN(publishAt.getTime()) || publishAt.getTime() < Date.now() + 15 * 60_000) {
  throw new Error(`Publish time must be a valid time at least 15 minutes from now, got ${atArg}.`);
}

const env = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`Set ${name} (see docs/youtube-setup.md).`);
  return v;
};

const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: {'Content-Type': 'application/x-www-form-urlencoded'},
  body: new URLSearchParams({
    client_id: env('YT_CLIENT_ID'),
    client_secret: env('YT_CLIENT_SECRET'),
    refresh_token: env('YT_REFRESH_TOKEN'),
    grant_type: 'refresh_token',
  }),
});
const token = (await tokenRes.json()) as {access_token?: string; error?: string; error_description?: string};
if (!token.access_token) throw new Error(`Could not get an access token: ${token.error} ${token.error_description ?? ''}`);

const number = Number(episode.id.slice(2));
const title = `${episode.title} | Pip & Gizmo Ep ${number}`.slice(0, 100); // "#1" would turn into a hashtag
const hashtags = '#shorts #cartoon #animation';
const askLine = episode.ask
  ? `Question from ${episode.ask.asker}: "${episode.ask.question}"\n\n`
  : '';
const cta = 'Ask Gizmo anything in the comments. He cannot lie.';
const metadata = {
  snippet: {
    title,
    description: `${askLine}${episode.description}\n\n${cta}\n\n${hashtags}`.slice(0, 5000),
    tags: episode.tags,
    categoryId: '1', // Film & Animation
    defaultLanguage: 'en',
    defaultAudioLanguage: 'en',
  },
  status: {
    privacyStatus: 'private',
    publishAt: publishAt.toISOString(),
    selfDeclaredMadeForKids: false,
    containsSyntheticMedia: false, // clearly a cartoon; the AI label is for realistic content
    embeddable: true,
  },
};

const size = statSync(video).size;
const start = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token.access_token}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': 'video/mp4',
    'X-Upload-Content-Length': String(size),
  },
  body: JSON.stringify(metadata),
});
const location = start.headers.get('location');
if (!start.ok || !location) throw new Error(`Upload start failed ${start.status}: ${await start.text()}`);

const put = await fetch(location, {
  method: 'PUT',
  headers: {'Content-Type': 'video/mp4', 'Content-Length': String(size)},
  body: readFileSync(video),
});
if (!put.ok) throw new Error(`Upload failed ${put.status}: ${await put.text()}`);
const result = (await put.json()) as {id: string; status?: {uploadStatus?: string}};

log[episode.id] = {videoId: result.id, publishAt: publishAt.toISOString(), method: 'api'};
writeFileSync(LOG, JSON.stringify(log, null, 2) + '\n');
console.log(`Uploaded ${episode.id} as https://youtube.com/shorts/${result.id}`);
console.log(`Private until ${publishAt.toISOString()}; it publishes automatically then.`);
