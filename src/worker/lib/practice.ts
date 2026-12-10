import type { Env } from '../env';
import type { AttemptResult, Feedback, Method, SessionState, SessionSummary, Timing } from '../../shared/api';
import { judgeSpoken, judgeTyped, onlyConfusableDifferences, type Transcript, type VerdictResult } from '../../shared/scoring';
import { AiError, claudeFeedback, fallbackFeedback, geminiListen } from './ai';
import { startOfDayWib } from './http';
import { getWord, WORD_BY_ID } from './words';

export interface SessionRow {
  id: string;
  user_id: string;
  mode: 'study' | 'exam';
  method: Method;
  source: string;
  level: string;
  word_ids: string;
  total: number;
  current_index: number;
  status: 'active' | 'completed' | 'ended_early';
  correct: number;
  scored: number;
  device: string | null;
  started_at: number;
  finished_at: number | null;
}

export interface AttemptRow {
  id: string;
  session_id: string;
  user_id: string;
  idx: number;
  word_id: string;
  method: Method;
  listens_used: number;
  definition_plays: number;
  retry_count: number;
  answer_ms: number | null;
  typed_text: string | null;
  transcript: string | null;
  letters: string | null;
  verdict: AttemptResult['verdict'];
  said_word_start: number | null;
  said_word_end: number | null;
  self_correction: number | null;
  feedback: string | null;
  misheard_reported: number;
  created_at: number;
  scored_at: number | null;
}

export function timing(env: Env): Timing {
  const n = (s: string, d: number) => (Number.isFinite(Number(s)) && Number(s) > 0 ? Number(s) : d);
  return {
    studyMaxListens: n(env.STUDY_MAX_LISTENS, 2),
    examReadCount: n(env.EXAM_READ_COUNT, 2),
    examGapSeconds: n(env.EXAM_GAP_SECONDS, 3),
    examAnswerSeconds: n(env.EXAM_ANSWER_SECONDS, 45),
    maxRecordingSeconds: n(env.MAX_RECORDING_SECONDS, 60),
  };
}

const STALE_PENDING_MS = 90_000;

export function toResult(a: AttemptRow): AttemptResult {
  const w = getWord(a.word_id);
  const tr = a.transcript ? (JSON.parse(a.transcript) as Transcript & { reason?: string }) : null;
  const verdict = a.verdict === 'pending' && Date.now() - a.created_at > STALE_PENDING_MS && a.answer_ms !== null ? 'not_scored' : a.verdict;
  return {
    id: a.id,
    idx: a.idx,
    wordId: w.id,
    word: w.word,
    variants: w.variants,
    variantLabels: w.variantLabels,
    pos: w.pos,
    definition: w.definition,
    sentence: w.sentence,
    trapLabels: w.trapLabels,
    audio: w.audio,
    audioDefinition: w.audioDefinition,
    method: a.method,
    verdict,
    letters: a.letters,
    typedText: a.typed_text,
    rawTranscript: tr?.raw_transcript ?? null,
    saidWordStart: a.said_word_start === null ? null : !!a.said_word_start,
    saidWordEnd: a.said_word_end === null ? null : !!a.said_word_end,
    selfCorrection: a.self_correction === null ? null : !!a.self_correction,
    reason: tr?.reason ?? null,
    feedback: a.feedback ? (JSON.parse(a.feedback) as Feedback) : null,
    misheardReported: !!a.misheard_reported,
    listensUsed: a.listens_used,
    answerMs: a.answer_ms,
    retryCount: a.retry_count,
  };
}

export function summary(s: SessionRow, answered: number): SessionSummary {
  return {
    id: s.id,
    mode: s.mode,
    method: s.method,
    source: s.source as SessionSummary['source'],
    level: s.level as SessionSummary['level'],
    total: s.total,
    answered,
    correct: s.correct,
    scored: s.scored,
    status: s.status,
    startedAt: s.started_at,
    finishedAt: s.finished_at,
  };
}

export async function loadSession(env: Env, id: string, userId: string): Promise<SessionRow | null> {
  return env.DB.prepare('SELECT * FROM practice_sessions WHERE id=? AND user_id=?').bind(id, userId).first<SessionRow>();
}

export async function loadAttempts(env: Env, sessionId: string): Promise<AttemptRow[]> {
  const r = await env.DB.prepare('SELECT * FROM attempts WHERE session_id=? ORDER BY idx').bind(sessionId).all<AttemptRow>();
  return r.results;
}

export async function sessionState(env: Env, s: SessionRow): Promise<SessionState> {
  const attempts = await loadAttempts(env, s.id);
  const answered = attempts.filter((a) => a.answer_ms !== null || a.verdict !== 'pending').length;
  const ids: string[] = JSON.parse(s.word_ids);
  const finished = s.status !== 'active' || s.current_index >= s.total;
  let word: SessionState['word'] = null;
  if (!finished) {
    const w = getWord(ids[s.current_index]);
    const a = attempts.find((x) => x.idx === s.current_index);
    word = {
      idx: s.current_index,
      audio: w.audio,
      audioDefinition: s.mode === 'study' ? w.audioDefinition : '',
      pos: w.pos,
      listensUsed: a?.listens_used ?? 0,
      answered: false,
    };
  }
  return {
    session: summary(s, answered),
    timing: timing(env),
    currentIndex: s.current_index,
    word,
    results: finished ? attempts.filter((a) => a.answer_ms !== null || a.verdict !== 'pending').map(toResult) : null,
  };
}

