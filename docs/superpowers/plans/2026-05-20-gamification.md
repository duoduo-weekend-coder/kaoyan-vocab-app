# Gamification & Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add persistent learning stats, daily emoji/photo check-in, monthly calendar view, and Duolingo-style flashcard review for "学习中" words.

**Architecture:** New persistent storage layer (`allLearnedWords`, `checkInHistory`) that lives alongside the existing daily-resetting `todayStats`. The today tab grows a stats strip + check-in section at the top. Two new screens (`/calendar`, `/flashcard`) are added to the root Stack.

**Tech Stack:** Expo SDK 54, expo-router v6, Zustand v5, AsyncStorage, expo-image-picker, React Native Animated

---

## File Map

| File | Action | What changes |
|---|---|---|
| `src/types/index.ts` | Modify | Remove `'new'` from ReviewState; add `AllLearnedWords`, `CheckInRecord`, `TOTAL_KAOYAN_WORDS` |
| `src/services/storage.ts` | Modify | Add 4 new load/save helpers |
| `src/store/useVocabStore.ts` | Modify | Add `allLearnedWords`, `checkInHistory` state + `checkIn()` action; update `learnWord`, `updateReviewState`, `hydrate` |
| `app/word/[id].tsx` | Modify | Read review state from `allLearnedWords`; remove `'new'` button |
| `app/_layout.tsx` | Modify | Register `calendar` and `flashcard` Stack.Screen entries |
| `app/(tabs)/today.tsx` | Modify | Add growth strip, check-in bar, calendar thumbnail, flashcard entry |
| `app/calendar.tsx` | Create | Full monthly calendar with month navigation |
| `app/flashcard.tsx` | Create | Flashcard session: front/back flip, 5s auto-flip, results screen |

---

## Task 1: Update Types

**Files:**
- Modify: `src/types/index.ts`

- [ ] **Step 1: Replace the entire types file**

```ts
// src/types/index.ts
export type MemoryStrategy =
  | 'similar-sound'
  | 'roots-etymology'
  | 'confusing-pair'
  | 'collocation'
  | 'scene-sentence'
  | 'image-association'
  | 'story-chaining'
  | 'word-family';

export type ReviewState = 'learning' | 'mastered';

export interface WordCard {
  id: string;
  word: string;
  phonetic: string;
  chinese_meaning: string;
  primary_strategy: MemoryStrategy;
  strategy_reason: string;
  mnemonic: string;
  example_sentence: string;
  secondary_hint?: string;
  confusing_pair?: string;
  collocation?: string;
  word_family?: string;
}

export interface LearnedWord {
  card: WordCard;
  learnedAt: number;
  reviewState: ReviewState;
}

export interface DailyPassage {
  title: string;
  passage: string;
  highlighted_words: string[];
  chinese_summary: string;
}

export interface DailyStats {
  date: string;
  learnedWords: LearnedWord[];
  passage: DailyPassage | null;
  passageUnlocked: boolean;
}

// Persistent across all days — never resets
export interface AllLearnedWordEntry {
  reviewState: ReviewState;
  learnedAt: number;
}
export type AllLearnedWords = Record<string, AllLearnedWordEntry>;

export interface CheckInRecord {
  date: string;      // 'YYYY-MM-DD'
  emoji?: string;
  photoUri?: string;
}
export type CheckInHistory = CheckInRecord[];

export const DEFAULT_DAILY_GOAL = 20;
export const TOTAL_KAOYAN_WORDS = 9602;

export function isValidCard(card: WordCard): boolean {
  return card.chinese_meaning !== '（后端代理不可用）';
}

export const STRATEGY_LABELS: Record<MemoryStrategy, string> = {
  'similar-sound': '音近联想',
  'roots-etymology': '词根词缀',
  'confusing-pair': '易混辨析',
  'collocation': '搭配记忆',
  'scene-sentence': '句子场景',
  'image-association': '图像联想',
  'story-chaining': '故事串联',
  'word-family': '词族扩展',
};

export const STRATEGY_COLORS: Record<MemoryStrategy, string> = {
  'similar-sound': '#6C63FF',
  'roots-etymology': '#0EA5E9',
  'confusing-pair': '#F59E0B',
  'collocation': '#10B981',
  'scene-sentence': '#EC4899',
  'image-association': '#8B5CF6',
  'story-chaining': '#EF4444',
  'word-family': '#14B8A6',
};

export interface AIService {
  lookupWord(word: string): Promise<WordCard>;
  generateDailyPassage(words: WordCard[]): Promise<DailyPassage>;
}
```

- [ ] **Step 2: Verify no TypeScript errors from type change**

Run: `npx tsc --noEmit`

The only expected errors will be in files that reference `'new'` as a ReviewState — fix those in later tasks.

- [ ] **Step 3: Commit**

```bash
git add src/types/index.ts
git commit -m "feat: simplify ReviewState to learning|mastered, add AllLearnedWords + CheckInRecord types"
```

---

## Task 2: Add Storage Helpers

**Files:**
- Modify: `src/services/storage.ts`

- [ ] **Step 1: Add the four new helpers at the end of storage.ts**

Append after the existing `saveCardCache` function:

```ts
// src/services/storage.ts — append after saveCardCache

import type { AllLearnedWords, CheckInHistory } from '../types';

const ALL_LEARNED_KEY   = 'kaoyan:all_learned_words';
const CHECKIN_KEY       = 'kaoyan:checkin_history';

export async function loadAllLearnedWords(): Promise<AllLearnedWords> {
  try {
    const raw = await AsyncStorage.getItem(ALL_LEARNED_KEY);
    return raw ? (JSON.parse(raw) as AllLearnedWords) : {};
  } catch {
    return {};
  }
}

export async function saveAllLearnedWords(data: AllLearnedWords): Promise<void> {
  try {
    await AsyncStorage.setItem(ALL_LEARNED_KEY, JSON.stringify(data));
  } catch {}
}

export async function loadCheckInHistory(): Promise<CheckInHistory> {
  try {
    const raw = await AsyncStorage.getItem(CHECKIN_KEY);
    return raw ? (JSON.parse(raw) as CheckInHistory) : [];
  } catch {
    return [];
  }
}

export async function saveCheckInHistory(history: CheckInHistory): Promise<void> {
  try {
    await AsyncStorage.setItem(CHECKIN_KEY, JSON.stringify(history));
  } catch {}
}
```

Note: the `import type` line at the top of the append block — in practice, add `AllLearnedWords, CheckInHistory` to the existing import at line 2 of the file.

The actual change to the import line at the top of `storage.ts`:
```ts
// Before:
import { DailyStats, WordCard } from '../types';
// After:
import { AllLearnedWords, CheckInHistory, DailyStats, WordCard } from '../types';
```

- [ ] **Step 2: Commit**

```bash
git add src/services/storage.ts
git commit -m "feat: add storage helpers for allLearnedWords and checkInHistory"
```

---

## Task 3: Update the Store

