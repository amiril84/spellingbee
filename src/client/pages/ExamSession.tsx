import { Mic, Send, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ActiveWord, AnswerResponse, Method, SessionState } from '../../shared/api';
import { fmtSecs, LevelMeter, StepsHint, TypeBox, TypingNote } from '../components/Answer';
import { QuitDialog, SessionBar } from '../components/SessionBar';
import { Alert, Button, Card, cx, Spinner } from '../components/ui';
import { api, ApiError, apiRetry } from '../lib/api';
import { playClip, prefetch, sleep, stopAudio } from '../lib/audio';
import { keepAudio } from '../lib/keptAudio';
import { isSilent } from '../lib/recorder';
import { useRecorder } from '../lib/useRecorder';

type Phase = 'reading' | 'gap' | 'answer' | 'saving' | 'error';

export function ExamSession({
  initial,
  method,
  setMethod,
  onFinish,
  onWithdraw,
}: {
  initial: SessionState;
  method: Method;
  setMethod: (m: Method) => void;
  onFinish: (endEarly: boolean) => Promise<void>;
  onWithdraw: () => Promise<void>;
}) {
  const s = initial.session;
  const t = initial.timing;
  const [word, setWord] = useState<ActiveWord>(initial.word!);
  const [phase, setPhase] = useState<Phase>('reading');
  const [readNo, setReadNo] = useState(1);
  const [gapLeft, setGapLeft] = useState(t.examGapSeconds);
  const [timeLeft, setTimeLeft] = useState(t.examAnswerSeconds);
  const [typed, setTyped] = useState('');
  const [audioWarn, setAudioWarn] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [quit, setQuit] = useState(false);
  const [, setEnding] = useState(false);
  const [leaving, setLeaving] = useState<'end' | 'withdraw' | null>(null);
  const rec = useRecorder(t.examAnswerSeconds + 5);
  const typeRef = useRef<HTMLInputElement>(null);
  const typedRef = useRef('');
  typedRef.current = typed;
  const methodRef = useRef(method);
  methodRef.current = method;
  const answerStart = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const busy = useRef(false);
  const lastPayload = useRef<{ idx: number; body: FormData | Record<string, unknown> } | null>(null);
  const alive = useRef(true);

  useEffect(
    () => () => {
      alive.current = false;
      stopAudio();
      if (timer.current) window.clearInterval(timer.current);
    },
    [],
  );

  // Read the word, pause, read again, then open the answer window.
  useEffect(() => {
    let off = false;
    busy.current = false;
    (async () => {
      await prefetch(word.audio);
      for (let i = 1; i <= t.examReadCount; i++) {
        if (off) return;
        setReadNo(i);
        setPhase('reading');
        void api(`/sessions/${s.id}/words/${word.idx}/listen`, { body: { kind: 'word' } }).catch(() => undefined);
        try {
          await playClip(word.audio);
        } catch {
          setAudioWarn(true);
          await sleep(1500);
        }
        if (off) return;
        if (i < t.examReadCount) {
          setPhase('gap');
          for (let g = t.examGapSeconds; g > 0; g--) {
            setGapLeft(g);
            await sleep(1000);
            if (off) return;
          }
        }
      }
      if (!off) openAnswer();
    })();
    return () => {
      off = true;
      stopAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word.idx]);

  const openAnswer = () => {
    setPhase('answer');
    answerStart.current = performance.now();
    const deadline = answerStart.current + t.examAnswerSeconds * 1000;
    setTimeLeft(t.examAnswerSeconds);
    if (methodRef.current === 'speak') {
      void rec.start().then((ok) => {
        if (!ok && alive.current) {
          setMethod('type');
          setErr('The microphone could not start, so this exam continues with typing.');
          setTimeout(() => typeRef.current?.focus(), 50);
        }
      });
    } else {
      setTimeout(() => typeRef.current?.focus(), 50);
    }
    if (timer.current) window.clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      const left = Math.max(0, (deadline - performance.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) void submit();
    }, 200);
  };

  const send = async (idx: number, body: FormData | Record<string, unknown>) => {
    lastPayload.current = { idx, body };
    setPhase('saving');
    setErr(null);
    try {
      const res = await apiRetry<AnswerResponse>(`/sessions/${s.id}/words/${idx}/answer`, { body: body as FormData });
      lastPayload.current = null;
      if (!alive.current) return;
      if (res.finished || !res.next) {
        setEnding(true);
        await onFinish(false);
        return;
      }
      void prefetch(res.next.audio);
      rec.cancel();
      setTyped('');
      setAudioWarn(false);
      setWord(res.next);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'wrong_word') {
        // the answer was saved but the response was lost: pick up from the server
        const st = await api<SessionState>(`/sessions/${s.id}`).catch(() => null);
        if (st && st.session.status === 'active' && st.word) {
          lastPayload.current = null;
          rec.cancel();
          setTyped('');
          setWord(st.word);
          return;
        }
        if (st) {
          await onFinish(false);
          return;
        }
      }
      if (e instanceof ApiError && e.code === 'daily_limit' && body instanceof FormData) {
        // keep the exam going: this answer is recorded as not answered, typing for the rest
        setMethod('type');
        setErr(e.message);
        await send(idx, { answerMs: Number(body.get('answerMs')) || 0 });
        return;
      }
      setErr(e instanceof ApiError ? e.message : 'Your answer could not be saved.');
      setPhase('error');
    }
  };

  const submit = async () => {
    if (busy.current) return;
    busy.current = true;
    if (timer.current) window.clearInterval(timer.current);
    const answerMs = Math.round(performance.now() - answerStart.current);
    if (methodRef.current === 'speak') {
      setPhase('saving');
      const r = await rec.stop();
      if (r && !isSilent(r)) {
        keepAudio(s.id, word.idx, r.blob);
        const fd = new FormData();
        fd.append('audio', r.blob, 'answer.wav');
        fd.append('answerMs', String(answerMs));
        await send(word.idx, fd);
      } else {
        await send(word.idx, { answerMs });
      }
    } else {
      const v = typedRef.current.trim();
      await send(word.idx, v ? { typed: v, answerMs } : { answerMs });
    }
  };

  const retrySave = () => {
    if (lastPayload.current) void send(lastPayload.current.idx, lastPayload.current.body);
  };

  const withdraw = async () => {
    setLeaving('withdraw');
    busy.current = true; // no auto-submit while leaving
    if (timer.current) window.clearInterval(timer.current);
    stopAudio();
    rec.cancel();
    try {
      await onWithdraw();
    } catch {
      setLeaving(null);
    }
  };

  const end = async () => {
    setLeaving('end');
    setEnding(true);
    if (timer.current) window.clearInterval(timer.current);
    stopAudio();
    rec.cancel();
    await onFinish(true);
  };

  const R = 54;
  const C = 2 * Math.PI * R;
  const frac = phase === 'answer' ? timeLeft / t.examAnswerSeconds : phase === 'saving' ? 0 : 1;
  const urgent = phase === 'answer' && timeLeft <= 10;

  return (
    <>
      <SessionBar mode="exam" index={word.idx} total={s.total} onQuit={() => setQuit(true)} />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <Card className="p-5 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink-500">
              Word {word.idx + 1} of {s.total}
            </p>
            {word.pos && <span className="text-sm text-ink-400 italic">{word.pos}</span>}
          </div>

          <div className="mt-5 flex flex-col items-center text-center">
            <div className="relative size-40" role="timer" aria-live="off">
              <svg viewBox="0 0 120 120" className="size-full -rotate-90">
                <circle cx="60" cy="60" r={R} fill="none" strokeWidth="8" className="stroke-cream-200" />
                <circle
                  cx="60"
                  cy="60"
                  r={R}
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  className={cx('transition-[stroke-dashoffset] duration-200 ease-linear', urgent ? 'stroke-berry-500' : phase === 'answer' ? 'stroke-honey-500' : 'stroke-sky-500')}
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - frac)}
                />
              </svg>
              <div className="absolute inset-0 grid place-items-center">
                {phase === 'reading' && (
                  <div className="flex flex-col items-center text-sky-700">
                    <span className="relative grid size-14 place-items-center rounded-full bg-sky-50">
                      <span className="absolute inset-0 animate-pulse-ring rounded-full" />
                      <Volume2 className="size-7" />
                    </span>
                  </div>
                )}
                {phase === 'gap' && <span className="font-display text-5xl font-bold text-sky-700 tabular-nums">{gapLeft}</span>}
                {phase === 'answer' && <span className={cx('font-display text-5xl font-bold tabular-nums', urgent ? 'text-berry-600' : 'text-ink-900')}>{Math.ceil(timeLeft)}</span>}
                {(phase === 'saving' || phase === 'error') && <Spinner className="size-9 text-ink-400" />}
              </div>
            </div>
            <p className="mt-3 font-display text-xl font-bold" aria-live="polite">
              {phase === 'reading' && `Reading ${readNo} of ${t.examReadCount}`}
              {phase === 'gap' && 'Pause'}
              {phase === 'answer' && (method === 'speak' ? 'Answer now' : 'Type your answer')}
              {phase === 'saving' && 'Saving your answer…'}
              {phase === 'error' && 'Not saved yet'}
            </p>
            <p className="mt-1 max-w-md text-sm text-ink-500">
              {phase === 'answer'
                ? `You have ${t.examAnswerSeconds} seconds. Your answer is submitted automatically when time runs out.`
                : `Each word is read ${t.examReadCount} times with a ${t.examGapSeconds}-second pause. There is no Listen button in Exam mode.`}
            </p>
            {audioWarn && <p className="mt-2 text-sm font-semibold text-berry-600">The audio did not play. Check your volume. You can still answer.</p>}
          </div>

          <div className="my-6 h-px bg-cream-200" />

          {method === 'speak' ? (
            <div className="space-y-4">
              <StepsHint />
              <div className={cx('rounded-2xl p-4 ring-1 ring-inset', rec.state === 'recording' ? 'bg-berry-50/60 ring-berry-100' : 'bg-cream-50 ring-cream-200')}>
                <LevelMeter level={rec.level} active={rec.state === 'recording'} />
                <p className="mt-2 text-center text-sm font-semibold">
                  {rec.state === 'recording' ? (
                    <span className="text-berry-600">● Recording {fmtSecs(rec.elapsed)}</span>
                  ) : phase === 'answer' ? (
                    <span className="text-ink-500">Starting the microphone…</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-ink-500">
                      <Mic className="size-4" /> Recording starts after the reading.
                    </span>
                  )}
                </p>
              </div>
              <Button size="xl" className="w-full" onClick={() => void submit()} disabled={phase !== 'answer' || rec.state !== 'recording'}>
                <Send className="size-5" /> Submit answer
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <TypeBox ref={typeRef} value={typed} onChange={setTyped} onSubmit={() => void submit()} disabled={phase !== 'answer'} />
              <TypingNote />
            </div>
          )}

          {err && (
            <Alert tone="berry" className="mt-4">
              <span>
                {err}
                {phase === 'error' && (
                  <>
                    {' '}
                    <button className="font-semibold underline" onClick={retrySave}>
                      Try again
                    </button>
                  </>
                )}
              </span>
            </Alert>
          )}
        </Card>
      </div>

      <QuitDialog
        open={quit}
        onClose={() => setQuit(false)}
        mode="exam"
        answered={word.idx}
        total={s.total}
        busy={leaving}
        onEnd={() => void end()}
        onWithdraw={() => void withdraw()}
      />
    </>
  );
}
