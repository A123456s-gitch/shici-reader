import { describe, expect, it } from 'vitest';
import {
  candidateWords,
  cleanTranslation,
  findLocalEntry,
  formatPhonetic,
  type DictRow,
} from './dictionary';

const entries: DictRow[] = [
  ['study', 'ˈstʌdi', 'the act of learning', 'n. 学习\\nv. 研究'],
  ['run', 'rʌn', 'to move quickly', 'v. 跑'],
  ['make', 'meɪk', 'to create something', 'v. 制作'],
  ['stop', 'stɒp', 'to end movement', 'v. 停止'],
  ['box', 'bɒks', 'a container', 'n. 盒子'],
  ['child', 'tʃaɪld', 'a young person', 'n. 孩子'],
  ['have', 'hæv', 'to own', 'v. 有'],
  ['read', 'riːd', 'to look at words', 'v. 阅读'],
];
const map = new Map<string, DictRow>(entries.map((entry) => [entry[0], entry]));

describe('candidate words', () => {
  it('includes the original word first', () => {
    expect(candidateWords('Studies')[0]).toBe('studies');
    expect(candidateWords('  QUITE  ')[0]).toBe('quite');
    expect(candidateWords('')).toEqual([]);
  });

  it('handles plurals, third-person forms and possessives', () => {
    expect(candidateWords('studies')).toContain('study');
    expect(candidateWords('boxes')).toContain('box');
    expect(candidateWords('walks')).toContain('walk');
    expect(candidateWords("student's")).toContain('student');
    expect(candidateWords('children')).toContain('child');
  });

  it('handles past tense and gerunds, including doubled consonants', () => {
    expect(candidateWords('studied')).toContain('study');
    expect(candidateWords('making')).toContain('make');
    expect(candidateWords('running')).toContain('run');
    expect(candidateWords('stopped')).toContain('stop');
    expect(candidateWords('walked')).toContain('walk');
  });
});

describe('local lookup', () => {
  it('finds exact entries without a base', () => {
    const found = findLocalEntry(map, 'read');
    expect(found?.entry[0]).toBe('read');
    expect(found?.base).toBeUndefined();
  });

  it('finds inflected forms and reports the base', () => {
    expect(findLocalEntry(map, 'studies')?.base).toBe('study');
    expect(findLocalEntry(map, 'children')?.base).toBe('child');
    expect(findLocalEntry(map, 'making')?.base).toBe('make');
    expect(findLocalEntry(map, 'UNKNOWN')).toBeNull();
  });
});

describe('display helpers', () => {
  it('turns literal newline escapes into real lines', () => {
    expect(cleanTranslation('n. 学习\\nv. 研究')).toBe('n. 学习\nv. 研究');
    expect(cleanTranslation('n. 学习\r\nv. 研究\\n')).toBe('n. 学习\nv. 研究');
  });

  it('wraps phonetics in slashes exactly once', () => {
    expect(formatPhonetic('meɪk')).toBe('/meɪk/');
    expect(formatPhonetic('/meɪk/')).toBe('/meɪk/');
    expect(formatPhonetic('')).toBe('');
  });
});
