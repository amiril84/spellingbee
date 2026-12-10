import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { inviteCode, randomId, sha256Hex } from '../lib/crypto';
import { clientIp, fail, now, startOfDayWib } from '../lib/http';
import { issueOtp } from './auth';
import { WORD_BY_ID } from '../lib/words';

export const admin = new Hono<AppEnv>();

const maskEmail = (e: string) => e.replace(/^(.{2})[^@]*(@.*)$/, '$1***$2');

admin.get('/invites', async (c) => {
  const r = await c.env.DB.prepare(
    `SELECT i.*, (SELECT json_group_array(json_object('name', u.name, 'email', u.email, 'createdAt', u.created_at)) FROM users u WHERE u.invite_id=i.id) AS users
     FROM invites i ORDER BY i.created_at DESC`,
  ).all<Record<string, unknown> & { users: string }>();
  return c.json({ invites: r.results.map((i) => ({ ...i, users: JSON.parse(i.users) })) });
});

admin.post('/invites', async (c) => {
  const body = z
    .object({ label: z.string().trim().min(1).max(60), maxUses: z.number().int().min(1).max(100).default(1), expiresInDays: z.number().int().min(1).max(365).nullable().optional() })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', 'Please give the invite a label.');
  const b = body.data!;
  let code = inviteCode();
  for (let i = 0; i < 5; i++) {
    const exists = await c.env.DB.prepare('SELECT 1 FROM invites WHERE code=?').bind(code).first();
    if (!exists) break;
    code = inviteCode();
  }
  const id = randomId();
  await c.env.DB.prepare('INSERT INTO invites (id,code,label,max_uses,used_count,expires_at,disabled,created_by,created_at) VALUES (?,?,?,?,0,?,0,?,?)')
    .bind(id, code, b.label, b.maxUses, b.expiresInDays ? now() + b.expiresInDays * 86400_000 : null, c.get('user').id, now())
    .run();
  return c.json({ ok: true, id, code });
});

admin.patch('/invites/:id', async (c) => {
  const body = z.object({ disabled: z.boolean() }).safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', 'Invalid change.');
  await c.env.DB.prepare('UPDATE invites SET disabled=? WHERE id=?').bind(body.data!.disabled ? 1 : 0, c.req.param('id')).run();
  return c.json({ ok: true });
});

/** Fallback when an email does not arrive: issue a fresh sign-in code and show it to the admin. */
admin.post('/otp', async (c) => {
  const body = z.object({ email: z.string().trim().toLowerCase().email().max(200) }).safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', 'Please enter a valid email address.');
  const email = body.data!.email;
  const db = c.env.DB;
  const user = await db.prepare('SELECT id, name FROM users WHERE email=?').bind(email).first<{ id: string; name: string }>();
  const pending = await db
    .prepare("SELECT purpose, invite_id, pending_name FROM otp_codes WHERE email=? AND purpose IN ('register','login') ORDER BY created_at DESC LIMIT 1")
    .bind(email)
    .first<{ purpose: 'register' | 'login'; invite_id: string | null; pending_name: string | null }>();
  let purpose: 'register' | 'login';
  if (user) purpose = 'login';
  else if (pending?.purpose === 'register') purpose = 'register';
  else fail(404, 'not_found', 'No account or registration for this email yet. Ask them to start registering first, then try again.');
  const code = await issueOtp(c.env, {
    email,
    purpose: purpose!,
    ipHash: await sha256Hex(clientIp(c)),
    inviteId: purpose! === 'register' ? pending!.invite_id : null,
    pendingName: purpose! === 'register' ? pending!.pending_name : null,
    deliver: false,
  });
  return c.json({ ok: true, code, purpose: purpose!, name: user?.name ?? pending?.pending_name ?? null, expiresInMinutes: 10 });
});

