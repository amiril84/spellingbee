# Spelling Bee Coach

A web app for practising spelling bee out loud: listen to a word, then say the word, spell it letter
by letter, and say it again. AI listens to the answer (Gemini) and gives feedback (Claude Sonnet).

- **Study mode**: untimed, up to 2 listens per word, results right after each answer.
- **Exam mode**: each word read twice automatically, 45 seconds to answer, results at the end.
- Invite-only registration, sign-in with a one-time code sent by email.
- Production: https://spellingbee.masaril.dev

## Status

Built and deployed (Cloudflare Workers + D1). Detailed requirements: [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md).

- Word bank (200 words): [`data/words.json`](data/words.json) (server only, never sent to the browser).
- Audio: `public/audio/words/` and `public/audio/definitions/`, 200 files each, imported from
  `amiril84/english-quiz`. File names are random ids so the URL does not give away the word.

## Stack

- `src/worker/`: Hono API on Cloudflare Workers, D1 database (`migrations/`), Email Sending.
- `src/client/`: React + Tailwind single-page app, served as Workers static assets.
- `src/shared/`: types and the scoring rules (`scoring.ts`), unit-tested in `test/`.

Scoring: Gemini transcribes the recording without being told the word; the code compares the
letters with the accepted spellings and decides the verdict; Claude only writes the feedback.

## Deploy

Workers Builds deploys every push to `claude/admiring-goodall-6k2bbg`:
`npm ci && npm test && npm run build`, then `wrangler d1 migrations apply DB --remote && wrangler deploy`.

### Secrets

Set in the Cloudflare dashboard: Workers & Pages → `spellingbee` → Settings → Variables and Secrets →
Add → type **Secret**. Or with Wrangler: `npx wrangler secret put NAME`.

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | Google AI Studio API key (transcription) |
| `ANTHROPIC_API_KEY` | Anthropic API key (feedback) |
| `ADMIN_EMAILS` | Your email address (comma-separated for several admins) |
| `OTP_SECRET` | Already set (random). Changing it only invalidates codes in flight. |

Without the AI keys the app still works with typed answers; spoken answers need both keys.

### Email

Codes are sent from `noreply@mail.masaril.dev` (Cloudflare Email Sending, subdomain verified).
While the account's Email Sending is in *verified recipients only* mode, emails reach only verified
addresses. If an email does not arrive, an admin can create a sign-in code on Admin → Users →
“Sign-in code for a tester” and pass it on.

## Local development

```bash
npm install
npx wrangler d1 migrations apply spellingbee-db --local
npm run build && npx wrangler dev   # http://localhost:8787
```

Create `.dev.vars` with `DEV_SHOW_OTP=1`, `EMAIL_PROVIDER=console`, `OTP_SECRET=...` and
`ADMIN_EMAILS=admin@example.com` to sign in locally without email (the code is pre-filled).
