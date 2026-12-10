import { Hono } from 'hono';
import type { AppEnv } from './env';
import { ApiFail } from './lib/http';
import { admin } from './routes/admin';
import { auth, requireAdmin, requireUser } from './routes/auth';
import { practice } from './routes/practice';
import { userRoutes } from './routes/user';

const app = new Hono<AppEnv>();

// Security headers + no caching for every API answer.
app.use('/api/*', async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

// CSRF: writes need our header and a same-origin Origin (when the browser sends one).
app.use('/api/*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    if (c.req.header('x-sb') !== '1') return c.json({ error: 'write_headers', message: 'Missing request header.' }, 403);
    const origin = c.req.header('origin');
    if (origin && new URL(origin).host !== new URL(c.req.url).host) return c.json({ error: 'bad_origin', message: 'Cross-site request refused.' }, 403);
  }
  await next();
});

app.get('/api/health', (c) =>
  c.json({
    ok: true,
    config: {
      db: !!c.env.DB,
      otp: !!c.env.OTP_SECRET,
      admin: !!c.env.ADMIN_EMAILS,
      gemini: !!c.env.GEMINI_API_KEY,
      anthropic: !!c.env.ANTHROPIC_API_KEY,
      email: c.env.EMAIL_PROVIDER,
    },
  }),
);

app.route('/api/auth', auth);

app.use('/api/*', requireUser);
app.route('/api', userRoutes);
app.route('/api', practice);
app.use('/api/admin/*', requireAdmin);
app.route('/api/admin', admin);

app.all('/api/*', (c) => c.json({ error: 'not_found', message: 'Not found.' }, 404));

app.onError((err, c) => {
  if (err instanceof ApiFail) return c.json({ error: err.code, message: err.message }, err.status);
  console.error('unhandled', err);
  return c.json({ error: 'server_error', message: 'Something went wrong on our side. Please try again.' }, 500);
});

export default app;
