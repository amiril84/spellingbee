import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import type { AnswerResponse } from '../../shared/api';
import { AiError } from '../lib/ai';
import { randomId } from '../lib/crypto';
import { fail, now } from '../lib/http';
import {
  aiCallsToday,
  loadSession,
  recomputeWordStats,
  refreshCounters,
  scoreAttempt,
  sessionState,
  timing,
  toResult,
  updateWordStats,
  type AttemptRow,
  type SessionRow,
} from '../lib/practice';
import { getWord, pickWords, WORDS } from '../lib/words';

export const practice = new Hono<AppEnv>();

const MAX_AUDIO_BYTES = 2_600_000;

const createSchema = z.object({
  mode: z.enum(['study', 'exam']),
  method: z.enum(['speak', 'type']),
  count: z.number().int().min(1).max(50),
  source: z.enum(['all', 'tricky', 'retry']).default('all'),
  level: z.enum(['all', '2', '3', '4']).default('all'),
  fromSession: z.string().max(40).optional(),
  device: z.object({ os: z.string().max(30), browser: z.string().max(30), type: z.string().max(20), w: z.number(), h: z.number() }).partial().optional(),
});

practice.post('/sessions', async (c) => {
  const user = c.get('user');
  const parsed = createSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) fail(400, 'bad_input', 'Please check the practice settings.');
  const p = parsed.data!;
  let pool: string[];
  if (p.source === 'tricky') {
    const r = await c.env.DB.prepare('SELECT word_id FROM word_stats WHERE user_id=? AND in_tricky=1').bind(user.id).all<{ word_id: string }>();
    pool = r.results.map((x) => x.word_id).filter((id) => WORDS.some((w) => w.id === id));
  } else if (p.source === 'retry') {
    if (!p.fromSession) fail(400, 'bad_input', 'Missing session.');
    const r = await c.env.DB.prepare(
      "SELECT a.word_id FROM attempts a JOIN practice_sessions s ON s.id=a.session_id WHERE a.session_id=? AND s.user_id=? AND a.verdict IN ('incorrect','no_answer','unclear')",
    )
      .bind(p.fromSession, user.id)
      .all<{ word_id: string }>();
    pool = r.results.map((x) => x.word_id);
  } else {
    pool = WORDS.filter((w) => p.level === 'all' || String(w.level) === p.level).map((w) => w.id);
  }
  if (pool.length === 0) fail(400, 'empty_pool', p.source === 'tricky' ? 'Your tricky words list is empty. Great job!' : 'There are no words to practise.');
  const last = await c.env.DB.prepare('SELECT word_ids FROM practice_sessions WHERE user_id=? ORDER BY started_at DESC LIMIT 2').bind(user.id).all<{ word_ids: string }>();
  const recent = new Set<string>(last.results.flatMap((r) => JSON.parse(r.word_ids) as string[]));
  const ids = pickWords(pool, Math.min(p.count, pool.length), recent);
  const id = randomId();
  await c.env.DB.prepare(
    'INSERT INTO practice_sessions (id,user_id,mode,method,source,level,word_ids,total,current_index,status,correct,scored,device,started_at) VALUES (?,?,?,?,?,?,?,?,0,?,0,0,?,?)',
  )
    .bind(id, user.id, p.mode, p.method, p.source, p.level, JSON.stringify(ids), ids.length, 'active', JSON.stringify(p.device ?? {}), now())
    .run();
  const s = (await loadSession(c.env, id, user.id))!;
  return c.json(await sessionState(c.env, s));
});

practice.get('/sessions/:id', async (c) => {
  const s = await loadSession(c.env, c.req.param('id')!, c.get('user').id);
  if (!s) fail(404, 'not_found', 'This practice session was not found.');
  return c.json(await sessionState(c.env, s!));
});

async function activeSession(c: import('hono').Context<AppEnv>, idx: number): Promise<SessionRow> {
  const s = await loadSession(c.env, c.req.param('id')!, c.get('user').id);
  if (!s) fail(404, 'not_found', 'This practice session was not found.');
  if (s!.status !== 'active') fail(409, 'session_closed', 'This practice session has already ended.');
  if (idx !== s!.current_index) fail(409, 'wrong_word', 'This word is not the current word. Please reload the page.');
  return s!;
}

