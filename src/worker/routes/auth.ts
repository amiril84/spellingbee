import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { AppEnv, Env, UserRow } from '../env';
import { hmacHex, normaliseInvite, randomDigits, randomId, randomToken, safeEqual, sha256Hex } from '../lib/crypto';
import { otpEmail, sendEmail } from '../lib/email';
import { clientIp, fail, now } from '../lib/http';

export const SESSION_COOKIE = 'sb_session';
const SESSION_TTL = 30 * 86400_000;
const OTP_TTL = 10 * 60_000;
const OTP_MAX_ATTEMPTS = 5;
const RESEND_AFTER = 60_000;
const MAX_PER_EMAIL_HOUR = 5;
const MAX_PER_IP_HOUR = 20;

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'Please enter a valid email address.' }))
  .refine((e) => e.length <= 200, 'Email is too long.');

export function isAdminEmail(env: Env, email: string): boolean {
  return (env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

function otpSecret(env: Env): string {
  if (!env.OTP_SECRET) fail(500, 'not_configured', 'The server is not configured yet (OTP_SECRET missing).');
  return env.OTP_SECRET!;
}

async function rateLimit(env: Env, email: string, ipHash: string) {
  const hourAgo = now() - 3600_000;
  const last = await env.DB.prepare('SELECT created_at FROM otp_codes WHERE email=? ORDER BY created_at DESC LIMIT 1').bind(email).first<{ created_at: number }>();
  if (last && now() - last.created_at < RESEND_AFTER) {
    const wait = Math.ceil((RESEND_AFTER - (now() - last.created_at)) / 1000);
    fail(429, 'resend_too_soon', `Please wait ${wait} seconds before asking for a new code.`);
  }
  const perEmail = await env.DB.prepare('SELECT COUNT(*) AS n FROM otp_codes WHERE email=? AND created_at>?').bind(email, hourAgo).first<{ n: number }>();
  if ((perEmail?.n ?? 0) >= MAX_PER_EMAIL_HOUR) fail(429, 'too_many_codes', 'Too many codes were requested for this email. Please try again in an hour.');
  const perIp = await env.DB.prepare('SELECT COUNT(*) AS n FROM otp_codes WHERE ip_hash=? AND created_at>?').bind(ipHash, hourAgo).first<{ n: number }>();
  if ((perIp?.n ?? 0) >= MAX_PER_IP_HOUR) fail(429, 'too_many_codes', 'Too many codes were requested from this network. Please try again later.');
}

/** Create a code, invalidate older ones, send the email. Returns the code only in local dev mode. */
export async function issueOtp(
  env: Env,
  opts: { email: string; purpose: 'register' | 'login' | 'delete'; ipHash: string; inviteId?: string | null; pendingName?: string | null; name?: string; deliver?: boolean },
): Promise<string | undefined> {
  const code = randomDigits(6);
  const hash = await hmacHex(otpSecret(env), `${opts.email}:${code}`);
  await env.DB.batch([
    env.DB.prepare('UPDATE otp_codes SET consumed_at=? WHERE email=? AND consumed_at IS NULL').bind(now(), opts.email),
    env.DB.prepare(
      'INSERT INTO otp_codes (id,email,purpose,code_hash,invite_id,pending_name,attempts,expires_at,consumed_at,ip_hash,created_at) VALUES (?,?,?,?,?,?,0,?,NULL,?,?)',
    ).bind(randomId(), opts.email, opts.purpose, hash, opts.inviteId ?? null, opts.pendingName ?? null, now() + OTP_TTL, opts.ipHash, now()),
  ]);
  // Admin fallback: the code is handed to the organiser instead of being emailed.
  if (opts.deliver === false) return code;
  const msg = otpEmail(env, code, opts.purpose, opts.name ?? opts.pendingName ?? undefined);
  try {
    await sendEmail(env, { ...msg, to: opts.email });
  } catch (e) {
    console.error('email send failed', String(e));
    // Sign-in still works: the organiser can issue the code from the admin page.
    if (opts.purpose === 'delete' && env.DEV_SHOW_OTP !== '1') fail(502, 'email_failed', 'We could not send the email right now. Please try again in a minute.');
  }
  return env.DEV_SHOW_OTP === '1' ? code : undefined;
}

/** Check a code; on success mark it consumed and return the row. */
export async function checkOtp(env: Env, email: string, code: string, purposes: string[]) {
  const row = await env.DB.prepare(
    `SELECT * FROM otp_codes WHERE email=? AND consumed_at IS NULL AND purpose IN (${purposes.map(() => '?').join(',')}) ORDER BY created_at DESC LIMIT 1`,
  )
    .bind(email, ...purposes)
    .first<{ id: string; purpose: string; code_hash: string; invite_id: string | null; pending_name: string | null; attempts: number; expires_at: number }>();
  if (!row) fail(400, 'invalid_code', 'This code is not valid. Please ask for a new one.');
  if (row!.expires_at < now()) fail(400, 'code_expired', 'This code has expired. Please ask for a new one.');
  if (row!.attempts >= OTP_MAX_ATTEMPTS) fail(400, 'too_many_attempts', 'Too many wrong attempts. Please ask for a new code.');
  const hash = await hmacHex(otpSecret(env), `${email}:${code.replace(/\D/g, '')}`);
  if (!safeEqual(hash, row!.code_hash)) {
    await env.DB.prepare('UPDATE otp_codes SET attempts=attempts+1 WHERE id=?').bind(row!.id).run();
    const left = OTP_MAX_ATTEMPTS - row!.attempts - 1;
    fail(400, 'wrong_code', left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong attempts. Please ask for a new code.');
  }
  const upd = await env.DB.prepare('UPDATE otp_codes SET consumed_at=? WHERE id=? AND consumed_at IS NULL').bind(now(), row!.id).run();
  if (!upd.meta.changes) fail(400, 'invalid_code', 'This code was already used. Please ask for a new one.');
  return row!;
}

async function createSession(c: import('hono').Context<AppEnv>, userId: string) {
  const token = randomToken();
  await c.env.DB.prepare('INSERT INTO auth_sessions (id,user_id,token_hash,user_agent,created_at,expires_at,last_used_at) VALUES (?,?,?,?,?,?,?)')
    .bind(randomId(), userId, await sha256Hex(token), (c.req.header('user-agent') ?? '').slice(0, 300), now(), now() + SESSION_TTL, now())
    .run();
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL / 1000,
  });
}

async function findInvite(env: Env, raw: string) {
  const code = normaliseInvite(raw);
  const inv = await env.DB.prepare('SELECT * FROM invites WHERE code=?').bind(code).first<{
    id: string;
    max_uses: number;
    used_count: number;
    expires_at: number | null;
    disabled: number;
  }>();
  if (!inv) fail(400, 'invite_invalid', 'This invite code does not exist. Please check it and try again.');
  if (inv!.disabled) fail(400, 'invite_disabled', 'This invite code is no longer active.');
  if (inv!.expires_at && inv!.expires_at < now()) fail(400, 'invite_expired', 'This invite code has expired.');
  if (inv!.used_count >= inv!.max_uses) fail(400, 'invite_used', 'This invite code has already been used.');
  return inv!;
}

export const auth = new Hono<AppEnv>();

auth.post('/register/start', async (c) => {
  const body = z
    .object({ inviteCode: z.string().max(40).default(''), name: z.string().trim().min(1, 'Please enter your name.').max(60), email: emailSchema })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', body.error.issues[0]?.message ?? 'Please check the form.');
  const { inviteCode, name, email } = body.data!;
  const ipHash = await sha256Hex(clientIp(c));
  await rateLimit(c.env, email, ipHash);
  const existing = await c.env.DB.prepare('SELECT name FROM users WHERE email=?').bind(email).first<{ name: string }>();
  if (existing) {
    const devCode = await issueOtp(c.env, { email, purpose: 'login', ipHash, name: existing.name });
    return c.json({ ok: true, mode: 'login', message: 'You already have an account, so we sent you a sign-in code instead.', devCode });
  }
  let inviteId: string | null = null;
  if (!isAdminEmail(c.env, email)) {
    if (!inviteCode.trim()) fail(400, 'invite_required', 'An invite code is required to join.');
    inviteId = (await findInvite(c.env, inviteCode)).id;
  }
  const devCode = await issueOtp(c.env, { email, purpose: 'register', ipHash, inviteId, pendingName: name });
  return c.json({ ok: true, mode: 'register', devCode });
});

auth.post('/login/start', async (c) => {
  const body = z.object({ email: emailSchema }).safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', body.error.issues[0]?.message ?? 'Please enter a valid email address.');
  const { email } = body.data!;
  const ipHash = await sha256Hex(clientIp(c));
  await rateLimit(c.env, email, ipHash);
  const user = await c.env.DB.prepare('SELECT name FROM users WHERE email=?').bind(email).first<{ name: string }>();
  let devCode: string | undefined;
  if (user) devCode = await issueOtp(c.env, { email, purpose: 'login', ipHash, name: user.name });
  else if (isAdminEmail(c.env, email)) {
    // An organiser signing in before registering: send a registration code straight away.
    const name = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()).slice(0, 60) || 'Admin';
    devCode = await issueOtp(c.env, { email, purpose: 'register', ipHash, inviteId: null, pendingName: name });
    return c.json({ ok: true, mode: 'register', message: "You don't have an account yet, so we sent you a code to create it.", devCode });
  } else
    await c.env.DB.prepare('INSERT INTO otp_codes (id,email,purpose,code_hash,attempts,expires_at,consumed_at,ip_hash,created_at) VALUES (?,?,?,?,0,?,?,?,?)')
      .bind(randomId(), email, 'login', 'none', now(), now(), ipHash, now())
      .run(); // keeps rate limiting identical for unknown emails
  return c.json({ ok: true, message: "If an account exists for this email, we've sent a code.", devCode });
});

