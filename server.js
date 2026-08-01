// Backdrop Studio — backend (Google Gemini / "Nano Banana" version)
// Holds the Gemini API key server-side (never sent to the browser) and proxies
// the image-editing call to gemini-2.5-flash-image. The frontend only ever
// talks to this server, never to Google directly.

import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import cors from 'cors';

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 } });

app.use(cors());
app.use(express.static('public'));

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
  console.warn('⚠️  GEMINI_API_KEY is not set. Add it to a .env file locally, or as an environment variable on Render/your host. The server will refuse generate requests until it is set.');
}

const MODEL = 'gemini-2.5-flash-image';

app.post('/api/generate-background', upload.single('photo'), async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Server is missing GEMINI_API_KEY. Ask the site owner to configure it.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No photo uploaded.' });
    }
    const prompt = (req.body.prompt || '').trim();
    if (!prompt) {
      return res.status(400).json({ error: 'Missing background description.' });
    }

    const instruction = `Replace the background of this photo with: ${prompt}. Keep the person/subject, their pose, proportions, and identity completely unchanged. Relight them naturally so they blend into the new scene realistically — matching the color temperature, shadows, and light direction of the new background. Output a single photorealistic image.`;

    const body = {
      contents: [
        {
          parts: [
            { text: instruction },
            {
              inline_data: {
                mime_type: req.file.mimetype,
                data: req.file.buffer.toString('base64')
              }
            }
          ]
        }
      ]
    };

    const apiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': GEMINI_API_KEY
        },
        body: JSON.stringify(body)
      }
    );

    if (!apiRes.ok) {
      let rawMsg = `Gemini request failed (${apiRes.status})`;
      try {
        const j = await apiRes.json();
        if (j.error?.message) rawMsg = j.error.message;
      } catch (_) {}

      // Always log the real reason server-side so it shows up in Render logs —
      // this is the fastest way to tell "rate limited, retry" apart from
      // "quota is permanently 0, billing must be enabled".
      console.error(`Gemini API error (${apiRes.status}):`, rawMsg);

      let msg = rawMsg;
      if (apiRes.status === 429 || apiRes.status === 402) {
        // "limit: 0" in the message means the linked Google Cloud project has
        // no quota at all for this model until billing is enabled — that's a
        // one-time setup issue, not a transient rate limit. Give a message
        // that actually points at the fix instead of masking it.
        if (/limit["':\s]*0\b/i.test(rawMsg) || apiRes.status === 402) {
          msg = 'Gemini rejected the request: no quota available for this model yet. In Google AI Studio, open the project behind your API key and make sure billing is enabled (Free tier often allows 0 image-generation requests). Details: ' + rawMsg;
        } else {
          msg = 'Generation is temporarily unavailable (rate limited) — please wait a moment and try again.';
        }
      }
      return res.status(apiRes.status).json({ error: msg });
    }

    const json = await apiRes.json();
    const parts = json.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(p => p.inlineData || p.inline_data);
    const inline = imagePart?.inlineData || imagePart?.inline_data;

    if (!inline?.data) {
      return res.status(502).json({ error: 'Gemini did not return an image. Try rephrasing your description.' });
    }

    const buffer = Buffer.from(inline.data, 'base64');
    res.set('Content-Type', inline.mimeType || inline.mime_type || 'image/png');
    return res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Generation is temporarily unavailable — please try again shortly.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backdrop Studio server running on http://localhost:${PORT}`));