async function ensureAttempt(c: import('hono').Context<AppEnv>, s: SessionRow, idx: number): Promise<AttemptRow> {
  const ids: string[] = JSON.parse(s.word_ids);
  await c.env.DB.prepare(
    'INSERT INTO attempts (id,session_id,user_id,idx,word_id,method,created_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(session_id,idx) DO NOTHING',
  )
    .bind(randomId(), s.id, s.user_id, idx, ids[idx], s.method, now())
    .run();
  return (await c.env.DB.prepare('SELECT * FROM attempts WHERE session_id=? AND idx=?').bind(s.id, idx).first<AttemptRow>())!;
}

practice.post('/sessions/:id/words/:idx/listen', async (c) => {
  const idx = Number(c.req.param('idx'));
  const kind = (await c.req.json().catch(() => ({}))) as { kind?: string };
  const s = await activeSession(c, idx);
  const a = await ensureAttempt(c, s, idx);
  if (kind.kind === 'definition') {
    if (s.mode !== 'study') fail(400, 'not_allowed', 'Definitions are only available in Study mode.');
    await c.env.DB.prepare('UPDATE attempts SET definition_plays=definition_plays+1 WHERE id=?').bind(a.id).run();
    return c.json({ ok: true, listensUsed: a.listens_used });
  }
  if (s.mode === 'study') {
    const max = timing(c.env).studyMaxListens;
    const r = await c.env.DB.prepare('UPDATE attempts SET listens_used=listens_used+1 WHERE id=? AND listens_used<?').bind(a.id, max).run();
    if (!r.meta.changes) fail(409, 'no_listens_left', 'You have used all your listens for this word.');
    return c.json({ ok: true, listensUsed: a.listens_used + 1 });
  }
  await c.env.DB.prepare('UPDATE attempts SET listens_used=listens_used+1 WHERE id=?').bind(a.id).run();
  return c.json({ ok: true, listensUsed: a.listens_used + 1 });
});

interface ParsedAnswer {
  audio?: { data: ArrayBuffer; mime: string };
  typed?: string;
  answerMs: number;
  skip: boolean;
  method: 'speak' | 'type';
}

async function parseAnswer(c: import('hono').Context<AppEnv>, sessionMethod: 'speak' | 'type'): Promise<ParsedAnswer> {
  const ct = c.req.header('content-type') ?? '';
  if (ct.startsWith('multipart/form-data')) {
    const len = Number(c.req.header('content-length') ?? '0');
    if (len > MAX_AUDIO_BYTES + 10_000) fail(413, 'too_large', 'The recording is too long.');
    const form = await c.req.formData();
    const file = form.get('audio');
    const answerMs = Number(form.get('answerMs') ?? 0) || 0;
    if (!file || typeof file === 'string') return { answerMs, skip: false, method: 'speak' };
    const blob = file as unknown as File;
    if (blob.size > MAX_AUDIO_BYTES) fail(413, 'too_large', 'The recording is too long.');
    const data = await blob.arrayBuffer();
    const head = new Uint8Array(data.slice(0, 12));
    const isWav = String.fromCharCode(...head.slice(0, 4)) === 'RIFF' && String.fromCharCode(...head.slice(8, 12)) === 'WAVE';
    if (!isWav) fail(400, 'bad_audio', 'The recording format is not supported.');
    return { audio: { data, mime: 'audio/wav' }, answerMs, skip: false, method: 'speak' };
  }
  const body = z
    .object({ typed: z.string().max(80).optional(), answerMs: z.number().min(0).max(3_600_000).default(0), skip: z.boolean().default(false), noAnswer: z.boolean().default(false) })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', 'Invalid answer.');
  const b = body.data!;
  if (b.typed !== undefined) return { typed: b.typed, answerMs: b.answerMs, skip: false, method: 'type' };
  return { answerMs: b.answerMs, skip: b.skip, method: sessionMethod };
}