auth.post('/verify', async (c) => {
  const body = z
    .object({ email: emailSchema, code: z.string().trim().regex(/^\d{6}$/, 'The code has 6 digits.') })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) fail(400, 'bad_input', body.error.issues[0]?.message ?? 'Please check the code.');
  const { email, code } = body.data!;
  const otp = await checkOtp(c.env, email, code, ['register', 'login']);
  let user = await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first<UserRow>();
  if (!user) {
    if (otp.purpose !== 'register') fail(400, 'invalid_code', 'This code is not valid. Please ask for a new one.');
    if (otp.invite_id) {
      const used = await c.env.DB.prepare(
        'UPDATE invites SET used_count=used_count+1 WHERE id=? AND used_count<max_uses AND disabled=0 AND (expires_at IS NULL OR expires_at>?)',
      )
        .bind(otp.invite_id, now())
        .run();
      if (!used.meta.changes) fail(400, 'invite_used', 'This invite code has already been used or is no longer active.');
    } else if (!isAdminEmail(c.env, email)) {
      fail(400, 'invite_required', 'An invite code is required to join.');
    }
    const id = randomId();
    const role = isAdminEmail(c.env, email) ? 'admin' : 'learner';
    await c.env.DB.prepare('INSERT INTO users (id,email,name,role,invite_id,prefs,created_at,last_seen_at) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, email, otp.pending_name ?? 'Speller', role, otp.invite_id, '{}', now(), now())
      .run();
    user = await c.env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first<UserRow>();
  }
  await createSession(c, user!.id);
  return c.json({ ok: true, created: otp.purpose === 'register' });
});

