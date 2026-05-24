# 考研词汇 — Kaoyan Vocab App

A mobile-first vocabulary learning app for 考研 (Chinese postgraduate entrance exam) students. Instead of treating every word the same way, the app uses AI to select the best mnemonic strategy for each word — roots, sound associations, confusing pairs, collocations, scenes, stories, and more.

## Features

- **Word lookup** — search any English word and get a tailored mnemonic card
- **8 mnemonic strategy types** — the app picks the best one per word
- **Daily progress tracking** — goal of 60 words/day with a visual ring
- **Today's word list** — review all words learned today with review-state tracking (new / learning / mastered)
- **Daily passage** — unlocks at 60 words; AI-generated reading that uses the day's vocabulary in context
- **Regenerate passage** — request a fresh passage at any time after unlocking
- **Local-first** — all data persists via AsyncStorage; no account needed
- **Pluggable AI** — ships with a mock AI layer; switch to Gemini with one env var

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Expo SDK 54 + React Native |
| Language | TypeScript (strict) |
| Routing | Expo Router (file-based) |
| State | Zustand |
| Persistence | AsyncStorage |
| Styling | React Native StyleSheet |

## Project Structure

```
kaoyan-vocab-app/
├── app/                        # Expo Router screens
│   ├── _layout.tsx             # Root stack layout
│   ├── (tabs)/
│   │   ├── _layout.tsx         # Tab bar configuration
│   │   ├── index.tsx           # Home / Today Progress
│   │   ├── search.tsx          # Word Search & Input
│   │   ├── today.tsx           # Today's Learned List
│   │   └── passage.tsx         # Daily Passage
│   └── word/
│       └── [id].tsx            # Word Detail Card (stack)
├── server/
│   ├── index.ts                # Express proxy — /api/lookup, /api/passage, /health
│   └── tsconfig.json           # Node-targeted TypeScript config
├── src/
│   ├── types/index.ts          # TypeScript types, constants, AIService interface
│   ├── theme/index.ts          # Design tokens (colors, spacing, typography)
│   ├── data/
│   │   └── seedWords.ts        # 12 seed words spanning all 8 strategies
│   ├── services/
│   │   ├── aiProvider.ts       # AI factory — getAIService() + getAIMode()
│   │   ├── mockAI.ts           # Mock AI (no API key needed)
│   │   ├── geminiAI.ts         # Direct Gemini (reads EXPO_PUBLIC_GEMINI_API_KEY)
│   │   ├── proxyAI.ts          # Backend proxy client (calls server/index.ts)
│   │   └── storage.ts          # AsyncStorage helpers
│   ├── store/
│   │   └── useVocabStore.ts    # Zustand store (all app state)
│   └── components/
│       ├── MnemonicCard.tsx    # Full word learning card
│       ├── WordListItem.tsx    # Compact list row
│       ├── StrategyBadge.tsx   # Colored strategy label
│       └── ProgressRing.tsx    # Daily goal ring
├── .env.example                # Environment variable template (client + server)
├── expo-env.d.ts               # TypeScript declarations for Expo env vars
└── README.md
```

## Setup & Run

### Prerequisites

- Node.js 18+
- Expo Go app on your iOS or Android device (for physical device testing)
- Or an iOS Simulator / Android Emulator

### Install

```bash
cd kaoyan-vocab-app
npm install
```

### Run in Mock Mode (default — no API key needed)

```bash
npm start
```

The app runs entirely on a built-in mock AI layer. No `.env` file required. Expo will print a QR code — scan it with the **Expo Go** app on your phone.

```bash
npm run ios      # iOS Simulator (Mac only)
npm run android  # Android Emulator
npm run web      # Browser (limited RN feature support)
```

## AI Modes

### Mock mode (default)

No configuration needed. All word lookups and passage generation use the built-in mock service with pre-defined responses and seed word data.

### Backend proxy mode (recommended for real AI)

The mobile app calls a local Express server which holds the Gemini API key server-side — the key is never bundled into the app.

**Terminal 1 — start the backend proxy:**

```bash
cp .env.example .env
# Edit .env: set GEMINI_API_KEY=your_key_here
npm run server:dev
# → Kaoyan vocab proxy running on http://localhost:3001
```

**Terminal 2 — start the Expo app:**

```bash
# Edit .env: set EXPO_PUBLIC_AI_MODE=proxy
npm start
```