admin.get('/users', async (c) => {
  const r = await c.env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.role, u.created_at, u.last_seen_at, i.label AS invite_label,
       (SELECT COUNT(*) FROM practice_sessions s WHERE s.user_id=u.id AND s.scored>0) AS sessions,
       (SELECT COUNT(*) FROM attempts a WHERE a.user_id=u.id AND a.verdict IN ('correct','incorrect','no_answer')) AS words,
       (SELECT SUM(a.verdict='correct') FROM attempts a WHERE a.user_id=u.id) AS correct,
       (SELECT json_group_array(DISTINCT s.device) FROM practice_sessions s WHERE s.user_id=u.id) AS devices
     FROM users u LEFT JOIN invites i ON i.id=u.invite_id ORDER BY u.created_at`,
  ).all<Record<string, unknown> & { devices: string }>();
  return c.json({
    users: r.results.map((u) => ({
      ...u,
      devices: (JSON.parse(u.devices) as (string | null)[])
        .filter(Boolean)
        .map((d) => JSON.parse(d as string) as Record<string, string>)
        .map((d) => [d.type, d.os, d.browser].filter(Boolean).join(' · '))
        .filter((v, i, a) => v && a.indexOf(v) === i),
    })),
  });
});

admin.get('/overview', async (c) => {
  const db = c.env.DB;
  const testers = await db
    .prepare("SELECT COUNT(DISTINCT user_id) AS n FROM practice_sessions WHERE scored>0")
    .first<{ n: number }>();
  const byMode = await db
    .prepare("SELECT mode, method, COUNT(*) AS n FROM practice_sessions WHERE scored>0 GROUP BY mode, method")
    .all<{ mode: string; method: string; n: number }>();
  const devices = await db.prepare('SELECT device FROM practice_sessions WHERE scored>0').all<{ device: string }>();
  const devCount: Record<string, number> = {};
  for (const d of devices.results) {
    const x = JSON.parse(d.device || '{}') as { type?: string; os?: string };
    const k = x.os === 'iPadOS' ? 'iPad' : x.os === 'iOS' ? 'iPhone' : x.os === 'Android' ? 'Android' : x.type === 'desktop' ? 'Desktop / laptop' : x.os || 'Other';
    devCount[k] = (devCount[k] ?? 0) + 1;
  }
  const rating = await db
    .prepare("SELECT AVG(rating) AS avg, COUNT(*) AS n FROM feedback WHERE kind='session_rating'")
    .first<{ avg: number | null; n: number }>();
  const voice = await db
    .prepare("SELECT COUNT(*) AS n, SUM(misheard_reported) AS mis, SUM(verdict='correct') AS correct FROM attempts WHERE method='speak' AND verdict IN ('correct','incorrect','unclear','no_answer')")
    .first<{ n: number; mis: number | null; correct: number | null }>();
  const ai = await db
    .prepare(
      "SELECT provider, COUNT(*) AS n, AVG(latency_ms) AS ms, SUM(status NOT IN ('ok','end_turn')) AS failed, SUM(input_tokens) AS tin, SUM(output_tokens) AS tout FROM ai_calls WHERE created_at>=? GROUP BY provider",
    )
    .bind(startOfDayWib())
    .all();
  const fb = await db
    .prepare('SELECT f.*, u.name FROM feedback f LEFT JOIN users u ON u.id=f.user_id ORDER BY f.created_at DESC LIMIT 50')
    .all();
  const misheard = await db
    .prepare(
      'SELECT a.id, a.word_id, a.letters, a.transcript, a.created_at, u.name FROM attempts a JOIN users u ON u.id=a.user_id WHERE a.misheard_reported=1 ORDER BY a.created_at DESC LIMIT 50',
    )
    .all<{ id: string; word_id: string; letters: string; transcript: string | null; created_at: number; name: string }>();
  return c.json({
    testers: testers?.n ?? 0,
    sessionsByMode: byMode.results,
    devices: devCount,
    rating: { average: rating?.avg ? Math.round(rating.avg * 10) / 10 : null, count: rating?.n ?? 0 },
    voice: { answers: voice?.n ?? 0, misheard: voice?.mis ?? 0, correct: voice?.correct ?? 0 },
    aiToday: ai.results,
    feedback: fb.results,
    misheard: misheard.results.map((m) => ({
      ...m,
      word: WORD_BY_ID.get(m.word_id)?.word ?? m.word_id,
      heard: m.transcript ? (JSON.parse(m.transcript) as { raw_transcript?: string }).raw_transcript ?? null : null,
      transcript: undefined,
    })),
  });
});

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

admin.get('/export', async (c) => {
  const db = c.env.DB;
  const users = (await db.prepare('SELECT u.id,u.name,u.email,u.role,u.created_at,u.last_seen_at,i.label AS invite_label FROM users u LEFT JOIN invites i ON i.id=u.invite_id').all<Record<string, unknown> & { email: string }>()).results.map((u) => ({ ...u, email: maskEmail(u.email) }));
  const sessions = (await db.prepare('SELECT id,user_id,mode,method,source,level,total,correct,scored,status,device,started_at,finished_at FROM practice_sessions ORDER BY started_at').all()).results;
  const attempts = (
    await db
      .prepare('SELECT id,session_id,user_id,idx,word_id,method,listens_used,definition_plays,retry_count,answer_ms,letters,typed_text,verdict,said_word_start,said_word_end,self_correction,misheard_reported,created_at,scored_at FROM attempts ORDER BY created_at')
      .all<Record<string, unknown> & { word_id: string }>()
  ).results.map((a) => ({ ...a, word: WORD_BY_ID.get(a.word_id)?.word ?? '' }));
  const feedback = (await db.prepare('SELECT id,user_id,session_id,kind,rating,comment,page,device,created_at FROM feedback ORDER BY created_at').all()).results;
  const format = c.req.query('format') === 'csv' ? 'csv' : 'json';
  const table = c.req.query('table');
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === 'csv') {
    const tables: Record<string, Record<string, unknown>[]> = { users, sessions, attempts, feedback };
    const rows = tables[table ?? 'attempts'] ?? attempts;
    return new Response(toCsv(rows), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="spellingbee-${table ?? 'attempts'}-${stamp}.csv"` },
    });
  }
  return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), users, sessions, attempts, feedback }, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="spellingbee-uat-${stamp}.json"` },
  });
});