**Files:**
- Modify: `src/store/useVocabStore.ts`

Replace the entire file with the version below. Key changes vs current:
- Two new state fields: `allLearnedWords`, `checkInHistory`
- `hydrate()` loads both in the same `Promise.all`
- `learnWord()` writes to `allLearnedWords` if the word is new
- `updateReviewState()` writes to both `allLearnedWords` and `todayStats`
- New action `checkIn()` appends to `checkInHistory`

- [ ] **Step 1: Replace useVocabStore.ts**

```ts
// src/store/useVocabStore.ts
import { create } from 'zustand';
import {
  WordCard, LearnedWord, DailyStats, DailyPassage,
  AllLearnedWords, CheckInHistory, CheckInRecord,
  DEFAULT_DAILY_GOAL, ReviewState, isValidCard,
} from '../types';
import { getAIService } from '../services/aiProvider';
import { localLookup } from '../services/localLookup';
import {
  loadTodayStats, saveTodayStats,
  loadDailyGoal, saveDailyGoal,
  loadStreakData, saveStreakData,
  loadCardCache, saveCardCache,
  loadAllLearnedWords, saveAllLearnedWords,
  loadCheckInHistory, saveCheckInHistory,
} from '../services/storage';

interface VocabState {
  todayStats: DailyStats;
  hydrated: boolean;
  dailyGoal: number;
  cardCache: Record<string, WordCard>;
  allLearnedWords: AllLearnedWords;
  checkInHistory: CheckInHistory;

  streak: number;
  longestStreak: number;
  streakLastDate: string;
  goalJustCompleted: boolean;

  currentCard: WordCard | null;
  lookupLoading: boolean;
  lookupError: string | null;
  passageLoading: boolean;

  hydrate: () => Promise<void>;
  setDailyGoal: (goal: number) => Promise<void>;
  lookupWord: (word: string) => Promise<void>;
  clearCurrentCard: () => void;
  learnWord: (card: WordCard) => void;
  acknowledgeGoalCompleted: () => void;
  updateReviewState: (wordId: string, state: ReviewState) => void;
  checkIn: (opts: { emoji?: string; photoUri?: string }) => void;
  generatePassage: () => Promise<void>;
  regeneratePassage: () => Promise<void>;
  resetToday: () => void;
}

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function freshStats(): DailyStats {
  return {
    date: todayDateKey(),
    learnedWords: [],
    passage: null,
    passageUnlocked: false,
  };
}

async function fetchPassage(words: WordCard[]): Promise<DailyPassage> {
  return getAIService().generateDailyPassage(words);
}

export const useVocabStore = create<VocabState>((set, get) => ({
  todayStats: freshStats(),
  hydrated: false,
  dailyGoal: DEFAULT_DAILY_GOAL,
  cardCache: {},
  allLearnedWords: {},
  checkInHistory: [],
  streak: 0,
  longestStreak: 0,
  streakLastDate: '',
  goalJustCompleted: false,
  currentCard: null,
  lookupLoading: false,
  lookupError: null,
  passageLoading: false,

  hydrate: async () => {
    const [saved, savedGoal, savedStreak, persistedCache, allLearned, checkIns] =
      await Promise.all([
        loadTodayStats(),
        loadDailyGoal(),
        loadStreakData(),
        loadCardCache(),
        loadAllLearnedWords(),
        loadCheckInHistory(),
      ]);
    const stats = saved && saved.date === todayDateKey() ? saved : freshStats();
    const goal = savedGoal ?? DEFAULT_DAILY_GOAL;
    const cardCache: Record<string, WordCard> = { ...(persistedCache ?? {}) };
    for (const lw of stats.learnedWords) cardCache[lw.card.id] = lw.card;
    set({
      todayStats: stats,
      dailyGoal: goal,
      cardCache,
      allLearnedWords: allLearned,
      checkInHistory: checkIns,
      streak: savedStreak?.current ?? 0,
      longestStreak: savedStreak?.longest ?? 0,
      streakLastDate: savedStreak?.lastDate ?? '',
      hydrated: true,
    });
  },

  setDailyGoal: async (goal: number) => {
    set({ dailyGoal: goal });
    await saveDailyGoal(goal);
  },

  lookupWord: async (word: string) => {
    const trimmed = word.trim().toLowerCase();
    if (!trimmed) return;

    const cached = get().cardCache[trimmed];
    if (cached && isValidCard(cached)) {
      set({ currentCard: cached, lookupLoading: false, lookupError: null });
      return;
    }

    const local = localLookup(trimmed);
    if (local) {
      const { todayStats } = get();
      const stale = todayStats.learnedWords.find(
        (lw) => lw.card.id === trimmed && !isValidCard(lw.card)
      );
      if (stale) {
        const repairedStats = {
          ...todayStats,
          learnedWords: todayStats.learnedWords.map((lw) =>
            lw.card.id === trimmed ? { ...lw, card: local } : lw
          ),
        };
        set({ currentCard: local, lookupLoading: false, lookupError: null, todayStats: repairedStats });
        saveTodayStats(repairedStats);
      } else {
        set({ currentCard: local, lookupLoading: false, lookupError: null });
      }
      return;
    }

    set({ lookupLoading: true, lookupError: null, currentCard: null });
    try {
      const card = await getAIService().lookupWord(trimmed);
      const { todayStats } = get();
      const stale = todayStats.learnedWords.find(
        (lw) => lw.card.id === trimmed && !isValidCard(lw.card)
      );
      const updatedStats = stale
        ? {
            ...todayStats,
            learnedWords: todayStats.learnedWords.map((lw) =>
              lw.card.id === trimmed ? { ...lw, card } : lw
            ),
          }
        : todayStats;
      const nextCache = { ...get().cardCache, [trimmed]: card };
      set({ currentCard: card, lookupLoading: false, lookupError: null, cardCache: nextCache, todayStats: updatedStats });
      saveCardCache(nextCache);
      if (stale) saveTodayStats(updatedStats);
    } catch {
      set({ lookupError: '查询失败，请重试', lookupLoading: false });
    }
  },

  clearCurrentCard: () => set({ currentCard: null, lookupError: null }),

  learnWord: (card: WordCard) => {
    const { todayStats, dailyGoal, streak, longestStreak, streakLastDate, allLearnedWords } = get();
    const alreadyLearned = todayStats.learnedWords.some((lw) => lw.card.id === card.id);
    if (alreadyLearned) return;

    const today = todayDateKey();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);

    let newStreak = streak;
    let newLongest = longestStreak;
    let newLastDate = streakLastDate;
    if (todayStats.learnedWords.length === 0) {
      if (streakLastDate === yesterdayStr) {
        newStreak = streak + 1;
      } else if (streakLastDate !== today) {
        newStreak = 1;
      }
      newLongest = Math.max(newLongest, newStreak);
      newLastDate = today;
      saveStreakData({ current: newStreak, longest: newLongest, lastDate: today });
    }

    const newCount = todayStats.learnedWords.length + 1;
    const wasUnlocked = todayStats.passageUnlocked;
    const nowUnlocked = wasUnlocked || newCount >= dailyGoal;
    const justCompleted = !wasUnlocked && nowUnlocked;

    const updated: DailyStats = {
      ...todayStats,
      learnedWords: [...todayStats.learnedWords, { card, learnedAt: Date.now(), reviewState: 'learning' }],
      passageUnlocked: nowUnlocked,
    };

    // Write to allLearnedWords only if this word has never been learned before
    let nextAllLearned = allLearnedWords;
    if (!allLearnedWords[card.id]) {
      nextAllLearned = {
        ...allLearnedWords,
        [card.id]: { reviewState: 'learning', learnedAt: Date.now() },
      };
      saveAllLearnedWords(nextAllLearned);
    }

    set({
      todayStats: updated,
      allLearnedWords: nextAllLearned,
      streak: newStreak,
      longestStreak: newLongest,
      streakLastDate: newLastDate,
      goalJustCompleted: justCompleted,
    });
    saveTodayStats(updated);
  },

  acknowledgeGoalCompleted: () => set({ goalJustCompleted: false }),

  updateReviewState: (wordId: string, state: ReviewState) => {
    const { todayStats, allLearnedWords } = get();

    // Update allLearnedWords (persistent)
    if (!allLearnedWords[wordId]) return; // word has never been learned, ignore
    const nextAllLearned: AllLearnedWords = {
      ...allLearnedWords,
      [wordId]: { ...allLearnedWords[wordId], reviewState: state },
    };

    // Also sync today's list if the word appears there
    const updated: DailyStats = {
      ...todayStats,
      learnedWords: todayStats.learnedWords.map((lw) =>
        lw.card.id === wordId ? { ...lw, reviewState: state } : lw
      ),
    };

    set({ todayStats: updated, allLearnedWords: nextAllLearned });
    saveAllLearnedWords(nextAllLearned);
    saveTodayStats(updated);
  },

  checkIn: ({ emoji, photoUri }: { emoji?: string; photoUri?: string }) => {
    const { checkInHistory } = get();
    const today = todayDateKey();
    if (checkInHistory.some((r) => r.date === today)) return; // already checked in
    const record: CheckInRecord = { date: today, emoji, photoUri };
    const next = [...checkInHistory, record];
    set({ checkInHistory: next });
    saveCheckInHistory(next);
  },

  generatePassage: async () => {
    const { todayStats } = get();
    if (todayStats.passage) return;
    set({ passageLoading: true });
    try {
      const words = todayStats.learnedWords.map((lw) => lw.card);
      const passage = await fetchPassage(words);
      const updated: DailyStats = { ...todayStats, passage };
      set({ todayStats: updated, passageLoading: false });
      saveTodayStats(updated);
    } catch {
      set({ passageLoading: false });
    }
  },

  regeneratePassage: async () => {
    const { todayStats } = get();
    set({ passageLoading: true });
    try {
      const words = todayStats.learnedWords.map((lw) => lw.card);
      const passage = await fetchPassage(words);
      const updated: DailyStats = { ...todayStats, passage };
      set({ todayStats: updated, passageLoading: false });
      saveTodayStats(updated);
    } catch {
      set({ passageLoading: false });
    }
  },

  resetToday: () => {
    const fresh = freshStats();
    set({ todayStats: fresh, currentCard: null });
    saveTodayStats(fresh);
  },
}));
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`

