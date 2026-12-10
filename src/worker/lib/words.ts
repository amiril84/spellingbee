import data from '../../../data/words.json';

export interface Word {
  id: string;
  word: string;
  variants: string[];
  variantLabels: string[];
  pos: string;
  definition: string;
  sentence: string;
  level: number;
  traps: string[];
  trapLabels: string[];
  audio: string;
  audioDefinition: string;
}

export const WORDS: Word[] = (data as { words: Word[] }).words.map((w) => ({
  id: w.id,
  word: w.word,
  variants: w.variants,
  variantLabels: w.variantLabels,
  pos: w.pos,
  definition: w.definition,
  sentence: w.sentence,
  level: w.level,
  traps: w.traps,
  trapLabels: w.trapLabels,
  audio: '/' + w.audio,
  audioDefinition: '/' + w.audioDefinition,
}));

export const WORD_BY_ID = new Map(WORDS.map((w) => [w.id, w]));

export function getWord(id: string): Word {
  const w = WORD_BY_ID.get(id);
  if (!w) throw new Error(`unknown word ${id}`);
  return w;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const r = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[r]] = [a[r], a[i]];
  }
  return a;
}

/**
 * Pick `count` distinct words from the pool. Words seen in `recent` go last when the pool allows.
 */
export function pickWords(pool: string[], count: number, recent: Set<string>): string[] {
  const fresh = shuffle(pool.filter((id) => !recent.has(id)));
  const seen = shuffle(pool.filter((id) => recent.has(id)));
  return [...fresh, ...seen].slice(0, count);
}
