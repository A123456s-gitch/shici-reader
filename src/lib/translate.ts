import { cacheGet, cacheKey, cacheSet } from './cache';
import { decodeHtmlEntities } from './articles';
import { lookupLocalWord } from './dictionary';
import { normalizeWordKey } from './id';
import type {
  SentenceLookupResult,
  Settings,
  WordLookupResult,
} from '../types';

const MYMEMORY_ENDPOINT = 'https://api.mymemory.translated.net/get';
const DICTIONARY_ENDPOINT = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const CHUNK_LIMIT = 450;

class ServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServiceError';
  }
}

interface OnlineDictionaryData {
  phonetic?: string;
  definition?: string;
  example?: string;
}

export function isAiConfigured(settings: Settings): boolean {
  return Boolean(settings.aiApiKey.trim() && settings.aiBaseUrl.trim() && settings.aiModel.trim());
}

function aiEndpoint(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, '');
  return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}

function isAbortError(error: unknown): boolean {
  return (
    (typeof DOMException !== 'undefined' && error instanceof DOMException && error.name === 'AbortError') ||
    (typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError')
  );
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, timeoutMs);
  const onAbort = () => controller.abort(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
  if (signal) {
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function requestJson<T>(
  url: string,
  init: RequestInit = {},
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const { timeoutMs = 12000, signal } = options;
  try {
    const response = await fetchWithTimeout(url, init, timeoutMs, signal);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const raw = await response.text();
    if (!response.ok) {
      let detail = '';
      try {
        const parsed = JSON.parse(raw) as {
          error?: { message?: string } | string;
          message?: string;
        };
        if (typeof parsed.error === 'string') detail = parsed.error;
        else if (parsed.error?.message) detail = parsed.error.message;
        else if (parsed.message) detail = parsed.message;
      } catch {
        detail = '';
      }
      if (response.status === 401 || response.status === 403) {
        throw new ServiceError('API 密钥无效或没有访问权限。');
      }
      if (response.status === 429) {
        throw new ServiceError('请求过于频繁，请稍后再试。');
      }
      throw new ServiceError(`翻译服务返回错误（${response.status}）${detail ? `：${detail}` : ''}`);
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new ServiceError('翻译服务返回了无法识别的内容。');
    }
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (error instanceof ServiceError) throw error;
    const name = (error as { name?: string } | null)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new ServiceError('请求超时，请检查网络后重试。');
    }
    throw new ServiceError('网络连接失败，请检查网络后重试。');
  }
}

export function chunkText(text: string, limit = CHUNK_LIMIT): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= limit) return [cleaned];

  const chunks: string[] = [];
  let remaining = cleaned;
  while (remaining.length > limit) {
    let cut = remaining.lastIndexOf(' ', limit);
    if (cut < Math.floor(limit * 0.5)) cut = limit;
    const chunk = remaining.slice(0, cut).trim();
    if (chunk) chunks.push(chunk);
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function translateFree(text: string, signal?: AbortSignal): Promise<string> {
  const chunks = chunkText(text);
  if (chunks.length === 0) throw new ServiceError('没有可翻译的内容。');

  const translations: string[] = [];
  for (const chunk of chunks) {
    throwIfAborted(signal);
    const url = `${MYMEMORY_ENDPOINT}?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent('en|zh-CN')}`;
    const data = await requestJson<{
      responseData?: { translatedText?: string };
      responseStatus?: number | string;
      quotaFinished?: boolean;
    }>(url, {}, { timeoutMs: 12000, signal });

    const translated = data.responseData?.translatedText;
    if (data.quotaFinished || (typeof translated === 'string' && /MYMEMORY WARNING/i.test(translated))) {
      throw new ServiceError('免费翻译今日额度已用完，可以稍后再试，或在设置中改用 AI 翻译。');
    }
    if (Number(data.responseStatus) !== 200 || typeof translated !== 'string' || !translated.trim()) {
      throw new ServiceError('免费翻译暂时没有返回结果，请稍后重试。');
    }
    translations.push(decodeHtmlEntities(translated).trim());
  }
  return translations.join('');
}

async function fetchDictionaryData(
  word: string,
  signal?: AbortSignal,
): Promise<OnlineDictionaryData | undefined> {
  try {
    throwIfAborted(signal);
    const data = await requestJson<unknown>(
      `${DICTIONARY_ENDPOINT}${encodeURIComponent(word)}`,
      {},
      { timeoutMs: 10000, signal },
    );
    if (!Array.isArray(data) || data.length === 0) return undefined;

    const entry = data[0] as {
      phonetic?: string;
      phonetics?: Array<{ text?: string }>;
      meanings?: Array<{
        partOfSpeech?: string;
        definitions?: Array<{ definition?: string; example?: string }>;
      }>;
    };

    const phonetic =
      entry.phonetic?.trim() ||
      entry.phonetics?.find((item) => item.text?.trim())?.text?.trim() ||
      undefined;

    const definitions: string[] = [];
    let example: string | undefined;
    for (const meaning of entry.meanings ?? []) {
      for (const item of meaning.definitions ?? []) {
        if (item.definition) {
          definitions.push(
            `${meaning.partOfSpeech ? `${meaning.partOfSpeech}. ` : ''}${item.definition.trim()}`,
          );
        }
        if (!example && item.example) example = item.example.trim();
        if (definitions.length >= 2) break;
      }
      if (definitions.length >= 2) break;
    }

    return {
      phonetic,
      definition: definitions.length ? definitions.join('\n') : undefined,
      example,
    };
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    // The dictionary is an optional enhancement; the Chinese translation is essential.
    return undefined;
  }
}

interface FreeWordParts {
  translation: string;
  dictionary?: OnlineDictionaryData;
}

async function freeLookupParts(word: string, signal?: AbortSignal): Promise<FreeWordParts> {
  const [translationResult, dictionaryResult] = await Promise.allSettled([
    translateFree(word, signal),
    fetchDictionaryData(normalizeWordKey(word), signal),
  ]);

  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (translationResult.status === 'rejected') {
    const error = translationResult.reason;
    if (isAbortError(error)) throw error;
    throw error instanceof Error ? error : new ServiceError('在线翻译暂时不可用。');
  }

  return {
    translation: translationResult.value,
    dictionary: dictionaryResult.status === 'fulfilled' ? dictionaryResult.value : undefined,
  };
}

async function callAi(
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  settings: Settings,
  signal?: AbortSignal,
): Promise<string> {
  if (!isAiConfigured(settings)) throw new ServiceError('请先在设置中填写 AI 接口地址、模型和密钥。');
  const data = await requestJson<{
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  }>(
    aiEndpoint(settings.aiBaseUrl),
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.aiApiKey.trim()}`,
      },
      body: JSON.stringify({
        model: settings.aiModel.trim(),
        temperature: 0.2,
        stream: false,
        messages,
      }),
    },
    { timeoutMs: 30000, signal },
  );
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new ServiceError('AI 接口没有返回内容，请检查模型名称和接口地址。');
  }
  return content.trim();
}

function parseJsonObject(content: string): Record<string, unknown> | null {
  let text = content.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first >= 0 && last > first) text = text.slice(first, last + 1);
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

async function aiLookupWord(
  word: string,
  settings: Settings,
  signal?: AbortSignal,
): Promise<WordLookupResult> {
  const content = await callAi(
    [
      {
        role: 'system',
        content:
          'You are a concise learner\'s dictionary for Chinese-speaking English learners. Always reply with a single JSON object and nothing else.',
      },
      {
        role: 'user',
        content: [
          `English word: ${word}`,
          'Return JSON with exactly these keys:',
          '{"translation":"Simplified Chinese meanings with part-of-speech labels, e.g. v. 阅读；n. 读物","phonetic":"IPA in slashes or empty string","definition":"one short learner-friendly English definition, at most 25 words","example":"one natural English example sentence using this word"}',
          'Keep the translation accurate and concise. Do not add markdown fences or commentary.',
        ].join('\n'),
      },
    ],
    settings,
    signal,
  );

  const parsed = parseJsonObject(content);
  if (!parsed) throw new ServiceError('AI 返回的内容格式不正确。');
  const translation = asText(parsed.translation);
  if (!translation) throw new ServiceError('AI 没有返回中文释义。');

  return {
    word,
    translation,
    phonetic: asText(parsed.phonetic) || undefined,
    definition: asText(parsed.definition) || undefined,
    example: asText(parsed.example) || undefined,
    source: 'ai',
  };
}

async function aiTranslateSentence(
  text: string,
  settings: Settings,
  signal?: AbortSignal,
): Promise<string> {
  const content = await callAi(
    [
      {
        role: 'system',
        content:
          'You are a careful English-to-Simplified-Chinese translator. Reply with a single JSON object and nothing else.',
      },
      {
        role: 'user',
        content: [
          'Translate the following English text into natural, accurate Simplified Chinese. Preserve names, terminology, and the original tone.',
          'Return JSON only: {"translation":"中文译文"}',
          '',
          text,
        ].join('\n'),
      },
    ],
    settings,
    signal,
  );

  const parsed = parseJsonObject(content);
  const translation = asText(parsed?.translation);
  if (!translation) throw new ServiceError('AI 返回的译文格式不正确。');
  return translation;
}

function withNotice<T extends WordLookupResult | SentenceLookupResult>(
  result: T,
  notice?: string,
): T {
  return (notice ? { ...result, notice } : result) as T;
}

function readableError(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

async function onlineWordLookup(word: string, signal?: AbortSignal): Promise<WordLookupResult> {
  const parts = await freeLookupParts(word.replace(/[’‘]/g, "'"), signal);
  return {
    word,
    translation: parts.translation,
    phonetic: parts.dictionary?.phonetic,
    definition: parts.dictionary?.definition,
    example: parts.dictionary?.example,
    source: 'online',
  };
}

export async function lookupWord(
  rawWord: string,
  settings: Settings,
  signal?: AbortSignal,
): Promise<WordLookupResult> {
  const displayWord = rawWord.trim();
  if (!displayWord) throw new ServiceError('没有可查询的单词。');
  throwIfAborted(signal);

  const local = await lookupLocalWord(displayWord);
  throwIfAborted(signal);
  if (local) {
    return {
      word: displayWord,
      base: local.base,
      translation: local.translation,
      phonetic: local.phonetic,
      definition: local.definition,
      source: 'offline',
    };
  }

  const mode = settings.translationMode;
  const modeKey = mode === 'ai' ? `${settings.aiBaseUrl.trim()}|${settings.aiModel.trim()}` : '';
  const key = cacheKey(`word-${mode}`, `${modeKey}|${displayWord.toLowerCase()}`);
  const cached = cacheGet<WordLookupResult>(key);
  if (cached) return { ...cached, word: displayWord, source: 'cache', notice: undefined };

  let notice: string | undefined;
  let result: WordLookupResult | null = null;

  if (mode === 'ai') {
    if (isAiConfigured(settings)) {
      try {
        result = await aiLookupWord(displayWord, settings, signal);
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        notice = 'AI 接口暂时不可用，已改用免费翻译。';
      }
    } else {
      notice = 'AI 接口尚未配置，已使用免费翻译。';
    }

    if (!result) {
      try {
        result = await onlineWordLookup(displayWord, signal);
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        const message = readableError(error, '翻译服务暂时不可用。');
        throw new ServiceError(`${notice ? `${notice} ` : ''}${message}`);
      }
    }
  } else {
    try {
      result = await onlineWordLookup(displayWord, signal);
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      if (!isAiConfigured(settings)) {
        throw error instanceof Error ? error : new ServiceError('翻译服务暂时不可用。');
      }
      try {
        result = await aiLookupWord(displayWord, settings, signal);
        notice = '免费翻译暂时不可用，已改用 AI 翻译。';
      } catch (aiError) {
        if (isAbortError(aiError) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        throw new ServiceError(
          `${readableError(error, '免费翻译暂时不可用。')} AI 接口：${readableError(aiError, '暂时不可用。')}`,
        );
      }
    }
  }

  const finalResult = withNotice({ ...result, word: displayWord }, notice);
  const { notice: _notice, ...toCache } = finalResult;
  cacheSet(key, toCache);
  return finalResult;
}

async function onlineSentenceLookup(
  text: string,
  signal?: AbortSignal,
): Promise<SentenceLookupResult> {
  return { translation: await translateFree(text, signal), source: 'online' };
}

export async function lookupSentence(
  rawText: string,
  settings: Settings,
  signal?: AbortSignal,
): Promise<SentenceLookupResult> {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (!text) throw new ServiceError('没有可翻译的句子。');
  throwIfAborted(signal);

  const mode = settings.translationMode;
  const modeKey = mode === 'ai' ? `${settings.aiBaseUrl.trim()}|${settings.aiModel.trim()}` : '';
  const key = cacheKey(`sentence-${mode}`, `${modeKey}|${text}`);
  const cached = cacheGet<SentenceLookupResult>(key);
  if (cached) return { translation: cached.translation, source: 'cache' };

  let notice: string | undefined;
  let result: SentenceLookupResult | null = null;

  if (mode === 'ai') {
    if (isAiConfigured(settings)) {
      try {
        result = { translation: await aiTranslateSentence(text, settings, signal), source: 'ai' };
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        notice = 'AI 接口暂时不可用，已改用免费翻译。';
      }
    } else {
      notice = 'AI 接口尚未配置，已使用免费翻译。';
    }

    if (!result) {
      try {
        result = await onlineSentenceLookup(text, signal);
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        const message = readableError(error, '翻译服务暂时不可用。');
        throw new ServiceError(`${notice ? `${notice} ` : ''}${message}`);
      }
    }
  } else {
    try {
      result = await onlineSentenceLookup(text, signal);
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      if (!isAiConfigured(settings)) {
        throw error instanceof Error ? error : new ServiceError('翻译服务暂时不可用。');
      }
      try {
        result = { translation: await aiTranslateSentence(text, settings, signal), source: 'ai' };
        notice = '免费翻译暂时不可用，已改用 AI 翻译。';
      } catch (aiError) {
        if (isAbortError(aiError) || signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        throw new ServiceError(
          `${readableError(error, '免费翻译暂时不可用。')} AI 接口：${readableError(aiError, '暂时不可用。')}`,
        );
      }
    }
  }

  const finalResult = withNotice(result, notice);
  const { notice: _notice, ...toCache } = finalResult;
  cacheSet(key, toCache);
  return finalResult;
}

export async function testAiConnection(settings: Settings): Promise<string> {
  if (!isAiConfigured(settings)) throw new ServiceError('请先填写 AI 接口地址、模型和密钥。');
  const translation = await aiTranslateSentence('Small steps, every day.', settings);
  return translation;
}

export { ServiceError };