Expected: errors only in `app/word/[id].tsx` referencing `'new'` state — fixed in Task 4.

- [ ] **Step 3: Commit**

```bash
git add src/store/useVocabStore.ts
git commit -m "feat: add allLearnedWords + checkInHistory to store; update learnWord and updateReviewState"
```

---

## Task 4: Update Word Detail Screen + Register Routes

**Files:**
- Modify: `app/word/[id].tsx`
- Modify: `app/_layout.tsx`

- [ ] **Step 1: Update word/[id].tsx**

Replace the file content. Key changes: remove `'new'` from REVIEW_STATES; look up review state from `allLearnedWords` instead of `todayStats`; show buttons for any previously-learned word, not just today's.

```tsx
// app/word/[id].tsx
import React, { useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useVocabStore } from '../../src/store/useVocabStore';
import { MnemonicCard } from '../../src/components/MnemonicCard';
import { colors, spacing, radius, typography } from '../../src/theme';
import { ReviewState, isValidCard } from '../../src/types';

const REVIEW_STATES: { state: ReviewState; label: string; color: string }[] = [
  { state: 'learning', label: '学习中', color: colors.primary },
  { state: 'mastered', label: '已掌握', color: colors.success },
];

export default function WordDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    currentCard,
    lookupLoading,
    lookupError,
    lookupWord,
    learnWord,
    updateReviewState,
    todayStats,
    allLearnedWords,
  } = useVocabStore();

  const wordId = Array.isArray(id) ? id[0] : id;

  useEffect(() => {
    if (wordId) lookupWord(wordId);
  }, [wordId]);

  const cardIsValid = currentCard ? isValidCard(currentCard) : false;
  const alreadyLearned = currentCard
    ? todayStats.learnedWords.some((lw) => lw.card.id === currentCard.id && isValidCard(lw.card))
    : false;

  // Look up review state from persistent allLearnedWords (covers past days too)
  const persistedEntry = wordId ? allLearnedWords[wordId] : null;
  const currentReviewState = persistedEntry?.reviewState ?? null;

  const handleLearn = () => {
    if (currentCard) learnWord(currentCard);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.nav}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ 返回</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>词汇详情</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {lookupLoading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>正在加载词汇卡片…</Text>
          </View>
        )}

        {lookupError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorIcon}>⚠️</Text>
            <Text style={styles.errorText}>{lookupError}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => wordId && lookupWord(wordId)}
            >
              <Text style={styles.retryBtnText}>重试</Text>
            </TouchableOpacity>
          </View>
        )}

        {currentCard && !lookupLoading && (
          <MnemonicCard
            card={currentCard}
            onLearn={cardIsValid ? handleLearn : undefined}
            alreadyLearned={alreadyLearned}
          />
        )}

        {persistedEntry && currentCard && (
          <View style={styles.reviewSection}>
            <Text style={styles.reviewLabel}>复习状态</Text>
            <View style={styles.reviewBtnRow}>
              {REVIEW_STATES.map(({ state, label, color }) => {
                const active = currentReviewState === state;
                return (
                  <TouchableOpacity
                    key={state}
                    style={[
                      styles.reviewBtn,
                      active && { backgroundColor: color, borderColor: color },
                    ]}
                    onPress={() => updateReviewState(currentCard.id, state)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.reviewBtnText, active && styles.reviewBtnTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.reviewHint}>
              标记"已掌握"后该词将从闪卡复习中移除
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backBtn: { width: 60 },
  backText: { ...typography.body, color: colors.primary },
  navTitle: { ...typography.titleMd, color: colors.text.primary },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  loadingBox: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.md },
  loadingText: { ...typography.bodyMd, color: colors.text.secondary },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    gap: spacing.md,
  },
  errorIcon: { fontSize: 24 },
  errorText: { ...typography.bodyMd, color: colors.error, textAlign: 'center' },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  retryBtnText: { ...typography.titleSm, color: colors.text.inverse },
  reviewSection: { gap: spacing.sm },
  reviewLabel: { ...typography.titleSm, color: colors.text.primary },
  reviewBtnRow: { flexDirection: 'row', gap: spacing.sm },
  reviewBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
  },
  reviewBtnText: { ...typography.titleSm, color: colors.text.secondary },
  reviewBtnTextActive: { color: colors.text.inverse },
  reviewHint: { ...typography.caption, color: colors.text.tertiary },
});
```

