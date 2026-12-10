import { Hono } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import type { AppEnv } from '../env';
import type { Me, Prefs, ProgressData, TrickyWord } from '../../shared/api';
import { randomId, sha256Hex } from '../lib/crypto';
import { clientIp, deviceInfo, fail, now } from '../lib/http';
import { aiCallsToday, summary, type SessionRow } from '../lib/practice';
import { WORD_BY_ID } from '../lib/words';
import { checkOtp, issueOtp, SESSION_COOKIE } from './auth';

export const userRoutes = new Hono<AppEnv>();

userRoutes.get('/me', async (c) => {
  const u = c.get('user');
  const limit = Number(c.env.DAILY_AI_LIMIT) || 150;
  const me: Me = {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    prefs: JSON.parse(u.prefs || '{}') as Prefs,
    aiLeftToday: u.role === 'admin' ? null : Math.max(0, limit - (await aiCallsToday(c.env, u.id))),
    createdAt: u.created_at,
  };
  return c.json(me);
});

userRoutes.patch('/me', async (c) => {
  const u = c.get('user');
  const body = z
    .object({
      name: z.string().trim().min(1).max(60).optional(),
      prefs: z
        .object({
          skipTutorial: z.boolean().optional(),
          speed: z.union([z.literal(0.8), z.literal(0.9), z.literal(1)]).optional(),
          defaultMethod: z.enum(['speak', 'type']).optional(),
          micChecked: z.boolean().optional(),
        })
        .optional(),
    })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', 'Invalid settings.');
  const prefs = { ...(JSON.parse(u.prefs || '{}') as Prefs), ...(body.data!.prefs ?? {}) };
  await c.env.DB.prepare('UPDATE users SET name=COALESCE(?,name), prefs=? WHERE id=?').bind(body.data!.name ?? null, JSON.stringify(prefs), u.id).run();
  return c.json({ ok: true, prefs });
});

userRoutes.post('/me/delete/start', async (c) => {
  const u = c.get('user');
  const devCode = await issueOtp(c.env, { email: u.email, purpose: 'delete', ipHash: await sha256Hex(clientIp(c)), name: u.name });
  return c.json({ ok: true, devCode });
});

userRoutes.post('/me/delete/confirm', async (c) => {
  const u = c.get('user');
  const body = z.object({ code: z.string().regex(/^\d{6}$/) }).safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', 'The code has 6 digits.');
  await checkOtp(c.env, u.email, body.data!.code, ['delete']);
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM attempts WHERE user_id=?').bind(u.id),
    c.env.DB.prepare('DELETE FROM practice_sessions WHERE user_id=?').bind(u.id),
    c.env.DB.prepare('DELETE FROM word_stats WHERE user_id=?').bind(u.id),
    c.env.DB.prepare('DELETE FROM feedback WHERE user_id=?').bind(u.id),
    c.env.DB.prepare('DELETE FROM auth_sessions WHERE user_id=?').bind(u.id),
    c.env.DB.prepare('UPDATE ai_calls SET user_id=NULL WHERE user_id=?').bind(u.id),
    c.env.DB.prepare('DELETE FROM otp_codes WHERE email=?').bind(u.email),
    c.env.DB.prepare('DELETE FROM users WHERE id=?').bind(u.id),
  ]);
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

userRoutes.get('/history', async (c) => {
  const u = c.get('user');
  const before = Number(c.req.query('before') ?? '') || Number.MAX_SAFE_INTEGER;
  const r = await c.env.DB.prepare(
    `SELECT s.*, (SELECT COUNT(*) FROM attempts a WHERE a.session_id=s.id AND (a.answer_ms IS NOT NULL OR a.verdict!='pending')) AS answered
     FROM practice_sessions s WHERE s.user_id=? AND s.started_at<? ORDER BY s.started_at DESC LIMIT 21`,
  )
    .bind(u.id, before)
    .all<SessionRow & { answered: number }>();
  const rows = r.results.filter((s) => s.answered > 0 || s.status === 'active');
  const page = rows.slice(0, 20);
  return c.json({ sessions: page.map((s) => summary(s, s.answered)), nextBefore: r.results.length > 20 ? r.results[19].started_at : null });
});

