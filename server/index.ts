import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';

dotenv.config();

const app = express();
const PORT = process.env.PORT ?? 3001;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent';

app.use(express.json());

// Manual CORS — no extra package needed
app.use((_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (_req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

function stripMarkdown(text: string): string {
  return text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

async function geminiPost(prompt: string): Promise<string> {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set in server environment');
  const res = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

// POST /api/lookup
app.post('/api/lookup', async (req: Request, res: Response): Promise<void> => {
  const { word } = req.body as { word?: unknown };
  if (typeof word !== 'string' || !word.trim()) {
    res.status(400).json({ error: 'word must be a non-empty string' });
    return;
  }
  const w = word.trim().toLowerCase();
  if (w.length > 100) {
    res.status(400).json({ error: 'word too long (max 100 chars)' });
    return;
  }

  const prompt = `You are a vocabulary expert helping Chinese kaoyan (graduate entrance exam) students learn English.

Return a JSON object for the English word "${w}" with exactly these fields:
{
  "id": "${w}",
  "word": "${w}",
  "phonetic": "/IPA transcription/",
  "chinese_meaning": "part of speech + Chinese meaning, e.g. adj. 短暂的；转瞬即逝的",
  "primary_strategy": "the single best strategy from: similar-sound, roots-etymology, confusing-pair, collocation, scene-sentence, image-association, story-chaining, word-family",
  "strategy_reason": "1-2 sentences in Chinese explaining why this strategy fits this word best",
  "mnemonic": "vivid, concrete mnemonic in Chinese (2-3 sentences), designed for Chinese learners",
  "example_sentence": "one natural English sentence using the word in an academic or everyday context"
}

Choose the strategy that makes this specific word most memorable for a Chinese student. Return only valid JSON, no markdown.`;

  try {
    const text = await geminiPost(prompt);
    const card = JSON.parse(stripMarkdown(text)) as Record<string, unknown>;
    res.json({ ...card, id: w, word: w });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: 'Gemini lookup failed', detail });
  }
});

// POST /api/passage
app.post('/api/passage', async (req: Request, res: Response): Promise<void> => {
  const { words } = req.body as { words?: unknown };
  if (!Array.isArray(words) || words.length === 0) {
    res.status(400).json({ error: 'words must be a non-empty array' });
    return;
  }

  const wordList = (words as Array<{ word?: unknown }>)
    .filter((w) => typeof w?.word === 'string')
    .map((w) => (w.word as string).trim())
    .filter(Boolean);

  if (wordList.length === 0) {
    res.status(400).json({ error: 'no valid word strings found in array' });
    return;
  }

  const n = wordList.length;
  const minWords = Math.max(60, n * 12);
  const maxWords = Math.min(500, Math.max(80, n * 18));

  const THEMES = [
    'learning a new skill and the frustration and small victories along the way',
    'a quiet morning routine and the thoughts that surface before the day begins',
    'two old friends catching up after years apart',
    'the first week at a new job and the mix of nerves and curiosity',
    'a parent and child on a long drive, talking about the future',
    'falling for someone slowly, almost without noticing',
    'a group of colleagues staying late to finish a project together',
    'moving to a new city alone and gradually making it feel like home',
    'the small habits that hold a friendship together over years',
    'a person reconsidering a career choice they once thought was settled',
    'siblings clearing out a family home and the memories that surface',
    'the feeling of finishing something you worked on for a long time',
    'a difficult conversation between two people who care about each other',
    'the pleasures and loneliness of living alone',
    'a student pulling through the final stretch of a hard semester',
  ];
  const theme = THEMES[Math.floor(Math.random() * THEMES.length)];

  const prompt = `You are a skilled writer of contemporary literary non-fiction. Write a short English passage on this theme: ${theme}.

Rules:
- Weave EVERY word in this list naturally into the passage exactly once: ${wordList.join(', ')}
- Length: ${minWords}–${maxWords} words total (scale naturally to fit all ${n} words)
- Separate paragraphs with \\n\\n
- Write in a warm, grounded voice — specific details over abstractions, real emotions over platitudes
- The theme should feel lived-in, not forced

Return a JSON object with exactly these fields:
{
  "title": "a short, evocative English title (4-8 words)",
  "passage": "the passage text",
  "highlighted_words": ${JSON.stringify(wordList)},
  "chinese_summary": "2-3 sentence Chinese summary of the passage for the student"
}

Return only valid JSON, no markdown fences.`;

  try {
    const text = await geminiPost(prompt);
    const passage = JSON.parse(stripMarkdown(text)) as Record<string, unknown>;
    res.json(passage);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: 'Gemini passage generation failed', detail });
  }
});

// GET /health
app.get('/health', (_req: Request, res: Response): void => {
  res.json({ status: 'ok', geminiConfigured: !!GEMINI_API_KEY });
});

// Vercel runs this file as a serverless function and imports `default`.
// Locally, we start the HTTP server directly.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Kaoyan vocab proxy running on http://localhost:${PORT}`);
    if (!GEMINI_API_KEY) {
      console.warn('  Warning: GEMINI_API_KEY not set — API calls will fail until configured.');
    }
  });
}

export default app;