- [ ] **Step 2: Register new routes in app/_layout.tsx**

```tsx
// app/_layout.tsx
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../src/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" backgroundColor={colors.background} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="review" options={{ headerShown: false }} />
        <Stack.Screen name="calendar" options={{ headerShown: false }} />
        <Stack.Screen name="flashcard" options={{ headerShown: false }} />
        <Stack.Screen
          name="word/[id]"
          options={{ headerShown: false, presentation: 'card' }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}
```

- [ ] **Step 3: Install expo-image-picker**

```bash
npx expo install expo-image-picker
```

Expected output: installs a version compatible with Expo SDK 54 (currently expo-image-picker ~16.x).

- [ ] **Step 4: Verify TypeScript compiles cleanly**

Run: `npx tsc --noEmit`

Expected: 0 errors.

- [ ] **Step 5: Commit**

```bash
git add app/word/[id].tsx app/_layout.tsx package.json package-lock.json
git commit -m "feat: update word detail review states, register calendar+flashcard routes, install expo-image-picker"
```

---

## Task 5: Refactor Today Tab

**Files:**
- Modify: `app/(tabs)/today.tsx`

Replace the entire file. Adds growth stats strip, check-in bar, calendar thumbnail, and flashcard entry above the existing word list.

- [ ] **Step 1: Replace app/(tabs)/today.tsx**