/** Recompute the session's correct / scored counters from its attempts. */
export async function refreshCounters(env: Env, sessionId: string) {
  await env.DB.prepare(
    `UPDATE practice_sessions SET
       correct=(SELECT COUNT(*) FROM attempts WHERE session_id=? AND verdict='correct'),
       scored=(SELECT COUNT(*) FROM attempts WHERE session_id=? AND verdict IN ('correct','incorrect','unclear','no_answer'))
     WHERE id=?`,
  )
    .bind(sessionId, sessionId, sessionId)
    .run();
}

/** Update the learner's per-word stats and the "My tricky words" list after a final verdict. */
export async function updateWordStats(env: Env, userId: string, wordId: string, verdict: AttemptResult['verdict']) {
  if (verdict !== 'correct' && verdict !== 'incorrect' && verdict !== 'no_answer') return;
  const ok = verdict === 'correct' ? 1 : 0;
  await env.DB.prepare(
    `INSERT INTO word_stats (user_id,word_id,attempts,correct,wrong,streak,in_tricky,last_result,last_seen_at)
     VALUES (?1,?2,1,?3,1-?3,?3,1-?3,?4,?5)
     ON CONFLICT(user_id,word_id) DO UPDATE SET
       attempts=attempts+1,
       correct=correct+?3,
       wrong=wrong+(1-?3),
       streak=CASE WHEN ?3=1 THEN streak+1 ELSE 0 END,
       in_tricky=CASE WHEN ?3=0 THEN 1 WHEN streak+1>=2 THEN 0 ELSE in_tricky END,
       last_result=?4,
       last_seen_at=?5`,
  )
    .bind(userId, wordId, ok, verdict, Date.now())
    .run();
}

/** Rebuild word stats from the attempts that remain (used after a session is withdrawn). */
export async function recomputeWordStats(env: Env, userId: string, wordIds: string[]) {
  for (const wordId of [...new Set(wordIds)]) {
    await env.DB.prepare('DELETE FROM word_stats WHERE user_id=? AND word_id=?').bind(userId, wordId).run();
    const rows = await env.DB.prepare(
      "SELECT verdict FROM attempts WHERE user_id=? AND word_id=? AND verdict IN ('correct','incorrect','no_answer') ORDER BY COALESCE(scored_at, created_at)",
    )
      .bind(userId, wordId)
      .all<{ verdict: AttemptResult['verdict'] }>();
    for (const r of rows.results) await updateWordStats(env, userId, wordId, r.verdict);
  }
}

export async function aiCallsToday(env: Env, userId: string): Promise<number> {
  const r = await env.DB.prepare('SELECT COUNT(DISTINCT attempt_id) AS n FROM ai_calls WHERE user_id=? AND created_at>=?')
    .bind(userId, startOfDayWib())
    .first<{ n: number }>();
  return r?.n ?? 0;
}

export interface ScoreInput {
  audio?: { data: ArrayBuffer; mime: string };
  typed?: string;
}

/**
 * Score one attempt: Gemini (speech only) → deterministic verdict → Claude feedback.
 * Writes the result to the attempt row. Throws AiError when listening fails.
 */
export async function scoreAttempt(env: Env, attempt: { id: string; userId: string; wordId: string; method: Method }, input: ScoreInput, useAi: boolean) {
  const w = getWord(attempt.wordId);
  let v: VerdictResult;
  let transcript: (Transcript & { reason?: string }) | null = null;
  if (input.audio) {
    transcript = await geminiListen(env, input.audio.data, input.audio.mime, { userId: attempt.userId, attemptId: attempt.id });
    v = judgeSpoken(transcript, w.variants);
    transcript.reason = v.reason;
  } else {
    v = judgeTyped(input.typed ?? '', w.variants);
    transcript = null;
  }
  let fb: Feedback;
  if (useAi && v.verdict !== 'no_answer') {
    try {
      fb = await claudeFeedback(env, w, v, attempt.method, { userId: attempt.userId, attemptId: attempt.id });
    } catch (e) {
      console.error('feedback failed', e instanceof AiError ? e.message : String(e));
      fb = fallbackFeedback(w, v);
    }
  } else {
    fb = fallbackFeedback(w, v);
  }
  if (attempt.method === 'speak' && v.verdict === 'incorrect' && !v.selfCorrection) {
    fb.possible_mishearing = fb.possible_mishearing || onlyConfusableDifferences(w.word, v.letters);
  } else if (v.verdict === 'correct') {
    fb.possible_mishearing = false;
  }
  const typedReason = input.audio ? null : { reason: v.reason };
  await env.DB.prepare(
    `UPDATE attempts SET verdict=?, letters=?, transcript=?, said_word_start=?, said_word_end=?, self_correction=?, feedback=?, scored_at=? WHERE id=?`,
  )
    .bind(
      v.verdict,
      v.letters,
      transcript ? JSON.stringify(transcript) : typedReason ? JSON.stringify(typedReason) : null,
      v.saidWordStart === null ? null : v.saidWordStart ? 1 : 0,
      v.saidWordEnd === null ? null : v.saidWordEnd ? 1 : 0,
      v.selfCorrection ? 1 : 0,
      JSON.stringify(fb),
      Date.now(),
      attempt.id,
    )
    .run();
  return v;
}

export const wordExists = (id: string) => WORD_BY_ID.has(id);
