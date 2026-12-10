import { describe, expect, it } from 'vitest';
import { alignLetters, judgeSpoken, judgeTyped, lettersFromTokens, onlyConfusableDifferences, type Transcript } from '../src/shared/scoring';

const t = (p: Partial<Transcript>): Transcript => ({
  speech_detected: true,
  first_word: 'necessary',
  letters: 'NECESSARY'.split(''),
  last_word: 'necessary',
  used_double: false,
  self_correction: false,
  unclear_letters: [],
  clarity: 'clear',
  raw_transcript: '',
  ...p,
});

describe('judgeSpoken', () => {
  it('accepts a correct spelling with full routine', () => {
    const v = judgeSpoken(t({}), ['necessary']);
    expect(v.verdict).toBe('correct');
    expect(v.saidWordStart).toBe(true);
    expect(v.saidWordEnd).toBe(true);
  });
  it('marks wrong letters incorrect', () => {
    expect(judgeSpoken(t({ letters: 'NECESARY'.split('') }), ['necessary']).verdict).toBe('incorrect');
  });
  it('accepts any variant, ignoring case', () => {
    expect(judgeSpoken(t({ letters: 'judgment'.split('') }), ['judgement', 'judgment']).verdict).toBe('correct');
    expect(judgeSpoken(t({ letters: 'FEBRUARY'.split('') }), ['February']).verdict).toBe('correct');
  });
  it('expands "double S" tokens', () => {
    expect(lettersFromTokens(['N', 'E', 'C', 'E', 'double s', 'A', 'R', 'Y'])).toBe('NECESSARY');
  });
  it('treats self-correction as incorrect even if final letters are right', () => {
    const v = judgeSpoken(t({ self_correction: true }), ['necessary']);
    expect(v.verdict).toBe('incorrect');
    expect(v.selfCorrection).toBe(true);
  });
  it('flags unclear letters', () => {
    expect(judgeSpoken(t({ letters: ['N', 'E', '?', 'E'] }), ['necessary']).verdict).toBe('unclear');
    expect(judgeSpoken(t({ clarity: 'unclear' }), ['necessary']).verdict).toBe('unclear');
  });
  it('detects no answer', () => {
    expect(judgeSpoken(t({ speech_detected: false, letters: [], first_word: null, last_word: null }), ['necessary']).verdict).toBe('no_answer');
  });
  it('records a missing routine without failing the spelling', () => {
    const v = judgeSpoken(t({ first_word: null, last_word: '' }), ['necessary']);
    expect(v.verdict).toBe('correct');
    expect(v.saidWordStart).toBe(false);
    expect(v.saidWordEnd).toBe(false);
  });
});

describe('judgeTyped', () => {
  it('ignores spaces and case', () => {
    expect(judgeTyped(' Necessary ', ['necessary']).verdict).toBe('correct');
    expect(judgeTyped('', ['necessary']).verdict).toBe('no_answer');
    expect(judgeTyped('neccesary', ['necessary']).verdict).toBe('incorrect');
  });
});

describe('alignLetters', () => {
  it('finds a missing letter', () => {
    const cells = alignLetters('necessary', 'NECESARY');
    expect(cells.filter((c) => c.op === 'missing')).toHaveLength(1);
    expect(cells.filter((c) => c.op === 'same')).toHaveLength(8);
  });
  it('finds a substitution and an extra letter', () => {
    expect(alignLetters('cat', 'KAT').map((c) => c.op)).toEqual(['sub', 'same', 'same']);
    expect(alignLetters('cat', 'CATT').filter((c) => c.op === 'extra')).toHaveLength(1);
  });
  it('detects confusable letters', () => {
    expect(onlyConfusableDifferences('name', 'MAME')).toBe(true);
    expect(onlyConfusableDifferences('name', 'NAMEX')).toBe(false);
  });
});