```tsx
// app/(tabs)/today.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Image, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../../src/store/useVocabStore';
import { WordListItem } from '../../src/components/WordListItem';
import { colors, spacing, radius, typography } from '../../src/theme';
import { STRATEGY_LABELS, STRATEGY_COLORS, MemoryStrategy, TOTAL_KAOYAN_WORDS } from '../../src/types';

const CHECKIN_EMOJIS = ['😊', '🔥', '😴', '💪', '😤'];

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

// Returns { year, month (0-based), daysInMonth, firstWeekday (0=Mon), todayDate }
function getMonthInfo() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();
  const firstWeekday = (firstDay + 6) % 7; // 0 = Monday
  return { year, month, daysInMonth, firstWeekday, todayDate: now.getDate() };
}

export default function TodayScreen() {
  const router = useRouter();
  const [pickingEmoji, setPickingEmoji] = useState(false);

  const {
    todayStats,
    dailyGoal,
    allLearnedWords,
    checkInHistory,
    streak,
    checkIn,
  } = useVocabStore(
    useShallow((s) => ({
      todayStats: s.todayStats,
      dailyGoal: s.dailyGoal,
      allLearnedWords: s.allLearnedWords,
      checkInHistory: s.checkInHistory,
      streak: s.streak,
      checkIn: s.checkIn,
    }))
  );

  const words = todayStats.learnedWords;

  // Derived stats
  const totalLearned = Object.keys(allLearnedWords).length;
  const masteredCount = Object.values(allLearnedWords).filter(
    (e) => e.reviewState === 'mastered'
  ).length;
  const remaining = TOTAL_KAOYAN_WORDS - masteredCount;
  const learningCount = Object.values(allLearnedWords).filter(
    (e) => e.reviewState === 'learning'
  ).length;

  // Check-in state
  const todayCheckIn = checkInHistory.find((r) => r.date === todayKey());
  const checkedIn = !!todayCheckIn;

  // Calendar helpers
  const { year, month, daysInMonth, firstWeekday, todayDate } = getMonthInfo();
  const checkInMap = Object.fromEntries(checkInHistory.map((r) => [r.date, r]));

  // Build calendar cells: nulls for leading empty slots, then day numbers
  const calendarCells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const strategyCount = words.reduce<Record<string, number>>((acc, lw) => {
    const s = lw.card.primary_strategy;
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {});
  const topStrategy = Object.entries(strategyCount).sort((a, b) => b[1] - a[1])[0];

  const handleEmojiCheckin = (emoji: string) => {
    checkIn({ emoji });
    setPickingEmoji(false);
  };

  const handlePhotoCheckin = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('需要权限', '请在设置中允许访问相册');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) {
      checkIn({ photoUri: result.assets[0].uri });
    }
  };

  const getCellKey = (year: number, month: number, day: number): string => {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={words}
        keyExtractor={(item) => item.card.id}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>

            {/* ── Growth stats strip ── */}
            <View style={styles.growthStrip}>
              <View style={styles.growthCell}>
                <Text style={[styles.growthVal, { color: colors.primary }]}>{totalLearned}</Text>
                <Text style={styles.growthLabel}>累计已学词</Text>
              </View>
              <View style={[styles.growthCell, styles.growthCellBorder]}>
                <Text style={[styles.growthVal, { color: colors.success }]}>🔥 {streak}天</Text>
                <Text style={styles.growthLabel}>连续打卡</Text>
              </View>
              <View style={styles.growthCell}>
                <Text style={[styles.growthVal, { color: colors.warning }]}>{remaining.toLocaleString()}</Text>
                <Text style={styles.growthLabel}>待学词汇</Text>
              </View>
            </View>

            {/* ── Daily check-in ── */}
            {checkedIn ? (
              <View style={styles.checkedInBar}>
                {todayCheckIn.photoUri ? (
                  <Image source={{ uri: todayCheckIn.photoUri }} style={styles.checkinPhoto} />
                ) : (
                  <Text style={styles.checkinEmojiBig}>{todayCheckIn.emoji}</Text>
                )}
                <View style={styles.checkedInText}>
                  <Text style={styles.checkedInTitle}>今日已打卡 ✓</Text>
                  <Text style={styles.checkedInSub}>明天继续加油！</Text>
                </View>
              </View>
            ) : (
              <View style={styles.checkinBar}>
                <View>
                  <Text style={styles.checkinTitle}>今日打卡</Text>
                  <Text style={styles.checkinSub}>今天心情怎么样？</Text>
                </View>
                {pickingEmoji ? (
                  <View style={styles.emojiRow}>
                    {CHECKIN_EMOJIS.map((e) => (
                      <TouchableOpacity key={e} onPress={() => handleEmojiCheckin(e)}>
                        <Text style={styles.emojiBtn}>{e}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity onPress={handlePhotoCheckin}>
                      <Text style={styles.emojiBtn}>📷</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.checkinCta}
                    onPress={() => setPickingEmoji(true)}
                  >
                    <Text style={styles.checkinCtaText}>选心情 →</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* ── Monthly calendar thumbnail ── */}
            <View style={styles.calCard}>
              <View style={styles.calHeader}>
                <Text style={styles.calTitle}>
                  {year}年{month + 1}月
                </Text>
                <TouchableOpacity onPress={() => router.push('/calendar')}>
                  <Text style={styles.calLink}>查看完整月历 →</Text>
                </TouchableOpacity>
              </View>
              {/* Weekday labels */}
              <View style={styles.calGrid}>
                {['一','二','三','四','五','六','日'].map((d) => (
                  <Text key={d} style={styles.calDayLabel}>{d}</Text>
                ))}
              </View>
              {/* Day cells — last 3 rows only (21 cells from the end) */}
              <View style={styles.calGrid}>
                {calendarCells.slice(-21).map((day, i) => {
                  if (day === null) return <View key={`e-${i}`} style={styles.calCell} />;
                  const dateKey = getCellKey(year, month, day);
                  const record = checkInMap[dateKey];
                  const isToday = day === todayDate;
                  return (
                    <View
                      key={dateKey}
                      style={[
                        styles.calCell,
                        isToday && styles.calCellToday,
                        !isToday && record && styles.calCellDone,
                      ]}
                    >
                      {record?.emoji ? (
                        <Text style={styles.calEmoji}>{record.emoji}</Text>
                      ) : record?.photoUri ? (
                        <Text style={styles.calEmoji}>📷</Text>
                      ) : (
                        <Text style={[styles.calDayNum, isToday && styles.calDayNumToday]}>
                          {day}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>

            {/* ── Flashcard entry ── */}
            {learningCount >= 1 && (
              <TouchableOpacity
                style={styles.flashcardBtn}
                onPress={() => router.push('/flashcard')}
                activeOpacity={0.8}
              >
                <Text style={styles.flashcardEmoji}>🗂</Text>
                <View style={styles.flashcardText}>
                  <Text style={styles.flashcardTitle}>闪卡复习</Text>
                  <Text style={styles.flashcardSub}>学习中 · {learningCount} 个词</Text>
                </View>
                <Text style={styles.flashcardChevron}>›</Text>
              </TouchableOpacity>
            )}

            {/* ── Matching review button ── */}
            {words.length >= 2 && (
              <TouchableOpacity
                style={styles.reviewBtn}
                onPress={() => router.push('/review')}
                activeOpacity={0.8}
              >
                <Text style={styles.reviewBtnEmoji}>🃏</Text>
                <View style={styles.reviewBtnText}>
                  <Text style={styles.reviewBtnTitle}>配对复习</Text>
                  <Text style={styles.reviewBtnSub}>用连线游戏巩固今日词汇</Text>
                </View>
                <Text style={styles.reviewBtnChevron}>›</Text>
              </TouchableOpacity>
            )}

            {/* ── Stats row (today only) ── */}
            <View style={styles.statsRow}>
              <StatBox label="今日已学" value={String(words.length)} suffix={`/ ${dailyGoal}`} />
              <StatBox label="完成度" value={`${Math.round((words.length / dailyGoal) * 100)}%`} />
              {topStrategy && (
                <StatBox
                  label="主要策略"
                  value={STRATEGY_LABELS[topStrategy[0] as MemoryStrategy]}
                  color={STRATEGY_COLORS[topStrategy[0] as MemoryStrategy]}
                />
              )}
            </View>

            {words.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📚</Text>
                <Text style={styles.emptyTitle}>今天还没学过词汇</Text>
                <Text style={styles.emptySub}>去搜索栏查找单词，标记为已学后会出现在这里</Text>
                <TouchableOpacity
                  style={styles.goSearchBtn}
                  onPress={() => router.push('/(tabs)/search')}
                >
                  <Text style={styles.goSearchBtnText}>开始查词</Text>
                </TouchableOpacity>
              </View>
            )}

            {words.length > 0 && (
              <Text style={styles.listHeader}>今日词汇</Text>
            )}
          </View>
        }
        renderItem={({ item, index }) => (
          <WordListItem
            item={item}
            index={index}
            onPress={() => router.push(`/word/${item.card.id}`)}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListFooterComponent={<View style={{ height: spacing.xxl }} />}
      />
    </SafeAreaView>
  );
}

function StatBox({ label, value, suffix, color }: {
  label: string; value: string; suffix?: string; color?: string;
}) {
  return (
    <View style={statStyles.box}>
      <Text style={[statStyles.value, color ? { color } : {}]}>
        {value}
        {suffix ? <Text style={statStyles.suffix}> {suffix}</Text> : null}
      </Text>
      <Text style={statStyles.label}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  box: {
    flex: 1, backgroundColor: colors.surface, borderRadius: radius.md,
    padding: spacing.md, alignItems: 'center', gap: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  value: { ...typography.titleLg, color: colors.primary },
  suffix: { ...typography.caption, color: colors.text.tertiary },
  label: { ...typography.caption, color: colors.text.tertiary, textAlign: 'center' },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, marginBottom: spacing.md },

  // Growth strip
  growthStrip: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  growthCell: { flex: 1, paddingVertical: spacing.md, alignItems: 'center', gap: 2 },
  growthCellBorder: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border },
  growthVal: { ...typography.titleMd },
  growthLabel: { ...typography.caption, color: colors.text.tertiary },

  // Check-in bar (unchecked)
  checkinBar: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkinTitle: { ...typography.titleSm, color: colors.text.inverse },
  checkinSub: { ...typography.caption, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  emojiRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  emojiBtn: { fontSize: 24 },
  checkinCta: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  checkinCtaText: { ...typography.captionBold, color: colors.text.inverse },

  // Check-in bar (checked)
  checkedInBar: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkinEmojiBig: { fontSize: 32 },
  checkinPhoto: { width: 40, height: 40, borderRadius: radius.sm },
  checkedInText: { flex: 1 },
  checkedInTitle: { ...typography.titleSm, color: colors.success },
  checkedInSub: { ...typography.caption, color: colors.text.tertiary, marginTop: 2 },

  // Calendar
  calCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calTitle: { ...typography.titleSm, color: colors.text.primary },
  calLink: { ...typography.caption, color: colors.primary },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayLabel: {
    width: '14.28%', textAlign: 'center',
    ...typography.caption, color: colors.text.tertiary, marginBottom: 4,
  },
  calCell: {
    width: '14.28%', aspectRatio: 1,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 999, marginVertical: 1,
  },
  calCellToday: { backgroundColor: colors.success },
  calCellDone: { backgroundColor: colors.primaryLight },
  calEmoji: { fontSize: 14 },
  calDayNum: { ...typography.caption, color: colors.text.tertiary },
  calDayNumToday: { color: colors.text.inverse, fontWeight: '700' },

  // Flashcard entry
  flashcardBtn: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  flashcardEmoji: { fontSize: 24 },
  flashcardText: { flex: 1 },
  flashcardTitle: { ...typography.titleSm, color: colors.text.primary },
  flashcardSub: { ...typography.caption, color: colors.text.tertiary, marginTop: 2 },
  flashcardChevron: { fontSize: 20, color: colors.text.tertiary },

  // Matching review button
  reviewBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  reviewBtnEmoji: { fontSize: 24 },
  reviewBtnText: { flex: 1 },
  reviewBtnTitle: { ...typography.titleSm, color: colors.text.inverse },
  reviewBtnSub: { ...typography.caption, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  reviewBtnChevron: { fontSize: 20, color: 'rgba(255,255,255,0.6)' },

  // Stats + word list
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  listHeader: { ...typography.titleSm, color: colors.text.secondary },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.md },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { ...typography.titleMd, color: colors.text.primary },
  emptySub: { ...typography.bodyMd, color: colors.text.secondary, textAlign: 'center' },
  goSearchBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    marginTop: spacing.sm,
  },
  goSearchBtnText: { ...typography.titleSm, color: colors.text.inverse },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add app/(tabs)/today.tsx
git commit -m "feat: add growth stats strip, daily check-in, calendar thumbnail, and flashcard entry to today tab"
```

