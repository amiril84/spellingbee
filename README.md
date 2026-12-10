# Spelling Bee Coach

A web app for practising spelling bee out loud: listen to a word, then say the word, spell it letter
by letter, and say it again. AI listens to the answer (Gemini) and gives feedback (Claude Sonnet).

- **Study mode**: untimed, up to 2 listens per word, results right after each answer.
- **Exam mode**: each word read twice automatically, 45 seconds to answer, results at the end.
- Invite-only registration, sign-in with a one-time code sent by email.
- Production: https://spellingbee.masaril.dev (planned)

## Status

Milestone M0: requirements and word assets. The app has not been built yet.

- Detailed requirements: [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md)
- Word bank (200 words): [`data/words.json`](data/words.json)
- Audio: `public/audio/words/` (word → example sentence → word) and `public/audio/definitions/`,
  200 files each, imported from `amiril84/english-quiz` (`public/audio/spell/`).