practice.post('/sessions/:id/words/:idx/answer', async (c) => {
  const user = c.get('user');
  const idx = Number(c.req.param('idx'));
  const s = await activeSession(c, idx);
  const ans = await parseAnswer(c, s.method);
  const a = await ensureAttempt(c, s, idx);
  // Study mode: learner gives up on an unclear answer → keep it as unclear and move on.
  if (ans.skip) {
    if (a.verdict === 'pending') await c.env.DB.prepare("UPDATE attempts SET verdict='no_answer', answer_ms=COALESCE(answer_ms,?), scored_at=? WHERE id=?").bind(ans.answerMs, now(), a.id).run();
    return c.json(await advance(c, s, a.id, a.word_id, a.verdict === 'pending' ? 'no_answer' : a.verdict, true));
  }

  const aiLimit = Number(c.env.DAILY_AI_LIMIT) || 150;
  const unlimited = user.role === 'admin';
  const usedToday = unlimited ? 0 : await aiCallsToday(c.env, user.id);
  const useAi = unlimited || usedToday < aiLimit;
  if (ans.audio && !useAi) fail(429, 'daily_limit', `You have reached today's limit of ${aiLimit} AI-scored answers. You can keep practising with typing until tomorrow.`);

  await c.env.DB.prepare('UPDATE attempts SET method=?, answer_ms=?, typed_text=? WHERE id=?')
    .bind(ans.method, ans.answerMs, ans.typed ?? null, a.id)
    .run();
  const hasAnswer = !!ans.audio || (ans.typed !== undefined && ans.typed.trim() !== '');

  if (!hasAnswer) {
    await c.env.DB.prepare("UPDATE attempts SET verdict='no_answer', scored_at=?, feedback=NULL WHERE id=?").bind(now(), a.id).run();
    return c.json(await advance(c, s, a.id, a.word_id, 'no_answer', true));
  }

  const input = { audio: ans.audio, typed: ans.typed };
  const meta = { id: a.id, userId: user.id, wordId: a.word_id, method: ans.method };

  if (s.mode === 'exam') {
    // Advance immediately; score in the background so the next word can start.
    const res = await advance(c, s, a.id, a.word_id, 'pending', false);
    c.executionCtx.waitUntil(
      (async () => {
        try {
          const v = await scoreAttempt(c.env, meta, input, useAi);
          // the learner may have withdrawn the exam while this answer was being scored
          const still = await c.env.DB.prepare('SELECT 1 FROM attempts WHERE id=?').bind(a.id).first();
          if (still) await updateWordStats(c.env, user.id, a.word_id, v.verdict);
        } catch (e) {
          console.error('exam scoring failed', e instanceof AiError ? `${e.provider}: ${e.message}` : String(e));
          await c.env.DB.prepare("UPDATE attempts SET verdict='not_scored' WHERE id=? AND verdict='pending'").bind(a.id).run();
        }
        await refreshCounters(c.env, s.id);
      })(),
    );
    return c.json(res);
  }

  // Study mode: score now.
  let v;
  try {
    v = await scoreAttempt(c.env, meta, input, useAi);
  } catch (e) {
    console.error('study scoring failed', e instanceof AiError ? `${e.provider}: ${e.message}` : String(e));
    fail(502, 'scoring_failed', 'We could not check your answer right now. Please try again, or type your answer instead.');
  }
  if (v!.verdict === 'unclear' && a.retry_count < 2) {
    await c.env.DB.prepare('UPDATE attempts SET retry_count=retry_count+1 WHERE id=?').bind(a.id).run();
    const row = (await c.env.DB.prepare('SELECT * FROM attempts WHERE id=?').bind(a.id).first<AttemptRow>())!;
    const body: AnswerResponse = { ok: true, result: toResult(row), canRetry: true, nextIndex: idx, finished: false, next: null };
    return c.json(body);
  }
  return c.json(await advance(c, s, a.id, a.word_id, v!.verdict, true));
});

/** Move the session to the next word; finalise stats when the verdict is known. */
async function advance(
  c: import('hono').Context<AppEnv>,
  s: SessionRow,
  attemptId: string,
  wordId: string,
  verdict: AttemptRow['verdict'],
  final: boolean,
): Promise<AnswerResponse> {
  const next = s.current_index + 1;
  const finished = next >= s.total;
  await c.env.DB.prepare(
    `UPDATE practice_sessions SET current_index=?, status=CASE WHEN ? THEN 'completed' ELSE status END, finished_at=CASE WHEN ? THEN ? ELSE finished_at END WHERE id=?`,
  )
    .bind(next, finished ? 1 : 0, finished ? 1 : 0, now(), s.id)
    .run();
  if (final) {
    await updateWordStats(c.env, s.user_id, wordId, verdict);
    await refreshCounters(c.env, s.id);
  }
  let result = null;
  if (s.mode === 'study') {
    const row = await c.env.DB.prepare('SELECT * FROM attempts WHERE id=?').bind(attemptId).first<AttemptRow>();
    result = row ? toResult(row) : null;
  }
  let nextWord: AnswerResponse['next'] = null;
  if (!finished) {
    const w = getWord((JSON.parse(s.word_ids) as string[])[next]);
    nextWord = { idx: next, audio: w.audio, audioDefinition: s.mode === 'study' ? w.audioDefinition : '', pos: w.pos, listensUsed: 0, answered: false };
  }
  return { ok: true, result, canRetry: false, nextIndex: next, finished, next: nextWord };
}

