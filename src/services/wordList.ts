import { WordCard } from '../types';

let allIds: string[] | null = null;

function getDb(): Record<string, WordCard> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('../data/kaoyan-words.json') as Record<string, WordCard>;
}

export function getAllWordIds(): string[] {
  if (!allIds) {
    allIds = Object.keys(getDb());
  }
  return allIds;
}

export function getWordsByLetter(letter: string): string[] {
  const l = letter.toLowerCase();
  return getAllWordIds()
    .filter((id) => id.startsWith(l))
    .sort();
}

export function getAvailableLetters(): string[] {
  const ids = getAllWordIds();
  const seen = new Set<string>();
  for (const id of ids) {
    if (id[0]) seen.add(id[0].toUpperCase());
  }
  return Array.from(seen).sort();
}
