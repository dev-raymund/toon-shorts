// Toon Shorts Control Room.
// Two data sources:
//   1. status.json: snapshot built by scripts/collect-status.mjs (episodes, quotas, commits, runs).
//   2. The public GitHub Actions API, polled live with ETags (a 304 reply doesn't use the rate limit).
'use strict';

const REPO_FALLBACK = 'dev-raymund/toon-shorts';
const LIVE_MS = 30_000;      // Actions API poll
const SNAPSHOT_MS = 120_000; // status.json poll

// ---------- agents ----------

const AGENTS = [
  { id: 'writer', name: 'Writer', role: 'Writes the episode scripts', manual: 'Not automated yet. Scripts are written with Claude in chat.' },
  { id: 'voice', name: 'Voice', role: 'Gemini voices for Honest Toaster, edge-tts for Sukarap' },
  { id: 'artist', name: 'Artist', role: 'Draws anime art with an open model' },
  { id: 'animator', name: 'Animator', role: 'Turns drawings into motion on a free Kaggle GPU' },
  { id: 'editor', name: 'Editor', role: 'Renders the final short with Remotion' },
  { id: 'publisher', name: 'Publisher', role: 'Uploads and schedules on YouTube' },
  { id: 'reporter', name: 'Reporter', role: 'Refreshes this dashboard' },
];

// Which agent owns a workflow when no step tells us more.
const WORKFLOW_AGENT = [
  [/upload/i, 'publisher'],
  [/kaggle/i, 'animator'],
  [/anime art|\bart\b/i, 'artist'],
  [/voice/i, 'voice'],
  [/dashboard|control room/i, 'reporter'],
  [/render|episode/i, 'editor'],
];
// Step (or job) names that say which agent is working right now.
const STEP_AGENT = [
  [/voice/i, 'voice'],
  [/kaggle/i, 'animator'],
  [/^draw|art\b/i, 'artist'],
  [/upload and schedule|record the upload|youtube/i, 'publisher'],
  [/render/i, 'editor'],
  [/collect|deploy/i, 'reporter'],
];

const pick = (rules, text) => (rules.find(([re]) => re.test(text || '')) || [])[1];
const workflowAgent = (wf) => pick(WORKFLOW_AGENT, wf) || 'editor';

// ---------- small helpers ----------

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = (iso) => (iso ? Date.parse(iso) : NaN);

function ago(iso) {
  const s = Math.round((Date.now() - t(iso)) / 1000);
  if (!isFinite(s)) return '';
  if (s < 60) return `${Math.max(s, 0)}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}
function dur(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return '<1 min';
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
const clock = (iso) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const timeOnly = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// "Run pip install torch==2.5.1 ..." -> "pip install torch==2.5.1 ..."
function prettyStep(name) {
  return String(name || '').replace(/^Run /, '').replace(/^Post Run /, 'cleanup ').slice(0, 90);
}

// ---------- state ----------

const state = {
  repo: REPO_FALLBACK,
  snapshot: null,
  liveRuns: null,     // runs from the live API (same shape as snapshot.runs)
  liveAt: null,
  liveError: null,
  etags: new Map(),
  cache: new Map(),
  chan: 'all',
};
try { state.chan = localStorage.getItem('chan') || 'all'; } catch {}

// ---------- data loading ----------

async function loadSnapshot() {
  try {
    const res = await fetch(`status.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.snapshot = await res.json();
    state.repo = state.snapshot.repo || REPO_FALLBACK;
  } catch (e) {
    console.warn('status.json', e);
  }
  render();
}