---

## Task 6: Calendar Screen

**Files:**
- Create: `app/calendar.tsx`

- [ ] **Step 1: Create app/calendar.tsx**

```tsx
// app/calendar.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Image, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../src/store/useVocabStore';
import { colors, spacing, radius, typography } from '../src/theme';
import type { CheckInRecord } from '../src/types';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const MONTH_NAMES = ['一月','二月','三月','四月','五月','六月',
                     '七月','八月','九月','十月','十一月','十二月'];

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstWeekday(year: number, month: number): number {
  return (new Date(year, month, 1).getDay() + 6) % 7; // 0 = Monday
}

export default function CalendarScreen() {
  const router = useRouter();
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedRecord, setSelectedRecord] = useState<CheckInRecord | null>(null);

  const checkInHistory = useVocabStore(useShallow((s) => s.checkInHistory));
  const checkInMap = Object.fromEntries(checkInHistory.map((r) => [r.date, r]));

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstWeekday = getFirstWeekday(viewYear, viewMonth);
  const todayKey = dateKey(today.getFullYear(), today.getMonth(), today.getDate());

  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  // Pad to full rows
  while (cells.length % 7 !== 0) cells.push(null);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    const isCurrentMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth();
    if (isCurrentMonth) return; // don't go into the future
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const isCurrentMonth =
    viewYear === today.getFullYear() && viewMonth === today.getMonth();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Nav */}
      <View style={styles.nav}>
        <TouchableOpacity style={styles.navBack} onPress={() => router.back()}>
          <Text style={styles.navBackText}>‹ 返回</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>打卡月历</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Month navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={prevMonth} style={styles.monthNavBtn}>
            <Text style={styles.monthNavArrow}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.monthLabel}>
            {viewYear}年 {MONTH_NAMES[viewMonth]}
          </Text>
          <TouchableOpacity
            onPress={nextMonth}
            style={[styles.monthNavBtn, isCurrentMonth && styles.monthNavBtnDisabled]}
            disabled={isCurrentMonth}
          >
            <Text style={[styles.monthNavArrow, isCurrentMonth && styles.monthNavArrowDisabled]}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Weekday header */}
        <View style={styles.weekRow}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={styles.weekLabel}>{d}</Text>
          ))}
        </View>

        {/* Day grid */}
        <View style={styles.grid}>
          {cells.map((day, i) => {
            if (day === null) return <View key={`e-${i}`} style={styles.cell} />;
            const key = dateKey(viewYear, viewMonth, day);
            const record = checkInMap[key];
            const isToday = key === todayKey;
            const isFuture = new Date(viewYear, viewMonth, day) > today;

            return (
              <TouchableOpacity
                key={key}
                style={[
                  styles.cell,
                  styles.dayCell,
                  isToday && styles.dayCellToday,
                  !isToday && record && styles.dayCellDone,
                  isFuture && styles.dayCellFuture,
                ]}
                onPress={() => record && setSelectedRecord(record)}
                disabled={!record}
                activeOpacity={record ? 0.7 : 1}
              >
                {record?.emoji ? (
                  <Text style={styles.cellEmoji}>{record.emoji}</Text>
                ) : record?.photoUri ? (
                  <Text style={styles.cellEmoji}>📷</Text>
                ) : (
                  <Text style={[
                    styles.dayNum,
                    isToday && styles.dayNumToday,
                    isFuture && styles.dayNumFuture,
                  ]}>
                    {day}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
            <Text style={styles.legendLabel}>今天</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.primaryLight }]} />
            <Text style={styles.legendLabel}>已打卡</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.border }]} />
            <Text style={styles.legendLabel}>未打卡</Text>
          </View>
        </View>
      </ScrollView>

      {/* Day detail modal */}
      <Modal
        visible={!!selectedRecord}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedRecord(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedRecord(null)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalDate}>{selectedRecord?.date}</Text>
            {selectedRecord?.photoUri ? (
              <Image
                source={{ uri: selectedRecord.photoUri }}
                style={styles.modalPhoto}
                resizeMode="cover"
              />
            ) : selectedRecord?.emoji ? (
              <Text style={styles.modalEmoji}>{selectedRecord.emoji}</Text>
            ) : null}
            <TouchableOpacity style={styles.modalClose} onPress={() => setSelectedRecord(null)}>
              <Text style={styles.modalCloseText}>关闭</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const CELL_SIZE = '14.28%' as const;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  nav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface,
  },
  navBack: { width: 60 },
  navBackText: { ...typography.body, color: colors.primary },
  navTitle: { ...typography.titleMd, color: colors.text.primary },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },

  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthNavBtn: { padding: spacing.sm },
  monthNavBtnDisabled: { opacity: 0.3 },
  monthNavArrow: { fontSize: 24, color: colors.primary },
  monthNavArrowDisabled: { color: colors.text.tertiary },
  monthLabel: { ...typography.titleMd, color: colors.text.primary },

  weekRow: { flexDirection: 'row' },
  weekLabel: {
    width: CELL_SIZE, textAlign: 'center',
    ...typography.captionBold, color: colors.text.tertiary,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: CELL_SIZE, aspectRatio: 1, padding: 2 },
  dayCell: {
    alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.full,
  },
  dayCellToday: { backgroundColor: colors.success },
  dayCellDone: { backgroundColor: colors.primaryLight },
  dayCellFuture: { opacity: 0.3 },
  cellEmoji: { fontSize: 18 },
  dayNum: { ...typography.caption, color: colors.text.tertiary },
  dayNumToday: { color: colors.text.inverse, fontWeight: '700' },
  dayNumFuture: { color: colors.text.tertiary },

  legend: { flexDirection: 'row', gap: spacing.lg, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { ...typography.caption, color: colors.text.tertiary },

  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: colors.surface, borderRadius: radius.xl,
    padding: spacing.xl, alignItems: 'center', gap: spacing.lg,
    width: 260,
  },
  modalDate: { ...typography.titleSm, color: colors.text.secondary },
  modalEmoji: { fontSize: 64 },
  modalPhoto: { width: 200, height: 200, borderRadius: radius.lg },
  modalClose: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.sm,
  },
  modalCloseText: { ...typography.titleSm, color: colors.text.inverse },
});
```

