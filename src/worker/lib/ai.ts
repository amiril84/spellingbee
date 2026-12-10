import Anthropic from '@anthropic-ai/sdk';
import type { Env } from '../env';
import type { Feedback } from '../../shared/api';
import type { Transcript, VerdictResult } from '../../shared/scoring';
import type { Word } from './words';
import { randomId } from './crypto';

export class AiError extends Error {
  constructor(public provider: 'gemini' | 'claude', message: string) {
    super(message);
  }
}

async function logCall(
  env: Env,
  row: { userId: string; attemptId: string | null; provider: string; model: string; status: string; ms: number; inTok?: number; outTok?: number; error?: string },
) {
  try {
    await env.DB.prepare(
      'INSERT INTO ai_calls (id,user_id,attempt_id,provider,model,status,latency_ms,input_tokens,output_tokens,error,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    )
      .bind(randomId(), row.userId, row.attemptId, row.provider, row.model, row.status, row.ms, row.inTok ?? null, row.outTok ?? null, row.error ?? null, Date.now())
      .run();
  } catch (e) {
    console.error('ai_calls insert failed', e);
  }
}

// ---------------------------------------------------------------------------
// Step 1: Gemini listens to the answer WITHOUT being told the correct word.
// ---------------------------------------------------------------------------

const GEMINI_PROMPT = `You are a careful listener for a spelling bee practice app.
The audio is one learner answering a spelling bee word. The usual routine is:
say the word, spell it letter by letter, say the word again. The learner may have a non-native
(for example Indonesian) accent.

Write down exactly what the learner SAID. Do not correct anything, do not guess the intended word,
and do not fix the spelling. You are NOT told the correct word on purpose.

Rules:
- "letters": every letter the learner spelled, in order, as single uppercase letters A-Z.
  Map spoken letter names to letters: "ay"→A, "bee"→B, "see/sea"→C, "dee"→D, "ee"→E, "eff"→F,
  "gee"→G, "aitch/haitch"→H, "eye/I"→I, "jay"→J, "kay"→K, "el"→L, "em"→M, "en"→N, "oh"→O,
  "pee"→P, "cue/queue"→Q, "ar"→R, "ess"→S, "tee"→T, "you"→U, "vee"→V, "double-u"→W, "ex"→X,
  "why"→Y, "zed/zee"→Z.
- "double S" means two letters: write "S","S" and set used_double to true (same for any letter).
- If one letter cannot be heard clearly, write "?" for it and add its 0-based position to unclear_letters.
- If the learner changes or takes back a letter they already said (for example "C, E, no, C, I"),
  set self_correction to true and put the letters of their FINAL attempt in "letters".
- "first_word": the whole word said before the spelling, as you hear it, or null if none.
- "last_word": the whole word said after the spelling, as you hear it, or null if none.
- "speech_detected": false if there is no speech at all (silence or only noise).
- "clarity": "clear", "partly_unclear" (some doubt but letters readable), or "unclear" (cannot read the letters).
- "raw_transcript": a verbatim transcript, letters separated by commas, e.g. "Necessary. N, E, C, E, double S, A, R, Y. Necessary."`;

const GEMINI_SCHEMA = {
  type: 'OBJECT',
  properties: {
    speech_detected: { type: 'BOOLEAN' },
    first_word: { type: 'STRING', nullable: true },
    letters: { type: 'ARRAY', items: { type: 'STRING' } },
    last_word: { type: 'STRING', nullable: true },
    used_double: { type: 'BOOLEAN' },
    self_correction: { type: 'BOOLEAN' },
    unclear_letters: { type: 'ARRAY', items: { type: 'INTEGER' } },
    clarity: { type: 'STRING', enum: ['clear', 'partly_unclear', 'unclear'] },
    raw_transcript: { type: 'STRING' },
  },
  required: ['speech_detected', 'first_word', 'letters', 'last_word', 'used_double', 'self_correction', 'unclear_letters', 'clarity', 'raw_transcript'],
  propertyOrdering: ['speech_detected', 'raw_transcript', 'first_word', 'letters', 'last_word', 'used_double', 'self_correction', 'unclear_letters', 'clarity'],
};

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function geminiListen(env: Env, audio: ArrayBuffer, mime: string, ctx: { userId: string; attemptId: string }): Promise<Transcript> {
  if (!env.GEMINI_API_KEY) throw new AiError('gemini', 'GEMINI_API_KEY is not set');
  const model = env.GEMINI_MODEL;
  const t0 = Date.now();
  const body = {
    contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: toBase64(audio) } }, { text: GEMINI_PROMPT }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: GEMINI_SCHEMA },
  };
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify(body),
    });
  } catch (e) {
    await logCall(env, { ...ctx, provider: 'gemini', model, status: 'network', ms: Date.now() - t0, error: String(e).slice(0, 300) });
    throw new AiError('gemini', 'network error');
  }
  const ms = Date.now() - t0;
  if (!res.ok) {
    const txt = (await res.text()).slice(0, 500);
    await logCall(env, { ...ctx, provider: 'gemini', model, status: `http_${res.status}`, ms, error: txt });
    throw new AiError('gemini', `HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const text = (json.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && p.text)
    .map((p) => p.text)
    .join('');
  await logCall(env, {
    ...ctx,
    provider: 'gemini',
    model,
    status: text ? 'ok' : `empty_${json.candidates?.[0]?.finishReason ?? 'none'}`,
    ms,
    inTok: json.usageMetadata?.promptTokenCount,
    outTok: json.usageMetadata?.candidatesTokenCount,
  });
  if (!text) throw new AiError('gemini', 'empty response');
  let parsed: Partial<Transcript>;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AiError('gemini', 'invalid JSON');
  }
  return {
    speech_detected: parsed.speech_detected ?? false,
    first_word: parsed.first_word ?? null,
    letters: Array.isArray(parsed.letters) ? parsed.letters.map(String) : [],
    last_word: parsed.last_word ?? null,
    used_double: !!parsed.used_double,
    self_correction: !!parsed.self_correction,
    unclear_letters: Array.isArray(parsed.unclear_letters) ? parsed.unclear_letters : [],
    clarity: parsed.clarity === 'unclear' || parsed.clarity === 'partly_unclear' ? parsed.clarity : 'clear',
    raw_transcript: String(parsed.raw_transcript ?? ''),
  };
}

// ---------------------------------------------------------------------------
// Step 3: Claude writes feedback. It never changes the verdict.
// ---------------------------------------------------------------------------

const CLAUDE_SYSTEM = `You are a warm, encouraging spelling bee coach inside a practice app.
You receive a word, the learner's answer and a verdict that was already decided by the app.
Never change or question the verdict. Write in simple British English for a general audience.

Return:
- feedback: at most 2 short sentences about this answer. If incorrect, point to exactly where the
  letters went wrong (e.g. "You used one S, but necessary has two"). If correct, praise briefly.
  If the speaking routine was incomplete (did not say the word before or after spelling), mention it
  briefly. If letters were changed after being said, explain that in a spelling bee you cannot change
  a letter once it is said.
- tip: one short, memorable trick for spelling this word, related to its spelling pattern.
- possible_mishearing: true only if the difference could plausibly come from similar-sounding letter
  names (for example M/N, B/D/P/V, F/S); otherwise false.`;

const CLAUDE_SCHEMA = {
  type: 'object',
  properties: {
    feedback: { type: 'string' },
    tip: { type: 'string' },
    possible_mishearing: { type: 'boolean' },
  },
  required: ['feedback', 'tip', 'possible_mishearing'],
  additionalProperties: false,
};

export async function claudeFeedback(
  env: Env,
  word: Word,
  v: VerdictResult,
  method: 'speak' | 'type',
  ctx: { userId: string; attemptId: string },
): Promise<Feedback> {
  if (!env.ANTHROPIC_API_KEY) throw new AiError('claude', 'ANTHROPIC_API_KEY is not set');
  const model = env.CLAUDE_MODEL;
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20_000 });
  const input = {
    word: word.word,
    accepted_spellings: word.variants,
    part_of_speech: word.pos,
    definition: word.definition,
    spelling_patterns: word.trapLabels,
    answer_method: method,
    learner_letters: v.letters.split('').join('-') || '(none)',
    verdict: v.verdict,
    verdict_reason: v.reason,
    said_word_before_spelling: v.saidWordStart,
    said_word_after_spelling: v.saidWordEnd,
    changed_letters_after_saying_them: v.selfCorrection,
  };
  const t0 = Date.now();
  try {
    const res = await client.beta.messages.create({
      model,
      max_tokens: 600,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'between_tools' },
      output_config: { effort: 'low', format: { type: 'json_schema', schema: CLAUDE_SCHEMA } },
      system: CLAUDE_SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify(input) }],
    });
    const ms = Date.now() - t0;
    await logCall(env, {
      ...ctx,
      provider: 'claude',
      model: res.model,
      status: res.stop_reason ?? 'unknown',
      ms,
      inTok: res.usage.input_tokens,
      outTok: res.usage.output_tokens,
    });
    if (res.stop_reason === 'refusal') throw new AiError('claude', 'refusal');
    const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    const parsed = JSON.parse(text) as Feedback;
    return { feedback: String(parsed.feedback ?? ''), tip: String(parsed.tip ?? ''), possible_mishearing: !!parsed.possible_mishearing };
  } catch (e) {
    if (e instanceof AiError) throw e;
    const status = e instanceof Anthropic.APIError ? `http_${e.status}` : 'error';
    await logCall(env, { ...ctx, provider: 'claude', model, status, ms: Date.now() - t0, error: String(e).slice(0, 300) });
    throw new AiError('claude', status);
  }
}

/** Template feedback when Claude is unavailable. */
export function fallbackFeedback(word: Word, v: VerdictResult): Feedback {
  const shown = word.variants.join(' or ');
  if (v.verdict === 'correct') return { feedback: `Well done! "${word.word}" is spelled ${word.word.toUpperCase().split('').join('-')}.`, tip: '', possible_mishearing: false };
  if (v.verdict === 'no_answer') return { feedback: `No answer was recorded. The correct spelling is ${shown}.`, tip: '', possible_mishearing: false };
  if (v.verdict === 'unclear') return { feedback: `We could not hear every letter clearly. The correct spelling is ${shown}.`, tip: '', possible_mishearing: false };
  return { feedback: `Not quite. The correct spelling is ${shown}.`, tip: '', possible_mishearing: false };
}
