import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpenText,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SAMPLE_CONTENT, SAMPLE_TITLE } from '../data/sample';
import { TopBrand } from './TopBrand';
import { ImportSheet } from './ImportSheet';
import { ConfirmDialog } from './ConfirmDialog';
import {
  countWords,
  estimateMinutes,
  makeExcerpt,
} from '../lib/articles';
import { progressPercent } from '../lib/format';
import { useApp } from '../state';
import type { Article } from '../types';

function sourceTag(article: Article): { label: string; className: string } {
  if (article.source === 'sample') return { label: '示例', className: 'tag--sample' };
  if (article.source === 'file') return { label: '文件导入', className: 'tag--file' };
  return { label: '粘贴导入', className: 'tag--paste' };
}

export function HomeScreen() {
  const {
    articles,
    vocab,
    storageIssue,
    openArticle,
    deleteArticle,
    addArticles,
    showToast,
  } = useApp();
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Article | null>(null);
  const [query, setQuery] = useState('');

  const sortedArticles = useMemo(
    () =>
      [...articles].sort(
        (a, b) => (b.lastOpenedAt ?? b.createdAt) - (a.lastOpenedAt ?? a.createdAt),
      ),
    [articles],
  );

  const visibleArticles = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return sortedArticles;
    return sortedArticles.filter(
      (article) =>
        article.title.toLowerCase().includes(needle) ||
        article.content.toLowerCase().includes(needle),
    );
  }, [query, sortedArticles]);

  const totalWords = useMemo(
    () => articles.reduce((sum, article) => sum + countWords(article.content), 0),
    [articles],
  );
  const averageProgress = articles.length
    ? Math.round(
        (articles.reduce((sum, article) => sum + article.progress, 0) / articles.length) * 100,
      )
    : 0;

  const loadSample = () => {
    addArticles([{ title: SAMPLE_TITLE, content: SAMPLE_CONTENT, source: 'sample' }]);
    showToast('已载入示例文章');
  };

  return (
    <div className="screen-content home">
      <TopBrand />

      {storageIssue && (
        <div className="storage-warning" role="alert">
          浏览器本地存储不可用，文章和生词可能无法保存。请关闭无痕模式或清理存储空间后重试。
        </div>
      )}

      <section className="hero" aria-label="应用介绍">
        <div className="hero__glow" aria-hidden="true" />
        <div className="hero__eyebrow">
          <Sparkles size={14} />
          点词 · 听句 · 记住
        </div>
        <h1 className="hero__title">
          把文章，<em>读进</em>
          <br />
          耳朵里。
        </h1>
        <p className="hero__subtitle">
          轻点单词就发音，选一句就精听。翻译、生词本和反复听，都替你做成了顺手的小事。
        </p>

        <div className="hero__stats" aria-label="学习概览">
          <div className="hero-stat">
            <strong>{articles.length}</strong>
            <span>篇文章</span>
          </div>
          <div className="hero-stat">
            <strong>{vocab.length}</strong>
            <span>个生词</span>
          </div>
          <div className="hero-stat">
            <strong>{averageProgress}%</strong>
            <span>平均进度</span>
          </div>
        </div>

        <button
          className="hero__cta"
          onClick={() => setImportOpen(true)}
          data-testid="open-import"
        >
          <span className="hero__cta-icon">
            <Plus size={20} strokeWidth={2.4} />
          </span>
          导入文章
          <span className="hero__cta-note">粘贴 / 文件</span>
        </button>
        <p className="hero__hint">支持 PDF、Word、TXT、Markdown、HTML，也可以一次导入多篇。</p>
      </section>

      {articles.length === 0 ? (
        <section className="empty-card">
          <div className="empty-card__art" aria-hidden="true">
            <BookOpenText size={34} />
          </div>
          <h2>书架还是空的</h2>
          <p>导入你的第一篇英语文章，或者先打开示例感受一下点读。</p>
          <div className="empty-card__actions">
            <button className="btn btn--primary" onClick={() => setImportOpen(true)}>
              <Plus size={17} />
              导入文章
            </button>
            <button className="btn btn--ghost" onClick={loadSample}>
              载入示例
            </button>
          </div>
        </section>
      ) : (
        <section className="library" aria-labelledby="library-title">
          <div className="section-head">
            <div>
              <div className="eyebrow">YOUR LIBRARY</div>
              <h2 id="library-title">我的书架</h2>
            </div>
            <span className="section-head__meta">
              {articles.length} 篇 · {totalWords.toLocaleString('en-US')} 词
            </span>
          </div>

          {articles.length > 1 && (
            <label className="search-box">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索标题或文章内容"
                aria-label="搜索文章"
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

          {visibleArticles.length === 0 ? (
            <div className="search-empty">
              <Search size={24} />
              <strong>没有找到匹配的文章</strong>
              <button className="text-button" onClick={() => setQuery('')}>
                清除搜索词
              </button>
            </div>
          ) : (
            <div className="article-list">
              {visibleArticles.map((article) => {
                const words = countWords(article.content);
                const percent = progressPercent(article.progress);
                const tag = sourceTag(article);
                return (
                  <article className="article-card" key={article.id}>
                    <button
                      className="article-card__main"
                      onClick={() => openArticle(article.id)}
                      aria-label={`阅读《${article.title}》`}
                      data-testid="article-card"
                    >
                      <div className="article-card__meta">
                        <span className={`tag ${tag.className}`}>{tag.label}</span>
                        <span>{words} 词</span>
                        <span>约 {estimateMinutes(words)} 分钟</span>
                      </div>
                      <h3 className="article-card__title">{article.title}</h3>
                      <p className="article-card__excerpt">{makeExcerpt(article.content)}</p>
                      <div className="article-card__footer">
                        <div
                          className="progress-track"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={percent}
                          aria-label="阅读进度"
                        >
                          <div className="progress-track__fill" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="article-card__progress">
                          {percent === 0 ? '未开始' : percent >= 100 ? '已读完' : `已读 ${percent}%`}
                        </span>
                        <ArrowUpRight size={18} aria-hidden="true" />
                      </div>
                    </button>
                    <button
                      className="article-card__delete"
                      onClick={() => setDeleteTarget(article)}
                      aria-label={`删除《${article.title}》`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {importOpen && <ImportSheet onClose={() => setImportOpen(false)} />}

      {deleteTarget && (
        <ConfirmDialog
          title="删除这篇文章？"
          message={`《${deleteTarget.title}》会从书架移除。已经收藏的单词和句子仍会保留在生词本里。`}
          confirmLabel="删除文章"
          danger
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            const title = deleteTarget.title;
            deleteArticle(deleteTarget.id);
            setDeleteTarget(null);
            showToast(`已删除《${title}》`);
          }}
        />
      )}
    </div>
  );
}
