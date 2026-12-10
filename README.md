# Spelling Bee Coach 🐝

**Practise spelling bee out loud, the way a real competition works.**
Listen to a word, say it, spell it letter by letter, say it again, and get instant, friendly feedback
from AI.

**Live app:** https://spellingbee.masaril.dev (invite only)

---

## Contents

- [What is it?](#what-is-it)
- [Features](#features)
- [How to use it](#how-to-use-it)
- [How answers are scored](#how-answers-are-scored)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Deploying and configuration](#deploying-and-configuration)
- [Local development](#local-development)

---

## What is it?

Spelling Bee Coach is a web app for children and adults who want to get ready for an English spelling
bee. Typing practice is easy to find. Spelling Bee Coach instead trains the real skill: **hearing a
word and spelling it aloud** while following the competition procedure.

1. An examiner (a British-accented voice) reads the word.
2. You **say the word**, **spell it letter by letter**, then **say the word again**.
3. AI listens to your recording, checks every letter and whether you followed the procedure, and
   tells you what went well and what to fix.

There are two ways to practise:

- **Study mode** to learn calmly.
- **Exam mode** to rehearse under real time pressure.

The app keeps track of the words you miss and helps you practise them until you get them right.

It works in the browser on a computer, an iPad or an iPhone. Nothing needs to be installed.

## Features

### For learners

| Feature | What it does |
|---|---|
| 📖 **Study mode** | No timer. Listen to each word up to **2 times** (then the Listen button is turned off, and the screen says so). You can also hear the definition and an example sentence. Each answer is scored **straight away**, with the correct spelling and feedback. |
| ⏱️ **Exam mode** | Like a real round. Each word is read **twice automatically**, 3 seconds apart, then you have **45 seconds** to answer. Recording starts by itself and is submitted automatically when time runs out. All results are shown **at the end**. |
| 🎙️ **Spoken answers** | Answer the way you would on stage: word → spelling → word. You can play your recording back and record again before you submit. A level meter shows the microphone is hearing you. |
| ⌨️ **Typing fallback** | If speaking isn't possible (no microphone, noisy room), you can type instead. A clear note explains that typing doesn't practise the spoken procedure. |
| 🎓 **Tutorial** | A short "How to answer" guide with a real audio example of an examiner and a speller (two different British voices). The steps are highlighted as the audio plays. It can be skipped, and you can watch it again in Help. |
| 🎚️ **Microphone check** | Before your first spoken session, a quick test makes sure the browser can hear you. |
| ⏳ **Scoring indicator** | After you submit, an hourglass and a progress bar show that your answer is being checked, so you never wonder whether the app is stuck. |
| 🚪 **End or Withdraw** | You can leave a session at any time. **End and see results** keeps the words you answered. **Withdraw** leaves without saving: the session is not scored and does not appear anywhere. |
| ✅ **Results with feedback** | Your score, a letter-by-letter comparison of what you said and the correct spelling, the spelling pattern behind the word (silent letters, double letters, …), and tips from AI. |
| 🎯 **Tricky words** | Every word you miss goes on your tricky list. Get it right **twice in a row** and it leaves the list. One click starts a session with only your tricky words. |
| 📈 **Progress** | Accuracy per session, the spelling patterns that are hardest for you, words mastered, and how often you follow the spoken procedure (saying the word before and after spelling it). |
| 🕘 **History** | Every past session with its results. You can practise the mistakes from a session again. |
| ⚙️ **Settings** | Your name, voice speed (with a sample), default answer method, tutorial on or off, microphone re-check, and account deletion (confirmed with an email code). |

### Practice options

When you start a session you choose:

- **Mode:** Study or Exam.
- **Number of words:** 5, 10, 20 or 30, or any number from 1 to 50.
- **Word source:** all 200 words, or only your tricky words.
- **Difficulty:** easier, medium, harder, or all levels.
- **Answer method:** speak or type.

### Accounts and access

- **Invite-only registration.** You need an invite code to create an account. The landing page says
  this, so visitors know why.
- **No passwords.** You sign in with a 6-digit code sent to your email.

### For the admin

- **Invites:** create invite codes (who it is for, how many uses; valid for 30 days), copy them,
  and switch them off or on.
- **Users:** see who has registered. Create a sign-in code for a tester when their email doesn't
  arrive.
- **UAT dashboard:** number of testers (goal: 3), sessions per mode, average rating, devices tested,
  AI calls and their speed and failures, and answers that users reported as "misheard".
- Users can send feedback from any page and rate a session on its results page. Both appear for the
  admin.

## How to use it

### First time

1. **Get an invite code** from the admin.
2. Open https://spellingbee.masaril.dev and choose **Register**. Enter your name, your email and the
   invite code.
3. Open the email from `noreply@mail.masaril.dev` and enter the **6-digit code**. You're in.
   (No email? Check your spam folder, or ask the admin for a sign-in code.)
4. Next time, choose **Sign in**, type your email and enter the new code.

### Practising

1. On **Home**, choose **Study mode** or **Exam mode** (or **Practise** in the menu for more options).
2. The **How to answer** tutorial plays before your first session. Watch it or skip it.
3. For spoken answers, allow the microphone when the browser asks, and do the quick microphone check.
4. For each word:
   - **Listen** to the word.
   - Press **Record**, then say the word, spell it, and say the word again.
     For example: *"necessary. N-E-C-E-S-S-A-R-Y. necessary."*
   - Press **Stop**. You can listen back or record again.
   - Press **Submit**.
5. See whether you were right, the correct spelling and tips. Press **Next word**.
   In Exam mode, everything is shown at the end.
6. To stop early, press **X** at the top left:
   - **End and see results** keeps what you have answered.
   - **Withdraw** leaves without saving anything.
7. Check **Tricky words** and **Progress** to see what to work on next.

### Tips for good recordings

- Use a quiet room and keep the device close enough for the level meter to move when you speak.
- Say letters clearly with a short pause between them. For double letters you can say "S-S" or
  "double S".
- On iPhone and iPad, Safari works best. Turn the volume up so you can hear the examiner.

## How answers are scored

```
Recording (16 kHz WAV) ──► Gemini ──► what was heard: opening word, letters, closing word
                                          │
                          code compares the letters with the accepted spellings
                                          │
                     verdict: correct / incorrect / unclear  +  procedure checks
                                          │
                     Claude Sonnet ──► short, encouraging feedback for the learner
```

- Gemini (`gemini-4-hydrogen`) **is not told the word**. It only writes down what it heard, so it
  can't "fix" a wrong spelling.
- The verdict is computed **in code** (`src/shared/scoring.ts`). It is the same for every answer and
  is covered by unit tests. Accepted variants (such as British and American spellings) count as
  correct.
- Claude (`claude-sonnet-5-5`) only writes the feedback. If it is unavailable, a template message is
  used, and the verdict doesn't change.
- If the recording is unclear, Study mode lets you try again or skip the word. If scoring fails in
  Exam mode (for example, a network problem), the answer can be scored again from the results page.
- Typed answers are checked in code only. They need no AI and cost nothing.
- Each user has a daily limit for AI-scored answers (`DAILY_AI_LIMIT`, default 150). After that,
  typing still works.

## Tech stack

| Layer | Technology |
|---|---|
| Hosting | **Cloudflare Workers** with Static Assets (one Worker serves both the API and the app) |
| Database | **Cloudflare D1** (SQLite) |
| Email | **Cloudflare Email Sending** (sign-in codes from `mail.masaril.dev`) |
| API | **Hono** and **zod** (request validation), TypeScript |
| Frontend | **React 19**, **React Router**, **Tailwind CSS v4**, **lucide-react** icons, built with **Vite** |
| Speech to text | **Google Gemini** `gemini-4-hydrogen` (REST) |
| Feedback | **Anthropic Claude** `claude-sonnet-5-5` (`@anthropic-ai/sdk`) |
| Audio | Pre-recorded word and definition audio (MP3). Tutorial voices from **ElevenLabs** (British accent). Recording uses an **AudioWorklet** to produce 16 kHz WAV. |
| Tests | **Vitest** (scoring rules) |
| CI/CD | **Workers Builds**: every push is tested, built and deployed automatically |

**Security:**
- Sign-in codes are stored only as HMAC hashes and are rate-limited.
- Sessions use an HttpOnly cookie, stored server-side as a SHA-256 hash.
- State-changing requests need a custom header and a matching Origin (CSRF protection).
- The word list never reaches the browser, and audio file names are random ids, so a word can't be
  read from the page.

## Project structure

Only the key folders and files are listed.

```
spellingbee/
├── src/
│   ├── worker/                 Back end: the Cloudflare Worker
│   │   ├── index.ts            App entry: mounts the API routes, serves the SPA, health check
│   │   ├── routes/
│   │   │   ├── auth.ts         Register with invite, email sign-in codes, sign out
│   │   │   ├── practice.ts     Sessions, listens, answers, scoring, results, withdraw
│   │   │   ├── user.ts         Profile, settings, history, progress, tricky words, feedback
│   │   │   └── admin.ts        Invites, users, sign-in codes for testers, UAT overview
│   │   └── lib/
│   │       ├── ai.ts           Gemini transcription and Claude feedback calls
│   │       ├── practice.ts     Picking words, saving attempts, updating word statistics
│   │       ├── words.ts        Loads the word bank (server only)
│   │       ├── email.ts        Sends sign-in code emails
│   │       ├── crypto.ts       Hashing, tokens, random ids
│   │       └── http.ts         Errors, CSRF and session middleware
│   ├── client/                 Front end: the React single-page app
│   │   ├── App.tsx             Routes and page layouts
│   │   ├── pages/              One file per screen: Landing, Auth, Home, PracticeSetup,
│   │   │                       PracticeRunner (Study/ExamSession), Results, History,
│   │   │                       TrickyWords, Progress, Settings, Help, Admin
│   │   ├── components/         Shared UI: answer panels, tutorial, result cards,
│   │   │                       session bar, feedback dialog, design-system primitives
│   │   └── lib/                API client, audio playback, microphone recorder,
│   │                           sign-in state, formatting helpers
│   └── shared/
│       ├── api.ts              Request and response types shared by both sides
│       └── scoring.ts          Turns what was heard into a verdict (unit-tested)
├── data/words.json             The 200-word bank: spellings, definition, sentence, level, traps
├── public/
│   ├── audio/                  Word, definition and tutorial audio (random file names)
│   └── recorder-worklet.js     AudioWorklet that records the microphone as 16 kHz audio
├── migrations/                 D1 database schema (SQL)
├── test/                       Vitest unit tests
├── docs/REQUIREMENTS.md        Full requirements (Indonesian)
└── wrangler.jsonc              Cloudflare config: D1, email, static assets, variables
```

## Deploying and configuration

**Workers Builds** deploys every push to `claude/admiring-goodall-6k2bbg` automatically. It runs these
commands:

```bash
npm ci && npm test && npm run build
```

```bash
npx wrangler d1 migrations apply DB --remote && npx wrangler deploy
```

To deploy by hand from a computer that is signed in to Cloudflare (`npx wrangler login`):

```bash
npm run deploy
```

### Secrets and variables

Set them in the Cloudflare dashboard: **Workers & Pages → `spellingbee` → Settings → Variables and
Secrets → Add**. Or set them with Wrangler: `npx wrangler secret put NAME`.

| Name | Type | Value |
|---|---|---|
| `GEMINI_API_KEY` | Secret | Google AI Studio API key (transcription) |
| `ANTHROPIC_API_KEY` | Secret | Anthropic API key (feedback) |
| `OTP_SECRET` | Secret | A long random string. Changing it only invalidates codes that haven't been used yet. |
| `ADMIN_EMAILS` | Variable | Admin email addresses, separated by commas. Kept out of the repo; `keep_vars` preserves it on deploy. |

Without the AI keys the app still works with typed answers. Spoken answers need both keys.
`GET /api/health` shows which settings are present, without revealing any values.

### Email

Sign-in codes are sent from `noreply@mail.masaril.dev` using Cloudflare Email Sending. If an email
doesn't arrive, an admin can create a code in **Admin → Users → Sign-in code for a tester** and pass
it on.

## Local development

Requires Node.js 20 or newer.

```bash
npm install
```

```bash
npm run db:migrate:local
```

```bash
npm run build && npx wrangler dev
```

The app then runs at http://localhost:8787.

To sign in locally without sending email, create a `.dev.vars` file. The sign-in code is then filled
in automatically:

```ini
DEV_SHOW_OTP=1
EMAIL_PROVIDER=console
OTP_SECRET=any-long-random-string
ADMIN_EMAILS=admin@example.com
APP_URL=http://localhost:8787
```

Useful commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the unit tests |
| `npm run typecheck` | Type-checks the client and the worker |
| `npm run build` | Type-checks and builds the app into `dist/` |
| `npm run db:migrate:remote` | Applies database migrations to production |
