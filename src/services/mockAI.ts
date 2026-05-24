import { AIService, WordCard, DailyPassage, MemoryStrategy } from '../types';
import { WORD_MAP, SEED_WORDS } from '../data/seedWords';

const STRATEGIES: MemoryStrategy[] = [
  'similar-sound',
  'roots-etymology',
  'confusing-pair',
  'collocation',
  'scene-sentence',
  'image-association',
  'story-chaining',
  'word-family',
];

function pickStrategy(): MemoryStrategy {
  return STRATEGIES[Math.floor(Math.random() * STRATEGIES.length)];
}

function makeFallbackCard(word: string): WordCard {
  const strategy = pickStrategy();
  return {
    id: word.toLowerCase(),
    word: word.toLowerCase(),
    phonetic: `/${word.toLowerCase()}/`,
    chinese_meaning: `（暂无释义 — 请连接 AI 服务）`,
    primary_strategy: strategy,
    strategy_reason: `这个词适合用${strategy}策略记忆（AI 服务连接后将生成详细说明）。`,
    mnemonic: `示例助记词将在 AI 服务接入后生成。`,
    example_sentence: `This word will have a real example sentence once the AI service is connected.`,
  };
}

export const mockAIService: AIService = {
  async lookupWord(word: string): Promise<WordCard> {
    await delay(600);

    const normalized = word.trim().toLowerCase();
    const found = WORD_MAP[normalized];
    if (found) return found;

    // For words not in the seed set, find a partial match or return fallback
    const partial = SEED_WORDS.find((w) =>
      w.word.toLowerCase().startsWith(normalized.slice(0, 4))
    );
    if (partial && normalized.length >= 4) return { ...partial, id: normalized, word: normalized };

    return makeFallbackCard(word);
  },

  async generateDailyPassage(words: WordCard[]): Promise<DailyPassage> {
    await delay(1200);

    const wordList = words.slice(0, 20).map((w) => w.word);
    const highlighted = wordList.slice(0, 12);

    const passage = buildSamplePassage(highlighted);

    return {
      title: 'The Road Less Traveled',
      passage,
      highlighted_words: highlighted,
      chinese_summary:
        '这篇文章讲述了坚持与成长的主题。一个学生在备考过程中逐渐理解：真正的进步源于每天持之以恒的努力，而不是等待完美时机。文章运用了今日所学词汇，帮助你在真实语境中巩固记忆。',
    };
  },
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildSamplePassage(words: string[]): string {
  const wordSet = new Set(words);

  const lines = [
    `The most ${wordSet.has('tenacious') ? 'tenacious' : 'determined'} students are not those who never struggle—they are the ones who refuse to give up when the path grows difficult.`,
    ``,
    `Consider the ${wordSet.has('ephemeral') ? 'ephemeral' : 'fleeting'} nature of motivation. It arrives like a gust of wind and disappears just as quickly. What sustains a learner through months of preparation is not a feeling, but a habit.`,
    ``,
    `A ${wordSet.has('meticulous') ? 'meticulous' : 'careful'} approach to vocabulary study means reviewing words in context, not in isolation. The student who ${wordSet.has('scrutinize') ? 'scrutinizes' : 'examines'} each new word—its roots, its collocations, the scene it belongs to—will remember it far longer than one who reads the definition once and moves on.`,
    ``,
    `Great communicators are not born ${wordSet.has('eloquent') ? 'eloquent' : 'articulate'}. They become so through deliberate practice. Every passage you read, every sentence you imitate, every word you ${wordSet.has('scrutinize') ? 'scrutinize' : 'study'} builds the foundation of expression.`,
    ``,
    `Knowledge, once ${wordSet.has('ubiquitous') ? 'ubiquitous' : 'widespread'} in your thinking, changes the way you read the world. A single well-chosen word can make an argument more ${wordSet.has('eloquent') ? 'eloquent' : 'compelling'}, a story more vivid, and an essay more ${wordSet.has('meticulous') ? 'meticulous' : 'precise'}.`,
    ``,
    `Do not ${wordSet.has('procrastinate') ? 'procrastinate' : 'delay'}. The exam date is fixed. But your vocabulary is not—it grows with every word you choose to learn today.`,
  ];

  return lines.join('\n');
}
