import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  ArrowLeft,
  Minus,
  MousePointer2,
  Plus,
  Quote,
  Type,
} from 'lucide-react';
import { useBackHandler } from '../hooks/useBackHandler';
import {
  countWords,
  estimateMinutes,
  segmentArticle,
  type Sentence,
} from '../lib/articles';
import { progressPercent } from '../lib/format';
import { preloadDictionary } from '../lib/dictionary';
import { createUid } from '../lib/id';
import { useApp } from '../state';
import type { Article, LookupRequest } from '../types';
import { LookupSheet } from './LookupSheet';

type ReadingMode = 'word' | 'sentence';

interface IndexedSentence extends Sentence {
  index: number;
}

interface IndexedParagraph {
  sentences: IndexedSentence[];
}

type Selection =
  | { kind: 'word'; sentenceIndex: number; tokenIndex: number }
  | { kind: 'sentence'; sentenceIndex: number }
  | null;

function activateOnKeyboard(
  event: ReactKeyboardEvent<HTMLSpanElement>,
  callback: () => void,
): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    event.stopPropagation();
    callback();
  }
}

export function ReaderScreen({ article }: { article: Article }) {
  const { closeArticle, updateArticleProgress, settings, updateSettings } = useApp();
  const [mode, setMode] = useState<ReadingMode>('word');
  const [selection, setSelection] = useState<Selection>(null);
  const [lookupRequest, setLookupRequest] = useState<LookupRequest | null>(null);
  const [showPrefs, setShowPrefs] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(article.progress);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(article.progress);
  const lastSavedRef = useRef(article.progress);
  const saveTimerRef = useRef<number | null>(null);

  const paragraphs = useMemo<IndexedParagraph[]>(() => {
    let nextIndex = 0;
    return segmentArticle(article.content).map((paragraph) => ({
      sentences: paragraph.sentences.map((sentence) => ({
        ...sentence,
        index: nextIndex++,
      })),
    }));
  }, [article.content]);

  const words = useMemo(() => countWords(article.content), [article.content]);
  const percent = progressPercent(scrollProgress);
  const wordCount = words;

  const flushProgress = () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (Math.abs(lastSavedRef.current - progressRef.current) > 0.002) {
      lastSavedRef.current = progressRef.current;
      updateArticleProgress(article.id, progressRef.current);
    }
  };

  const handleBack = () => {
    flushProgress();
    closeArticle();
  };

  useBackHandler(true, handleBack);

  useEffect(() => {
    preloadDictionary().catch(() => undefined);

    const element = scrollRef.current;
    if (!element) return;
    const max = element.scrollHeight - element.clientHeight;
    if (max > 0 && article.progress > 0.01) {
      element.scrollTop = article.progress * max;
    }
    if (max <= 8 && article.progress < 0.99) {
      progressRef.current = 1;
      lastSavedRef.current = 1;
      setScrollProgress(1);
      updateArticleProgress(article.id, 1);
    }
    // Restore position only when this article is first opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      if (Math.abs(lastSavedRef.current - progressRef.current) > 0.002) {
        updateArticleProgress(article.id, progressRef.current);
      }
    },
    [article.id, updateArticleProgress],
  );

  const handleScroll = () => {
    const element = scrollRef.current;
    if (!element) return;
    const max = element.scrollHeight - element.clientHeight;
    const value =
      max <= 8 ? 1 : Math.min(1, Math.max(0, element.scrollTop / Math.max(1, max)));
    if (Math.abs(value - progressRef.current) < 0.003) return;
    progressRef.current = value;
    setScrollProgress(value);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      if (Math.abs(lastSavedRef.current - progressRef.current) > 0.002) {
        lastSavedRef.current = progressRef.current;
        updateArticleProgress(article.id, progressRef.current);
      }
    }, 500);
  };

  const changeMode = (nextMode: ReadingMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setSelection(null);
  };

  const changeFontSize = (delta: number) => {
    updateSettings({
      fontSize: Math.min(26, Math.max(16, settings.fontSize + delta)),
    });
  };

  const handleWord = (word: string, sentenceIndex: number, tokenIndex: number) => {
    setSelection({ kind: 'word', sentenceIndex, tokenIndex });
    setLookupRequest({
      uid: createUid('lookup'),
      kind: 'word',
      word,
      sentenceIndex,
      tokenIndex,
      articleId: article.id,
      articleTitle: article.title,
    });
  };

  const handleSentence = (sentence: IndexedSentence) => {
    setSelection({ kind: 'sentence', sentenceIndex: sentence.index });
    setLookupRequest({
      uid: createUid('lookup'),
      kind: 'sentence',
      text: sentence.text,
      sentenceIndex: sentence.index,
      articleId: article.id,
      articleTitle: article.title,
    });
  };

  const sourceLabel = article.source === 'sample' ? '示例文章' : '导入文章';

  return (
    <div className="reader-screen" data-testid="reader">
      <header className="reader-bar">
        <button className="icon-button" onClick={handleBack} aria-label="返回书架">
          <ArrowLeft size={21} />
        </button>
        <div className="reader-bar__title">
          <span>正在阅读</span>
          <strong>{article.title}</strong>
        </div>
        <button
          className={`icon-button${showPrefs ? ' is-active' : ''}`}
          onClick={() => setShowPrefs((value) => !value)}
          aria-label="阅读设置"
          aria-expanded={showPrefs}
        >
          <Type size={20} />
        </button>
      </header>

      <div className="reader-toolbar">
        <div className="segmented reader-mode" role="group" aria-label="点读模式">
          <button
            className={mode === 'word' ? 'is-active' : ''}
            aria-pressed={mode === 'word'}
            onClick={() => changeMode('word')}
            data-testid="mode-word"
          >
            <MousePointer2 size={15} />
            点词
          </button>
          <button
            className={mode === 'sentence' ? 'is-active' : ''}
            aria-pressed={mode === 'sentence'}
            onClick={() => changeMode('sentence')}
            data-testid="mode-sentence"
          >
            <Quote size={15} />
            整句
          </button>
        </div>
        <div className="reader-progress" aria-label={`阅读进度 ${percent}%`}>
          <div className="progress-track">
            <div className="progress-track__fill" style={{ width: `${percent}%` }} />
          </div>
          <span>{percent}%</span>
        </div>
      </div>

      {showPrefs && (
        <div className="reader-prefs">
          <div className="reader-prefs__row">
            <span>正文字号</span>
            <div className="font-stepper">
              <button
                onClick={() => changeFontSize(-1)}
                disabled={settings.fontSize <= 16}
                aria-label="减小字号"
              >
                <Minus size={15} />
              </button>
              <strong>{settings.fontSize}</strong>
              <button
                onClick={() => changeFontSize(1)}
                disabled={settings.fontSize >= 26}
                aria-label="增大字号"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>
          <div className="reader-prefs__row">
            <span>点词 / 点句后自动朗读</span>
            <button
              role="switch"
              aria-checked={settings.autoSpeak}
              aria-label="自动朗读"
              className={`switch${settings.autoSpeak ? ' is-on' : ''}`}
              onClick={() => updateSettings({ autoSpeak: !settings.autoSpeak })}
            >
              <span />
            </button>
          </div>
          <p className="reader-prefs__note">
            点词模式下轻点单词；切换到整句模式后，轻点任意句子。手动播放时可选择重复次数。
          </p>
        </div>
      )}

      <div className="reader-scroll" ref={scrollRef} onScroll={handleScroll}>
        <article
          className="reader-article"
          style={{ '--reading-size': `${settings.fontSize}px` } as CSSProperties}
        >
          <header className="reader-hero">
            <div className="reader-hero__meta">
              <span className={`tag tag--${article.source === 'sample' ? 'sample' : 'file'}`}>
                {sourceLabel}
              </span>
              <span>{wordCount} 词</span>
              <span>约 {estimateMinutes(wordCount)} 分钟</span>
            </div>
            <h1>{article.title}</h1>
            <p className="reader-hero__hint">
              {mode === 'word' ? (
                <>
                  <MousePointer2 size={15} />
                  轻点任意单词，听发音、看释义
                </>
              ) : (
                <>
                  <Quote size={15} />
                  轻点任意句子，听整句、看译文
                </>
              )}
            </p>
          </header>

          <div
            className={`article-body article-body--${mode}`}
            data-mode={mode}
            data-testid="article-body"
          >
            {paragraphs.map((paragraph, paragraphIndex) => (
              <p className="article-paragraph" key={paragraphIndex}>
                {paragraph.sentences.map((sentence, sentencePosition) => {
                  const sentenceSelected =
                    selection?.kind === 'sentence' &&
                    selection.sentenceIndex === sentence.index;
                  return (
                    <Fragment key={sentence.index}>
                      <span
                        className={`sentence${
                          mode === 'sentence' ? ' sentence--interactive' : ''
                        }${sentenceSelected ? ' is-selected' : ''}`}
                        data-sentence-index={sentence.index}
                        role={mode === 'sentence' ? 'button' : undefined}
                        tabIndex={mode === 'sentence' ? 0 : undefined}
                        aria-label={mode === 'sentence' ? `翻译句子 ${sentence.text}` : undefined}
                        onClick={
                          mode === 'sentence' ? () => handleSentence(sentence) : undefined
                        }
                        onKeyDown={
                          mode === 'sentence'
                            ? (event) => activateOnKeyboard(event, () => handleSentence(sentence))
                            : undefined
                        }
                      >
                        {sentence.tokens.map((token, tokenIndex) => {
                          if (token.type !== 'word') {
                            return <Fragment key={tokenIndex}>{token.text}</Fragment>;
                          }
                          const wordSelected =
                            selection?.kind === 'word' &&
                            selection.sentenceIndex === sentence.index &&
                            selection.tokenIndex === tokenIndex;
                          return (
                            <span
                              key={tokenIndex}
                              className={`word${mode === 'word' ? ' word--interactive' : ''}${
                                wordSelected ? ' is-selected' : ''
                              }`}
                              data-word={token.text}
                              role={mode === 'word' ? 'button' : undefined}
                              tabIndex={mode === 'word' ? 0 : undefined}
                              aria-label={mode === 'word' ? `点读单词 ${token.text}` : undefined}
                              onClick={
                                mode === 'word'
                                  ? () => handleWord(token.text, sentence.index, tokenIndex)
                                  : undefined
                              }
                              onKeyDown={
                                mode === 'word'
                                  ? (event) =>
                                      activateOnKeyboard(event, () =>
                                        handleWord(token.text, sentence.index, tokenIndex),
                                      )
                                  : undefined
                              }
                            >
                              {token.text}
                            </span>
                          );
                        })}
                      </span>
                      {sentencePosition < paragraph.sentences.length - 1 ? ' ' : null}
                    </Fragment>
                  );
                })}
              </p>
            ))}
          </div>

          <footer className="article-end">
            <div className="article-end__rule">
              <span />
            </div>
            <p>读完了。把喜欢的词句留在生词本里，随时回来再听。</p>
            <button className="btn btn--ghost" onClick={handleBack}>
              返回书架
            </button>
          </footer>
        </article>
      </div>

      {lookupRequest && (
        <LookupSheet
          key={lookupRequest.uid}
          request={lookupRequest}
          onClose={() => setLookupRequest(null)}
        />
      )}
    </div>
  );
}
