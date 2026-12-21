import { normalizeWordKey } from './id';

/** [word, phonetic, English definition, Chinese translation] */
export type DictRow = [string, string, string, string];

export interface LocalLookup {
  word: string;
  base?: string;
  translation: string;
  phonetic?: string;
  definition?: string;
}

const IRREGULAR_FORMS: Record<string, string> = {
  children: 'child',
  men: 'man',
  women: 'woman',
  people: 'person',
  went: 'go',
  gone: 'go',
  saw: 'see',
  seen: 'see',
  took: 'take',
  taken: 'take',
  came: 'come',
  made: 'make',
  said: 'say',
  found: 'find',
  thought: 'think',
  knew: 'know',
  known: 'know',
  gave: 'give',
  given: 'give',
  told: 'tell',
  became: 'become',
  left: 'leave',
  felt: 'feel',
  brought: 'bring',
  began: 'begin',
  begun: 'begin',
  kept: 'keep',
  held: 'hold',
  wrote: 'write',
  written: 'write',
  stood: 'stand',
  heard: 'hear',
  meant: 'mean',
  met: 'meet',
  ran: 'run',
  paid: 'pay',
  sat: 'sit',
  spoke: 'speak',
  spoken: 'speak',
  led: 'lead',
  grew: 'grow',
  grown: 'grow',
  lost: 'lose',
  fell: 'fall',
  fallen: 'fall',
  sent: 'send',
  built: 'build',
  understood: 'understand',
  drew: 'draw',
  drawn: 'draw',
  broke: 'break',
  broken: 'break',
  spent: 'spend',
  rose: 'rise',
  risen: 'rise',
  drove: 'drive',
  driven: 'drive',
  bought: 'buy',
  wore: 'wear',
  worn: 'wear',
  chose: 'choose',
  chosen: 'choose',
  sought: 'seek',
  threw: 'throw',
  thrown: 'throw',
  caught: 'catch',
  dealt: 'deal',
  won: 'win',
  taught: 'teach',
  fought: 'fight',
  flew: 'fly',
  flown: 'fly',
  ate: 'eat',
  eaten: 'eat',
  drank: 'drink',
  drunk: 'drink',
  sang: 'sing',
  sung: 'sing',
  swam: 'swim',
  swum: 'swim',
  rang: 'ring',
  rung: 'ring',
  better: 'good',
  best: 'good',
  worse: 'bad',
  worst: 'bad',
  mice: 'mouse',
  teeth: 'tooth',
  feet: 'foot',
  geese: 'goose',
  leaves: 'leaf',
  lives: 'life',
  knives: 'knife',
  wives: 'wife',
  halves: 'half',
  wolves: 'wolf',
  shelves: 'shelf',
  thieves: 'thief',
};

let dictionaryPromise: Promise<Map<string, DictRow>> | null = null;

function dictionaryUrl(): string {
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL('data/ecdict-core.json', document.baseURI).href;
  }
  return '/data/ecdict-core.json';
}

/** Load the bundled 20k-entry dictionary once. Safe to call repeatedly. */
export function preloadDictionary(): Promise<Map<string, DictRow>> {
  if (!dictionaryPromise) {
    dictionaryPromise = fetch(dictionaryUrl())
      .then((response) => {
        if (!response.ok) throw new Error(`Dictionary request failed: ${response.status}`);
        return response.json() as Promise<DictRow[]>;
      })
      .then((rows) => {
        const map = new Map<string, DictRow>();
        for (const row of rows) {
          if (Array.isArray(row) && row[0]) map.set(String(row[0]).toLowerCase(), row);
        }
        return map;
      })
      .catch((error) => {
        dictionaryPromise = null;
        throw error;
      });
  }
  return dictionaryPromise;
}

export function cleanTranslation(translation: string): string {
  return translation
    .replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

function cleanDefinition(definition: string): string {
  return definition
    .replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

function normalizeInput(raw: string): string {
  return normalizeWordKey(raw)
    .replace(/[‐‑–—]/g, '-')
    .replace(/^[-']+|[-']+$/g, '');
}

function undoubleFinalConsonant(value: string): string | null {
  return /([bcdfghjklmnpqrstvwxyz])\1$/.test(value) ? value.slice(0, -1) : null;
}

/**
 * Generate plausible base forms for an inflected word, most likely first.
 * The first candidate is always the normalized input itself.
 */
export function candidateWords(raw: string): string[] {
  const word = normalizeInput(raw);
  if (!word) return [];
  const candidates: string[] = [];
  const add = (value: string | null | undefined) => {
    if (value && value.length > 1 && !candidates.includes(value)) candidates.push(value);
  };

  add(word);

  if (word.endsWith("'s")) add(word.slice(0, -2));
  if (word.endsWith("s'")) add(word.slice(0, -2));
  add(IRREGULAR_FORMS[word]);

  if (word.endsWith('ies') && word.length > 4) add(`${word.slice(0, -3)}y`);
  if (word.endsWith('ied') && word.length > 4) add(`${word.slice(0, -3)}y`);
  if (word.endsWith('ves') && word.length > 4) add(`${word.slice(0, -3)}f`);

  if (word.endsWith('es') && word.length > 3) {
    add(word.slice(0, -2));
    add(word.slice(0, -1));
  }
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) add(word.slice(0, -1));

  if (word.endsWith('ied') && word.length > 4) {
    add(`${word.slice(0, -3)}y`);
  }
  if (word.endsWith('ed') && word.length > 3) {
    const stem = word.slice(0, -2);
    add(stem);
    add(`${stem}e`);
    add(undoubleFinalConsonant(stem));
  }
  if (word.endsWith('ing') && word.length > 4) {
    const stem = word.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    add(undoubleFinalConsonant(stem));
  }

  return candidates;
}

export function findLocalEntry(
  map: Map<string, DictRow>,
  raw: string,
): { entry: DictRow; base?: string } | null {
  for (const candidate of candidateWords(raw)) {
    const entry = map.get(candidate);
    if (entry) {
      return { entry, base: candidate === normalizeInput(raw) ? undefined : candidate };
    }
  }
  return null;
}

export function formatPhonetic(phonetic?: string): string {
  const trimmed = phonetic?.trim();
  if (!trimmed) return '';
  return `/${trimmed.replace(/^\/+|\/+$/g, '')}/`;
}

export async function lookupLocalWord(raw: string): Promise<LocalLookup | null> {
  let map: Map<string, DictRow>;
  try {
    map = await preloadDictionary();
  } catch {
    return null;
  }
  const found = findLocalEntry(map, raw);
  if (!found) return null;
  const [baseWord, phonetic, definition, translation] = found.entry;
  return {
    word: raw.trim(),
    base: found.base,
    translation: cleanTranslation(translation) || baseWord,
    phonetic: phonetic?.trim() || undefined,
    definition: definition ? cleanDefinition(definition) : undefined,
  };
}
