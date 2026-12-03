/**
 * Render a Sukarap Squad episode to out/<id>.mp4.
 *   npx tsx scripts/sukarap-render.ts episodes/sukarap/sk001.json
 */
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {episodeSchema} from '../src/sukarap/schema';

const file = process.argv[2];
if (!file) throw new Error('Usage: npx tsx scripts/sukarap-render.ts episodes/sukarap/sk001.json');
const episode = episodeSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
mkdirSync('out', {recursive: true});
const propsFile = `out/${episode.id}.props.json`;
writeFileSync(propsFile, JSON.stringify({episode}));
execFileSync('npx', ['remotion', 'render', 'src/index.ts', 'Sukarap', `out/${episode.id}.mp4`, `--props=${propsFile}`, '--codec=h264', '--crf=20'], {stdio: 'inherit'});
console.log(`Rendered out/${episode.id}.mp4`);
