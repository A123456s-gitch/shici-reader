import { describe, expect, it } from 'vitest';
import { chunkText, isAiConfigured } from './translate';
import type { Settings } from '../types';

const baseSettings: Settings = {
  accent: 'en-US',
  rate: 1,
  autoSpeak: true,
  defaultRepeat: 3,
  fontSize: 19,
  translationMode: 'ai',
  aiBaseUrl: 'https://api.deepseek.com',
  aiApiKey: '',
  aiModel: 'deepseek-chat',
};

describe('chunkText', () => {
  it('keeps short text in one chunk', () => {
    expect(chunkText('The quiet power of reading.')).toEqual(['The quiet power of reading.']);
  });

  it('splits long text on word boundaries under the limit', () => {
    const words = Array.from({ length: 240 }, (_, index) => `word${index}`);
    const text = words.join(' ');
    const chunks = chunkText(text, 120);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 120)).toBe(true);
    expect(chunks.join(' ')).toBe(text);
  });

  it('returns no chunks for whitespace', () => {
    expect(chunkText('   ')).toEqual([]);
  });
});

describe('AI configuration', () => {
  it('requires a base URL, model and key', () => {
    expect(isAiConfigured(baseSettings)).toBe(false);
    expect(isAiConfigured({ ...baseSettings, aiApiKey: 'sk-test' })).toBe(true);
    expect(isAiConfigured({ ...baseSettings, aiApiKey: '   ' })).toBe(false);
    expect(isAiConfigured({ ...baseSettings, aiApiKey: 'sk-test', aiModel: '' })).toBe(false);
  });
});