async function gh(path) {
  const url = `https://api.github.com/${path}`;
  const headers = { Accept: 'application/vnd.github+json' };
  if (state.etags.has(url)) headers['If-None-Match'] = state.etags.get(url);
  const res = await fetch(url, { headers });
  if (res.status === 304) return state.cache.get(url);
  if (!res.ok) {
    const reset = res.headers.get('x-ratelimit-reset');
    const err = new Error(res.status === 403 || res.status === 429 ? 'rate' : `HTTP ${res.status}`);
    err.reset = reset ? +reset * 1000 : Date.now() + 5 * 60_000;
    throw err;
  }
  const body = await res.json();
  const etag = res.headers.get('etag');
  if (etag) { state.etags.set(url, etag); state.cache.set(url, body); }
  return body;
}

let pausedUntil = 0;
async function loadLive() {
  if (Date.now() < pausedUntil || document.hidden) return;
  try {
    const data = await gh(`repos/${state.repo}/actions/runs?per_page=30`);
    const runs = data.workflow_runs.map((r) => ({
      id: r.id, workflow: r.name, title: r.display_title, branch: r.head_branch, event: r.event,
      status: r.status, conclusion: r.conclusion, created: r.created_at, started: r.run_started_at,
      updated: r.updated_at, url: r.html_url,
    }));
    for (const r of runs.filter((x) => x.status !== 'completed')) {
      const j = await gh(`repos/${state.repo}/actions/runs/${r.id}/jobs?per_page=50`);
      r.jobs = j.jobs.map((job) => ({
        name: job.name, status: job.status, conclusion: job.conclusion, started: job.started_at,
        completed: job.completed_at, url: job.html_url,
        steps: (job.steps || []).map((s) => ({ name: s.name, status: s.status, conclusion: s.conclusion, started: s.started_at, completed: s.completed_at })),
      }));
    }
    state.liveRuns = runs;
    state.liveAt = new Date().toISOString();
    state.liveError = null;
  } catch (e) {
    state.liveError = e.message;
    if (e.message === 'rate') pausedUntil = e.reset;
  }
  render();
}

// Live runs win; snapshot fills in older runs and failed-step details.
function allRuns() {
  const snap = state.snapshot?.runs || [];
  const byId = new Map(snap.map((r) => [r.id, r]));
  for (const r of state.liveRuns || []) {
    const old = byId.get(r.id);
    byId.set(r.id, { ...old, ...r, jobs: r.jobs || (r.status === 'completed' ? old?.jobs : undefined) });
  }
  return [...byId.values()].sort((a, b) => t(b.created) - t(a.created));
}

// ---------- derived views ----------

function activeStep(job) {
  return (job.steps || []).find((s) => s.status === 'in_progress')
    || (job.steps || []).filter((s) => s.status === 'queued' || s.status === 'pending')[0];
}

// What each running job is doing, attributed to an agent.
function activities(runs) {
  const out = [];
  for (const r of runs.filter((x) => x.status !== 'completed')) {
    const jobs = (r.jobs || []).filter((j) => j.status !== 'completed');
    if (!jobs.length) {
      out.push({ run: r, agent: workflowAgent(r.workflow), status: r.status === 'in_progress' ? 'running' : 'queued', text: r.workflow, since: r.started || r.created });
      continue;
    }
    for (const j of jobs) {
      const step = activeStep(j);
      const agent = pick(STEP_AGENT, step?.name) || pick(STEP_AGENT, j.name) || workflowAgent(r.workflow);
      const running = j.status === 'in_progress';
      out.push({
        run: r, job: j, step, agent,
        status: running ? 'running' : 'queued',
        text: running ? `${j.name}: ${prettyStep(step?.name) || 'starting'}` : `${j.name}: waiting for a free runner`,
        since: (running ? step?.started || j.started : j.started) || r.created,
      });
    }
  }
  return out;
}

function failedAgent(run) {
  for (const j of run.jobs || []) {
    if (j.conclusion !== 'failure') continue;
    const s = (j.steps || []).find((x) => x.conclusion === 'failure');
    return { agent: pick(STEP_AGENT, s?.name) || pick(STEP_AGENT, j.name) || workflowAgent(run.workflow), where: `${j.name}${s ? ` › ${prettyStep(s.name)}` : ''}` };
  }
  return { agent: workflowAgent(run.workflow), where: run.workflow };
}