auth.post('/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await c.env.DB.prepare('DELETE FROM auth_sessions WHERE token_hash=?').bind(await sha256Hex(token)).run();
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

/** Middleware: load the signed-in user or answer 401. */
export async function requireUser(c: import('hono').Context<AppEnv>, next: () => Promise<void>) {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) fail(401, 'signed_out', 'Please sign in.');
  const row = await c.env.DB.prepare(
    'SELECT s.id AS sid, s.expires_at, s.last_used_at, u.* FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?',
  )
    .bind(await sha256Hex(token!))
    .first<UserRow & { sid: string; expires_at: number; last_used_at: number }>();
  if (!row || row.expires_at < now()) {
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    fail(401, 'signed_out', 'Your session has ended. Please sign in again.');
  }
  // keep admin role in sync with ADMIN_EMAILS
  const shouldBeAdmin = isAdminEmail(c.env, row!.email);
  if (shouldBeAdmin !== (row!.role === 'admin')) {
    row!.role = shouldBeAdmin ? 'admin' : 'learner';
    await c.env.DB.prepare('UPDATE users SET role=? WHERE id=?').bind(row!.role, row!.id).run();
  }
  if (now() - row!.last_used_at > 3600_000) {
    c.executionCtx.waitUntil(
      c.env.DB.batch([
        c.env.DB.prepare('UPDATE auth_sessions SET last_used_at=?, expires_at=? WHERE id=?').bind(now(), now() + SESSION_TTL, row!.sid),
        c.env.DB.prepare('UPDATE users SET last_seen_at=? WHERE id=?').bind(now(), row!.id),
      ]),
    );
  }
  c.set('user', row!);
  c.set('authSessionId', row!.sid);
  await next();
}

export function requireAdmin(c: import('hono').Context<AppEnv>, next: () => Promise<void>) {
  if (c.get('user').role !== 'admin') fail(403, 'forbidden', 'Admins only.');
  return next();
}
