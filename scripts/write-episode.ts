/**
 * Draft a new episode with Google's Gemini API (free tier) and save it for review.
 *   GEMINI_API_KEY=... npm run write -- "optional idea or theme"
 *
 * The draft is written to episodes/<id>.json. Read and edit it before rendering:
 * that edit is the script review gate. For viewer-question episodes, use `npm run ask-gizmo`.
 */
import {writeFileSync} from 'node:fs';
import {draftEpisode} from './lib/writer';

const idea = process.argv.slice(2).join(' ').trim();
const result = await draftEpisode({idea: idea || undefined});
if ('skip' in result) throw new Error(`Writer skipped: ${result.skip}`);
if (result.warning) console.warn(`Warning: ${result.warning}`);
const {episode} = result;
writeFileSync(`episodes/${episode.id}.json`, JSON.stringify(episode, null, 2) + '\n');
console.log(`Draft saved to episodes/${episode.id}.json. Review and edit it, then run the voice and render steps.`);
