import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Quote,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { TopBrand } from './TopBrand';
import { LookupSheet } from './LookupSheet';
import { formatPhonetic } from '../lib/dictionary';
import { formatRelativeTime } from '../lib/format';
import { createUid } from '../lib/id';
import { useApp } from '../state';
import type { LookupRequest, SentenceEntry, WordEntry } from '../types';

type CollectionTab = 'words' | 'sentences';

export function VocabScreen() {
  const {
    vocab,
    sentences,
    removeWord,
    removeSentence,
    showToast,
    setActiveTab,
  } = useApp();
  const [tab, setTab] = useState<CollectionTab>('words');
  const [query, setQuery] = useState('');
  const [lookupRequest, setLookupRequest] = useState<LookupRequest | null>(null);

  const needle = query.trim().toLowerCase();

  const visibleWords = useMemo(() => {
    if (!needle) return vocab;
    return vocab.filter(
      (entry) =>
        entry.word.toLowerCase().includes(needle) ||
        entry.translation.toLowerCase().includes(needle) ||
        entry.base?.toLowerCase().includes(needle),
    );
  }, [needle, vocab]);

  const visibleSentences = useMemo(() => {
    if (!needle) return sentences;
    return sentences.filter(
      (entry) =>
        entry.text.toLowerCase().includes(needle) ||
        entry.translation.toLowerCase().includes(needle),
    );
  }, [needle, sentences]);

  const openWord = (entry: WordEntry) => {
    setLookupRequest({
      uid: createUid('vocab-word'),
      kind: 'word',
      word: entry.word,
      articleId: entry.articleId,
      articleTitle: entry.articleTitle,
      prefill: {
        word: entry.word,
        base: entry.base,
        translation: entry.translation,
        phonetic: entry.phonetic,
        definition: entry.definition,
        example: entry.example,
        source: 'cache',
      },
    });
  };

  const openSentence = (entry: SentenceEntry) => {
    setLookupRequest({
      uid: createUid('vocab-sentence'),
      kind: 'sentence',
      text: entry.text,
      articleId: entry.articleId,
      articleTitle: entry.articleTitle,
      prefill: { translation: entry.translation, source: 'cache' },
    });
  };

  const handleRemoveWord = (entry: WordEntry) => {
    removeWord(entry.id);
    showToast(`已移除 ${entry.word}`);
  };

  const currentCount = tab === 'words' ? vocab.length : sentences.length;
  const visibleCount = tab === 'words' ? visibleWords.length : visibleSentences.length;
  const hasAny = currentCount > 0;
  const hasVisible = visibleCount > 0;

  return (
    <div className="screen-content collection">
      <TopBrand />

      <header className="page-header">
        <div className="eyebrow">YOUR COLLECTION</div>
        <h1 className="page-title">生词本</h1>
        <p className="page-subtitle">把查过的词、喜欢的句子留下来，随时回来再听一遍。</p>
      </header>

      <div className="segmented segmented--full collection-tabs" role="tablist" aria-label="收藏类型">
        <button
          role="tab"
          aria-selected={tab === 'words'}
          className={tab === 'words' ? 'is-active' : ''}
          onClick={() => {
            setTab('words');
            setQuery('');
          }}
        >
          <Bookmark size={16} />
          单词
          <span className="count-pill">{vocab.length}</span>
        </button>
        <button
          role="tab"
          aria-selected={tab === 'sentences'}
          className={tab === 'sentences' ? 'is-active' : ''}
          onClick={() => {
            setTab('sentences');
            setQuery('');
          }}
        >
          <Quote size={16} />
          句子
          <span className="count-pill">{sentences.length}</span>
        </button>
      </div>

      {hasAny && (
        <label className="search-box">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tab === 'words' ? '搜索单词或释义' : '搜索句子或译文'}
            aria-label={tab === 'words' ? '搜索单词' : '搜索句子'}
          />
          {query && (
            <button
              type="button"
              className="search-box__clear"
              onClick={() => setQuery('')}
              aria-label="清除搜索"
            >
              <X size={15} />
            </button>
          )}
        </label>
      )}

      {!hasAny ? (
        <section className="empty-card empty-card--compact">
          <div className="empty-card__art" aria-hidden="true">
            {tab === 'words' ? <Bookmark size={30} /> : <Quote size={30} />}
          </div>
          <h2>{tab === 'words' ? '还没有收藏的单词' : '还没有收藏的句子'}</h2>
          <p>
            {tab === 'words'
              ? '阅读时轻点不认识的词，点“加入生词本”，它就会出现在这里。'
              : '切换到“整句”模式，轻点喜欢的句子并收藏，之后可以反复听、反复看。'}
          </p>
          <button className="btn btn--primary" onClick={() => setActiveTab('home')}>
            <BookOpen size={17} />
            去书架挑一篇文章
          </button>
        </section>
      ) : !hasVisible ? (
        <div className="search-empty">
          <Search size={24} />
          <strong>没有找到匹配的内容</strong>
          <button className="text-button" onClick={() => setQuery('')}>
            清除搜索词
          </button>
        </div>
      ) : (
        <section className="collection-list" aria-label={tab === 'words' ? '收藏的单词' : '收藏的句子'}>
          <div className="collection-summary">
            {needle
              ? `找到 ${visibleCount} 条${tab === 'words' ? '单词' : '句子'}`
              : `共 ${currentCount} 条${tab === 'words' ? '单词' : '句子'}`}
            <span>轻点卡片即可播放并查看详情</span>
          </div>

          {tab === 'words'
            ? visibleWords.map((entry) => (
                <article className="vocab-card" key={entry.id}>
                  <button
                    className="vocab-card__main"
                    onClick={() => openWord(entry)}
                    aria-label={`查看并播放单词 ${entry.word}`}
                    data-testid="vocab-word-card"
                  >
                    <div className="vocab-card__top">
                      <div className="vocab-card__word-line">
                        <h3>{entry.word}</h3>
                        {entry.phonetic && (
                          <span className="vocab-card__phonetic">
                            {formatPhonetic(entry.phonetic)}
                          </span>
                        )}
                      </div>
                      {entry.base && <span className="vocab-card__base">原形 {entry.base}</span>}
                    </div>
                    <p className="vocab-card__translation">
                      {entry.translation.replace(/\n+/g, '；')}
                    </p>
                    <div className="vocab-card__meta">
                      {entry.articleTitle && (
                        <span className="vocab-card__source">
                          <BookOpen size={12} />
                          <span>{entry.articleTitle}</span>
                        </span>
                      )}
                      <span>{formatRelativeTime(entry.createdAt)}</span>
                    </div>
                  </button>
                  <button
                    className="card-delete"
                    onClick={() => handleRemoveWord(entry)}
                    aria-label={`移除单词 ${entry.word}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </article>
              ))
            : visibleSentences.map((entry) => (
                <article className="vocab-card vocab-card--sentence" key={entry.id}>
                  <button
                    className="vocab-card__main"
                    onClick={() => openSentence(entry)}
                    aria-label={`查看并播放句子：${entry.text}`}
                    data-testid="vocab-sentence-card"
                  >
                    <p className="vocab-sentence">
                      <Quote size={14} aria-hidden="true" />
                      {entry.text}
                    </p>
                    <p className="vocab-card__translation">{entry.translation}</p>
                    <div className="vocab-card__meta">
                      {entry.articleTitle && (
                        <span className="vocab-card__source">
                          <BookOpen size={12} />
                          <span>{entry.articleTitle}</span>
                        </span>
                      )}
                      <span>{formatRelativeTime(entry.createdAt)}</span>
                    </div>
                  </button>
                  <button
                    className="card-delete"
                    onClick={() => {
                      removeSentence(entry.id);
                      showToast('已取消收藏句子');
                    }}
                    aria-label="移除这个句子"
                  >
                    <Trash2 size={16} />
                  </button>
                </article>
              ))}
        </section>
      )}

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
