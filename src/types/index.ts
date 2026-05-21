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

export type StudyModeType = 'letter' | 'sequential';
export interface StudyMode {
  type: StudyModeType;
  letter?: string; // set when type === 'letter'
}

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