practice.post('/sessions/:id/words/:idx/rescore', async (c) => {
  const user = c.get('user');
  const idx = Number(c.req.param('idx'));
  const s = await loadSession(c.env, c.req.param('id')!, user.id);
  if (!s) fail(404, 'not_found', 'This practice session was not found.');
  const a = await c.env.DB.prepare('SELECT * FROM attempts WHERE session_id=? AND idx=?').bind(s!.id, idx).first<AttemptRow>();
  if (!a) fail(404, 'not_found', 'Answer not found.');
  const stale = a!.verdict === 'pending' && now() - a!.created_at > 60_000;
  if (a!.verdict !== 'not_scored' && !stale) fail(409, 'already_scored', 'This answer is already scored.');
  const ans = await parseAnswer(c, a!.method);
  try {
    const v = await scoreAttempt(c.env, { id: a!.id, userId: user.id, wordId: a!.word_id, method: ans.method }, { audio: ans.audio, typed: ans.typed ?? a!.typed_text ?? undefined }, true);
    await updateWordStats(c.env, user.id, a!.word_id, v.verdict);
  } catch {
    await c.env.DB.prepare("UPDATE attempts SET verdict='not_scored' WHERE id=?").bind(a!.id).run();
    fail(502, 'scoring_failed', 'Scoring failed again. Please try later.');
  }
  await refreshCounters(c.env, s!.id);
  const row = (await c.env.DB.prepare('SELECT * FROM attempts WHERE id=?').bind(a!.id).first<AttemptRow>())!;
  return c.json({ ok: true, result: toResult(row) });
});

practice.post('/sessions/:id/finish', async (c) => {
  const s = await loadSession(c.env, c.req.param('id')!, c.get('user').id);
  if (!s) fail(404, 'not_found', 'This practice session was not found.');
  if (s!.status === 'active') {
    const done = s!.current_index >= s!.total;
    await c.env.DB.prepare('UPDATE practice_sessions SET status=?, finished_at=? WHERE id=?')
      .bind(done ? 'completed' : 'ended_early', now(), s!.id)
      .run();
    // a word that was listened to but never answered does not count
    await c.env.DB.prepare("DELETE FROM attempts WHERE session_id=? AND verdict='pending' AND answer_ms IS NULL").bind(s!.id).run();
  }
  await refreshCounters(c.env, s!.id);
  const fresh = (await loadSession(c.env, s!.id, c.get('user').id))!;
  return c.json(await sessionState(c.env, fresh));
});

/** Withdraw: leave without saving. The session and its answers are removed and do not count anywhere. */
practice.post('/sessions/:id/withdraw', async (c) => {
  const user = c.get('user');
  const s = await loadSession(c.env, c.req.param('id')!, user.id);
  if (!s) fail(404, 'not_found', 'This practice session was not found.');
  if (s!.status !== 'active') fail(409, 'session_closed', 'This session has already ended, so it can no longer be withdrawn.');
  const touched = await c.env.DB.prepare("SELECT DISTINCT word_id FROM attempts WHERE session_id=? AND verdict IN ('correct','incorrect','no_answer')")
    .bind(s!.id)
    .all<{ word_id: string }>();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM attempts WHERE session_id=?').bind(s!.id),
    c.env.DB.prepare('DELETE FROM practice_sessions WHERE id=?').bind(s!.id),
  ]);
  await recomputeWordStats(c.env, user.id, touched.results.map((r) => r.word_id));
  return c.json({ ok: true });
});

/** Exam resume: the word that was interrupted counts as "No answer". */
practice.post('/sessions/:id/words/:idx/abandon', async (c) => {
  const idx = Number(c.req.param('idx'));
  const s = await activeSession(c, idx);
  if (s.mode !== 'exam') fail(400, 'not_allowed', 'Only exam words can be skipped this way.');
  const a = await ensureAttempt(c, s, idx);
  await c.env.DB.prepare("UPDATE attempts SET verdict='no_answer', answer_ms=0, scored_at=? WHERE id=?").bind(now(), a.id).run();
  return c.json(await advance(c, s, a.id, a.word_id, 'no_answer', true));
});

practice.post('/attempts/:id/misheard', async (c) => {
  const r = await c.env.DB.prepare('UPDATE attempts SET misheard_reported=1 WHERE id=? AND user_id=?').bind(c.req.param('id'), c.get('user').id).run();
  if (!r.meta.changes) fail(404, 'not_found', 'Answer not found.');
  return c.json({ ok: true });
});

