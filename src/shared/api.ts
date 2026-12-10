// Shapes exchanged between the client and the Worker API.
import type { Verdict } from './scoring';

export type Mode = 'study' | 'exam';
export type Method = 'speak' | 'type';
export type Source = 'all' | 'tricky' | 'retry';
export type Level = 'all' | '2' | '3' | '4';

export interface Prefs {
  skipTutorial?: boolean;
  speed?: number; // 0.8 | 0.9 | 1
  defaultMethod?: Method;
  micChecked?: boolean;
}

export interface Me {
  id: string;
  email: string;
  name: string;
  role: 'learner' | 'admin';
  prefs: Prefs;
  aiLeftToday: number | null; // null = unlimited
  createdAt: number;
}

export interface Timing {
  studyMaxListens: number;
  examReadCount: number;
  examGapSeconds: number;
  examAnswerSeconds: number;
  maxRecordingSeconds: number;
}

/** A word as the client sees it while answering: no spelling. */
export interface ActiveWord {
  idx: number;
  audio: string;
  audioDefinition: string;
  pos: string;
  listensUsed: number;
  answered: boolean;
}

export interface Feedback {
  feedback: string;
  tip: string;
  possible_mishearing: boolean;
}

/** A scored attempt, as shown after answering (study) or on the results page. */
export interface AttemptResult {
  id: string;
  idx: number;
  wordId: string;
  word: string;
  variants: string[];
  variantLabels: string[];
  pos: string;
  definition: string;
  sentence: string;
  trapLabels: string[];
  audio: string;
  audioDefinition: string;
  method: Method;
  verdict: Verdict;
  letters: string | null;
  typedText: string | null;
  rawTranscript: string | null;
  saidWordStart: boolean | null;
  saidWordEnd: boolean | null;
  selfCorrection: boolean | null;
  reason: string | null;
  feedback: Feedback | null;
  misheardReported: boolean;
  listensUsed: number;
  answerMs: number | null;
  retryCount: number;
}

export interface SessionSummary {
  id: string;
  mode: Mode;
  method: Method;
  source: Source;
  level: Level;
  total: number;
  answered: number;
  correct: number;
  scored: number;
  status: 'active' | 'completed' | 'ended_early';
  startedAt: number;
  finishedAt: number | null;
}

export interface SessionState {
  session: SessionSummary;
  timing: Timing;
  currentIndex: number;
  word: ActiveWord | null; // null when every word is answered
  results: AttemptResult[] | null; // present when the session is finished
}

export interface AnswerResponse {
  ok: true;
  /** Study mode: the scored attempt. Exam mode: null (results come at the end). */
  result: AttemptResult | null;
  /** Study mode only: answer was unclear and the learner may try again. */
  canRetry: boolean;
  nextIndex: number;
  finished: boolean;
  /** The next word to answer (null when finished or when the same word is retried). */
  next: ActiveWord | null;
}

export interface ProgressData {
  totals: { sessions: number; words: number; correct: number; accuracy: number | null; mastered: number; tricky: number };
  last7: { words: number; correct: number; accuracy: number | null };
  trend: { id: string; startedAt: number; mode: Mode; accuracy: number; total: number }[];
  traps: { trap: string; attempts: number; correct: number; accuracy: number }[];
  procedure: { checked: number; start: number; end: number };
}

export interface TrickyWord {
  wordId: string;
  word: string;
  trapLabels: string[];
  wrong: number;
  streak: number;
  lastSeenAt: number | null;
}

export interface ApiError {
  error: string;
  message: string;
}
