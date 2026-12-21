export type ArticleSource = 'sample' | 'paste' | 'file';

export interface Article {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt?: number;
  /** Reading progress from 0 to 1. */
  progress: number;
  source: ArticleSource;
}

export interface WordEntry {
  id: string;
  word: string;
  base?: string;
  translation: string;
  phonetic?: string;
  definition?: string;
  example?: string;
  articleId?: string;
  articleTitle?: string;
  createdAt: number;
}

export interface SentenceEntry {
  id: string;
  text: string;
  translation: string;
  articleId?: string;
  articleTitle?: string;
  createdAt: number;
}

export type Accent = 'en-US' | 'en-GB';
export type RepeatMode = 1 | 3 | 5 | 'inf';
export type TranslationMode = 'free' | 'ai';

export interface Settings {
  accent: Accent;
  /** Normal reading speed, 0.6 - 1.2. */
  rate: number;
  autoSpeak: boolean;
  defaultRepeat: RepeatMode;
  fontSize: number;
  translationMode: TranslationMode;
  aiBaseUrl: string;
  aiApiKey: string;
  aiModel: string;
}

export type LookupSource = 'offline' | 'online' | 'ai' | 'cache';

export interface WordLookupResult {
  word: string;
  base?: string;
  translation: string;
  phonetic?: string;
  definition?: string;
  example?: string;
  source: LookupSource;
  notice?: string;
}

export interface SentenceLookupResult {
  translation: string;
  source: LookupSource;
  notice?: string;
}

export type LookupRequest =
  | {
      uid: string;
      kind: 'word';
      word: string;
      articleId?: string;
      articleTitle?: string;
      prefill?: WordLookupResult;
      sentenceIndex?: number;
      tokenIndex?: number;
    }
  | {
      uid: string;
      kind: 'sentence';
      text: string;
      articleId?: string;
      articleTitle?: string;
      prefill?: SentenceLookupResult;
      sentenceIndex?: number;
    };

export interface PlayerState {
  playing: boolean;
  /** The request that is currently playing. */
  uid?: string;
  /** Which speed mode is active. */
  speed?: 'normal' | 'slow';
  /** How many repetitions have been completed in the current run. */
  completed: number;
  /** Total repetitions, or 'inf'. */
  repeat?: RepeatMode;
}