- [ ] **Step 2: Commit**

```bash
git add app/calendar.tsx
git commit -m "feat: add full monthly calendar screen with check-in detail modal"
```

---

## Task 7: Flashcard Screen

**Files:**
- Create: `app/flashcard.tsx`

The screen manages a session deck of "学习中" words. Cards animate with a 3D flip; a 5-second countdown auto-flips to the answer.

- [ ] **Step 1: Create app/flashcard.tsx**

```tsx
// app/flashcard.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Animated, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../src/store/useVocabStore';
import { localLookup } from '../src/services/localLookup';
import { colors, spacing, radius, typography } from '../src/theme';
import type { WordCard } from '../src/types';

const THINK_SECONDS = 5;
const { width: SCREEN_W } = Dimensions.get('window');
const CARD_W = SCREEN_W - spacing.lg * 2;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── FlipCard ──────────────────────────────────────────────────────────────────

function FlipCard({
  card,
  isFlipped,
  secondsLeft,
  onFlip,
}: {
  card: WordCard;
  isFlipped: boolean;
  secondsLeft: number;
  onFlip: () => void;
}) {
  const flipAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(flipAnim, {
      toValue: isFlipped ? 1 : 0,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();
  }, [isFlipped]);

  const frontRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate  = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  const timerPct = secondsLeft / THINK_SECONDS;

  return (
    <TouchableOpacity activeOpacity={0.95} onPress={onFlip} style={styles.cardTouchable}>
      {/* Front */}
      <Animated.View
        style={[styles.card, styles.cardFront, { transform: [{ rotateY: frontRotate }] }]}
      >
        {/* Timer bar */}
        <View style={styles.timerTrack}>
          <View style={[styles.timerFill, { width: `${timerPct * 100}%` }]} />
        </View>
        <View style={styles.cardBody}>
          {!isFlipped && (
            <Text style={styles.timerNum}>{secondsLeft}</Text>
          )}
          <Text style={styles.cardWord}>{card.word}</Text>
          <Text style={styles.cardPhonetic}>{card.phonetic}</Text>
          <Text style={styles.tapHint}>点击翻转看答案</Text>
        </View>
      </Animated.View>

      {/* Back */}
      <Animated.View
        style={[styles.card, styles.cardBack, { transform: [{ rotateY: backRotate }] }]}
      >
        <View style={styles.cardBody}>
          <Text style={styles.cardWordSmall}>{card.word}</Text>
          <View style={styles.divider} />
          <Text style={styles.cardMeaning}>{card.chinese_meaning}</Text>
          <Text style={styles.cardMnemonic}>{card.mnemonic}</Text>
          <View style={styles.strategyBadge}>
            <Text style={styles.strategyBadgeText}>{card.primary_strategy}</Text>
          </View>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function FlashcardScreen() {
  const router = useRouter();

  const { allLearnedWords, cardCache } = useVocabStore(
    useShallow((s) => ({ allLearnedWords: s.allLearnedWords, cardCache: s.cardCache }))
  );

  // Build initial deck from learning words
  const initialDeck = useRef<WordCard[]>([]);
  if (initialDeck.current.length === 0) {
    const cards = Object.entries(allLearnedWords)
      .filter(([, v]) => v.reviewState === 'learning')
      .map(([id]) => localLookup(id) ?? (cardCache[id] ?? null))
      .filter((c): c is WordCard => c !== null);
    initialDeck.current = shuffle(cards);
  }

  const [deck, setDeck]           = useState<WordCard[]>(initialDeck.current);
  const [index, setIndex]         = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(THINK_SECONDS);
  const [gotItCount, setGotItCount]   = useState(0);
  const [notYetIds, setNotYetIds]     = useState<string[]>([]);
  const [done, setDone]               = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const flippedRef = useRef(false);

  const flipToBack = useCallback(() => {
    if (!flippedRef.current) {
      flippedRef.current = true;
      setIsFlipped(true);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }, []);

  // Start/reset timer whenever index changes
  useEffect(() => {
    if (done || deck.length === 0) return;
    flippedRef.current = false;
    setIsFlipped(false);
    setSecondsLeft(THINK_SECONDS);

    timerRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          flipToBack();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [index, done, deck.length]);

  const advance = (gotIt: boolean) => {
    const currentCard = deck[index];
    if (!gotIt) {
      setNotYetIds((prev) => [...prev, currentCard.id]);
    } else {
      setGotItCount((c) => c + 1);
    }
    const next = index + 1;
    if (next >= deck.length) {
      if (timerRef.current) clearInterval(timerRef.current);
      setDone(true);
    } else {
      setIndex(next);
    }
  };

  const replayNotYet = () => {
    const replayCards = shuffle(
      notYetIds.map((id) => localLookup(id) ?? cardCache[id] ?? null)
        .filter((c): c is WordCard => c !== null)
    );
    setDeck(replayCards);
    setIndex(0);
    setGotItCount(0);
    setNotYetIds([]);
    setDone(false);
  };

  // ── Empty state
  if (deck.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <NavBar onBack={() => router.back()} />
        <View style={styles.center}>
          <Text style={styles.bigEmoji}>🎉</Text>
          <Text style={styles.doneTitle}>没有需要复习的词</Text>
          <Text style={styles.doneSub}>把词汇标为"学习中"后就会出现在这里</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnText}>返回</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Results
  if (done) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <NavBar onBack={() => router.back()} />
        <View style={styles.center}>
          <Text style={styles.bigEmoji}>🎉</Text>
          <Text style={styles.doneTitle}>本轮复习完成</Text>
          <View style={styles.resultsRow}>
            <View style={[styles.resultBox, { borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' }]}>
              <Text style={[styles.resultNum, { color: colors.success }]}>{gotItCount}</Text>
              <Text style={styles.resultLabel}>会了</Text>
            </View>
            <View style={[styles.resultBox, { borderColor: '#FECACA', backgroundColor: '#FEF2F2' }]}>
              <Text style={[styles.resultNum, { color: colors.error }]}>{notYetIds.length}</Text>
              <Text style={styles.resultLabel}>还没会</Text>
            </View>
          </View>
          {notYetIds.length > 0 && (
            <TouchableOpacity style={styles.primaryBtn} onPress={replayNotYet}>
              <Text style={styles.primaryBtnText}>再练一轮（{notYetIds.length}个）</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.back()}>
            <Text style={styles.secondaryBtnText}>返回</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Game
  const currentCard = deck[index];
  const progress = index / deck.length;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <NavBar onBack={() => router.back()} />

      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <View style={styles.gameArea}>
        <Text style={styles.counter}>{index + 1} / {deck.length}</Text>

        <FlipCard
          card={currentCard}
          isFlipped={isFlipped}
          secondsLeft={secondsLeft}
          onFlip={flipToBack}
        />

        {isFlipped && (
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.btnNotYet} onPress={() => advance(false)}>
              <Text style={styles.btnNotYetText}>✗ 还没会</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnGotIt} onPress={() => advance(true)}>
              <Text style={styles.btnGotItText}>✓ 会了</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isFlipped && (
          <TouchableOpacity style={styles.flipBtn} onPress={flipToBack}>
            <Text style={styles.flipBtnText}>翻转看答案</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

function NavBar({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.nav}>
      <TouchableOpacity style={styles.navBackBtn} onPress={onBack}>
        <Text style={styles.navBackText}>‹ 退出</Text>
      </TouchableOpacity>
      <Text style={styles.navTitle}>学习中 · 复习</Text>
      <View style={{ width: 60 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  nav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface,
  },
  navBackBtn: { width: 60 },
  navBackText: { ...typography.body, color: colors.primary },
  navTitle: { ...typography.titleMd, color: colors.text.primary },

  progressTrack: { height: 4, backgroundColor: colors.border },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 2 },

  gameArea: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.lg, gap: spacing.lg,
  },
  counter: { ...typography.caption, color: colors.text.tertiary },

  cardTouchable: { width: CARD_W, height: 260 },
  card: {
    position: 'absolute', width: CARD_W, height: 260,
    borderRadius: radius.xl, backfaceVisibility: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08, shadowRadius: 16, elevation: 4,
  },
  cardFront: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  cardBack:  { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },

  timerTrack: { height: 4, backgroundColor: colors.border, borderRadius: 2, overflow: 'hidden' },
  timerFill:  { height: '100%', backgroundColor: colors.primary, borderRadius: 2 },

  cardBody: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.lg, gap: spacing.sm,
  },
  timerNum: { ...typography.displayLg, color: colors.primary, position: 'absolute', top: 16 },
  cardWord: { ...typography.displayLg, color: colors.text.primary, textAlign: 'center' },
  cardWordSmall: { ...typography.titleMd, color: colors.text.tertiary, textAlign: 'center' },
  cardPhonetic: { ...typography.bodyMd, color: colors.text.tertiary },
  tapHint: { ...typography.caption, color: colors.text.tertiary, marginTop: spacing.sm },
  divider: { width: 40, height: 1.5, backgroundColor: colors.border },
  cardMeaning: { ...typography.titleLg, color: colors.text.primary, textAlign: 'center' },
  cardMnemonic: {
    ...typography.caption, color: colors.text.secondary,
    textAlign: 'center', lineHeight: 18,
  },
  strategyBadge: {
    backgroundColor: colors.primaryLight, borderRadius: radius.full,
    paddingHorizontal: spacing.sm, paddingVertical: 2, marginTop: spacing.xs,
  },
  strategyBadgeText: { ...typography.caption, color: colors.primary, fontWeight: '600' },

  actionRow: { flexDirection: 'row', gap: spacing.md, width: '100%' },
  btnNotYet: {
    flex: 1, padding: spacing.md, borderRadius: radius.md,
    backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FECACA',
    alignItems: 'center',
  },
  btnNotYetText: { ...typography.titleSm, color: colors.error },
  btnGotIt: {
    flex: 1, padding: spacing.md, borderRadius: radius.md,
    backgroundColor: '#F0FDF4', borderWidth: 1.5, borderColor: '#BBF7D0',
    alignItems: 'center',
  },
  btnGotItText: { ...typography.titleSm, color: colors.success },
  flipBtn: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    paddingVertical: spacing.md, paddingHorizontal: spacing.xl,
  },
  flipBtnText: { ...typography.titleSm, color: colors.text.inverse },

  // Empty / done
  center: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.xl, gap: spacing.lg,
  },
  bigEmoji: { fontSize: 64 },
  doneTitle: { ...typography.displayMd, color: colors.text.primary },
  doneSub: { ...typography.bodyMd, color: colors.text.secondary, textAlign: 'center' },
  resultsRow: { flexDirection: 'row', gap: spacing.md, width: '100%' },
  resultBox: {
    flex: 1, alignItems: 'center', padding: spacing.lg,
    borderRadius: radius.md, borderWidth: 1,
  },
  resultNum: { ...typography.displayMd },
  resultLabel: { ...typography.caption, color: colors.text.secondary },
  primaryBtn: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    paddingVertical: spacing.md, paddingHorizontal: spacing.xl,
    width: '100%', alignItems: 'center',
  },
  primaryBtnText: { ...typography.titleSm, color: colors.text.inverse },
  secondaryBtn: {
    backgroundColor: 'transparent', borderRadius: radius.full,
    borderWidth: 1.5, borderColor: colors.border,
    paddingVertical: spacing.md, paddingHorizontal: spacing.xl,
    width: '100%', alignItems: 'center',
  },
  secondaryBtnText: { ...typography.titleSm, color: colors.text.secondary },
});
```

