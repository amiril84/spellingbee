import { Ear, Keyboard, Mic, RotateCcw, Send, Square } from 'lucide-react';
import { forwardRef } from 'react';
import type { useRecorder } from '../lib/useRecorder';
import { Alert, Button, cx } from './ui';

type Rec = ReturnType<typeof useRecorder>;

export function LevelMeter({ level, active, bars = 18 }: { level: number; active: boolean; bars?: number }) {
  return (
    <div className="flex h-10 items-center justify-center gap-[3px]" aria-hidden>
      {Array.from({ length: bars }, (_, i) => {
        const mid = Math.abs(i - (bars - 1) / 2) / ((bars - 1) / 2);
        const h = active ? Math.max(0.12, level * (1 - mid * 0.6) * (0.75 + ((i * 7) % 5) / 10)) : 0.12;
        return <span key={i} className={cx('w-1.5 rounded-full transition-[height] duration-75', active ? 'bg-berry-500' : 'bg-cream-300')} style={{ height: `${Math.min(1, h) * 100}%` }} />;
      })}
    </div>
  );
}

/** The three-step reminder shown while answering by voice. */
export function StepsHint({ className }: { className?: string }) {
  const steps = ['Say the word', 'Spell it letter by letter', 'Say the word again'];
  return (
    <ol className={cx('flex flex-wrap items-center justify-center gap-1.5 text-xs font-semibold text-ink-600', className)}>
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className="rounded-full bg-cream-100 px-2.5 py-1 ring-1 ring-cream-200">
            {i + 1}. {s}
          </span>
          {i < steps.length - 1 && <span className="text-ink-300">→</span>}
        </li>
      ))}
    </ol>
  );
}

export const fmtSecs = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Study mode: record → stop → listen back / record again → submit. */
export function SpeakPanel({ rec, maxSeconds, disabled, submitting, onSubmit }: { rec: Rec; maxSeconds: number; disabled?: boolean; submitting?: boolean; onSubmit: () => void }) {
  const live = rec.state === 'recording' || rec.state === 'starting' || rec.state === 'stopping';
  return (
    <div className="space-y-4">
      <StepsHint />
      <div className={cx('rounded-2xl p-4 ring-1 ring-inset transition-colors', live ? 'bg-berry-50/60 ring-berry-100' : 'bg-cream-50 ring-cream-200')}>
        <LevelMeter level={rec.level} active={rec.state === 'recording'} />
        <p className="mt-2 text-center text-sm font-semibold tabular-nums" aria-live="polite">
          {rec.state === 'recording' ? (
            <span className="text-berry-600">
              ● Recording {fmtSecs(rec.elapsed)} / {fmtSecs(maxSeconds)}
            </span>
          ) : rec.state === 'starting' ? (
            <span className="text-ink-500">Starting the microphone…</span>
          ) : rec.state === 'recorded' && rec.recording ? (
            <span className="text-ink-600">Recorded {rec.recording.seconds.toFixed(1)} s. Listen back or submit.</span>
          ) : (
            <span className="text-ink-500">Press Record, then answer out loud.</span>
          )}
        </p>
      </div>
      {rec.error && <Alert tone="berry">{rec.error}</Alert>}
      {rec.state === 'recorded' ? (
        <div className="grid gap-2 sm:grid-cols-3">
          <Button variant="secondary" size="lg" onClick={rec.play} disabled={submitting}>
            <Ear className="size-5" /> Play back
          </Button>
          <Button variant="secondary" size="lg" onClick={() => void rec.start()} disabled={submitting}>
            <RotateCcw className="size-5" /> Record again
          </Button>
          <Button size="lg" onClick={onSubmit} loading={submitting}>
            {!submitting && <Send className="size-5" />} Submit
          </Button>
        </div>
      ) : live ? (
        <Button size="xl" variant="danger" className="w-full" onClick={() => void rec.stop()} disabled={rec.state !== 'recording'}>
          <Square className="size-5 fill-current" /> Stop
        </Button>
      ) : (
        <Button size="xl" variant="dark" className="w-full" onClick={() => void rec.start()} disabled={disabled}>
          <Mic className="size-6" /> Record my answer
        </Button>
      )}
    </div>
  );
}

export const TypeBox = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (v: string) => void; onSubmit: () => void; disabled?: boolean; submitting?: boolean; submitLabel?: string }
>(function TypeBox({ value, onChange, onSubmit, disabled, submitting, submitLabel = 'Submit' }, ref) {
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled && !submitting) onSubmit();
      }}
    >
      <label className="sr-only" htmlFor="typed-answer">
        Your spelling
      </label>
      <input
        ref={ref}
        id="typed-answer"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^A-Za-z' -]/g, ''))}
        disabled={disabled}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        inputMode="text"
        enterKeyHint="send"
        maxLength={40}
        placeholder="Type the spelling…"
        className="h-14 min-w-0 flex-1 rounded-2xl bg-white px-4 font-display text-2xl font-bold tracking-wider ring-1 ring-cream-300 outline-none placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-300 focus:ring-2 focus:ring-honey-500 disabled:bg-cream-100"
      />
      <Button type="submit" size="xl" className="h-14" disabled={disabled} loading={submitting}>
        {!submitting && <Send className="size-5" />} {submitLabel}
      </Button>
    </form>
  );
});

export function TypingNote({ onUseVoice }: { onUseVoice?: () => void }) {
  return (
    <Alert tone="sky" icon={<Keyboard className="size-5" />}>
      <span>
        <strong>You are typing your answers.</strong> Typing checks the spelling only. In a real spelling bee you spell out loud, so the speaking steps are not scored.
        {onUseVoice && (
          <>
            {' '}
            <button type="button" className="font-semibold underline underline-offset-2" onClick={onUseVoice}>
              Answer by voice instead
            </button>
          </>
        )}
      </span>
    </Alert>
  );
}
