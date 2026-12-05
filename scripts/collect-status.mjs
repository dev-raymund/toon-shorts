#!/usr/bin/env node
// Builds status.json for the live dashboard (dashboard/).
// Reads every branch with git (episodes, voices, art, uploads) and the public
// GitHub Actions API (runs, jobs, steps). No secrets are written to the output.
//
// Usage: node scripts/collect-status.mjs [out-file]   (default _site/status.json)
// Needs a checkout with all branches fetched (actions/checkout fetch-depth: 0).
// GITHUB_TOKEN is optional (raises the API rate limit); without it, falls back to `gh api`.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const REPO = process.env.GITHUB_REPOSITORY || 'dev-raymund/toon-shorts';
const OUT = process.argv[2] || '_site/status.json';
const NOW = new Date();

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

async function api(path) {
  const token = process.env.GITHUB_TOKEN;
  if (token) {
    const res = await fetch(`https://api.github.com/${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    return res.json();
  }
  return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
}

// ---------- time helpers ----------

// Gemini free-tier quotas reset at midnight Pacific time.
function pacificMidnight(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  for (const offset of [8, 7]) {
    const t = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, offset));
    const h = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', hourCycle: 'h23' }).format(t);
    if (+h === 0) return t;
  }
  return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, 8));
}

// Kaggle's weekly GPU allowance is tracked here as Saturday 00:00 UTC to Saturday (estimate).
function lastSaturdayUTC(now) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const back = (d.getUTCDay() + 1) % 7; // days since Saturday
  d.setUTCDate(d.getUTCDate() - back);
  return d;
}

// ---------- branches & episodes ----------

function listBranches() {
  return git('for-each-ref', 'refs/remotes/origin', '--format=%(refname:short)|%(committerdate:iso-strict)')
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const [ref, date] = l.split('|');
      return { ref, name: ref.replace(/^origin\//, ''), date };
    })
    .filter((b) => b.name !== 'HEAD' && b.ref !== 'origin');
}

function readJson(ref, path) {
  try {
    return JSON.parse(git('show', `${ref}:${path}`));
  } catch {
    return null;
  }
}

function episodeFromBranch(branch, files, path) {
  const ep = readJson(branch.ref, path);
  if (!ep || !Array.isArray(ep.scenes)) return null;
  const channel = path.includes('/sukarap/') ? 'sukarap' : 'toaster';
  const beats = ep.scenes.flatMap((s) => s.beats || []);
  const voiced = beats.filter((b) => b.audio && files.has(`public/${b.audio}`)).length;
  const anime = beats.some((b) => b.panel);
  const id = ep.id || path.split('/').pop().replace('.json', '');

  let art = { kind: 'code', done: 1, total: 1 }; // puppets/backgrounds are drawn in code
  let animation = { kind: 'none', done: 0, total: 0 };
  if (anime) {
    const panels = [...new Set(beats.map((b) => b.panel).filter(Boolean))];
    art = {
      kind: 'ai',
      total: panels.length,
      done: panels.filter((p) => files.has(`public/art/sukarap/${id}/${p}.png`)).length,
    };
    const clips = [...files].filter((f) => f.startsWith(`public/video/sukarap/${id}/`));
    animation = { kind: 'ai', total: panels.length, done: Math.min(clips.length, panels.length) };
  }

  let changed = branch.date;
  try {
    changed = git('log', '-1', '--format=%cI', branch.ref, '--', path) || branch.date;
  } catch {}

  return {
    id,
    channel,
    title: ep.title || id,
    logline: ep.logline || '',
    branch: branch.name,
    file: path,
    changed,
    lines: beats.length,
    voices: { done: voiced, total: beats.length },
    art,
    animation,
  };
}

const progressScore = (e) =>
  e.voices.done + (e.art.kind === 'ai' ? e.art.done : 0) + e.animation.done;

function stageOf(e, upload) {
  if (upload) return Date.parse(upload.publishAt) <= NOW.getTime() ? 'posted' : 'scheduled';
  if (e.lines === 0) return 'script';
  if (e.voices.done < e.voices.total) return 'voices';
  if (e.art.done < e.art.total) return 'art';
  if (e.animation.kind === 'ai' && e.animation.done < e.animation.total) return 'animation';
  return 'review';
}

function collectEpisodes(branches) {
  const best = new Map();
  const uploads = {};
  const geminiFiles = new Set();
  const geminiSince = pacificMidnight(NOW);

  for (const b of branches) {
    const files = new Set(git('ls-tree', '-r', '--name-only', b.ref).split('\n'));
    for (const path of files) {
      if (!/^episodes\/(sukarap\/)?[^/]+\.json$/.test(path)) continue;
      const e = episodeFromBranch(b, files, path);
      if (!e) continue;
      const prev = best.get(e.id);
      if (!prev || progressScore(e) > progressScore(prev) ||
          (progressScore(e) === progressScore(prev) && e.changed > prev.changed)) best.set(e.id, e);
    }
    if (files.has('data/uploads.json')) Object.assign(uploads, readJson(b.ref, 'data/uploads.json') || {});

    // Honest Toaster voices (Gemini TTS) added since the last quota reset.
    const added = git('log', `--since=${geminiSince.toISOString()}`, '--diff-filter=A', '--name-only',
      '--format=', b.ref, '--', 'public/audio');
    for (const f of added.split('\n')) if (/^public\/audio\/ep\d+\//.test(f)) geminiFiles.add(f);
  }

  const episodes = [...best.values()].map((e) => {
    const up = uploads[e.id];
    const stage = stageOf(e, up);
    const out = { ...e, stage };
    if (up) out.upload = { publishAt: up.publishAt, url: `https://youtube.com/shorts/${up.videoId}` };
    // Media only for released episodes (decided 2026-12-04): nothing unreleased is previewed.
    if (stage === 'posted' && up?.videoId) out.thumb = `https://i.ytimg.com/vi/${up.videoId}/hqdefault.jpg`;
    return out;
  });
  episodes.sort((a, b) => (a.channel + a.id).localeCompare(b.channel + b.id));
  return { episodes, gemini: { since: geminiSince.toISOString(), used: geminiFiles.size, limit: 10 } };
}

