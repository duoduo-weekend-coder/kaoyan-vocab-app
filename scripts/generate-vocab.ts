#!/usr/bin/env npx tsx
/**
 * Batch-generates WordCard data for all kaoyan vocabulary words via Gemini.
 *
 * Usage:    npx tsx scripts/generate-vocab.ts
 * Resume:   just run the same command again — already-done words are skipped
 * Output:   scripts/kaoyan-words.json  (Record<string, WordCard>)
 *           Run `npm run vocab:publish` to copy into src/data/ for the app.
 *
 * Free-tier limits: 1 500 RPD / 30 RPM
 * This script processes up to MAX_PER_RUN words per run, then stops.
 * Run daily until complete (~7 days for 9 600 words on free tier).
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

// ── Config ────────────────────────────────────────────────────────────────────

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
  console.error('❌  GEMINI_API_KEY not set in .env');
  process.exit(1);
}

const GEMINI_MODEL = 'gemini-2.5-flash-lite';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const WORD_LIST_URL =
  'https://raw.githubusercontent.com/KyleBing/english-vocabulary/master/5%20%E8%80%83%E7%A0%94-%E4%B9%B1%E5%BA%8F.txt';

const SCRIPTS_DIR  = path.resolve(process.cwd(), 'scripts');
const RAW_CACHE    = path.join(SCRIPTS_DIR, 'kaoyan-raw.txt');
// Output lives in scripts/ so Metro does NOT watch it and won't trigger HMR on every save.
// Run `npm run vocab:publish` to copy the finished data into the app bundle.
const OUTPUT_FILE  = path.join(SCRIPTS_DIR, 'kaoyan-words.json');

const DELAY_MS    = 2_200; // 1 req per 2.2 s ≈ 27 RPM (safe under 30 RPM)
const MAX_PER_RUN = 9_999; // attempt to finish all remaining words in one run
const SAVE_EVERY  = 20;    // write output file every N words

// ── Types ─────────────────────────────────────────────────────────────────────

interface WordCard {
  id: string;
  word: string;
  phonetic: string;
  chinese_meaning: string;
  primary_strategy: string;
  strategy_reason: string;
  mnemonic: string;
  example_sentence: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function stripMarkdown(text: string): string {
  return text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
}

async function fetchWordList(): Promise<string> {
  if (fs.existsSync(RAW_CACHE)) {
    console.log(`📄  Using cached word list (${RAW_CACHE})`);
    return fs.readFileSync(RAW_CACHE, 'utf-8');
  }
  console.log('⬇️   Downloading word list…');
  const res = await fetch(WORD_LIST_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching word list`);
  const text = await res.text();
  fs.writeFileSync(RAW_CACHE, text, 'utf-8');
  console.log(`✅  Cached to ${RAW_CACHE}`);
  return text;
}

function parseWordList(raw: string): Array<{ word: string; hint: string }> {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const tab = line.indexOf('\t');
      const word = (tab === -1 ? line : line.slice(0, tab)).trim().toLowerCase();
      const hint = tab === -1 ? '' : line.slice(tab + 1).trim();
      return { word, hint };
    })
    .filter(({ word }) => /^[a-z]/.test(word));
}

function loadOutput(): Record<string, WordCard> {
  if (fs.existsSync(OUTPUT_FILE)) {
    try { return JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf-8')); } catch { /* fall through */ }
  }
  return {};
}

function saveOutput(data: Record<string, WordCard>) {
  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

async function generateCard(word: string, hint: string): Promise<WordCard> {
  const prompt = `You are a vocabulary expert helping Chinese kaoyan (graduate entrance exam) students learn English.

Return a JSON object for the English word "${word}" with exactly these fields:
{
  "id": "${word}",
  "word": "${word}",
  "phonetic": "/IPA transcription/",
  "chinese_meaning": "part of speech + Chinese meaning, e.g. adj. 短暂的；转瞬即逝的",
  "primary_strategy": "the single best strategy from: similar-sound, roots-etymology, confusing-pair, collocation, scene-sentence, image-association, story-chaining, word-family",
  "strategy_reason": "1-2 sentences in Chinese explaining why this strategy fits this word best",
  "mnemonic": "vivid, concrete mnemonic in Chinese (2-3 sentences), designed for Chinese learners",
  "example_sentence": "one natural English sentence using the word in an academic or everyday context"
}
${hint ? `\nReference meaning (verify accuracy): ${hint}` : ''}
Return only valid JSON, no markdown fences.`;

  const res = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  if (!text) throw new Error('Empty response from Gemini');

  const card = JSON.parse(stripMarkdown(text)) as WordCard;
  return { ...card, id: word, word };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const rawList = await fetchWordList();
  const entries = parseWordList(rawList);
  const output  = loadOutput();

  const todo = entries.filter((e) => !output[e.word]);
  const done = entries.length - todo.length;

  console.log(`\n📚  Total words : ${entries.length}`);
  console.log(`✅  Already done: ${done}`);
  console.log(`⏳  Remaining   : ${todo.length}`);
  console.log(`🎯  This run    : up to ${MAX_PER_RUN} words`);
  console.log(`⏱   Estimated   : ~${Math.ceil(Math.min(todo.length, MAX_PER_RUN) * DELAY_MS / 60_000)} min\n`);

  if (todo.length === 0) {
    console.log('🎉  All words already generated! Output at:', OUTPUT_FILE);
    return;
  }

  let thisRun = 0;
  let errors  = 0;

  for (const entry of todo) {
    if (thisRun >= MAX_PER_RUN) {
      console.log(`\n⏸   Daily limit reached (${MAX_PER_RUN} words). Run again tomorrow to continue.`);
      break;
    }

    // rate-limit delay (skip before very first request)
    if (thisRun > 0) await sleep(DELAY_MS);

    try {
      const card = await generateCard(entry.word, entry.hint);
      output[entry.word] = card;
      thisRun++;

      const total = done + thisRun;
      const pct   = ((total / entries.length) * 100).toFixed(1);

      if (thisRun % SAVE_EVERY === 0) {
        saveOutput(output);
        console.log(`  [${total}/${entries.length}] ${pct}%  ← saved`);
      } else {
        process.stdout.write(`  ✓ ${entry.word} (${total}/${entries.length} ${pct}%)\n`);
      }
    } catch (err) {
      errors++;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`  ✗ ${entry.word}: ${msg}`);

      if (msg.includes('429')) {
        console.log('  ⚠️  Rate limited — waiting 65 s before retrying…');
        await sleep(65_000);
        // retry once
        try {
          const card = await generateCard(entry.word, entry.hint);
          output[entry.word] = card;
          thisRun++;
          errors--;
          console.log(`  ↩  retry ✓ ${entry.word}`);
        } catch (retryErr) {
          console.error(`  ✗ retry failed: ${retryErr}`);
        }
      }
    }
  }

  saveOutput(output);

  const totalDone = done + thisRun;
  const remaining = entries.length - totalDone;
  console.log(`\n✅  This run: ${thisRun} generated, ${errors} errors`);
  console.log(`   Progress : ${totalDone} / ${entries.length} (${((totalDone / entries.length) * 100).toFixed(1)}%)`);
  if (remaining > 0) {
    const daysLeft = Math.ceil(remaining / MAX_PER_RUN);
    console.log(`   Remaining: ${remaining} words — run again ${daysLeft > 1 ? `~${daysLeft} more times` : 'once more'}`);
  } else {
    console.log('   All done! 🎉');
  }
  console.log(`   Output   : ${OUTPUT_FILE}`);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
