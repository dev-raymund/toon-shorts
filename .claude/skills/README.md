# Agent skills in this repo

`remotion-markup`, `remotion-captions` and `remotion-render` are copied from
https://github.com/remotion-dev/skills at commit `10b5cd071dbddba63e0cf14f651a0dea529eae53`
(skills version 4.0.548, matching the `remotion` version in package.json).

They were reviewed before copying: they are Markdown guidance only, and every command
they mention is the official `npx remotion ...` CLI. Not copied: helper agents/assets
folders and the Maps technique folder (it needs paid map API keys).
Changed: `remotion-markup/sfx.md` is replaced with our house rule, because the upstream
list points at copyrighted meme sounds.

To update: re-clone that repo, diff against these folders, review, then copy.
Do not run `npx skills add` or `npx remotion skills add` here without review.