function isStuck(a) {
  const age = Date.now() - t(a.run.created);
  return age > 6.5 * 3600_000; // longer than any job timeout we use
}

// ---------- rendering ----------

function renderLive() {
  const el = $('live');
  const txt = $('live-text');
  el.classList.remove('on', 'stale');
  if (state.liveAt && !state.liveError) {
    el.classList.add('on');
    txt.textContent = `Live · checked ${ago(state.liveAt)}`;
  } else if (state.liveError === 'rate') {
    el.classList.add('stale');
    txt.textContent = `GitHub limit reached, live view resumes ${timeOnly(new Date(pausedUntil).toISOString())}`;
  } else if (state.snapshot) {
    el.classList.add('stale');
    txt.textContent = `Snapshot from ${ago(state.snapshot.generated)}`;
  } else {
    txt.textContent = 'Connecting…';
  }
}

function renderAgents(runs, acts) {
  const finished = runs.filter((r) => r.status === 'completed');
  $('agents').innerHTML = AGENTS.map((ag) => {
    const mine = acts.filter((a) => a.agent === ag.id);
    const running = mine.filter((a) => a.status === 'running');
    const queued = mine.filter((a) => a.status === 'queued');
    const last = finished.find((r) => (r.conclusion === 'failure' ? failedAgent(r).agent : workflowAgent(r.workflow)) === ag.id
      || (r.jobs || []).some((j) => (j.steps || []).some((s) => pick(STEP_AGENT, s.name) === ag.id)));
    const recentFail = last && last.conclusion === 'failure' && Date.now() - t(last.updated) < 24 * 3600_000;

    let st = 'idle', label = 'Idle', now = '';
    if (running.length) {
      st = 'running';
      label = running.length > 1 ? `Running ×${running.length}` : 'Running';
      const a = running[0];
      now = `${esc(a.text)} <span class="agent-role">· ${dur(Date.now() - t(a.since))}</span>`;
      if (running.length > 1) now += `<div class="agent-role">+${running.length - 1} more in parallel</div>`;
    } else if (queued.length) {
      st = 'queued'; label = `Queued ×${queued.length}`; now = esc(queued[0].text);
    } else if (ag.manual) {
      st = 'manual'; label = 'Manual'; now = `<span class="agent-role">${esc(ag.manual)}</span>`;
    } else if (recentFail) {
      st = 'failed'; label = 'Failed'; now = `Stopped at ${esc(failedAgent(last).where)}`;
    }
    const lastLine = last
      ? `Last: <a href="${esc(last.url)}">${esc(last.workflow)}</a> ${last.conclusion === 'success' ? 'finished' : esc(last.conclusion || '')} ${ago(last.updated)}`
      : (ag.manual ? '' : 'No runs yet');

    return `<article class="agent" data-state="${st}">
      <div class="agent-head"><span class="agent-name">${ag.name}</span><span class="pill ${st}">${label}</span></div>
      <div class="agent-role">${esc(ag.role)}</div>
      <div class="agent-now">${now}</div>
      <div class="agent-last">${lastLine}</div>
    </article>`;
  }).join('');
}

