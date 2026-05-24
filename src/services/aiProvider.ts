import { AIService } from '../types';
import { mockAIService } from './mockAI';
import { geminiAIService } from './geminiAI';
import { proxyAIService } from './proxyAI';

export type AIMode = 'mock' | 'gemini' | 'proxy';

export function getAIMode(): AIMode {
  const mode = process.env.EXPO_PUBLIC_AI_MODE;
  if (mode === 'gemini') return 'gemini';
  if (mode === 'proxy') return 'proxy';
  return 'mock';
}

export function getAIService(): AIService {
  const mode = getAIMode();
  if (mode === 'gemini') return geminiAIService;
  if (mode === 'proxy') return proxyAIService;
  return mockAIService;
}
