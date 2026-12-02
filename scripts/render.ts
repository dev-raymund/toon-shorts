/**
 * Render one episode to out/<id>.mp4.
 *   npm run render -- episodes/ep001.json [--music music/track.mp3]
 */
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {episodeSchema} from '../src/schema';

const [file, ...rest] = process.argv.slice(2);
if (!file) throw new Error('Usage: npm run render -- episodes/ep001.json [--music music/track.mp3]');
const musicIdx = rest.indexOf('--music');
const music = musicIdx >= 0 ? rest[musicIdx + 1] : undefined;

const episode = episodeSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
mkdirSync('out', {recursive: true});
const propsFile = `out/${episode.id}.props.json`;
writeFileSync(propsFile, JSON.stringify({episode, music}));

execFileSync(
  'npx',
  ['remotion', 'render', 'src/index.ts', 'Episode', `out/${episode.id}.mp4`, `--props=${propsFile}`, '--codec=h264', '--crf=20'],
  {stdio: 'inherit'},
);
console.log(`Rendered out/${episode.id}.mp4`);