function recentCommits() {
  const since = new Date(NOW.getTime() - 3 * 864e5).toISOString();
  const seen = new Set();
  const out = [];
  const raw = git('log', '--remotes=origin', `--since=${since}`, '--format=%H|%cI|%an|%s', '-n', '80');
  for (const line of raw.split('\n').filter(Boolean)) {
    const [sha, date, author, ...rest] = line.split('|');
    if (seen.has(sha)) continue;
    seen.add(sha);
    out.push({ sha: sha.slice(0, 7), date, author, message: rest.join('|').slice(0, 140) });
  }
  return out.slice(0, 40);
}

// ---------- Actions ----------

const slimStep = (s) => ({
  name: s.name, status: s.status, conclusion: s.conclusion,
  started: s.started_at, completed: s.completed_at,
});

async function collectRuns() {
  const data = await api(`repos/${REPO}/actions/runs?per_page=60`);
  const runs = data.workflow_runs.map((r) => ({
    id: r.id,
    workflow: r.name,
    title: r.display_title,
    branch: r.head_branch,
    event: r.event,
    status: r.status,
    conclusion: r.conclusion,
    created: r.created_at,
    started: r.run_started_at,
    updated: r.updated_at,
    url: r.html_url,
  }));

  // Step detail for active runs and the latest finished ones.
  const detail = runs.filter((r) => r.status !== 'completed').concat(
    runs.filter((r) => r.status === 'completed').slice(0, 12),
  );
  for (const r of detail) {
    try {
      const j = await api(`repos/${REPO}/actions/runs/${r.id}/jobs?per_page=50`);
      r.jobs = j.jobs.map((job) => ({
        name: job.name, status: job.status, conclusion: job.conclusion,
        started: job.started_at, completed: job.completed_at, url: job.html_url,
        steps: (job.steps || []).map(slimStep),
      }));
    } catch (e) {
      console.warn(`jobs for ${r.id}: ${e.message}`);
    }
  }
  return runs;
}

// Kaggle GPU time used this week, estimated from the "Wait for Kaggle" step of each run.
async function kaggleUsage(runs) {
  const since = lastSaturdayUTC(NOW);
  let ms = 0;
  let counted = 0;
  for (const r of runs.filter((x) => /kaggle/i.test(x.workflow) && Date.parse(x.created) >= since.getTime())) {
    let jobs = r.jobs;
    if (!jobs) {
      try {
        jobs = (await api(`repos/${REPO}/actions/runs/${r.id}/jobs?per_page=50`)).jobs.map((job) => ({
          steps: (job.steps || []).map(slimStep),
        }));
      } catch {
        continue;
      }
    }
    for (const job of jobs) {
      for (const s of job.steps || []) {
        if (!/wait for kaggle/i.test(s.name) || !s.started) continue;
        const end = s.completed ? Date.parse(s.completed) : NOW.getTime();
        ms += Math.max(0, end - Date.parse(s.started));
        counted++;
      }
    }
  }
  return { since: since.toISOString(), hours: +(ms / 36e5).toFixed(2), limit: 30, runs: counted };
}

// ---------- main ----------

const branches = listBranches();
const { episodes, gemini } = collectEpisodes(branches);
let runs = [];
let kaggle = { hours: null, limit: 30 };
try {
  runs = await collectRuns();
  kaggle = await kaggleUsage(runs);
} catch (e) {
  console.warn(`Actions API unavailable: ${e.message}`);
}

const status = {
  generated: NOW.toISOString(),
  repo: REPO,
  branches: branches.map((b) => ({ name: b.name, updated: b.date })),
  episodes,
  quotas: { gemini, kaggle },
  runs,
  commits: recentCommits(),
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(status, null, 1));
console.log(`Wrote ${OUT}: ${episodes.length} episodes, ${runs.length} runs, gemini ${gemini.used}/10, kaggle ${kaggle.hours}h`);
