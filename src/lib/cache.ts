import { hashString } from './id';

const CACHE_KEY = 'shici.v1.lookup-cache';
const MAX_ENTRIES = 500;

interface CacheEntry {
  value: unknown;
  at: number;
}

type CacheShape = Record<string, CacheEntry>;

let memory: CacheShape | null = null;

function read(): CacheShape {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as CacheShape) : {};
    memory = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    memory = {};
  }
  return memory;
}

function persist(shape: CacheShape): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(shape));
  } catch {
    // Cache is optional; ignore storage problems.
  }
}

function prune(shape: CacheShape): void {
  const keys = Object.keys(shape);
  if (keys.length <= MAX_ENTRIES) return;
  keys.sort((a, b) => shape[a].at - shape[b].at);
  const removeCount = keys.length - Math.floor(MAX_ENTRIES * 0.75);
  for (let i = 0; i < removeCount; i += 1) delete shape[keys[i]];
}

export function cacheKey(prefix: string, value: string): string {
  return `${prefix}:${hashString(value)}:${value.length}`;
}

export function cacheGet<T>(key: string): T | undefined {
  const shape = read();
  return shape[key]?.value as T | undefined;
}

export function cacheSet(key: string, value: unknown): void {
  const shape = read();
  shape[key] = { value, at: Date.now() };
  prune(shape);
  persist(shape);
}
