# Ask Gizmo: viewer-question episodes

Viewers ask Gizmo a question in the comments. Gizmo can't lie, so he has to answer,
and the episode is what happens next. Every comment is a new premise, which keeps
episodes original, and it gives viewers a reason to comment.

## How it works
1. `npm run ask-gizmo` (or **Actions → Ask Gizmo**) reads public comments on all
   Honest Toaster videos, keeps the ones that are questions or mention Gizmo, drops
   links, spam and touchy topics, and ranks them by likes, replies and recency.
2. The top question goes to the Gemini writer with the "Ask Gizmo" rules. If the
   writer finds it unsuitable (real people, brands, politics, health/money/legal
   advice, anything mean or upsetting) it skips it and tries the next one, up to 3.
3. The draft is saved to `episodes/<id>.json` with an `ask` block, and the comment is
   recorded in `data/questions.json` so it is never used twice.
4. Review the script as usual, then **Render episode** and **Upload episode**.
   The video opens on a comment bubble with the viewer's name and question, and the
   description credits them and invites more questions.

Before rendering, check you're happy to show the commenter's display name on screen.
To hide it, change `ask.asker` in the episode JSON to something like `a viewer`.

`npm run ask-gizmo -- --dry-run` only lists the ranked questions.

## One-time setup: let the workflow read comments (free)
Pick one:
- **API key (simplest):** in the same Google Cloud project as the upload sign-in
  (YouTube Data API already enabled), **APIs & Services → Credentials → Create
  credentials → API key**. Restrict it to *YouTube Data API v3*. Save it as the
  repository secret `YT_API_KEY`.
- **Sign-in:** the upload sign-in now asks for the `youtube.force-ssl` scope too.
  If your refresh token was made before this change, rerun `npm run youtube-auth`
  and replace `YT_REFRESH_TOKEN`.

## Pinning the invite comment
YouTube's API can't pin comments. After each upload, post "Ask Gizmo anything. He
can't lie." on the Short in the YouTube app and tap **Pin** (a few seconds).
