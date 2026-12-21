import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { SAMPLE_ARTICLE_ID, SAMPLE_CONTENT, SAMPLE_TITLE } from './data/sample';
import { handleBack } from './lib/backHandler';
import { makeArticle, type ImportedArticleInput } from './lib/articles';
import { sentenceIdFor, wordIdFor } from './lib/id';
import { hasStoredKey, loadJSON, saveJSON } from './lib/storage';
import type {
  Article,
  RepeatMode,
  SentenceEntry,
  SentenceLookupResult,
  Settings,
  WordEntry,
  WordLookupResult,
} from './types';

export type TabKey = 'home' | 'vocab' | 'settings';

export interface SaveContext {
  articleId?: string;
  articleTitle?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  accent: 'en-US',
  rate: 1,
  autoSpeak: true,
  defaultRepeat: 3,
  fontSize: 19,
  translationMode: 'free',
  aiBaseUrl: 'https://api.deepseek.com',
  aiApiKey: '',
  aiModel: 'deepseek-chat',
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppStore {
  articles: Article[];
  vocab: WordEntry[];
  sentences: SentenceEntry[];
  settings: Settings;
  storageIssue: boolean;
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  activeArticle: Article | null;
  openArticle: (id: string) => void;
  closeArticle: () => void;
  addArticles: (inputs: ImportedArticleInput[]) => Article[];
  deleteArticle: (id: string) => void;
  updateArticleProgress: (id: string, progress: number) => void;
  saveWord: (result: WordLookupResult, context?: SaveContext) => void;
  removeWord: (id: string) => void;
  saveSentence: (result: SentenceLookupResult & { text: string }, context?: SaveContext) => void;
  removeSentence: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  showToast: (message: string) => void;
  toast: string | null;
  isNative: boolean;
  canInstall: boolean;
  installApp: () => Promise<void>;
}

const AppContext = createContext<AppStore | null>(null);

function defaultArticles(): Article[] {
  if (hasStoredKey('articles')) {
    const stored = loadJSON<Article[]>('articles', []);
    return Array.isArray(stored) ? stored : [];
  }
  const now = Date.now();
  return [
    {
      id: SAMPLE_ARTICLE_ID,
      title: SAMPLE_TITLE,
      content: SAMPLE_CONTENT,
      source: 'sample',
      createdAt: now,
      updatedAt: now,
      progress: 0,
    },
  ];
}

function normalizeRepeat(value: unknown): RepeatMode {
  if (value === 1 || value === 3 || value === 5 || value === 'inf') return value;
  return DEFAULT_SETTINGS.defaultRepeat;
}

function loadSettings(): Settings {
  const stored = loadJSON<Partial<Settings>>('settings', {});
  if (!stored || typeof stored !== 'object') return { ...DEFAULT_SETTINGS };
  const rate = Number(stored.rate);
  const fontSize = Number(stored.fontSize);
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    accent: stored.accent === 'en-GB' ? 'en-GB' : 'en-US',
    rate: Number.isFinite(rate) ? Math.min(1.2, Math.max(0.6, rate)) : DEFAULT_SETTINGS.rate,
    fontSize: Number.isFinite(fontSize)
      ? Math.min(26, Math.max(16, Math.round(fontSize)))
      : DEFAULT_SETTINGS.fontSize,
    defaultRepeat: normalizeRepeat(stored.defaultRepeat),
    translationMode: stored.translationMode === 'ai' ? 'ai' : 'free',
    autoSpeak: stored.autoSpeak !== false,
    aiBaseUrl: typeof stored.aiBaseUrl === 'string' ? stored.aiBaseUrl : DEFAULT_SETTINGS.aiBaseUrl,
    aiApiKey: typeof stored.aiApiKey === 'string' ? stored.aiApiKey : '',
    aiModel: typeof stored.aiModel === 'string' ? stored.aiModel : DEFAULT_SETTINGS.aiModel,
  };
}

