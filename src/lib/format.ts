import type { LookupSource, RepeatMode } from '../types';

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diff = now - timestamp;
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;

  const date = new Date(timestamp);
  const today = new Date(now);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfDate) / 86_400_000);

  if (dayDiff === 0) {
    return `今天 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
  if (dayDiff === 1) return '昨天';
  if (dayDiff < 7) return `${dayDiff} 天前`;
  if (date.getFullYear() === today.getFullYear()) return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function repeatLabel(repeat: RepeatMode): string {
  return repeat === 'inf' ? '∞' : `×${repeat}`;
}

export function accentLabel(accent: string): string {
  return accent === 'en-GB' ? '英式' : '美式';
}

export function sourceLabel(source: LookupSource): string {
  switch (source) {
    case 'offline':
      return '本地词典';
    case 'ai':
      return 'AI 翻译';
    case 'cache':
      return '已缓存';
    default:
      return '在线翻译';
  }
}

export function progressPercent(progress: number): number {
  return Math.min(100, Math.max(0, Math.round(progress * 100)));
}
