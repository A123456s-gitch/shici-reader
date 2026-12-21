import JSZip from 'jszip';
import {
  cleanTitle,
  countWords,
  parseExtractedFileText,
  titlesMatch,
  type ImportedArticleInput,
} from './articles';

const MAX_PDF_PAGES = 100;
const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const CORE_NS = 'http://schemas.openxmlformats.org/package/2006/metadata/core-properties';
const DC_NS = 'http://purl.org/dc/elements/1.1/';

export interface PdfTextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
}

export interface PdfExtraction {
  text: string;
  title?: string;
  pageCount: number;
}

interface PdfPart {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PdfLineDraft {
  y: number;
  height: number;
  parts: PdfPart[];
}

interface PdfLine {
  y: number;
  height: number;
  startX: number;
  text: string;
}

function numeric(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function joinLineParts(parts: PdfPart[]): string {
  const sorted = [...parts].sort((a, b) => a.x - b.x);
  let text = '';
  let previous: PdfPart | null = null;

  for (const part of sorted) {
    if (!part.str) continue;
    if (!previous) {
      text = part.str;
      previous = part;
      continue;
    }

    const gap = part.x - (previous.x + (previous.width || 0));
    const smallerHeight = Math.max(4, Math.min(previous.height, part.height));
    const needsSpace = gap > smallerHeight * 0.14;
    if (needsSpace && !/\s$/.test(text) && !/^\s/.test(part.str)) text += ' ';
    text += part.str;
    previous = part;
  }

  return text.replace(/\s+/g, ' ').trim();
}

function joinWrappedLines(previous: string, next: string): string {
  if (/[A-Za-z]-$/.test(previous) && /^[a-z]/.test(next)) {
    return `${previous.slice(0, -1)}${next}`;
  }
  return `${previous} ${next}`;
}

/**
 * Rebuild readable paragraphs from pdf.js text items. This intentionally uses
 * layout geometry (line baselines, font height and first-line indentation)
 * because PDFs do not store paragraph boundaries as semantic data.
 */
export function reconstructPdfPageText(items: PdfTextItemLike[]): string {
  const parts: PdfPart[] = [];
  for (const item of items) {
    if (typeof item.str !== 'string' || item.str.length === 0) continue;
    const transform = item.transform ?? [];
    const height = Math.max(4, numeric(item.height, Math.abs(numeric(transform[3], 10))));
    parts.push({
      str: item.str,
      x: numeric(transform[4], 0),
      y: numeric(transform[5], 0),
      width: Math.max(0, numeric(item.width, item.str.length * height * 0.5)),
      height,
    });
  }
  if (parts.length === 0) return '';

  // Group consecutive items that share a baseline into visual lines.
  const drafts: PdfLineDraft[] = [];
  let current: PdfLineDraft | null = null;
  for (const part of parts) {
    const tolerance = Math.max(1.5, Math.min(part.height, current?.height ?? part.height) * 0.35);
    if (current && Math.abs(part.y - current.y) <= tolerance) {
      current.parts.push(part);
      current.height = Math.max(current.height, part.height);
    } else {
      current = { y: part.y, height: part.height, parts: [part] };
      drafts.push(current);
    }
  }

  const lines: PdfLine[] = drafts
    .map((draft) => {
      const startX = Math.min(...draft.parts.map((part) => part.x));
      return {
        y: draft.y,
        height: draft.height,
        startX,
        text: joinLineParts(draft.parts),
      };
    })
    .filter((line) => line.text.length > 0);

  if (lines.length === 0) return '';

  const bodyHeight = median(lines.map((line) => line.height)) || 10;
  const paragraphs: string[] = [];
  let paragraph = '';
  let previous: PdfLine | null = null;
  let previousWasHeading = false;

  for (const line of lines) {
    const heading = line.height > bodyHeight * 1.18;
    let startNewParagraph = !previous;

    if (previous) {
      const verticalGap = Math.abs(line.y - previous.y);
      const spacingThreshold = Math.max(previous.height, line.height) * 1.62;
      if (verticalGap > spacingThreshold) startNewParagraph = true;
      if (heading) startNewParagraph = true;
      if (previousWasHeading) startNewParagraph = true;
      if (/^([•●▪◦]|[-*]\s|\d+[.)]\s)/.test(line.text)) startNewParagraph = true;
      if (
        line.startX > previous.startX + line.height * 0.8 &&
        /[.!?;:]["'”’)\]]?$/.test(previous.text)
      ) {
        startNewParagraph = true;
      }
    }

    if (startNewParagraph) {
      if (paragraph) paragraphs.push(paragraph);
      paragraph = line.text;
    } else {
      paragraph = joinWrappedLines(paragraph, line.text);
    }

    previous = line;
    previousWasHeading = heading;
  }

  if (paragraph) paragraphs.push(paragraph);
  return paragraphs.join('\n\n');
}

function pdfErrorMessage(error: unknown): string {
  const name = (error as { name?: string } | null)?.name ?? '';
  const message = (error as { message?: string } | null)?.message ?? '';
  if (name === 'PasswordException' || /password/i.test(message)) {
    return '这个 PDF 需要密码，目前暂不支持导入加密 PDF。';
  }
  if (/Invalid PDF|InvalidPDF|missing pdf|structure/i.test(`${name} ${message}`)) {
    return '无法读取这个 PDF，文件可能已损坏。';
  }
  if (/worker|setting up fake worker/i.test(message)) {
    return 'PDF 解析组件没有成功加载，请重试一次。';
  }
  return 'PDF 解析失败，请确认文件完整且不是加密文件。';
}

export async function extractPdfDocument(data: ArrayBuffer): Promise<PdfExtraction> {
  let pdfjs: typeof import('pdfjs-dist/legacy/build/pdf.mjs');
  let workerUrl: string;
  try {
    const [pdfModule, workerModule] = await Promise.all([
      import('pdfjs-dist/legacy/build/pdf.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjs = pdfModule;
    workerUrl = workerModule.default;
  } catch {
    throw new Error('PDF 解析组件加载失败，请稍后重试或改用其他格式。');
  }

  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  let loadingTask: ReturnType<typeof pdfjs.getDocument> | null = null;
  let pdfDocument: Awaited<ReturnType<typeof pdfjs.getDocument>['promise']> | null = null;
  try {
    try {
      loadingTask = pdfjs.getDocument({ data: new Uint8Array(data), verbosity: 0 });
      pdfDocument = await loadingTask.promise;
    } catch (error) {
      throw new Error(pdfErrorMessage(error));
    }

    if (pdfDocument.numPages > MAX_PDF_PAGES) {
      throw new Error(`PDF 超过 ${MAX_PDF_PAGES} 页，请拆分后再导入。`);
    }

    let metadataTitle = '';
    try {
      const metadata = await pdfDocument.getMetadata();
      const info = metadata.info as { Title?: unknown } | undefined;
      if (info && typeof info.Title === 'string') metadataTitle = cleanTitle(info.Title);
    } catch {
      metadataTitle = '';
    }

    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      const page = await pdfDocument.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = reconstructPdfPageText(content.items as PdfTextItemLike[]);
      if (pageText.trim()) pages.push(pageText.trim());
      page.cleanup();
    }

    const text = pages
      .join('\n\n')
      .replace(/\uFB01/g, 'fi')
      .replace(/\uFB02/g, 'fl')
      .replace(/\uFB00/g, 'ff')
      .replace(/\uFB03/g, 'ffi')
      .replace(/\uFB04/g, 'ffl')
      .replace(/\u00AD/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .trim();

    if (countWords(text) < 5) {
      throw new Error(
        '这个 PDF 里没有可提取的文字层，可能是扫描版或纯图片 PDF。当前版本不支持 OCR，请换用带文字的 PDF 或 Word。',
      );
    }

    const firstLine = text.split('\n').find((line) => line.trim()) ?? '';
    const title = metadataTitle && titlesMatch(firstLine, metadataTitle) ? metadataTitle : undefined;
    return { text, title, pageCount: pdfDocument.numPages };
  } finally {
    if (loadingTask) {
      try {
        await loadingTask.destroy();
      } catch {
        // The loading task may already have been torn down after an error.
      }
    }
  }
}

export async function parsePdfFile(
  filename: string,
  data: ArrayBuffer,
): Promise<ImportedArticleInput> {
  const extraction = await extractPdfDocument(data);
  return parseExtractedFileText(filename, extraction.text, extraction.title);
}

function wordAttribute(element: Element, name: string): string {
  return (
    element.getAttribute(`w:${name}`) ??
    element.getAttributeNS(WORD_NS, name) ??
    ''
  );
}

function paragraphStyle(paragraph: Element): string {
  for (const child of Array.from(paragraph.children)) {
    if (child.localName !== 'pPr') continue;
    for (const property of Array.from(child.children)) {
      if (property.localName === 'pStyle') return wordAttribute(property, 'val');
      if (property.localName === 'outlineLvl') {
        const level = wordAttribute(property, 'val');
        if (level === '0') return 'Heading1';
        if (level === '1') return 'Heading2';
      }
    }
  }
  return '';
}

function isMainTitleStyle(style: string): boolean {
  const normalized = style.toLowerCase().replace(/\s+/g, '');
  return normalized === 'title' || normalized === 'heading1' || normalized === '1';
}

function collectParagraphText(paragraph: Element): string {
  let text = '';

  const visit = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) return;
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as Element;
    const name = element.localName;
    if (name === 'del' || name === 'moveFrom' || name === 'instrText' || name === 'delText') {
      return;
    }
    if (name === 'drawing' || name === 'pict' || name === 'object') return;
    if (name === 't') {
      text += element.textContent ?? '';
      return;
    }
    if (name === 'tab') {
      text += ' ';
      return;
    }
    if (name === 'br' || name === 'cr') {
      text += ' ';
      return;
    }
    for (const child of Array.from(element.childNodes)) visit(child);
  };

  for (const child of Array.from(paragraph.childNodes)) visit(child);
  return text.replace(/\s+/g, ' ').trim();
}

export async function extractDocxDocument(data: ArrayBuffer): Promise<{
  paragraphs: Array<{ text: string; style: string }>;
  coreTitle: string;
}> {
  if (typeof DOMParser === 'undefined') {
    throw new Error('当前环境不支持解析 Word 文档。');
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new Error('无法读取这个 Word 文件，它可能已损坏或不是 .docx 格式。');
  }

  const documentEntry = zip.file('word/document.xml');
  if (!documentEntry) {
    throw new Error('这个文件不是有效的 Word（.docx）文档。');
  }

  let documentXml = '';
  try {
    documentXml = await documentEntry.async('string');
  } catch {
    throw new Error('无法读取 Word 文档的正文。');
  }

  const parser = new DOMParser();
  const xmlDocument = parser.parseFromString(documentXml, 'application/xml');
  if (xmlDocument.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Word 文档正文解析失败，请尝试用 Word 重新另存为 .docx。');
  }

  const paragraphs = Array.from(xmlDocument.getElementsByTagName('w:p'))
    .map((paragraph) => ({
      text: collectParagraphText(paragraph),
      style: paragraphStyle(paragraph),
    }))
    .filter((paragraph) => paragraph.text.length > 0);

  let coreTitle = '';
  const coreEntry = zip.file('docProps/core.xml');
  if (coreEntry) {
    try {
      const coreXml = await coreEntry.async('string');
      const coreDocument = parser.parseFromString(coreXml, 'application/xml');
      const titleNode =
        coreDocument.getElementsByTagNameNS(DC_NS, 'title')[0] ??
        coreDocument.getElementsByTagNameNS(CORE_NS, 'title')[0];
      if (titleNode?.textContent) coreTitle = cleanTitle(titleNode.textContent);
    } catch {
      coreTitle = '';
    }
  }

  return { paragraphs, coreTitle };
}

export async function parseDocxFile(
  filename: string,
  data: ArrayBuffer,
): Promise<ImportedArticleInput> {
  const { paragraphs, coreTitle } = await extractDocxDocument(data);
  if (paragraphs.length === 0) {
    throw new Error(`文件「${filename}」中没有可读取的正文。`);
  }

  let titleHint = coreTitle;
  let titleIndex = -1;
  const headingIndex = paragraphs.findIndex((paragraph) => isMainTitleStyle(paragraph.style));
  if (headingIndex >= 0) {
    titleHint = paragraphs[headingIndex].text;
    titleIndex = headingIndex;
  } else if (titleHint) {
    titleIndex = paragraphs.findIndex((paragraph) => titlesMatch(paragraph.text, titleHint));
  }

  const bodyParagraphs = paragraphs.filter((_, index) => index !== titleIndex);
  const rawText = bodyParagraphs.map((paragraph) => paragraph.text).join('\n\n');
  if (!rawText.trim()) {
    throw new Error(`文件「${filename}」中没有可读取的正文。`);
  }

  return parseExtractedFileText(filename, rawText, titleHint || undefined);
}
