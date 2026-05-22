import AsyncStorage from '@react-native-async-storage/async-storage';
import { AllLearnedWords, CheckInHistory, DailyStats, StudyMode, WordCard } from '../types';

const STATS_KEY       = 'kaoyan:daily_stats';
const GOAL_KEY        = 'kaoyan:daily_goal';
const STREAK_KEY      = 'kaoyan:streak';
const CARD_CACHE_KEY  = 'kaoyan:card_cache';

export interface StreakData {
  current:  number;
  longest:  number;
  lastDate: string; // YYYY-MM-DD of the most recent study session
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function loadTodayStats(): Promise<DailyStats | null> {
  try {
    const raw = await AsyncStorage.getItem(`${STATS_KEY}:${todayKey()}`);
    return raw ? (JSON.parse(raw) as DailyStats) : null;
  } catch {
    return null;
  }
}

export async function saveTodayStats(stats: DailyStats): Promise<void> {
  try {
    await AsyncStorage.setItem(`${STATS_KEY}:${stats.date}`, JSON.stringify(stats));
  } catch {
    // silently fail — UI shows optimistic state
  }
}

export async function clearTodayStats(): Promise<void> {
  try {
    await AsyncStorage.removeItem(`${STATS_KEY}:${todayKey()}`);
  } catch {
    // ignore
  }
}

export async function loadDailyGoal(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(GOAL_KEY);
    const n = raw ? parseInt(raw, 10) : null;
    return n && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export async function saveDailyGoal(goal: number): Promise<void> {
  try {
    await AsyncStorage.setItem(GOAL_KEY, String(goal));
  } catch {
    // ignore
  }
}

export async function loadStreakData(): Promise<StreakData | null> {
  try {
    const raw = await AsyncStorage.getItem(STREAK_KEY);
    return raw ? (JSON.parse(raw) as StreakData) : null;
  } catch {
    return null;
  }
}

export async function saveStreakData(data: StreakData): Promise<void> {
  try {
    await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export async function loadCardCache(): Promise<Record<string, WordCard> | null> {
  try {
    const raw = await AsyncStorage.getItem(CARD_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, WordCard>) : null;
  } catch {
    return null;
  }
}

export async function saveCardCache(cache: Record<string, WordCard>): Promise<void> {
  try {
    await AsyncStorage.setItem(CARD_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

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
  } catch {
    // silently fail — UI shows optimistic state
  }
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
  } catch {
    // silently fail — UI shows optimistic state
  }
}

const STUDY_MODE_KEY = 'kaoyan:study_mode';

export async function loadStudyMode(): Promise<StudyMode | null> {
  try {
    const raw = await AsyncStorage.getItem(STUDY_MODE_KEY);
    return raw ? (JSON.parse(raw) as StudyMode) : null;
  } catch {
    return null;
  }
}

export async function saveStudyMode(mode: StudyMode | null): Promise<void> {
  try {
    if (mode === null) {
      await AsyncStorage.removeItem(STUDY_MODE_KEY);
    } else {
      await AsyncStorage.setItem(STUDY_MODE_KEY, JSON.stringify(mode));
    }
  } catch {
    // silently fail
  }
}
