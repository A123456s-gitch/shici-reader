import { describe, expect, it } from 'vitest';
import {
  countWords,
  estimateMinutes,
  htmlToText,
  makeExcerpt,
  normalizeArticleText,
  parseFileText,
  parsePastedInput,
  segmentArticle,
  splitPastedArticles,
  tokenizeSentence,
} from './articles';

describe('pasted article parsing', () => {
  it('splits multiple articles on a delimiter line', () => {
    const raw = [
      'First Title',
      '',
      'First paragraph here.',
      '',
      '---',
      '',
      '# Second Title',
      '',
      'Second paragraph here.',
    ].join('\n');

    expect(splitPastedArticles(raw)).toHaveLength(2);
    const [first, second] = parsePastedInput(raw);
    expect(first.title).toBe('First Title');
    expect(first.content).toBe('First paragraph here.');
    expect(first.source).toBe('paste');
    expect(second.title).toBe('Second Title');
    expect(second.content).toBe('Second paragraph here.');
  });

  it('uses an explicit title only for a single pasted article', () => {
    const single = parsePastedInput('A sentence.\n\nAnother paragraph.', 'My Title');
    expect(single[0].title).toBe('My Title');
    expect(single[0].content).toBe('A sentence.\n\nAnother paragraph.');

    const multiple = parsePastedInput('First\n\nBody one.\n\n---\n\nSecond\n\nBody two.', 'Ignored');
    expect(multiple.map((article) => article.title)).toEqual(['First', 'Second']);
  });

  it('normalizes paragraph spacing and single-line text', () => {
    expect(normalizeArticleText('Line one\r\nline two\r\n\r\n\r\nLine three')).toBe(
      'Line one line two\n\nLine three',
    );
    expect(normalizeArticleText('One\nTwo\nThree')).toBe('One\n\nTwo\n\nThree');
    expect(normalizeArticleText('  ')).toBe('');
  });

  it('rejects empty input', () => {
    expect(() => parsePastedInput('')).toThrow();
    expect(() => parsePastedInput('   \n\n  ')).toThrow();
  });
});

describe('file parsing', () => {
  it('uses a markdown heading and strips markdown formatting', () => {
    const parsed = parseFileText(
      'notes.md',
      '# A Better Morning\n\n**Reading** [aloud](https://example.test) helps.\n\n- First point\n- Second point',
    );
    expect(parsed.title).toBe('A Better Morning');
    expect(parsed.content).toContain('Reading aloud helps.');
    expect(parsed.content).not.toContain('https://');
    expect(parsed.content).not.toContain('**');
    expect(parsed.source).toBe('file');
  });

  it('uses the filename for plain text when there is no title line', () => {
    const parsed = parseFileText('daily_notes.txt', 'Just a body.\nA second line.');
    expect(parsed.title).toBe('daily notes');
    expect(parsed.content).toBe('Just a body.\n\nA second line.');
  });

  it('lifts a plain title line from a text file', () => {
    const parsed = parseFileText('essay.txt', 'A Walk in the Park\n\nBirds sang in the trees.');
    expect(parsed.title).toBe('A Walk in the Park');
    expect(parsed.content).toBe('Birds sang in the trees.');
  });

  it('converts HTML into readable paragraphs and reads its title', () => {
    const parsed = parseFileText(
      'page.html',
      '<html><head><title>Hello &amp; World</title></head><body><h1>Hi</h1><p>One <strong>two</strong>.<br>Three.</p></body></html>',
    );
    expect(parsed.title).toBe('Hello & World');
    expect(parsed.content).toBe('Hi\n\nOne two. Three.');
    expect(htmlToText('<p>Plain &amp; simple.</p>')).toBe('Plain & simple.');
  });
});

describe('segmentation', () => {
  it('splits paragraphs and sentences while keeping punctuation', () => {
    const paragraphs = segmentArticle('One two. Three four!\n\nFive six? Seven.');
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0].sentences.map((sentence) => sentence.text)).toEqual([
      'One two.',
      'Three four!',
    ]);
    expect(paragraphs[1].sentences.map((sentence) => sentence.text)).toEqual([
      'Five six?',
      'Seven.',
    ]);
  });

  it('tokenizes contractions and hyphenated words as single words', () => {
    const tokens = tokenizeSentence("Don't stop — it's well-known.");
    expect(tokens.filter((token) => token.type === 'word').map((token) => token.text)).toEqual([
      "Don't",
      'stop',
      "it's",
      'well-known',
    ]);
    expect(tokens.map((token) => token.text).join('')).toBe("Don't stop — it's well-known.");
  });
});

describe('word and time estimates', () => {
  it('counts words consistently with the tokenizer', () => {
    expect(countWords("Don't stop — it's well-known.")).toBe(4);
    expect(countWords('')).toBe(0);
  });

  it('rounds reading time up to whole minutes', () => {
    expect(estimateMinutes(1)).toBe(1);
    expect(estimateMinutes(180)).toBe(1);
    expect(estimateMinutes(181)).toBe(2);
  });

  it('makes a clean excerpt', () => {
    expect(makeExcerpt('  One   two\nthree  ', 50)).toBe('One two three');
    expect(makeExcerpt('One two three four five six seven eight nine ten', 20)).toMatch(/…$/);
  });
});
