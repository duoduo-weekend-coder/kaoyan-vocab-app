import { AIService, WordCard, DailyPassage } from '../types';

const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

function stripMarkdown(text: string): string {
  return text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

function parseJSON<T>(text: string): T {
  return JSON.parse(stripMarkdown(text)) as T;
}

async function geminiPost(prompt: string): Promise<string> {
  if (!API_KEY) throw new Error('EXPO_PUBLIC_GEMINI_API_KEY is not set');
  const res = await fetch(`${GEMINI_URL}?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

function fallbackCard(word: string): WordCard {
  const w = word.trim().toLowerCase();
  return {
    id: w,
    word: w,
    phonetic: `/${w}/`,
    chinese_meaning: '（Gemini 未配置）',
    primary_strategy: 'roots-etymology',
    strategy_reason:
      '请在项目根目录创建 .env 文件并设置 EXPO_PUBLIC_GEMINI_API_KEY，然后重启 Expo。',
    mnemonic:
      '配置 API 密钥后，Gemini 将为你生成个性化助记词。参考 .env.example 文件了解详情。',
    example_sentence:
      'Add EXPO_PUBLIC_GEMINI_API_KEY to .env and restart Expo to enable AI-generated content.',
  };
}

function fallbackPassage(reason: 'no-key' | 'error'): DailyPassage {
  if (reason === 'no-key') {
    return {
      title: 'Gemini 未配置',
      passage:
        '请在项目根目录创建 .env 文件，添加以下内容：\n\nEXPO_PUBLIC_AI_MODE=gemini\nEXPO_PUBLIC_GEMINI_API_KEY=your_api_key_here\n\n然后重启 Expo 开发服务器。获取 API 密钥请访问 Google AI Studio。',
      highlighted_words: [],
      chinese_summary:
        '配置 Gemini API 密钥后，AI 将自动使用你今天学过的所有词汇，生成一篇定制阅读段落。',
    };
  }
  return {
    title: 'Gemini 生成失败',
    passage:
      'Failed to generate the passage. Please check your API key and network connection, then try regenerating.',
    highlighted_words: [],
    chinese_summary: '生成失败，请检查 API 密钥和网络连接，然后点击"重新生成"重试。',
  };
}

export const geminiAIService: AIService = {
  async lookupWord(word: string): Promise<WordCard> {
    if (!API_KEY) return fallbackCard(word);

    const w = word.trim().toLowerCase();
    const prompt = `You are a vocabulary expert helping Chinese kaoyan (graduate entrance exam) students learn English.

Return a JSON object for the English word "${w}" with exactly these fields:
{
  "id": "${w}",
  "word": "${w}",
  "phonetic": "/IPA transcription/",
  "chinese_meaning": "part of speech + Chinese meaning, e.g. adj. 短暂的；转瞬即逝的",
  "primary_strategy": "the single best strategy from: similar-sound, roots-etymology, confusing-pair, collocation, scene-sentence, image-association, story-chaining, word-family",
  "strategy_reason": "1-2 sentences in Chinese explaining why this strategy fits this word best",
  "mnemonic": "vivid, concrete mnemonic in Chinese (2-3 sentences), designed for Chinese learners",
  "example_sentence": "one natural English sentence using the word in an academic or everyday context"
}

Choose the strategy that makes this specific word most memorable for a Chinese student. Return only valid JSON, no markdown.`;

    try {
      const text = await geminiPost(prompt);
      const card = parseJSON<WordCard>(text);
      return { ...card, id: w, word: w };
    } catch {
      return fallbackCard(word);
    }
  },

  async generateDailyPassage(words: WordCard[]): Promise<DailyPassage> {
    if (!API_KEY) return fallbackPassage('no-key');

    const wordList = words.slice(0, 20).map((w) => w.word);
    const prompt = `You are a vocabulary coach for Chinese kaoyan exam students. Write an inspiring English reading passage using these vocabulary words: ${wordList.join(', ')}.

Return a JSON object with exactly these fields:
{
  "title": "a short, evocative English title (4-8 words)",
  "passage": "a 250-350 word passage that naturally uses as many of the provided words as possible. Separate paragraphs with \\n\\n. The passage should have a clear theme relevant to studying, growth, or perseverance.",
  "highlighted_words": ["array of words from the provided list that actually appear in the passage"],
  "chinese_summary": "3-4 sentence Chinese summary of the passage's themes and key insights for the student"
}

Return only valid JSON, no markdown fences.`;

    try {
      const text = await geminiPost(prompt);
      return parseJSON<DailyPassage>(text);
    } catch {
      return fallbackPassage('error');
    }
  },
};
