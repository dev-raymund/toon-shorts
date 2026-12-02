import {Config} from '@remotion/cli/config';
import {existsSync} from 'node:fs';

Config.setVideoImageFormat('jpeg');
Config.setConcurrency(2);

// Use a locally installed Chromium if one is set, so renders work offline / in CI.
const browser = process.env.REMOTION_BROWSER_EXECUTABLE;
if (browser && existsSync(browser)) {
  Config.setBrowserExecutable(browser);
}
