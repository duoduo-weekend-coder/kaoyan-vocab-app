import { AIService, WordCard, DailyPassage } from '../types';

const BACKEND_URL =
  (process.env.EXPO_PUBLIC_BACKEND_URL ?? 'http://localhost:3001').replace(/\/$/, '');

async function proxyPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return data;
}

function fallbackCard(word: string, error: string): WordCard {
  const w = word.trim().toLowerCase();
  return {
    id: w,
    word: w,
    phonetic: `/${w}/`,
    chinese_meaning: '（后端代理不可用）',
    primary_strategy: 'roots-etymology',
    strategy_reason: `后端服务未启动或请求失败：${error}`,
    mnemonic: '请确认后端服务已启动（npm run server:dev），然后重试。',
    example_sentence: 'Start the backend proxy with "npm run server:dev" to enable AI content.',
  };
}

function fallbackPassage(error: string): DailyPassage {
  return {
    title: '后端代理不可用',
    passage: `无法连接后端服务。错误：${error}\n\n运行以下命令启动代理服务器后重试：\n\nnpm run server:dev`,
    highlighted_words: [],
    chinese_summary: '后端代理服务未启动，请运行 npm run server:dev 启动服务器后重试。',
  };
}

export const proxyAIService: AIService = {
  async lookupWord(word: string): Promise<WordCard> {
    try {
      return await proxyPost<WordCard>('/api/lookup', { word });
    } catch (err) {
      return fallbackCard(word, err instanceof Error ? err.message : 'Unknown error');
    }
  },

  async generateDailyPassage(words: WordCard[]): Promise<DailyPassage> {
    try {
      return await proxyPost<DailyPassage>('/api/passage', { words });
    } catch (err) {
      return fallbackPassage(err instanceof Error ? err.message : 'Unknown error');
    }
  },
};
