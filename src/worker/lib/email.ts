import type { Env } from '../env';

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(env: Env, msg: OutgoingEmail): Promise<void> {
  const provider = env.EMAIL_PROVIDER ?? 'cloudflare';
  if (provider === 'console') {
    console.log(`[email:console] to=${msg.to.replace(/(.).*@/, '$1***@')} subject=${msg.subject}`);
    return;
  }
  if (provider === 'resend') {
    if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY missing');
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `${env.EMAIL_FROM_NAME} <${env.EMAIL_FROM}>`, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
    });
    if (!r.ok) throw new Error(`resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return;
  }
  if (!env.EMAIL) throw new Error('EMAIL binding missing');
  await env.EMAIL.send({
    from: { name: env.EMAIL_FROM_NAME, email: env.EMAIL_FROM },
    to: msg.to,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

export function otpEmail(env: Env, code: string, purpose: 'register' | 'login' | 'delete', name?: string): OutgoingEmail {
  const intro =
    purpose === 'register'
      ? 'Welcome to Spelling Bee Coach! Use this code to finish creating your account.'
      : purpose === 'delete'
        ? 'Use this code to confirm that you want to delete your account and all of its data.'
        : 'Use this code to sign in to Spelling Bee Coach.';
  const hello = name ? `Hi ${name},` : 'Hi,';
  const text = `${hello}\n\n${intro}\n\n${code}\n\nThe code expires in 10 minutes. If you did not ask for it, you can ignore this email.\n\nSpelling Bee Coach\n${env.APP_URL}`;
  const html = `<!doctype html><html><body style="margin:0;background:#fbf7ee;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2430">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border-radius:16px;border:1px solid #efe6cf" cellpadding="0" cellspacing="0">
<tr><td style="padding:28px 32px 8px"><div style="font-size:18px;font-weight:700">🐝 Spelling Bee Coach</div></td></tr>
<tr><td style="padding:8px 32px 0;font-size:15px;line-height:1.55">${esc(hello)}<br><br>${esc(intro)}</td></tr>
<tr><td align="center" style="padding:24px 32px"><div style="display:inline-block;font-size:34px;letter-spacing:10px;font-weight:700;background:#fff4d1;border:1px solid #f5d77a;border-radius:12px;padding:14px 22px;font-family:SFMono-Regular,Menlo,Consolas,monospace">${code}</div></td></tr>
<tr><td style="padding:0 32px 28px;font-size:13px;line-height:1.5;color:#5b6170">The code expires in 10 minutes. If you did not ask for it, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`;
  return { to: '', subject: `Your Spelling Bee Coach code: ${code}`, html, text };
}
