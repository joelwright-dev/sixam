# Content engine

A private panel that takes a faceless channel from topic to profit, one workspace per niche.

1. **Topics**: finds ideas from YouTube searches, news feeds and Claude. You approve or reject.
2. **Making**: scores each approved topic, then drafts three options. You choose one and it writes the script.
3. **Check**: every claim, the visuals and the final cut need your tick. The server refuses to upload until they are done.
4. **Upload**: sends the file to YouTube as private, or scheduled.
5. **Results**: ad revenue, affiliate and store income, minus costs and your time, per video.

Nuxt 4, Postgres (Drizzle), Vercel.

## Deploy

1. In Vercel, import this repository. Don't deploy yet.
2. Under **Storage**, create a Neon Postgres database and connect it to the project. This sets `DATABASE_URL`.
3. Add the variables in `.env.example`. Make each secret with `openssl rand -base64 32`.
4. Deploy. The production build applies database migrations first; preview builds skip them.
5. Open the site and sign in. The car mechanicals and engineering workspace is created on first load.

The daily job runs at 20:00 UTC (6 am in Brisbane): it finds topics, finishes missing options and updates results.

## Connect YouTube

In Google Cloud:

1. Enable **YouTube Data API v3** and **YouTube Analytics API**.
2. Create an API key for `NUXT_YOUTUBE_API_KEY`, restricted to the YouTube Data API.
3. Set up the OAuth consent screen, then create a **Web application** OAuth client with this redirect address:
   `https://YOUR-DOMAIN/api/youtube/callback`
4. Move the consent screen from Testing to production. In Testing, Google expires access after about a week.
5. Redeploy with the new variables, then use **Settings > Connect a channel** in each niche.

Before relying on it, upload one short test video. The browser sends the file straight to YouTube, which avoids Vercel's 4.5 MB request limit. If that transfer is ever blocked, upload in YouTube Studio and use **Already uploaded it another way?** to record the video.

## Run locally

```sh
npm install
cp .env.example .env   # leave DATABASE_URL empty to use a local database in .data/
npm run dev
```

`npm test` checks the scoring, link and upload rules. `npm run typecheck` checks types. After editing `server/db/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.

## Not built yet

- Making the video itself (voice, visuals, editing). You upload a finished file.
- Shopify, eBay and Amazon sales import. Links are tracked per video on eBay and your store, but you type the income in.
- Instagram, Facebook and TikTok.
- Learned scoring. Predictions are stored from the first video so it can be added at about 30.
