import { WordCard } from '../types';

// Lazy-loaded so startup doesn't block on a large JSON parse
let db: Record<string, WordCard> | null = null;

function getDb(): Record<string, WordCard> {
  if (!db) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    db = require('../data/kaoyan-words.json') as Record<string, WordCard>;
  }
  return db;
}

export function localLookup(word: string): WordCard | null {
  return getDb()[word.trim().toLowerCase()] ?? null;
}