For **physical device testing**, replace `EXPO_PUBLIC_BACKEND_URL` with your machine's local IP:

```
EXPO_PUBLIC_BACKEND_URL=http://192.168.1.100:3001
```

Verify the server is running:

```bash
curl http://localhost:3001/health
# {"status":"ok","geminiConfigured":true}
```

### Gemini mode (direct, key in client — not recommended for production)

The app calls Gemini directly from the device. The API key is bundled into the app bundle.

1. Copy the env template: `cp .env.example .env`
2. Set in `.env`:
   ```
   EXPO_PUBLIC_AI_MODE=gemini
   EXPO_PUBLIC_GEMINI_API_KEY=your_api_key_here
   ```
3. Restart Expo: `npm start`

### Environment Variables

| Variable | Side | Default | Description |
|---|---|---|---|
| `EXPO_PUBLIC_AI_MODE` | client | `mock` | `mock`, `proxy`, or `gemini` |
| `EXPO_PUBLIC_BACKEND_URL` | client | `http://localhost:3001` | Backend proxy URL (proxy mode only) |
| `EXPO_PUBLIC_GEMINI_API_KEY` | client | *(empty)* | Required when mode is `gemini` |
| `GEMINI_API_KEY` | server | *(empty)* | Required for the backend proxy |
| `PORT` | server | `3001` | Port the proxy listens on |

Variables prefixed with `EXPO_PUBLIC_` are bundled into the client at build time. They are **not secret** — do not put private keys there. Use the backend proxy to keep your API key secure.

## AI Architecture

The `AIService` interface is defined in `src/types/index.ts`:

```ts
export interface AIService {
  lookupWord(word: string): Promise<WordCard>;
  generateDailyPassage(words: WordCard[]): Promise<DailyPassage>;
}
```

`src/services/aiProvider.ts` exports `getAIService()` which returns the active implementation based on `EXPO_PUBLIC_AI_MODE`:

| Mode | Service | Key location |
|---|---|---|
| `mock` | `mockAI.ts` | none needed |
| `proxy` | `proxyAI.ts` | server `.env` (`GEMINI_API_KEY`) |
| `gemini` | `geminiAI.ts` | client `.env` (`EXPO_PUBLIC_GEMINI_API_KEY`) |

The backend proxy (`server/index.ts`) exposes:

| Endpoint | Method | Body | Returns |
|---|---|---|---|
| `/api/lookup` | POST | `{ word: string }` | `WordCard` JSON |
| `/api/passage` | POST | `{ words: WordCard[] }` | `DailyPassage` JSON |
| `/health` | GET | — | `{ status, geminiConfigured }` |

To add a new AI provider: create `src/services/yourAI.ts` implementing `AIService`, export it, and add a branch in `aiProvider.ts`. The UI and store require no changes.

## Graceful Fallback

If `EXPO_PUBLIC_AI_MODE=gemini` but no API key is set (or the key is invalid), the Gemini service returns a helpful placeholder card/passage explaining the configuration step. The app never crashes — it always shows something useful.

## Seed Words (12 words, all 8 strategies)

| Word | Strategy |
|---|---|
| ephemeral | 音近联想 (similar-sound) |
| gregarious | 词根词缀 (roots-etymology) |
| benevolent | 词根词缀 (roots-etymology) |
| procrastinate | 句子场景 (scene-sentence) |
| ambiguous | 易混辨析 (confusing-pair) |
| meticulous | 搭配记忆 (collocation) |
| nonchalant | 图像联想 (image-association) |
| tenacious | 故事串联 (story-chaining) |
| ubiquitous | 词族扩展 (word-family) |
| eloquent | 句子场景 (scene-sentence) |
| scrutinize | 音近联想 (similar-sound) |
| mitigate | 词根词缀 (roots-etymology) |

## Daily Goal Behavior

- Default goal: **60 words/day** (configurable via `DAILY_GOAL` in `src/types/index.ts`)
- Progress resets at midnight (new date key)
- Passage unlocks when `learnedWords.length >= DAILY_GOAL`
- Regenerate the passage any time after unlocking with the "↺ 重新生成" button

## Sprint 2 Ideas

- Add spaced repetition (SM-2 algorithm) using the `reviewState` field
- Mini quiz after daily passage
- Word frequency / exam-relevance tagging
- Pronunciation audio via Expo AV
- 3-panel mnemonic comic generation
