import { describe, expect, it } from 'vitest';
import { parseExtractedFileText } from './articles';
import { reconstructPdfPageText } from './documents';

function item(str: string, x: number, y: number, width: number, height = 10) {
  return { str, transform: [1, 0, 0, height, x, y], width, height };
}

describe('PDF text reconstruction', () => {
  it('groups text into lines and paragraphs using layout spacing', () => {
    const items = [
      item('The Library', 50, 780, 70, 20),
      item('at Dusk', 125, 780, 50, 20),
      item('The library was quiet at dusk.', 50, 740, 180),
      item('Amber light fell across the tables.', 50, 725, 190),
      item('A second paragraph begins here.', 50, 705, 190),
    ];

    expect(reconstructPdfPageText(items)).toBe(
      'The Library at Dusk\n\nThe library was quiet at dusk. Amber light fell across the tables.\n\nA second paragraph begins here.',
    );
  });

  it('joins pieces on the same line using gap-based spaces', () => {
    const items = [item('The', 50, 100, 20), item('quiet', 73, 100, 30), item('library.', 106, 100, 40)];
    expect(reconstructPdfPageText(items)).toBe('The quiet library.');
  });

  it('joins a hyphenated word across a line break', () => {
    const items = [item('inter-', 50, 100, 35), item('esting things happen.', 50, 85, 140)];
    expect(reconstructPdfPageText(items)).toBe('interesting things happen.');
  });

  it('returns an empty string when there is no text', () => {
    expect(reconstructPdfPageText([])).toBe('');
    expect(reconstructPdfPageText([{ str: '   ', transform: [1, 0, 0, 10, 0, 0] }])).toBe('');
  });
});

describe('extracted document text', () => {
  it('uses a title hint and removes a matching first line', () => {
    const parsed = parseExtractedFileText(
      'library.pdf',
      'The Library at Dusk\n\nThe library was quiet at dusk.',
      'The Library at Dusk',
    );
    expect(parsed.title).toBe('The Library at Dusk');
    expect(parsed.content).toBe('The library was quiet at dusk.');
    expect(parsed.source).toBe('file');
  });

  it('infers a title from a title-looking first line when no hint exists', () => {
    const parsed = parseExtractedFileText(
      'notes.docx',
      'The Quiet Library\n\nA short paragraph.',
    );
    expect(parsed.title).toBe('The Quiet Library');
    expect(parsed.content).toBe('A short paragraph.');
  });

  it('keeps a non-matching title hint without losing body text', () => {
    const parsed = parseExtractedFileText(
      'chapter.docx',
      'A full sentence starts the body.',
      'Chapter One',
    );
    expect(parsed.title).toBe('Chapter One');
    expect(parsed.content).toBe('A full sentence starts the body.');
  });

  it('falls back to the filename when no title can be found', () => {
    const parsed = parseExtractedFileText('daily_notes.docx', 'One complete sentence.');
    expect(parsed.title).toBe('daily notes');
    expect(parsed.content).toBe('One complete sentence.');
  });

  it('rejects empty extracted text', () => {
    expect(() => parseExtractedFileText('empty.pdf', '   ')).toThrow();
  });
});
