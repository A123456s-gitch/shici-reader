import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  FileText,
  FolderOpen,
  LoaderCircle,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useBackHandler } from '../hooks/useBackHandler';
import {
  countWords,
  parseFileText,
  parsePastedInput,
  splitPastedArticles,
  type ImportedArticleInput,
} from '../lib/articles';
import { createUid } from '../lib/id';
import { formatFileSize } from '../lib/format';
import { useApp } from '../state';

type ImportMode = 'paste' | 'files';

interface SelectedFile {
  id: string;
  key: string;
  name: string;
  size: number;
  kind: 'text' | 'pdf' | 'docx' | 'invalid';
  parsed?: ImportedArticleInput;
  error?: string;
}

const TEXT_EXTENSIONS = ['txt', 'md', 'markdown', 'html', 'htm'];
const ALLOWED_EXTENSIONS = [...TEXT_EXTENSIONS, 'pdf', 'docx'];
const MAX_TEXT_FILE_SIZE = 1.5 * 1024 * 1024;
const MAX_DOCUMENT_SIZE = 25 * 1024 * 1024;
const SUPPORTED_FORMATS = 'TXT、Markdown、HTML、PDF 和 Word（.docx）';

function extensionOf(name: string): string {
  return name.toLowerCase().split('.').pop() ?? '';
}

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const { addArticles, showToast } = useApp();
  const [mode, setMode] = useState<ImportMode>('paste');
  const [title, setTitle] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [readingFiles, setReadingFiles] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    if (!importing) onClose();
  };
  useBackHandler(true, handleClose);

  const partCount = useMemo(() => splitPastedArticles(pasteText).length, [pasteText]);
  const pastedWords = useMemo(() => countWords(pasteText), [pasteText]);
  const usableFiles = useMemo(
    () => files.filter((file) => !file.error && file.parsed),
    [files],
  );
  const titleDisabled = partCount > 1;

  const addFiles = async (incoming: File[]) => {
    if (incoming.length === 0) return;
    setError(null);
    setReadingFiles(true);
    const items: SelectedFile[] = [];
    for (const file of incoming) {
      const extension = extensionOf(file.name);
      const key = `${file.name}|${file.size}|${file.lastModified}`;
      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        items.push({
          id: createUid('file'),
          key,
          name: file.name,
          size: file.size,
          kind: 'invalid',
          error:
            extension === 'doc'
              ? '旧版 .doc 暂不支持，请在 Word 中另存为 .docx 或 PDF 后再上传'
              : `不支持${extension ? ` .${extension}` : '这种'}文件；支持 ${SUPPORTED_FORMATS}`,
        });
        continue;
      }
      const isText = TEXT_EXTENSIONS.includes(extension);
      const kind: SelectedFile['kind'] = isText ? 'text' : extension === 'pdf' ? 'pdf' : 'docx';
      const sizeLimit = isText ? MAX_TEXT_FILE_SIZE : MAX_DOCUMENT_SIZE;
      if (file.size > sizeLimit) {
        items.push({
          id: createUid('file'),
          key,
          name: file.name,
          size: file.size,
          kind,
          error: `文件超过 ${isText ? '1.5 MB' : '25 MB'}，请拆分后再导入`,
        });
        continue;
      }
      try {
        let parsed: ImportedArticleInput;
        if (isText) {
          parsed = parseFileText(file.name, await file.text());
        } else {
          const buffer = await file.arrayBuffer();
          const documents = await import('../lib/documents');
          parsed =
            kind === 'pdf'
              ? await documents.parsePdfFile(file.name, buffer)
              : await documents.parseDocxFile(file.name, buffer);
        }
        items.push({
          id: createUid('file'),
          key,
          name: file.name,
          size: file.size,
          kind,
          parsed,
        });
      } catch (fileError) {
        items.push({
          id: createUid('file'),
          key,
          name: file.name,
          size: file.size,
          kind,
          error: fileError instanceof Error ? fileError.message : '无法读取这个文件',
        });
      }
    }
    setFiles((previous) => {
      const existing = new Set(previous.map((file) => file.key));
      return [...previous, ...items.filter((item) => !existing.has(item.key))];
    });
    setReadingFiles(false);
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    void addFiles(selected);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files ?? []));
  };

  const removeFile = (id: string) => {
    setFiles((previous) => previous.filter((file) => file.id !== id));
  };

  const submit = async () => {
    if (importing || readingFiles) return;
    setError(null);
    setImporting(true);
    try {
      let inputs: ImportedArticleInput[] = [];
      if (mode === 'paste') {
        inputs = parsePastedInput(pasteText, title);
      } else {
        if (usableFiles.length === 0) {
          setError(
            files.length > 0
              ? '请先处理有问题的文件，或重新选择可读取的文件。'
              : `请选择至少一个可读取的文件（${SUPPORTED_FORMATS}）。`,
          );
          return;
        }
        inputs = usableFiles.flatMap((file) => (file.parsed ? [file.parsed] : []));
        const skipped = files.filter((file) => file.error).length;
        addArticles(inputs);
        onClose();
        showToast(
          skipped > 0
            ? `已导入 ${inputs.length} 篇文章，${skipped} 个文件未能读取`
            : `已导入 ${inputs.length} 篇文章`,
        );
        return;
      }

      addArticles(inputs);
      onClose();
      showToast(`已导入 ${inputs.length} 篇文章`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '导入失败，请检查输入内容。');
    } finally {
      setImporting(false);
    }
  };

  const submitLabel =
    mode === 'paste'
      ? partCount > 1
        ? `导入 ${partCount} 篇文章`
        : '导入文章'
      : usableFiles.length > 1
        ? `导入 ${usableFiles.length} 篇文章`
        : '导入文章';

  const submitDisabled =
    importing ||
    readingFiles ||
    (mode === 'paste' ? !pasteText.trim() : usableFiles.length === 0);

  return (
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        className="sheet import-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-sheet-title"
        data-testid="import-sheet"
      >
        <div className="sheet__grip" aria-hidden="true" />
        <header className="sheet__header">
          <div>
            <div className="eyebrow">ADD TO LIBRARY</div>
            <h2 id="import-sheet-title">导入文章</h2>
          </div>
          <button className="icon-button" onClick={handleClose} aria-label="关闭导入窗口">
            <X size={20} />
          </button>
        </header>

        <div className="sheet__body">
          <div className="segmented segmented--full" role="tablist" aria-label="导入方式">
            <button
              role="tab"
              aria-selected={mode === 'paste'}
              className={mode === 'paste' ? 'is-active' : ''}
              onClick={() => {
                setMode('paste');
                setError(null);
              }}
            >
              <FileText size={16} />
              粘贴文本
            </button>
            <button
              role="tab"
              aria-selected={mode === 'files'}
              className={mode === 'files' ? 'is-active' : ''}
              onClick={() => {
                setMode('files');
                setError(null);
              }}
            >
              <FolderOpen size={16} />
              上传文件
            </button>
          </div>

          {mode === 'paste' ? (
            <div className="import-pane">
              <label className="field">
                <span className="field__label">文章标题（可选）</span>
                <input
                  className="text-input"
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={
                    titleDisabled
                      ? '多篇文章会使用各自的第一行作为标题'
                      : '留空则自动使用正文第一行作为标题'
                  }
                  disabled={titleDisabled || importing}
                  maxLength={140}
                />
              </label>

              <label className="field">
                <span className="field__label">英语文章</span>
                <textarea
                  className="text-area"
                  value={pasteText}
                  onChange={(event) => setPasteText(event.target.value)}
                  placeholder="把英语文章粘贴到这里。&#10;&#10;一次粘贴多篇时，用单独一行 --- 分隔。"
                  rows={10}
                  disabled={importing}
                  data-testid="paste-textarea"
                />
              </label>

              <div className="import-meta">
                <span>{pastedWords > 0 ? `约 ${pastedWords} 词` : '尚未粘贴内容'}</span>
                {partCount > 1 && <span>检测到 {partCount} 篇文章</span>}
              </div>
              <p className="helper-text">
                支持 Markdown 格式。一次粘贴多篇时，请在每篇之间另起一行输入
                <code>---</code>，每篇会使用第一行作为标题。
              </p>
            </div>
          ) : (
            <div className="import-pane">
              <input
                ref={fileInputRef}
                className="visually-hidden"
                type="file"
                accept=".txt,.md,.markdown,.html,.htm,.pdf,.docx,text/plain,text/markdown,text/html,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                multiple
                onChange={handleFileInput}
                tabIndex={-1}
              />
              <div
                className={`drop-zone${dragging ? ' is-dragging' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!readingFiles) fileInputRef.current?.click();
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    if (!readingFiles) fileInputRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                {readingFiles ? (
                  <>
                    <span className="drop-zone__icon">
                      <LoaderCircle size={24} className="spin" />
                    </span>
                    <strong>正在读取并解析文件…</strong>
                    <span>PDF 和 Word 可能需要多等几秒</span>
                  </>
                ) : (
                  <>
                    <span className="drop-zone__icon">
                      <UploadCloud size={24} />
                    </span>
                    <strong>选择或拖入文件</strong>
                    <span>支持 PDF、Word（.docx）、TXT、Markdown、HTML，可一次选择多个文件</span>
                    <span className="drop-zone__button">
                      <Plus size={15} />
                      选择文件
                    </span>
                  </>
                )}
              </div>

              {files.length > 0 && (
                <ul className="selected-files" aria-label="已选择的文件">
                  {files.map((file) => (
                    <li key={file.id} className={`selected-file${file.error ? ' has-error' : ''}`}>
                      <span className="selected-file__icon">
                        <FileText size={18} />
                      </span>
                      <span className="selected-file__info">
                        <strong>{file.name}</strong>
                        <small>
                          {file.error ??
                            (file.parsed
                              ? `${file.parsed.title} · ${countWords(file.parsed.content)} 词`
                              : formatFileSize(file.size))}
                        </small>
                      </span>
                      <button
                        className="icon-button icon-button--small"
                        onClick={() => removeFile(file.id)}
                        aria-label={`移除 ${file.name}`}
                        disabled={importing}
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <p className="helper-text">
                每个文件会变成一篇文章，标题优先使用文件内标题，没有时使用文件名。PDF 需要带有文字层，
                扫描版 PDF 暂不支持 OCR；旧版 .doc 请先另存为 .docx 或 PDF。
                文本类文件不超过 1.5 MB，PDF / Word 不超过 25 MB。
              </p>
            </div>
          )}

          {error && (
            <div className="form-error" role="alert" data-testid="import-error">
              {error}
            </div>
          )}
        </div>

        <footer className="sheet__footer">
          <button className="btn btn--ghost" onClick={handleClose} disabled={importing}>
            取消
          </button>
          <button
            className="btn btn--primary btn--grow"
            onClick={() => void submit()}
            disabled={submitDisabled}
            data-testid="import-submit"
          >
            {importing ? '正在导入…' : readingFiles ? '正在读取…' : submitLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}
