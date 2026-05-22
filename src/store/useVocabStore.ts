// src/store/useVocabStore.ts
import { create } from 'zustand';
import {
  WordCard, LearnedWord, DailyStats, DailyPassage,
  AllLearnedWords, CheckInHistory, CheckInRecord,
  DEFAULT_DAILY_GOAL, ReviewState, StudyMode, isValidCard,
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
  loadStudyMode, saveStudyMode,
} from '../services/storage';

interface VocabState {
  todayStats: DailyStats;
  hydrated: boolean;
  dailyGoal: number;
  cardCache: Record<string, WordCard>;
  allLearnedWords: AllLearnedWords;
  checkInHistory: CheckInHistory;
  studyMode: StudyMode | null;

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
  setStudyMode: (mode: StudyMode | null) => Promise<void>;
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
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
  studyMode: null,
  streak: 0,
  longestStreak: 0,
  streakLastDate: '',
  goalJustCompleted: false,
  currentCard: null,
  lookupLoading: false,
  lookupError: null,
  passageLoading: false,

  hydrate: async () => {
    const [saved, savedGoal, savedStreak, persistedCache, allLearned, checkIns, studyModeData] =
      await Promise.all([
        loadTodayStats(),
        loadDailyGoal(),
        loadStreakData(),
        loadCardCache(),
        loadAllLearnedWords(),
        loadCheckInHistory(),
        loadStudyMode(),
      ]);
    const stats = saved && saved.date === todayDateKey() ? saved : freshStats();
    const goal = savedGoal ?? DEFAULT_DAILY_GOAL;
    const cardCache: Record<string, WordCard> = { ...(persistedCache ?? {}) };
    for (const lw of stats.learnedWords) cardCache[lw.card.id] = lw.card;

    // Backfill: words learned before allLearnedWords was introduced won't be in allLearned yet
    let nextAllLearned = { ...allLearned };
    let backfilled = false;
    for (const lw of stats.learnedWords) {
      if (!nextAllLearned[lw.card.id]) {
        nextAllLearned[lw.card.id] = { reviewState: lw.reviewState ?? 'learning', learnedAt: lw.learnedAt };
        backfilled = true;
      }
    }
    if (backfilled) saveAllLearnedWords(nextAllLearned);

    set({
      todayStats: stats,
      dailyGoal: goal,
      cardCache,
      allLearnedWords: nextAllLearned,
      checkInHistory: checkIns,
      studyMode: studyModeData,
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

  setStudyMode: async (mode: StudyMode | null) => {
    set({ studyMode: mode });
    await saveStudyMode(mode);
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
    const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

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
