# Gamification & Review — Design Spec
_2026-05-20_

## Overview

Add engagement mechanics to the kaoyan vocab app: persistent learning progress stats, a daily check-in with emoji/photo, a monthly calendar view, and a Duolingo-style flashcard review mode for words the user is still learning.

---

## 1. Data Layer

### 1.1 Simplify ReviewState

**Before:** `'new' | 'learning' | 'mastered'`
**After:** `'learning' | 'mastered'`

Words default to `'learning'` when first learned. The `'new'` state is removed.

### 1.2 New: `allLearnedWords` (persistent, cross-day)

```ts
// AsyncStorage key: 'kaoyan:all_learned_words'
type AllLearnedWords = Record<string, {
  reviewState: 'learning' | 'mastered';
  learnedAt: number; // timestamp of first learning
}>;
```

- Written in `learnWord()`: if the word id is not yet present, insert `{ reviewState: 'learning', learnedAt: Date.now() }`. If already present, skip (preserves mastered state).
- `reviewState` updates (via `updateReviewState`) write through to both `todayStats.learnedWords` and `allLearnedWords`.
- `todayStats.learnedWords` continues to reset daily; `allLearnedWords` never resets.

**Storage helpers** (`src/services/storage.ts`):
```ts
loadAllLearnedWords(): Promise<AllLearnedWords>
saveAllLearnedWords(data: AllLearnedWords): Promise<void>
```

### 1.3 New: `checkInHistory` (persistent)

```ts
// AsyncStorage key: 'kaoyan:checkin_history'
type CheckInRecord = {
  date: string;       // 'YYYY-MM-DD'
  emoji?: string;     // e.g. '😊'
  photoUri?: string;  // local file URI from image picker
};
type CheckInHistory = CheckInRecord[];
```

**Storage helpers:**
```ts
loadCheckInHistory(): Promise<CheckInHistory>
saveCheckInHistory(history: CheckInHistory): Promise<void>
```

### 1.4 Derived Stats

| Stat | Calculation |
|---|---|
| 累计已学词 | `Object.keys(allLearnedWords).length` |
| 已掌握 | count where `reviewState === 'mastered'` |
| 待学词汇 | `9602 − 已掌握 count` |
| 连续打卡 | existing `streak` (unchanged) |

---

## 2. Store Changes (`useVocabStore`)

### New state fields
```ts
allLearnedWords: AllLearnedWords;
checkInHistory: CheckInHistory;
```

### New / changed actions

**`hydrate()`** — also loads `allLearnedWords` and `checkInHistory`.

**`learnWord(card)`** — unchanged externally; internally also writes to `allLearnedWords` if id not present.

**`updateReviewState(wordId, state)`** — writes to `allLearnedWords[wordId].reviewState` (always) and, if the word is also in `todayStats.learnedWords`, updates there too. This allows state changes for words learned on previous days. Persists `allLearnedWords`.

**`checkIn(record: Omit<CheckInRecord, 'date'>)`** (new) — appends today's check-in to `checkInHistory`. No-op if today already has a record. Persists to AsyncStorage.

### Derived selectors (computed inline, not stored)
```ts
// In components, computed from allLearnedWords:
totalLearned = Object.keys(allLearnedWords).length
masteredCount = Object.values(allLearnedWords).filter(w => w.reviewState === 'mastered').length
remainingCount = 9602 - masteredCount
learningWords = Object.entries(allLearnedWords)
  .filter(([, v]) => v.reviewState === 'learning')
  .map(([id]) => id)
```

---

## 3. Today Tab — New Layout (`app/(tabs)/today.tsx`)

The existing content (review button + word list) is preserved and moved below new sections.

### 3.1 Growth Stats Strip (new, top of screen)
Three equal columns:
- **累计已学词** (blue) — `totalLearned`
- **连续打卡 🔥** (green) — `streak` days
- **待学词汇** (amber) — `remainingCount`

