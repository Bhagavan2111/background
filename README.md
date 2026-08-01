# Backdrop Studio

Upload a photo, describe a new background, hit Generate. No API key entry in
the UI, no separate "background removed" step. Uses Google's Gemini
(`gemini-2.5-flash-image`, aka "Nano Banana") for free, ongoing background
replacement + relighting.

## Why Gemini, not Stability AI or fal.ai

Both of those require paid credit once the free trial runs out — that's what
caused the "insufficient credits" / "not enough credits" errors along the way.
Google AI Studio's free tier for `gemini-2.5-flash-image` is a genuine
**ongoing** daily free allowance (not a one-time trial), so it's the option
least likely to suddenly stop working mid-project.

## Get your free API key

1. Go to **https://aistudio.google.com**
2. Sign in with any Google account — no credit card needed.
3. Click **Get API key** → **Create API key** → copy it.

## Project layout

```
backdrop-studio/
├── server.js          # Express backend — holds the key, calls Gemini
├── package.json
├── .env.example        # copy to .env and paste your key
└── public/
    └── index.html       # frontend — upload, prompt, generate (no key field)
```

## Run it locally

```bash
cd backdrop-studio
npm install
cp .env.example .env
# edit .env and paste your Gemini API key
npm start
```

Open http://localhost:3000.

## Deploying (Render, GitHub — no local commands)

1. Upload this whole folder to a GitHub repo (via GitHub's web "Upload files" button — don't include `.env`).
2. On Render: **New +** → **Web Service** → connect the repo.
3. Build command: `npm install`. Start command: `npm start` (both pre-filled).
4. Under **Environment**, add `GEMINI_API_KEY` = your key from above.
5. Create the service — Render builds and gives you a live URL.

## If you'd rather use Lovable/Supabase instead

Same idea, just as a Supabase Edge Function instead of `server.js`: the
function holds `GEMINI_API_KEY` as a Supabase secret, and the frontend calls
the edge function. Ask for that version if you want it ported over.

## Notes

- Free tier: up to 500 images/day at 1024×1024, per Google AI Studio's published limits (subject to change — check aistudio.google.com for current limits).
- The gallery is session-only (in-memory).
- If generation ever fails, the app shows a friendly "temporarily unavailable" message instead of raw provider errors.
