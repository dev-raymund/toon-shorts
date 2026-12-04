/**
 * One-time helper: connect your YouTube channel and print a refresh token.
 *   YT_CLIENT_ID=... YT_CLIENT_SECRET=... npm run youtube-auth
 *
 * Opens a sign-in link; approve with the Google account that owns the channel.
 * Save the printed refresh token as the GitHub secret YT_REFRESH_TOKEN.
 * Needs an OAuth client of type "Desktop app" (see docs/youtube-setup.md).
 */
import {createServer} from 'node:http';

const clientId = process.env.YT_CLIENT_ID;
const clientSecret = process.env.YT_CLIENT_SECRET;
if (!clientId || !clientSecret) throw new Error('Set YT_CLIENT_ID and YT_CLIENT_SECRET first.');

const PORT = 53682;
const redirectUri = `http://127.0.0.1:${PORT}`;
const scopes = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly', // for the stats loop later
  'https://www.googleapis.com/auth/youtube.force-ssl', // read viewer comments for Ask Gizmo
];
const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
url.search = new URLSearchParams({
  client_id: clientId,
  redirect_uri: redirectUri,
  response_type: 'code',
  scope: scopes.join(' '),
  access_type: 'offline',
  prompt: 'consent',
}).toString();

console.log(`\nOpen this link in your browser and approve access:\n\n${url}\n`);

const server = createServer(async (req, res) => {
  const code = new URL(req.url ?? '/', redirectUri).searchParams.get('code');
  if (!code) {
    res.end('No code in the request.');
    return;
  }
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code'}),
  });
  const data = (await tokenRes.json()) as {refresh_token?: string; error?: string; error_description?: string};
  if (!data.refresh_token) {
    res.end(`Failed: ${data.error ?? 'no refresh token'}. See the terminal.`);
    console.error(data);
  } else {
    res.end('Done. You can close this tab and go back to the terminal.');
    console.log('\nRefresh token (save it as the GitHub secret YT_REFRESH_TOKEN, never commit it):\n');
    console.log(data.refresh_token);
  }
  server.close();
});
server.listen(PORT, '127.0.0.1');
