# toon-shorts

An automated pipeline for **Pip & Gizmo**, an original cartoon for YouTube Shorts.
It runs on free tools only: Remotion for animation, a free LLM tier for scripts,
open-source Kokoro for voices, and GitHub Actions or your own computer for rendering.

Characters are drawn as SVG React components, so they look the same in every episode
and cost nothing to animate. An episode is a JSON file of beats (who speaks, the line,
the emotion, an action); the renderer turns it into a 1080x1920 vertical video with
lip flaps, blinks, camera moves and word-by-word captions.

## Steps for one short

```bash
npm install

# 1. Draft a script (free key: https://aistudio.google.com/apikey)
GEMINI_API_KEY=... npm run write -- "Pip builds a robot dog"

# 2. REVIEW GATE: read and edit episodes/epXXX.json. Check it in Remotion Studio:
npm run studio

# 3. Voices: Gemini TTS when GEMINI_API_KEY is set (one free request per episode on the
#    free tier, the whole episode in one take so voices stay the same), otherwise
#    open-source Kokoro (downloads a ~90 MB model on first run)
npm run voice -- episodes/epXXX.json

# 4. Render to out/epXXX.mp4
npm run render -- episodes/epXXX.json

# 5. REVIEW GATE: watch the MP4 before uploading.

# 6. Upload as private with a scheduled publish time (see docs/youtube-setup.md)
npm run upload -- episodes/epXXX.json
```

No powerful computer? Add your key as a repository secret named `GEMINI_API_KEY`
(Settings → Secrets and variables → Actions), push the episode file and run
**Actions → Render episode**; the MP4 is attached to the run as a download. Leave the episode
field empty on a branch to have a new one written first, as a sample the daily job won't post.

Never commit API keys. Put them in a local `.env`-style shell export or a GitHub secret.

## Layout

| Path | What it is |
| --- | --- |
| `docs/characters.md` | Character bible, sent to the script writer |
| `src/story-types.ts` | The 8 kinds of story; the writer takes the one used longest ago |
| `episodes/` | One JSON file per episode |
| `src/characters/` | Pip and Gizmo as SVG puppets (emotions, talking, blinking) |
| `src/components/` | Backgrounds and captions |
| `src/Episode.tsx` | Turns an episode into a video: staging, camera, title and end card |
| `scripts/` | write (LLM), voice (Gemini or Kokoro), render, repeat checks |

## Rules this pipeline follows

- Two episodes in a row never tell the same kind of story. `scripts/story-check.ts` sends a draft
  back to the writer when it repeats the action order of a recent episode, runs long, or reuses a
  worn-out joke (YouTube does not monetize repetitive content).
- A person approves the script and the final video before anything is uploaded.
- Audience is general (13+); uploads are marked not made for kids.
- Original characters only, and only music you have the rights to (YouTube Audio Library is free).

On GitHub: **Render episode** (voices + video to review), then **Upload episode**
once you're happy with it. One-time channel connection: [docs/youtube-setup.md](docs/youtube-setup.md).
Every upload is logged in `data/uploads.json`, and an episode is never uploaded twice.

## Not built yet

The stats loop.

## Control room dashboard

A live page shows what every agent (Writer, Voice, Artist, Animator, Editor, Publisher) is doing, what's queued or failed, each episode's stage, and the free Gemini and Kaggle quotas.

- Page: `dashboard/` · data: `scripts/collect-status.mjs` · publisher: `.github/workflows/dashboard.yml`
- It refreshes on its own every 10 minutes and whenever another workflow starts or finishes. The open page also checks GitHub Actions live every 30 seconds.
- One-time setup: **Settings → Pages → Source: GitHub Actions**. After that, it lives at https://dev-raymund.github.io/toon-shorts/
- Unreleased episodes show text only. Images and videos appear only after an episode is posted.
- When you add a workflow, add its name to `workflow_run.workflows` in `dashboard.yml`. Give steps clear names (Voices, Render, Draw, Upload and schedule) so they map to the right agent.

## Daily automation

`.github/workflows/daily.yml` runs every day at 08:20 UTC (4:20 PM Manila), right after the free Gemini quota resets. It writes the next episode if the newest one is already posted (continuing the story and checking the script automatically), voices it (resuming the next day if the quota runs out), renders it, and uploads it scheduled for 22:00 UTC (6 AM Manila). Upload needs the one-time YouTube setup in `docs/youtube-setup.md`; without it, the video is kept as a run artifact.
