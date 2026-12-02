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

# 6. Upload as private with a scheduled publish time (see docs/youtube-setup.md)
npm run upload -- episodes/epXXX.json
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

## Rules this pipeline follows

- Every episode is a new premise with a setup, twist and punchline. The writer warns
  when a draft is too close to an earlier one (YouTube does not monetize repetitive content).
- A person approves the script and the final video before anything is uploaded.
- Audience is general (13+); uploads are marked not made for kids.
- Original characters only, and only music you have the rights to (YouTube Audio Library is free).

On GitHub: **Render episode** (voices + video to review), then **Upload episode**
once you're happy with it. One-time channel connection: [docs/youtube-setup.md](docs/youtube-setup.md).
Every upload is logged in `data/uploads.json`, and an episode is never uploaded twice.

## Not built yet

A review dashboard and the stats loop.
