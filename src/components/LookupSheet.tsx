import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Info,
  Languages,
  LoaderCircle,
  Repeat,
  RotateCw,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useBackHandler } from '../hooks/useBackHandler';
import { useSpeechPlayer } from '../hooks/useSpeechPlayer';
import { formatPhonetic } from '../lib/dictionary';
import { repeatLabel, sourceLabel } from '../lib/format';
import { sentenceIdFor, wordIdFor } from '../lib/id';
import { lookupSentence, lookupWord } from '../lib/translate';
import { useApp } from '../state';
import type {
  LookupRequest,
  RepeatMode,
  SentenceLookupResult,
  WordLookupResult,
} from '../types';

type LookupResult = WordLookupResult | SentenceLookupResult;
type LookupStatus = 'loading' | 'ready' | 'error';

const REPEAT_ORDER: RepeatMode[] = [1, 3, 5, 'inf'];

function isAbort(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      (error as { name?: string }).name === 'AbortError',
  );
}

export function LookupSheet({
  request,
  onClose,
}: {
  request: LookupRequest;
  onClose: () => void;
}) {
  const {
    settings,
    vocab,
    sentences,
    saveWord,
    removeWord,
    saveSentence,
    removeSentence,
    updateSettings,
    showToast,
  } = useApp();
  const player = useSpeechPlayer();
  const [speed, setSpeed] = useState<'normal' | 'slow'>('normal');
  const [result, setResult] = useState<LookupResult | null>(request.prefill ?? null);
  const [status, setStatus] = useState<LookupStatus>(request.prefill ? 'ready' : 'loading');
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const requestRef = useRef(request);
  requestRef.current = request;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const spokenText = request.kind === 'word' ? request.word : request.text;
  const slowRate = Math.max(0.5, settings.rate * 0.72);

  const handleClose = useCallback(() => {
    player.stop();
    onClose();
  }, [onClose, player]);

  useBackHandler(true, handleClose);

  // Load the translation once per request (or when the user asks to retry).
  useEffect(() => {
    const current = requestRef.current;
    if (current.prefill) {
      setResult(current.prefill);
      setStatus('ready');
      setError(null);
      return undefined;
    }

    const controller = new AbortController();
    setResult(null);
    setError(null);
    setStatus('loading');
    const snapshot = settingsRef.current;

    const task =
      current.kind === 'word'
        ? lookupWord(current.word, snapshot, controller.signal)
        : lookupSentence(current.text, snapshot, controller.signal);

    task
      .then((value) => {
        if (controller.signal.aborted) return;
        setResult(value);
        setStatus('ready');
      })
      .catch((lookupError) => {
        if (controller.signal.aborted || isAbort(lookupError)) return;
        setError(
          lookupError instanceof Error
            ? lookupError.message
            : '暂时无法翻译，请稍后重试。',
        );
        setStatus('error');
      });

    return () => controller.abort();
  }, [request.uid, reloadToken]);

  // A fresh word or sentence is read once automatically when auto-speak is on.
  useEffect(() => {
    const current = requestRef.current;
    const snapshot = settingsRef.current;
    if (!snapshot.autoSpeak) return;
    const text = current.kind === 'word' ? current.word : current.text;
    void player.play({
      text,
      lang: snapshot.accent,
      rate: snapshot.rate,
      repeat: 1,
      speed: 'normal',
      uid: current.uid,
    });
    // Only a new lookup request should trigger the automatic reading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.uid]);

  const saved = useMemo(() => {
    if (request.kind === 'word') {
      return vocab.some((item) => item.id === wordIdFor(request.word));
    }
    return sentences.some((item) => item.id === sentenceIdFor(request.text));
  }, [request, sentences, vocab]);

  const wordDetail = request.kind === 'word' && result ? (result as WordLookupResult) : null;
  const phonetic = wordDetail ? formatPhonetic(wordDetail.phonetic) : '';
  const definitionLines = useMemo(
    () =>
      wordDetail?.definition
        ? wordDetail.definition
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 2)
        : [],
    [wordDetail],
  );
  const translationLines = useMemo(
    () =>
      result?.translation
        ? result.translation
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
        : [],
    [result],
  );

  const playCurrent = (rate: number, nextSpeed: 'normal' | 'slow', repeat: RepeatMode) => {
    void player.play({
      text: spokenText,
      lang: settings.accent,
      rate,
      repeat,
      speed: nextSpeed,
      uid: request.uid,
    });
  };

  const handlePlay = () => {
    if (player.state.playing) {
      player.stop();
      return;
    }
    playCurrent(speed === 'slow' ? slowRate : settings.rate, speed, settings.defaultRepeat);
  };

  const handleSpeed = (nextSpeed: 'normal' | 'slow') => {
    setSpeed(nextSpeed);
    if (player.state.playing) {
      const rate = nextSpeed === 'slow' ? slowRate : settings.rate;
      playCurrent(rate, nextSpeed, player.state.repeat ?? settings.defaultRepeat);
    }
  };

  const cycleRepeat = () => {
    const index = REPEAT_ORDER.indexOf(settings.defaultRepeat);
    const next = REPEAT_ORDER[(index + 1) % REPEAT_ORDER.length] ?? 3;
    updateSettings({ defaultRepeat: next });
  };

  const toggleSave = () => {
    if (status !== 'ready' || !result) return;

    if (request.kind === 'word') {
      const id = wordIdFor(request.word);
      if (saved) {
        removeWord(id);
        showToast('已移出生词本');
        return;
      }
      const detail = result as WordLookupResult;
      saveWord(
        {
          word: request.word,
          base: detail.base,
          translation: detail.translation,
          phonetic: detail.phonetic,
          definition: detail.definition,
          example: detail.example,
          source: detail.source,
        },
        { articleId: request.articleId, articleTitle: request.articleTitle },
      );
      showToast('已加入生词本');
      return;
    }

    const id = sentenceIdFor(request.text);
    if (saved) {
      removeSentence(id);
      showToast('已取消收藏句子');
      return;
    }
    saveSentence(
      {
        text: request.text,
        translation: result.translation,
        source: result.source,
      },
      { articleId: request.articleId, articleTitle: request.articleTitle },
    );
    showToast('已收藏这句话');
  };

  let statusText: string;
  if (player.state.playing) {
    if (player.state.repeat === 'inf') {
      statusText =
        player.state.completed > 0
          ? `正在循环播放 · 已播 ${player.state.completed} 遍`
          : '正在循环播放';
    } else {
      const total =
        typeof player.state.repeat === 'number'
          ? player.state.repeat
          : settings.defaultRepeat === 'inf'
            ? 1
            : settings.defaultRepeat;
      const current = Math.min((player.state.completed ?? 0) + 1, total);
      statusText = `正在播放 · 第 ${current} / ${total} 遍`;
    }
  } else if (player.state.completed > 0) {
    statusText = `已播放 ${player.state.completed} 遍`;
  } else if (settings.defaultRepeat === 'inf') {
    statusText = '点“播放”后会一直循环，直到你点停止';
  } else {
    statusText = `点“播放”，连续听 ${settings.defaultRepeat} 遍`;
  }

  const loadingLabel = request.kind === 'word' ? '正在查词…' : '正在翻译…';

  return (
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        className="sheet lookup-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={request.kind === 'word' ? `单词 ${request.word}` : '句子详情'}
        data-testid="lookup-sheet"
      >
        <div className="sheet__grip" aria-hidden="true" />

        <header className="lookup-header">
          <div className="lookup-header__content">
            <div className="eyebrow">{request.kind === 'word' ? 'WORD LOOKUP' : 'SENTENCE'}</div>
            {request.kind === 'word' ? (
              <>
                <div className="lookup-word-line">
                  <h2>{request.word}</h2>
                  {phonetic && <span className="phonetic">{phonetic}</span>}
                </div>
                {wordDetail?.base && (
                  <p className="lookup-base">
                    <span>原形</span>
                    {wordDetail.base}
                  </p>
                )}
              </>
            ) : (
              <p className="lookup-sentence">{request.text}</p>
            )}
          </div>
          <button className="icon-button" onClick={handleClose} aria-label="关闭查词窗口">
            <X size={20} />
          </button>
        </header>

        <div className="sheet__body lookup-body">
          <section className="listen-panel" aria-label="朗读控制">
            <div className="listen-panel__top">
              <button
                className={`play-button${player.state.playing ? ' is-playing' : ''}`}
                onClick={handlePlay}
                data-testid="play-button"
              >
                <span className="play-button__icon">
                  {player.state.playing ? (
                    <Square size={15} fill="currentColor" />
                  ) : (
                    <Volume2 size={19} />
                  )}
                </span>
                {player.state.playing ? '停止' : '播放'}
              </button>
              <button
                className="repeat-control"
                onClick={cycleRepeat}
                aria-label={`重复次数，当前 ${repeatLabel(settings.defaultRepeat)}，点击切换`}
                title="切换默认重复次数"
              >
                <Repeat size={16} />
                重复 {repeatLabel(settings.defaultRepeat)}
              </button>
            </div>
            <div className="listen-panel__bottom">
              <div className="speed-control" role="group" aria-label="语速">
                <button
                  className={speed === 'normal' ? 'is-active' : ''}
                  aria-pressed={speed === 'normal'}
                  onClick={() => handleSpeed('normal')}
                >
                  常速
                </button>
                <button
                  className={speed === 'slow' ? 'is-active' : ''}
                  aria-pressed={speed === 'slow'}
                  onClick={() => handleSpeed('slow')}
                >
                  慢速
                </button>
              </div>
              <span className="listen-status" aria-live="polite">
                {statusText}
              </span>
            </div>
            {player.error && (
              <div className="inline-error" role="alert">
                {player.error}
              </div>
            )}
          </section>

          <section className="translation-card" aria-label="翻译">
            <div className="translation-card__head">
              <span className="translation-card__label">
                <Languages size={15} />
                {request.kind === 'word' ? '中文释义' : '中文译文'}
              </span>
              {status === 'ready' && result && (
                <span className={`source-chip source-chip--${result.source}`}>
                  {sourceLabel(result.source)}
                </span>
              )}
            </div>

            {status === 'loading' && (
              <div className="lookup-skeleton" role="status" aria-label={loadingLabel}>
                <span />
                <span />
                <span />
              </div>
            )}

            {status === 'error' && (
              <div className="lookup-error" role="alert">
                <strong>这次没有查到</strong>
                <p>{error}</p>
                <button
                  className="btn btn--ghost btn--small"
                  onClick={() => setReloadToken((value) => value + 1)}
                  data-testid="lookup-retry"
                >
                  <RotateCw size={14} />
                  重试
                </button>
              </div>
            )}

            {status === 'ready' && result && (
              <>
                <div className="translation-text" data-testid="lookup-translation">
                  {translationLines.map((line, index) => (
                    <p key={index}>{line}</p>
                  ))}
                </div>
                {result.notice && (
                  <p className="lookup-notice">
                    <Info size={14} />
                    {result.notice}
                  </p>
                )}
              </>
            )}
          </section>

          {status === 'ready' && wordDetail && (definitionLines.length > 0 || wordDetail.example) && (
            <section className="word-details" aria-label="英文释义和例句">
              <div className="word-details__head">
                <h3>英文释义</h3>
                <span>English</span>
              </div>
              {definitionLines.map((line, index) => (
                <p key={index} className="word-details__definition">
                  {line}
                </p>
              ))}
              {wordDetail.example && (
                <blockquote className="example-card">
                  <span>例句</span>
                  {wordDetail.example}
                </blockquote>
              )}
            </section>
          )}

          {status === 'loading' && (
            <p className="lookup-footnote">
              <LoaderCircle size={13} className="spin" />
              {loadingLabel} 稍等片刻。发音可以先用上面的播放按钮。
            </p>
          )}
        </div>

        <footer className="sheet__footer sheet__footer--lookup">
          <button
            className={`save-button${saved ? ' is-saved' : ''}`}
            onClick={toggleSave}
            disabled={status !== 'ready'}
            aria-pressed={saved}
            data-testid="save-button"
          >
            {saved ? <BookmarkCheck size={19} /> : <Bookmark size={19} />}
            {saved ? '已收藏' : request.kind === 'word' ? '加入生词本' : '收藏这句话'}
          </button>
        </footer>
      </section>
    </div>
  );
}
