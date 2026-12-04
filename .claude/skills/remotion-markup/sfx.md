---
name: sfx
description: Including sound effects (toon-shorts house rule)
metadata:
  tags: sfx, sound, effect, audio
---

**toon-shorts rule:** do not use remote or downloaded sound effects. Remotion's
upstream list includes meme clips (TV shows, games, viral videos) that are
copyrighted and can trigger YouTube Content ID claims on a monetized channel.

Use only the original effects this repo generates itself:

- Run `npx tsx scripts/make-sounds.ts` to (re)create `public/sfx/*.wav` and
  `public/music/*.wav`. They are synthesized from math in code, so they are 100% original.
- Reference them with `staticFile('sfx/<name>.wav')` and `<Audio>` from `remotion`.
- See `src/sfx.ts` for the list of effects and how beats choose them.