userRoutes.get('/progress', async (c) => {
  const u = c.get('user');
  const method = c.req.query('method');
  const mf = method === 'speak' || method === 'type' ? ` AND a.method='${method}'` : '';
  const final = "a.verdict IN ('correct','incorrect','no_answer')";
  const totals = await c.env.DB.prepare(
    `SELECT COUNT(*) AS words, SUM(a.verdict='correct') AS correct, COUNT(DISTINCT a.session_id) AS sessions FROM attempts a WHERE a.user_id=? AND ${final}${mf}`,
  )
    .bind(u.id)
    .first<{ words: number; correct: number | null; sessions: number }>();
  const last7 = await c.env.DB.prepare(
    `SELECT COUNT(*) AS words, SUM(a.verdict='correct') AS correct FROM attempts a WHERE a.user_id=? AND ${final}${mf} AND a.created_at>?`,
  )
    .bind(u.id, now() - 7 * 86400_000)
    .first<{ words: number; correct: number | null }>();
  const ws = await c.env.DB.prepare(
    "SELECT SUM(correct>=2 AND last_result='correct') AS mastered, SUM(in_tricky) AS tricky FROM word_stats WHERE user_id=?",
  )
    .bind(u.id)
    .first<{ mastered: number | null; tricky: number | null }>();
  const trend = await c.env.DB.prepare(
    `SELECT s.id, s.started_at, s.mode, COUNT(a.id) AS total, SUM(a.verdict='correct') AS correct
     FROM practice_sessions s JOIN attempts a ON a.session_id=s.id
     WHERE s.user_id=? AND ${final}${mf} GROUP BY s.id ORDER BY s.started_at DESC LIMIT 30`,
  )
    .bind(u.id)
    .all<{ id: string; started_at: number; mode: 'study' | 'exam'; total: number; correct: number }>();
  const att = await c.env.DB.prepare(`SELECT a.word_id, a.verdict FROM attempts a WHERE a.user_id=? AND ${final}${mf}`)
    .bind(u.id)
    .all<{ word_id: string; verdict: string }>();
  const trapMap = new Map<string, { attempts: number; correct: number }>();
  for (const a of att.results) {
    const w = WORD_BY_ID.get(a.word_id);
    for (const t of w?.trapLabels ?? []) {
      const e = trapMap.get(t) ?? { attempts: 0, correct: 0 };
      e.attempts++;
      if (a.verdict === 'correct') e.correct++;
      trapMap.set(t, e);
    }
  }
  const proc = await c.env.DB.prepare(
    "SELECT COUNT(*) AS checked, SUM(said_word_start=1) AS start, SUM(said_word_end=1) AS end FROM attempts WHERE user_id=? AND method='speak' AND said_word_start IS NOT NULL",
  )
    .bind(u.id)
    .first<{ checked: number; start: number | null; end: number | null }>();
  const acc = (c2: number | null | undefined, n: number | undefined) => (n ? Math.round(((c2 ?? 0) / n) * 100) : null);
  const data: ProgressData = {
    totals: {
      sessions: totals?.sessions ?? 0,
      words: totals?.words ?? 0,
      correct: totals?.correct ?? 0,
      accuracy: acc(totals?.correct, totals?.words),
      mastered: ws?.mastered ?? 0,
      tricky: ws?.tricky ?? 0,
    },
    last7: { words: last7?.words ?? 0, correct: last7?.correct ?? 0, accuracy: acc(last7?.correct, last7?.words) },
    trend: trend.results
      .reverse()
      .map((t) => ({ id: t.id, startedAt: t.started_at, mode: t.mode, total: t.total, accuracy: Math.round((t.correct / t.total) * 100) })),
    traps: [...trapMap.entries()]
      .map(([trap, e]) => ({ trap, attempts: e.attempts, correct: e.correct, accuracy: Math.round((e.correct / e.attempts) * 100) }))
      .sort((a, b) => b.attempts - a.attempts),
    procedure: { checked: proc?.checked ?? 0, start: proc?.start ?? 0, end: proc?.end ?? 0 },
  };
  return c.json(data);
});

userRoutes.get('/tricky-words', async (c) => {
  const r = await c.env.DB.prepare('SELECT * FROM word_stats WHERE user_id=? AND in_tricky=1 ORDER BY wrong DESC, last_seen_at DESC')
    .bind(c.get('user').id)
    .all<{ word_id: string; wrong: number; streak: number; last_seen_at: number | null }>();
  const words: TrickyWord[] = r.results
    .filter((x) => WORD_BY_ID.has(x.word_id))
    .map((x) => {
      const w = WORD_BY_ID.get(x.word_id)!;
      return { wordId: w.id, word: w.word, trapLabels: w.trapLabels, wrong: x.wrong, streak: x.streak, lastSeenAt: x.last_seen_at };
    });
  return c.json({ words });
});

userRoutes.post('/feedback', async (c) => {
  const body = z
    .object({
      kind: z.enum(['session_rating', 'bug', 'idea', 'other']),
      rating: z.number().int().min(1).max(5).optional(),
      comment: z.string().max(2000).optional(),
      sessionId: z.string().max(40).optional(),
      page: z.string().max(200).optional(),
      device: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
    })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', 'Invalid feedback.');
  const b = body.data!;
  if (b.kind === 'session_rating' && !b.rating) fail(400, 'bad_input', 'Please choose a rating.');
  if (b.kind !== 'session_rating' && !b.comment?.trim()) fail(400, 'bad_input', 'Please write a short message.');
  const device = { ...deviceInfo(c.req.header('user-agent')), ...(b.device ?? {}) };
  await c.env.DB.prepare('INSERT INTO feedback (id,user_id,session_id,kind,rating,comment,page,device,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(randomId(), c.get('user').id, b.sessionId ?? null, b.kind, b.rating ?? null, b.comment?.trim() || null, b.page ?? null, JSON.stringify(device), now())
    .run();
  return c.json({ ok: true });
});