function loadArray<T>(key: string): T[] {
  const stored = loadJSON<T[]>(key, []);
  return Array.isArray(stored) ? stored : [];
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [articles, setArticles] = useState<Article[]>(defaultArticles);
  const [vocab, setVocab] = useState<WordEntry[]>(() => loadArray<WordEntry>('vocab'));
  const [sentences, setSentences] = useState<SentenceEntry[]>(() => loadArray<SentenceEntry>('sentences'));
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [openArticleId, setOpenArticleId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [storageIssue, setStorageIssue] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const toastTimer = useRef<number | null>(null);
  const activeTabRef = useRef<TabKey>(activeTab);
  activeTabRef.current = activeTab;
  const storageIssueRef = useRef(false);
  const isNative = Capacitor.isNativePlatform();

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const persist = useCallback((key: string, value: unknown) => {
    if (!saveJSON(key, value) && !storageIssueRef.current) {
      storageIssueRef.current = true;
      setStorageIssue(true);
    }
  }, []);

  useEffect(() => persist('articles', articles), [articles, persist]);
  useEffect(() => persist('vocab', vocab), [vocab, persist]);
  useEffect(() => persist('sentences', sentences), [sentences, persist]);
  useEffect(() => persist('settings', settings), [settings, persist]);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      showToast('已添加到主屏幕');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showToast]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && handleBack()) event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!isNative) return undefined;
    let cancelled = false;
    let listener: PluginListenerHandle | undefined;
    void CapacitorApp.addListener('backButton', () => {
      if (handleBack()) return;
      if (activeTabRef.current !== 'home') {
        setActiveTab('home');
        return;
      }
      void CapacitorApp.exitApp();
    }).then((handle) => {
      if (cancelled) void handle.remove();
      else listener = handle;
    });
    return () => {
      cancelled = true;
      void listener?.remove();
    };
  }, [isNative]);

  const installApp = useCallback(async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') showToast('正在添加到主屏幕…');
    } catch {
      showToast('安装提示没有成功，请稍后再试');
    } finally {
      setInstallPrompt(null);
    }
  }, [installPrompt, showToast]);

  const activeArticle = useMemo(
    () => articles.find((article) => article.id === openArticleId) ?? null,
    [articles, openArticleId],
  );

  useEffect(() => {
    if (openArticleId && !activeArticle) setOpenArticleId(null);
  }, [openArticleId, activeArticle]);

  const openArticle = useCallback((id: string) => {
    setOpenArticleId(id);
    setArticles((previous) =>
      previous.map((article) =>
        article.id === id ? { ...article, lastOpenedAt: Date.now() } : article,
      ),
    );
  }, []);

  const closeArticle = useCallback(() => setOpenArticleId(null), []);

  const addArticles = useCallback((inputs: ImportedArticleInput[]) => {
    const base = Date.now();
    const created = inputs.map((input, index) =>
      makeArticle({ ...input, createdAt: base + index }),
    ) as Article[];
    setArticles((previous) => [...created, ...previous]);
    return created;
  }, []);

  const deleteArticle = useCallback((id: string) => {
    setArticles((previous) => previous.filter((article) => article.id !== id));
    setOpenArticleId((current) => (current === id ? null : current));
  }, []);

  const updateArticleProgress = useCallback((id: string, progress: number) => {
    const clamped = Math.min(1, Math.max(0, progress));
    setArticles((previous) =>
      previous.map((article) =>
        article.id === id && Math.abs(article.progress - clamped) > 0.002
          ? { ...article, progress: clamped }
          : article,
      ),
    );
  }, []);

  const saveWord = useCallback((result: WordLookupResult, context: SaveContext = {}) => {
    const id = wordIdFor(result.word);
    const entry: WordEntry = {
      id,
      word: result.word,
      base: result.base,
      translation: result.translation,
      phonetic: result.phonetic,
      definition: result.definition,
      example: result.example,
      articleId: context.articleId,
      articleTitle: context.articleTitle,
      createdAt: Date.now(),
    };
    setVocab((previous) =>
      previous.some((item) => item.id === id) ? previous : [entry, ...previous],
    );
  }, []);

  const removeWord = useCallback((id: string) => {
    setVocab((previous) => previous.filter((item) => item.id !== id));
  }, []);

  const saveSentence = useCallback(
    (result: SentenceLookupResult & { text: string }, context: SaveContext = {}) => {
      const id = sentenceIdFor(result.text);
      const entry: SentenceEntry = {
        id,
        text: result.text,
        translation: result.translation,
        articleId: context.articleId,
        articleTitle: context.articleTitle,
        createdAt: Date.now(),
      };
      setSentences((previous) =>
        previous.some((item) => item.id === id) ? previous : [entry, ...previous],
      );
    },
    [],
  );

  const removeSentence = useCallback((id: string) => {
    setSentences((previous) => previous.filter((item) => item.id !== id));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((previous) => ({ ...previous, ...patch }));
  }, []);

  const value = useMemo<AppStore>(
    () => ({
      articles,
      vocab,
      sentences,
      settings,
      storageIssue,
      activeTab,
      setActiveTab,
      activeArticle,
      openArticle,
      closeArticle,
      addArticles,
      deleteArticle,
      updateArticleProgress,
      saveWord,
      removeWord,
      saveSentence,
      removeSentence,
      updateSettings,
      showToast,
      toast,
      isNative,
      canInstall: Boolean(installPrompt) && !isNative,
      installApp,
    }),
    [
      articles,
      vocab,
      sentences,
      settings,
      storageIssue,
      activeTab,
      activeArticle,
      openArticle,
      closeArticle,
      addArticles,
      deleteArticle,
      updateArticleProgress,
      saveWord,
      removeWord,
      saveSentence,
      removeSentence,
      updateSettings,
      showToast,
      toast,
      isNative,
      installPrompt,
      installApp,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppStore {
  const store = useContext(AppContext);
  if (!store) throw new Error('useApp must be used inside AppProvider');
  return store;
}