function renderNow(acts) {
  if (!acts.length) {
    $('now').innerHTML = '<p class="empty">Nothing is running right now.</p>';
    return;
  }
  const byRun = new Map();
  for (const a of acts) (byRun.get(a.run.id) || byRun.set(a.run.id, []).get(a.run.id)).push(a);
  $('now').innerHTML = [...byRun.values()].map((list) => {
    const r = list[0].run;
    const stuck = isStuck(list[0]);
    const runState = stuck ? '<span class="pill stuck">Looks stuck</span>'
      : r.status === 'in_progress' ? '<span class="pill running">Running</span>' : `<span class="pill queued">${esc(r.status)}</span>`;
    const jobs = list.map((a) => `<li><span class="pill ${a.status}">${AGENTS.find((x) => x.id === a.agent)?.name || a.agent}</span>
        <span>${a.job ? `<a href="${esc(a.job.url)}">${esc(a.job.name)}</a>` : esc(r.workflow)}</span>
        <span class="step">${a.step ? esc(prettyStep(a.step.name)) : a.status === 'queued' ? 'waiting for a free runner' : ''} · ${dur(Date.now() - t(a.since))}</span></li>`).join('');
    return `<div class="run">
      <div class="run-head">${runState}<a class="run-title" href="${esc(r.url)}">${esc(r.workflow)}</a>
        <span class="run-meta">${esc(r.title)} · ${esc(r.branch)} · started ${ago(r.started || r.created)}</span></div>
      <ul class="jobs">${jobs}</ul>
    </div>`;
  }).join('');
}

function nextPacificMidnight(sinceIso) { return new Date(t(sinceIso) + 864e5).toISOString(); }

function renderQuotas() {
  const q = state.snapshot?.quotas;
  if (!q) { $('quotas').innerHTML = '<p class="empty">Waiting for the first snapshot…</p>'; return; }
  const meter = (label, used, limit, unit, note) => {
    const pct = used == null ? 0 : Math.min(100, (used / limit) * 100);
    const cls = pct >= 100 ? 'full' : pct >= 70 ? 'high' : '';
    return `<div class="quota">
      <div class="quota-top"><span>${label}</span><b>${used == null ? '?' : used} / ${limit} ${unit}</b></div>
      <div class="bar ${cls}" role="img" aria-label="${label}: ${used} of ${limit}"><span style="width:${pct}%"></span></div>
      <div class="quota-note">${note}</div>
    </div>`;
  };
  const g = q.gemini, k = q.kaggle;
  $('quotas').innerHTML =
    meter('Gemini voices today', g.used, g.limit, 'lines',
      `Honest Toaster lines voiced since the last reset (failed tries also count, so this is a minimum). Resets ${clock(nextPacificMidnight(g.since))}.`) +
    meter('Kaggle GPU this week', k.hours, k.limit, 'h',
      k.since ? `Estimated from ${k.runs} Kaggle run${k.runs === 1 ? '' : 's'} since ${clock(k.since)}. Kaggle's own page has the exact figure.` : 'No data yet.');
}

const STAGES = [
  ['script', 'Script'], ['voices', 'Voices'], ['art', 'Art'], ['animation', 'Animation'],
  ['review', 'Render & review'], ['scheduled', 'Scheduled'], ['posted', 'Posted'],
];
const CHANNELS = { toaster: 'Honest Toaster', sukarap: 'Sukarap Squad' };

