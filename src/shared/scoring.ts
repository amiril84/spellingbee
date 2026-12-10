// Deterministic spelling verdict rules (REQUIREMENTS §6.3) and letter alignment for "What we heard".
// Shared by the Worker (scoring) and the client (display).

export type Verdict = 'correct' | 'incorrect' | 'unclear' | 'no_answer' | 'not_scored' | 'pending';

/** What Gemini returns after listening to an answer (REQUIREMENTS §6.2). */
export interface Transcript {
  speech_detected: boolean;
  first_word: string | null;
  letters: string[];
  last_word: string | null;
  used_double: boolean;
  self_correction: boolean;
  unclear_letters: number[];
  clarity: 'clear' | 'partly_unclear' | 'unclear';
  raw_transcript: string;
}

export interface VerdictResult {
  verdict: Exclude<Verdict, 'pending' | 'not_scored'>;
  letters: string; // normalised uppercase letters, "?" for unclear
  saidWordStart: boolean | null;
  saidWordEnd: boolean | null;
  selfCorrection: boolean;
  reason: string;
}

/** Uppercase A–Z only; everything else dropped (spaces, hyphens, apostrophes). */
export function normaliseWord(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

/** Normalise one spoken letter token. Accepts "a", "A.", "double s" (→ "SS"), "?" stays "?". */
export function normaliseLetterToken(tok: string): string {
  const t = tok.trim().toUpperCase().replace(/[.,;:!]/g, '');
  if (t === '?' || t === '') return t;
  const dbl = /^(DOUBLE|TRIPLE)\s+([A-Z])$/.exec(t);
  if (dbl) return dbl[2].repeat(dbl[1] === 'DOUBLE' ? 2 : 3);
  if (/^[A-Z]$/.test(t)) return t;
  return '?';
}

export function lettersFromTokens(tokens: string[]): string {
  return tokens.map(normaliseLetterToken).join('');
}

export function isAccepted(letters: string, variants: string[]): boolean {
  const l = normaliseWord(letters);
  return l.length > 0 && variants.some((v) => normaliseWord(v) === l);
}

/** Verdict for a spoken answer. */
export function judgeSpoken(t: Transcript, variants: string[]): VerdictResult {
  const letters = lettersFromTokens(t.letters ?? []);
  const saidWordStart = !!(t.first_word && t.first_word.trim());
  const saidWordEnd = !!(t.last_word && t.last_word.trim());
  const base = { letters, saidWordStart, saidWordEnd, selfCorrection: !!t.self_correction };
  if (!t.speech_detected || (letters.length === 0 && !saidWordStart && !saidWordEnd)) {
    return { ...base, verdict: 'no_answer', reason: 'No speech was detected.' };
  }
  if (letters.length === 0) {
    return { ...base, verdict: 'unclear', reason: 'We heard the word but no letters.' };
  }
  if (t.clarity === 'unclear' || letters.includes('?')) {
    return { ...base, verdict: 'unclear', reason: 'Some letters were not clear enough to hear.' };
  }
  if (t.self_correction) {
    return { ...base, verdict: 'incorrect', reason: 'Letters were changed after being said.' };
  }
  if (isAccepted(letters, variants)) {
    return { ...base, verdict: 'correct', reason: 'Spelled correctly.' };
  }
  return { ...base, verdict: 'incorrect', reason: 'The letters do not match the word.' };
}

/** Verdict for a typed answer. */
export function judgeTyped(text: string, variants: string[]): VerdictResult {
  const letters = normaliseWord(text);
  const base = { letters, saidWordStart: null, saidWordEnd: null, selfCorrection: false };
  if (!letters) return { ...base, verdict: 'no_answer', reason: 'No answer was typed.' };
  if (isAccepted(letters, variants)) return { ...base, verdict: 'correct', reason: 'Spelled correctly.' };
  return { ...base, verdict: 'incorrect', reason: 'The letters do not match the word.' };
}

export type AlignOp = 'same' | 'sub' | 'missing' | 'extra';
export interface AlignCell {
  op: AlignOp;
  expected: string | null; // letter in the correct spelling
  got: string | null; // letter the learner said
}

/**
 * Levenshtein alignment between the correct spelling and the learner's letters.
 * "missing" = a letter of the word the learner left out, "extra" = a letter the learner added.
 */
export function alignLetters(expectedWord: string, gotLetters: string): AlignCell[] {
  const a = normaliseWord(expectedWord).split('');
  const b = gotLetters.toUpperCase().replace(/[^A-Z?]/g, '').split('');
  const n = a.length;
  const m = b.length;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    }
  }
  const out: AlignCell[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
      out.push({ op: a[i - 1] === b[j - 1] ? 'same' : 'sub', expected: a[i - 1], got: b[j - 1] });
      i--;
      j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      out.push({ op: 'missing', expected: a[i - 1], got: null });
      i--;
    } else {
      out.push({ op: 'extra', expected: null, got: b[j - 1] });
      j--;
    }
  }
  return out.reverse();
}

/** Pick the accepted variant closest to what the learner said (for alignment display). */
export function closestVariant(letters: string, variants: string[]): string {
  let best = variants[0];
  let bestScore = Infinity;
  for (const v of variants) {
    const s = alignLetters(v, letters).filter((c) => c.op !== 'same').length;
    if (s < bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return best;
}

/** Letter pairs that sound alike when spoken (used to hint at possible mishearing). */
const CONFUSABLE: string[][] = [
  ['M', 'N'],
  ['B', 'D', 'E', 'P', 'T', 'V', 'G', 'C', 'Z'],
  ['F', 'S', 'X'],
  ['A', 'H', 'J', 'K'],
  ['I', 'Y'],
  ['Q', 'U'],
];
export function onlyConfusableDifferences(expectedWord: string, letters: string): boolean {
  const cells = alignLetters(expectedWord, letters);
  const diffs = cells.filter((c) => c.op !== 'same');
  if (diffs.length === 0 || diffs.length > 2) return false;
  return diffs.every((c) => c.op === 'sub' && CONFUSABLE.some((g) => g.includes(c.expected!) && g.includes(c.got!)));
}