- [ ] **Step 2: Verify TypeScript compiles cleanly**

Run: `npx tsc --noEmit`

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add app/flashcard.tsx
git commit -m "feat: add flashcard screen with 5s auto-flip countdown and session results"
```

---

## Manual Verification Checklist

After all tasks are complete, start the app and verify:

- [ ] **Growth stats strip**: Learn a new word → 累计已学词 increments; mastered words reduce 待学词汇
- [ ] **Check-in**: Tap "选心情 →", pick emoji → bar turns to checked state with emoji shown; reopen app → still checked in
- [ ] **Check-in photo**: Tap 📷 → photo picker opens → selected photo appears in bar and calendar
- [ ] **Calendar thumbnail**: Today shows green circle; checked-in days show emoji
- [ ] **Full calendar**: Tap "查看完整月历 →" → `/calendar` opens; ‹ / › navigation works; tapping a checked-in day shows modal
- [ ] **Flashcard entry**: Learn ≥ 1 word → flashcard button appears in today tab
- [ ] **Flashcard front**: Card shows word + phonetic + countdown; countdown auto-flips at 0
- [ ] **Flashcard back**: Shows meaning + mnemonic; "✓ 会了" advances; "✗ 还没会" queues for repeat
- [ ] **Flashcard results**: Correct counts shown; "再练一轮" only shows if there are not-yet cards
- [ ] **Word detail**: Review state buttons show for past-day words (not just today's); only 学习中 / 已掌握; marking 已掌握 removes word from flashcard deck
- [ ] **Streak**: Unchanged — existing streak logic unaffected