function renderEpisodes() {
  for (const b of document.querySelectorAll('#chan-tabs button')) b.setAttribute('aria-selected', String(b.dataset.chan === state.chan));
  const eps = (state.snapshot?.episodes || []).filter((e) => state.chan === 'all' || e.channel === state.chan);
  if (!eps.length) { $('episodes').innerHTML = '<p class="empty panel">No episodes found yet.</p>'; return; }
  $('episodes').innerHTML = eps.map((e) => {
    const cur = STAGES.findIndex(([k]) => k === e.stage);
    const stages = STAGES.map(([k, label], i) => {
      const skip = k === 'animation' && e.animation.kind === 'none';
      const cls = skip ? 'skip' : i < cur ? 'done' : i === cur ? (k === 'posted' ? 'done' : 'current') : '';
      return `<span class="stage ${cls}">${label}</span>`;
    }).join('');
    const detail = [
      `voices ${e.voices.done}/${e.voices.total}`,
      e.art.kind === 'ai' ? `art ${e.art.done}/${e.art.total}` : 'art drawn in code',
      e.animation.kind === 'ai' ? `animated clips ${e.animation.done}/${e.animation.total}` : null,
      `branch ${e.branch}`,
      `updated ${ago(e.changed)}`,
    ].filter(Boolean).join(' · ');
    const pill = e.stage === 'posted' ? '<span class="pill posted">Posted</span>'
      : e.stage === 'scheduled' ? `<span class="pill scheduled">Goes live ${clock(e.upload.publishAt)}</span>`
      : `<span class="pill">${STAGES[cur]?.[1] || e.stage}</span>`;
    // Media only for posted episodes (unreleased ones stay text-only).
    const media = e.stage === 'posted' && e.thumb
      ? `<div class="ep-media"><a href="${esc(e.upload.url)}"><img src="${esc(e.thumb)}" alt="${esc(e.title)} thumbnail" loading="lazy"></a><a href="${esc(e.upload.url)}">Watch on YouTube</a></div>`
      : e.stage === 'scheduled' ? `<div class="ep-detail">Uploaded and scheduled. The preview appears here once it is public.</div>` : '';
    return `<article class="ep">
      <div><span class="ep-id">${esc(e.id)}</span><span class="ep-title">${esc(e.title)}</span> <span class="ep-chan">· ${CHANNELS[e.channel] || e.channel}</span></div>
      <div>${pill}</div>
      <div class="ep-log">${esc(e.logline)}</div>
      <div class="stages">${stages}</div>
      <div class="ep-detail">${esc(detail)}</div>
      ${media}
    </article>`;
  }).join('');
}

function renderFeed(runs) {
  const items = [];
  for (const r of runs.slice(0, 40)) {
    const agent = AGENTS.find((a) => a.id === (r.conclusion === 'failure' ? failedAgent(r).agent : workflowAgent(r.workflow)))?.name;
    const what = r.status !== 'completed' ? (r.status === 'in_progress' ? 'started' : r.status)
      : r.conclusion === 'success' ? 'finished' : r.conclusion;
    const pillCls = r.status !== 'completed' ? (r.status === 'in_progress' ? 'running' : 'queued') : r.conclusion;
    items.push({ at: r.status === 'completed' ? r.updated : r.started || r.created,
      html: `<span class="pill ${esc(pillCls)}">${esc(what)}</span> <b>${esc(agent)}</b> · <a href="${esc(r.url)}">${esc(r.workflow)}</a> <span class="who">${esc(r.title)}</span>` });
  }
  for (const c of state.snapshot?.commits || []) {
    items.push({ at: c.date, html: `<span class="pill">commit</span> ${esc(c.message)} <span class="who">· ${esc(c.author)}</span>` });
  }
  items.sort((a, b) => t(b.at) - t(a.at));
  $('feed').innerHTML = items.slice(0, 60).map((i) => `<li><time datetime="${esc(i.at)}" title="${esc(clock(i.at))}">${esc(ago(i.at))}</time><div>${i.html}</div></li>`).join('')
    || '<li><span></span><p class="empty">No activity yet.</p></li>';
}

function render() {
  const runs = allRuns();
  const acts = activities(runs);
  renderLive();
  renderAgents(runs, acts);
  renderNow(acts);
  renderQuotas();
  renderEpisodes();
  renderFeed(runs);
  $('foot-snap').textContent = state.snapshot ? `Episode and quota snapshot from ${clock(state.snapshot.generated)}` : '';
  $('foot-actions').href = `https://github.com/${state.repo}/actions`;
}

// ---------- start ----------

$('chan-tabs').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-chan]');
  if (!b) return;
  state.chan = b.dataset.chan;
  try { localStorage.setItem('chan', state.chan); } catch {}
  renderEpisodes();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadLive(); });

loadSnapshot().then(loadLive);
setInterval(loadLive, LIVE_MS);
setInterval(loadSnapshot, SNAPSHOT_MS);
setInterval(renderLive, 5000);