### 3.2 Daily Check-in Bar (new, below stats)
- Shown every day; once checked in, shows the selected emoji/photo thumbnail and "已打卡" state (non-interactive)
- Emoji options: 😊 🔥 😴 💪 😤
- 📷 button opens image picker (expo-image-picker); saves local URI
- Check-in is independent of word learning (user can check in even with 0 words learned today)

### 3.3 Monthly Calendar Thumbnail (new, below check-in)
- Shows current month header + last ~2 weeks of days in a 7-column grid
- Each day cell:
  - Has check-in with emoji → shows emoji
  - Has check-in without emoji (photo) → shows 📷
  - No check-in but words learned → shows ✓ (indigo)
  - Empty → light grey circle
  - Today → green circle
- "查看完整月历 →" link (top right) navigates to `/calendar`

### 3.4 Flashcard Entry (new, above existing review button)
Shows only when `learningWords.length >= 1`:
```
🗂 闪卡复习      学习中 · N 个词      ›
```

---

## 4. Full Calendar Screen (`app/calendar.tsx`)

- Full-month grid (same cell style as thumbnail)
- Month navigation: ‹ / › arrows
- Tapping a past day with a check-in shows a bottom sheet: emoji or photo
- No badge UI in this release; badge milestone data is pre-computed but not displayed

**Badge milestones (data only, no UI):**
```ts
const BADGE_MILESTONES = [7, 30, 100, 365]; // streak days
```

---

## 5. Flashcard Screen (`app/flashcard.tsx`)

### Data source
Pulls word cards for all ids in `learningWords` from `allLearnedWords`, resolved via `localLookup(id)` first, then `cardCache` as fallback. Words that resolve to `null` (not in local JSON and not in cache) are silently skipped — this is an edge case for words looked up before the full vocab list was generated.

### Session flow
1. Shuffle the deck of `learning` word cards.
2. Show **front**: English word + phonetic + 5-second countdown ring.
3. At 0 seconds: auto-flip to **back**.
4. User can also tap card or "翻转看答案" button to flip early.
5. **Back** shows: Chinese meaning + mnemonic + strategy badge.
6. Two buttons:
   - **✓ 会了** — remove from this session's deck; card is not re-shown this round.
   - **✗ 还没会** — append to end of remaining deck; card will reappear.
7. When deck is exhausted → **Results screen**.

### Results screen
- "会了 N / 还没会 M" summary cards
- **再练一轮** button — starts a new session with only the "还没会" cards
- **返回** button

### Marking as mastered
Not done inside the flashcard session. Users mark "已掌握" from `word/[id].tsx` detail page (two-button UI: 学习中 / 已掌握). This avoids accidental mass-promotion.

### Timer
- 5 seconds, displayed as a circular countdown ring (border animation)
- Auto-flips at 0; does not auto-advance past the back

---

## 6. New Dependencies

- **expo-image-picker** — for check-in photo upload. Add to `package.json`.

---

## 7. File Changes Summary

| File | Change |
|---|---|
| `src/types/index.ts` | Remove `'new'` from `ReviewState` |
| `src/services/storage.ts` | Add `loadAllLearnedWords`, `saveAllLearnedWords`, `loadCheckInHistory`, `saveCheckInHistory` |
| `src/store/useVocabStore.ts` | Add `allLearnedWords`, `checkInHistory`, `checkIn()`, update `learnWord` + `updateReviewState`, load in `hydrate()` |
| `app/(tabs)/today.tsx` | Add growth strip, check-in bar, calendar thumbnail, flashcard entry |
| `app/calendar.tsx` | New — full monthly calendar |
| `app/flashcard.tsx` | New — flashcard session screen |
| `app/word/[id].tsx` | Remove `'new'` state button; show review buttons when word is in `allLearnedWords` (not just today's list, so past-day words are also editable) |
| `app/_layout.tsx` | Add `Stack.Screen` for `calendar` and `flashcard` |
| `package.json` | Add `expo-image-picker` |
