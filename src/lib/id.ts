/** Small, deterministic, non-cryptographic hash. */
export function hashString(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function stableId(prefix: string, value: string): string {
  return `${prefix}_${hashString(value)}`;
}

export function createUid(prefix = 'uid'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function normalizeWordKey(word: string): string {
  return word.trim().toLowerCase().replace(/[’‘]/g, "'");
}

export function wordIdFor(word: string): string {
  return stableId('w', normalizeWordKey(word));
}

export function sentenceIdFor(text: string): string {
  return stableId('s', text.replace(/\s+/g, ' ').trim().toLowerCase());
}
