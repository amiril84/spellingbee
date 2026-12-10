import { BookOpen, Check, CircleAlert, CircleCheck, CircleX, Ear, Flag, Lightbulb, Mic, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import type { AttemptResult } from '../../shared/api';
import { api } from '../lib/api';
import { playClip } from '../lib/audio';
import { LetterDiff } from './LetterDiff';
import { Badge, cx } from './ui';

export function verdictInfo(v: AttemptResult['verdict']) {
  switch (v) {
    case 'correct':
      return { label: 'Correct', tone: 'leaf' as const, icon: CircleCheck };
    case 'incorrect':
      return { label: 'Incorrect', tone: 'berry' as const, icon: CircleX };
    case 'unclear':
      return { label: 'Unclear audio', tone: 'honey' as const, icon: CircleAlert };
    case 'no_answer':
      return { label: 'No answer', tone: 'neutral' as const, icon: CircleX };
    case 'not_scored':
      return { label: 'Not scored', tone: 'neutral' as const, icon: CircleAlert };
    default:
      return { label: 'Scoring…', tone: 'sky' as const, icon: CircleAlert };
  }
}

export function ProcedureChecks({ r }: { r: AttemptResult }) {
  if (r.method !== 'speak' || r.saidWordStart === null) return null;
  const item = (ok: boolean, label: string) => (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', ok ? 'bg-leaf-50 text-leaf-700' : 'bg-cream-200 text-ink-500')}>
      {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
      {label}
    </span>
  );
  return (
    <div className="flex flex-wrap gap-1.5">
      {item(!!r.saidWordStart, 'Said word first')}
      {item(true, 'Spelled it')}
      {item(!!r.saidWordEnd, 'Said word again')}
    </div>
  );
}

/** Full result card (study mode after each answer, and expanded rows on the results page). */
export function ResultCard({ r, compact }: { r: AttemptResult; compact?: boolean }) {
  const info = verdictInfo(r.verdict);
  const [reported, setReported] = useState(r.misheardReported);
  const report = async () => {
    setReported(true);
    await api(`/attempts/${r.id}/misheard`, { method: 'POST' }).catch(() => setReported(false));
  };
  const heard = r.method === 'type' ? r.typedText ?? '' : r.letters ?? '';
  const showDiff = (r.verdict === 'incorrect' || r.verdict === 'unclear') && heard.replace(/[^A-Za-z?]/g, '').length > 0;
  const alt = r.variants.length > 1 ? r.variants.slice(1) : [];
  return (
    <div className={cx('space-y-4', !compact && 'animate-pop-in')}>
      {!compact && (
        <div className="flex items-center gap-3">
          <div
            className={cx(
              'grid size-12 place-items-center rounded-2xl',
              info.tone === 'leaf' && 'bg-leaf-500 text-white',
              info.tone === 'berry' && 'bg-berry-500 text-white',
              info.tone === 'honey' && 'bg-honey-400 text-ink-900',
              (info.tone === 'neutral' || info.tone === 'sky') && 'bg-cream-300 text-ink-700',
            )}
          >
            <info.icon className="size-7" />
          </div>
          <div>
            <p className="font-display text-2xl font-bold">{r.verdict === 'correct' ? 'Correct!' : info.label}</p>
            {r.reason && r.verdict !== 'correct' && <p className="text-sm text-ink-500">{r.reason}</p>}
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-cream-100 p-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-display text-3xl font-extrabold tracking-wide">{r.word}</p>
          <span className="text-sm text-ink-400 italic">{r.pos}</span>
          <div className="ml-auto flex gap-1">
            <button onClick={() => playClip(r.audio).catch(() => undefined)} className="grid size-9 place-items-center rounded-lg text-ink-500 hover:bg-white hover:text-ink-900" aria-label={`Play the word ${r.word}`}>
              <Volume2 className="size-5" />
            </button>
            <button onClick={() => playClip(r.audioDefinition).catch(() => undefined)} className="grid size-9 place-items-center rounded-lg text-ink-500 hover:bg-white hover:text-ink-900" aria-label="Play the definition">
              <BookOpen className="size-5" />
            </button>
          </div>
        </div>
        <p className="mt-1 font-mono text-sm tracking-[0.2em] text-ink-600">{r.word.toUpperCase().split('').join(' ')}</p>
        {alt.length > 0 && (
          <p className="mt-1 text-xs text-ink-500">
            Also accepted: {alt.map((a, i) => `${a}${r.variantLabels[i + 1] ? ` (${r.variantLabels[i + 1]})` : ''}`).join(', ')}
          </p>
        )}
        <p className="mt-2 text-sm text-ink-600">{r.definition}</p>
      </div>

      {showDiff && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-400 uppercase">
            {r.method === 'type' ? 'What you typed' : <><Ear className="size-3.5" /> What we heard</>}
          </p>
          <LetterDiff letters={heard.toUpperCase()} variants={r.variants} />
        </div>
      )}
      {r.verdict === 'correct' && r.method === 'speak' && r.letters && (
        <p className="flex items-center gap-1.5 text-sm text-ink-500">
          <Mic className="size-4" /> We heard: <span className="font-mono font-semibold tracking-widest text-ink-800">{r.letters.split('').join('-')}</span>
        </p>
      )}

      <ProcedureChecks r={r} />

      {r.feedback?.feedback && <p className="text-[15px] leading-relaxed text-ink-800">{r.feedback.feedback}</p>}
      {r.feedback?.tip && (
        <div className="flex gap-2.5 rounded-xl bg-honey-50 p-3 text-sm ring-1 ring-honey-200 ring-inset">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-honey-700" />
          <p>
            <strong>Tip:</strong> {r.feedback.tip}
          </p>
        </div>
      )}
      {r.trapLabels.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {r.trapLabels.map((t) => (
            <Badge key={t}>{t}</Badge>
          ))}
        </div>
      )}

      {r.method === 'speak' && (r.verdict === 'incorrect' || r.verdict === 'unclear') && (
        <div className={cx('flex flex-wrap items-center gap-2 text-sm', r.feedback?.possible_mishearing && !reported && 'rounded-xl bg-sky-50 p-3')}>
          {reported ? (
            <span className="inline-flex items-center gap-1.5 text-ink-500">
              <Check className="size-4" /> Thanks — we'll use this to improve listening.
            </span>
          ) : (
            <>
              {r.feedback?.possible_mishearing && <span className="text-ink-600">Some letters sound alike. Did we mishear you?</span>}
              <button onClick={report} className="inline-flex items-center gap-1.5 font-semibold text-sky-700 hover:underline">
                <Flag className="size-4" /> I was misheard
              </button>
            </>
          )}
        </div>
      )}
      {r.rawTranscript && !compact && (
        <details className="text-xs text-ink-400">
          <summary className="cursor-pointer select-none">Full transcript</summary>
          <p className="mt-1 italic">“{r.rawTranscript}”</p>
        </details>
      )}
    </div>
  );
}
