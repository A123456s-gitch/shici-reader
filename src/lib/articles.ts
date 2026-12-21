import { createUid } from './id';
import type { ArticleSource } from '../types';

export interface ImportedArticleInput {
  title: string;
  content: string;
  source: ArticleSource;
}

export interface Token {
  type: 'word' | 'text';
  text: string;
}

export interface Sentence {
  text: string;
  tokens: Token[];
}

export interface Paragraph {
  sentences: Sentence[];
}

const WORD_PATTERN = /[A-Za-z]+(?:[’'\-][A-Za-z]+)*/g;

export function decodeHtmlEntities(input: string): string {
  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(`<textarea>${input}</textarea>`, 'text/html');
      return doc.querySelector('textarea')?.value ?? input;
    } catch {
      // Fall through to the small entity table below.
    }
  }
  return input.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity: string) => {
    const key = entity.toLowerCase();
    if (key === 'amp') return '&';
    if (key === 'lt') return '<';
    if (key === 'gt') return '>';
    if (key === 'quot') return '"';
    if (key === 'apos') return "'";
    if (key === 'nbsp') return ' ';
    if (key.startsWith('#x')) {
      const code = Number.parseInt(key.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (key.startsWith('#')) {
      const code = Number.parseInt(key.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return match;
  });
}

export function stripMarkdown(input: string): string {
  let text = input.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  text = text
    .replace(/^[ \t]*(```|~~~).*$/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/^\[([^\]]+)\]:\s*\S+.*$/gm, '')
    .replace(/<https?:\/\/[^>]+>/g, '')
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*>[ \t]?/gm, '')
    .replace(/^[ \t]{0,3}(?:[-*+]|\d+[.)])[ \t]+/gm, '')
    .replace(/^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/(?<![A-Za-z0-9])_([^_\n]+)_(?![A-Za-z0-9])/g, '$1')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\\([\\`*_{}\[\]()#+\-.!>])/g, '$1');
  return text;
}

/** Normalize line endings and turn paragraphs into readable blocks separated by blank lines. */
export function normalizeArticleText(input: string): string {
  const cleaned = input
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  if (!cleaned) return '';

  const blocks = /\n[ \t]*\n/.test(cleaned)
    ? cleaned.split(/\n[ \t]*\n+/)
    : cleaned.split('\n');

  return blocks
    .map((block) => block.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

export function htmlToText(html: string): string {
  const body = html
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|section|article|tr|table|ul|ol)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n');

  let text: string;
  if (typeof DOMParser !== 'undefined') {
    try {
      text = new DOMParser().parseFromString(`<body>${body}</body>`, 'text/html').body.textContent ?? '';
    } catch {
      text = decodeHtmlEntities(body.replace(/<[^>]+>/g, ''));
    }
  } else {
    text = decodeHtmlEntities(body.replace(/<[^>]+>/g, ''));
  }
  return normalizeArticleText(text);
}

function firstNonEmptyLineIndex(lines: string[]): number {
  return lines.findIndex((line) => line.trim().length > 0);
}

function removeLine(lines: string[], index: number): string {
  return [...lines.slice(0, index), ...lines.slice(index + 1)].join('\n').trim();
}

function extractMarkdownHeading(text: string): { title: string; rest: string } | null {
  const lines = text.split('\n');
  const index = firstNonEmptyLineIndex(lines);
  if (index < 0) return null;
  const match = lines[index].match(/^[ \t]{0,3}#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/);
  if (!match) return null;
  const title = cleanTitle(match[1]);
  if (!title) return null;
  return { title, rest: removeLine(lines, index) };
}

function looksLikePlainTitle(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 110) return false;
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount > 14) return false;
  if (/[.,;]$/.test(trimmed)) return false;
  if (/^(?:\d+[.)]|[-*+•])\s+/.test(trimmed)) return false;
  return true;
}

function extractPlainTitle(text: string): { title: string; rest: string } | null {
  const lines = text.split('\n');
  const index = firstNonEmptyLineIndex(lines);
  if (index < 0) return null;
  const line = lines[index];
  if (!looksLikePlainTitle(line)) return null;
  const hasMoreContent = lines.slice(index + 1).some((candidate) => candidate.trim().length > 0);
  if (!hasMoreContent) return null;
  return { title: cleanTitle(line), rest: removeLine(lines, index) };
}

export function cleanTitle(input: string): string {
  return stripMarkdown(input)
    .replace(/\s+/g, ' ')
    .replace(/^["“”'‘’\s]+|["“”'‘’\s]+$/g, '')
    .trim()
    .slice(0, 140);
}

function finalizeParsedArticle(
  raw: string,
  options: { title?: string | null; stripMarkdownInput: boolean; explicitTitle?: string | null },
): ImportedArticleInput {
  let body = raw.trim();
  let title: string | null = options.title ?? null;

  if (options.title === undefined) {
    const markdownHeading = extractMarkdownHeading(body);
    if (markdownHeading) {
      title = markdownHeading.title;
      body = markdownHeading.rest;
    } else if (options.stripMarkdownInput) {
      const plainTitle = extractPlainTitle(body);
      if (plainTitle) {
        title = plainTitle.title;
        body = plainTitle.rest;
      }
    }
  }

  if (options.explicitTitle) title = options.explicitTitle;
  const content = normalizeArticleText(stripMarkdown(body));
  if (!content) throw new Error('文章正文为空，请检查输入内容。');

  return {
    title: title || '未命名文章',
    content,
    source: options.stripMarkdownInput ? 'paste' : 'file',
  };
}

/** Split a paste containing multiple articles separated by lines of `---`. */
export function splitPastedArticles(raw: string): string[] {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  return normalized
    .split(/^[ \t]*---+[ \t]*$/m)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function parsePastedInput(raw: string, titleOverride?: string): ImportedArticleInput[] {
  const parts = splitPastedArticles(raw);
  if (parts.length === 0) throw new Error('请先粘贴英语文章内容。');

  const explicitTitle = titleOverride && parts.length === 1 ? cleanTitle(titleOverride) || null : null;
  const parsed: ImportedArticleInput[] = [];

  for (const part of parts) {
    const article = finalizeParsedArticle(part, {
      stripMarkdownInput: true,
      explicitTitle,
      title: explicitTitle ? undefined : undefined,
    });
    parsed.push(article);
  }
  return parsed;
}

export function parseFileText(filename: string, raw: string): ImportedArticleInput {
  const extension = filename.toLowerCase().split('.').pop() ?? '';
  const fallbackTitle =
    cleanTitle(filename.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ')) || '未命名文章';

  if (extension === 'html' || extension === 'htm') {
    const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const htmlTitle = titleMatch ? cleanTitle(decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, ' '))) : '';
    const content = htmlToText(raw);
    if (!content) throw new Error(`文件「${filename}」中没有可读取的正文。`);
    return { title: htmlTitle || fallbackTitle, content, source: 'file' };
  }

  const isMarkdown = extension === 'md' || extension === 'markdown';
  const normalizedRaw = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

  if (isMarkdown) {
    const markdownHeading = extractMarkdownHeading(normalizedRaw);
    if (markdownHeading) {
      const content = normalizeArticleText(stripMarkdown(markdownHeading.rest));
      if (!content) throw new Error(`文件「${filename}」中没有可读取的正文。`);
      return { title: markdownHeading.title || fallbackTitle, content, source: 'file' };
    }
    const content = normalizeArticleText(stripMarkdown(normalizedRaw));
    if (!content) throw new Error(`文件「${filename}」中没有可读取的正文。`);
    return { title: fallbackTitle, content, source: 'file' };
  }

  // Plain text: use a title-looking first line as the title, otherwise use the file name.
  const plainTitle = extractPlainTitle(normalizedRaw);
  const content = normalizeArticleText(plainTitle ? plainTitle.rest : normalizedRaw);
  if (!content) throw new Error(`文件「${filename}」中没有可读取的正文。`);
  return { title: plainTitle?.title || fallbackTitle, content, source: 'file' };
}

/**
 * Build an article from text already extracted from a binary document
 * (PDF or DOCX). The title can come from document metadata/headings; when it
 * is missing, a title-looking first line is lifted out of the body.
 */
export function parseExtractedFileText(
  filename: string,
  rawText: string,
  titleHint?: string | null,
): ImportedArticleInput {
  const fallbackTitle =
    cleanTitle(filename.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ')) || '未命名文章';
  const hintedTitle = titleHint ? cleanTitle(titleHint) : '';
  let title = hintedTitle;
  let body = rawText.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').trim();

  if (!body) throw new Error(`文件「${filename}」中没有可读取的正文。`);

  if (!title) {
    const plainTitle = extractPlainTitle(body);
    if (plainTitle) {
      title = plainTitle.title;
      body = plainTitle.rest;
    }
  } else {
    const lines = body.split('\n');
    const index = firstNonEmptyLineIndex(lines);
    if (index >= 0 && titlesMatch(lines[index], title)) {
      body = removeLine(lines, index);
    }
  }

  const content = normalizeArticleText(body);
  if (!content) throw new Error(`文件「${filename}」中没有可读取的正文。`);
  return { title: title || fallbackTitle, content, source: 'file' };
}

export function titlesMatch(candidate: string, title: string): boolean {
  const normalize = (value: string) =>
    cleanTitle(value)
      .toLowerCase()
      .replace(/[.,:;!?"'“”‘’()\[\]]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const left = normalize(candidate);
  const right = normalize(title);
  return Boolean(left && right) && left === right;
}

export function countWords(text: string): number {
  return text.match(WORD_PATTERN)?.length ?? 0;
}

export function estimateMinutes(words: number): number {
  return Math.max(1, Math.ceil(words / 180));
}

export function makeExcerpt(content: string, maxLength = 130): string {
  const singleLine = content.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLength) return singleLine;
  const cut = singleLine.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function fallbackSplitSentences(paragraph: string): string[] {
  const matches = paragraph.match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g);
  return (matches ?? [paragraph]).map((part) => part.trim()).filter(Boolean);
}

export function splitSentences(paragraph: string): string[] {
  const SegmenterCtor = (
    Intl as unknown as {
      Segmenter?: new (
        locale: string,
        options: { granularity: 'sentence' },
      ) => { segment(input: string): Iterable<{ segment: string }> };
    }
  ).Segmenter;

  let parts: string[];
  if (SegmenterCtor) {
    try {
      parts = Array.from(new SegmenterCtor('en', { granularity: 'sentence' }).segment(paragraph), (item) => item.segment);
    } catch {
      parts = fallbackSplitSentences(paragraph);
    }
  } else {
    parts = fallbackSplitSentences(paragraph);
  }

  return parts
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => /[A-Za-z0-9]/.test(part));
}

export function tokenizeSentence(text: string): Token[] {
  const pattern = new RegExp(WORD_PATTERN.source, 'g');
  const tokens: Token[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    tokens.push({ type: 'word', text: match[0] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    tokens.push({ type: 'text', text: text.slice(lastIndex) });
  }
  return tokens;
}

export function segmentArticle(content: string): Paragraph[] {
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  return paragraphs
    .map((paragraph) => {
      const sentences = splitSentences(paragraph)
        .map((text) => ({ text, tokens: tokenizeSentence(text) }))
        .filter((sentence) => sentence.tokens.some((token) => token.type === 'word'));
      return { sentences };
    })
    .filter((paragraph) => paragraph.sentences.length > 0);
}

export function makeArticle(input: {
  title: string;
  content: string;
  source: ArticleSource;
  createdAt?: number;
}): {
  id: string;
  title: string;
  content: string;
  source: ArticleSource;
  createdAt: number;
  updatedAt: number;
  progress: number;
} {
  const now = input.createdAt ?? Date.now();
  return {
    id: createUid('article'),
    title: input.title,
    content: input.content,
    source: input.source,
    createdAt: now,
    updatedAt: now,
    progress: 0,
  };
}
