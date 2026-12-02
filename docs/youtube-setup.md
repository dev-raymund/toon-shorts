# Connect the channel to the upload workflow (one time, about 15 minutes, free)

You do this once. After it, the "Upload episode" workflow can schedule Shorts on
Honest Toaster without anyone signing in.

## 1. Create a Google Cloud project and turn on the YouTube API
1. Go to https://console.cloud.google.com/ and sign in with the Google account that owns the channel.
2. Top bar → project picker → **New project**. Name it `toon-shorts`. Create.
3. Go to **APIs & Services → Library**, search **YouTube Data API v3**, click **Enable**.

## 2. Set up the consent screen
1. **APIs & Services → OAuth consent screen** (may be called **Google Auth Platform**). Click **Get started**.
2. App name `toon-shorts`, support email = your email. Audience: **External**. Finish.
3. Under **Audience**, click **Publish app** (moves it to "In production").
   Leaving it in "Testing" makes the sign-in expire every 7 days, which breaks uploads.
   You will see an "unverified app" warning when you sign in; that's expected for a
   private tool only you use. Click **Advanced → Go to toon-shorts**.

## 3. Create the sign-in client
1. **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Application type: **Desktop app**. Name `toon-shorts`. Create.
3. Copy the **Client ID** and **Client secret**.

## 4. Get the refresh token (on your computer)
```bash
git clone https://github.com/dev-raymund/toon-shorts && cd toon-shorts && npm install
YT_CLIENT_ID=... YT_CLIENT_SECRET=... npm run youtube-auth
```
Open the printed link, pick the **Honest Toaster** channel, approve. The terminal prints a refresh token.

## 5. Save three GitHub secrets
Repository → **Settings → Secrets and variables → Actions → New repository secret**:
- `YT_CLIENT_ID`
- `YT_CLIENT_SECRET`
- `YT_REFRESH_TOKEN`

Never paste these into chat or commit them.

## Daily routine after setup
1. `npm run write` (or ask Claude) drafts the next episode; read and edit the JSON, push it.
2. **Actions → Render episode** with voices on. Download the MP4 and watch it.
3. Happy with it? **Actions → Upload episode**. It is scheduled for the next free 22:00 UTC slot
   (6 AM Manila, 5 PM US Eastern) unless you give a time.

Limits: the API allows 100 uploads a day per project; Gemini's free voices allow about one short a day.
