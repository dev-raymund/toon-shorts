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

# 3. Voices: Gemini TTS when GEMINI_API_KEY is set (about 3 lines a minute on the
#    free tier), otherwise open-source Kokoro (downloads a ~90 MB model on first run)
npm run voice -- episodes/epXXX.json

# 4. Render to out/epXXX.mp4
npm run render -- episodes/epXXX.json

# 5. REVIEW GATE: watch the MP4 before uploading.
```

No powerful computer? Add your key as a repository secret named `GEMINI_API_KEY`
(Settings → Secrets and variables → Actions), push the episode file and run
**Actions → Render episode**; the MP4 is attached to the run as a download.

Never commit API keys. Put them in a local `.env`-style shell export or a GitHub secret.

## Layout

| Path | What it is |
| --- | --- |
| `docs/characters.md` | Character bible, sent to the script writer |
| `episodes/` | One JSON file per episode |
| `src/characters/` | Pip and Gizmo as SVG puppets (emotions, talking, blinking) |
| `src/components/` | Backgrounds and captions |
| `src/Episode.tsx` | Turns an episode into a video: staging, camera, title and end card |
| `scripts/` | write (LLM), voice (Kokoro), render, similarity check |

## Sound

Sound effects and the background music are generated from math by
`scripts/make-sounds.ts` (no samples, no downloads), so they are 100% original:
free, with no license terms and nothing for Content ID to match. The renderer adds
them automatically: a boing on jumps, a rattle on shakes, a sting on shocked faces,
a toaster ding when Gizmo is happy, a whoosh between scenes, and the theme under
everything (it dips while characters talk). A beat can override its effects with
`"sfx": ["ding"]`, or `"sfx": []` for none. Render with `--music none` to drop the music.

## Rules this pipeline follows

- Every episode is a new premise with a setup, twist and punchline. The writer warns
  when a draft is too close to an earlier one (YouTube does not monetize repetitive content).
- A person approves the script and the final video before anything is uploaded.
- Audience is general (13+); uploads are marked not made for kids.
- Original characters only, and only music you have the rights to (YouTube Audio Library is free).

## Not built yet

Upload and scheduling through the YouTube Data API, a review dashboard, and the stats loop.

## Control room dashboard

A live page shows what every agent (Writer, Voice, Artist, Animator, Editor, Publisher) is doing, what's queued or failed, each episode's stage, and the free Gemini and Kaggle quotas.

- Page: `dashboard/` · data: `scripts/collect-status.mjs` · publisher: `.github/workflows/dashboard.yml`
- It refreshes on its own every 10 minutes and whenever another workflow starts or finishes. The open page also checks GitHub Actions live every 30 seconds.
- One-time setup: **Settings → Pages → Source: GitHub Actions**. After that, it lives at https://dev-raymund.github.io/toon-shorts/
- Unreleased episodes show text only. Images and videos appear only after an episode is posted.
- When you add a workflow, add its name to `workflow_run.workflows` in `dashboard.yml`. Give steps clear names (Voices, Render, Draw, Upload and schedule) so they map to the right agent.
