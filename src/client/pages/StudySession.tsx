import { ArrowRight, BookOpen, Keyboard, RotateCcw, SkipForward, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ActiveWord, AnswerResponse, AttemptResult, Method, SessionState } from '../../shared/api';
import { Checking, SpeakPanel, TypeBox, TypingNote } from '../components/Answer';
import { ResultCard } from '../components/ResultCard';
import { QuitDialog, SessionBar } from '../components/SessionBar';
import { Alert, Button, Card, cx } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { playClip, prefetch, stopAudio } from '../lib/audio';
import { isSilent } from '../lib/recorder';
import { useRecorder } from '../lib/useRecorder';

export function StudySession({
  initial,
  method,
  setMethod,
  canUseVoice,
  onFinish,
  onWithdraw,
}: {
  initial: SessionState;
  method: Method;
  setMethod: (m: Method) => void;
  canUseVoice: boolean;
  onFinish: (endEarly: boolean) => Promise<void>;
  onWithdraw: () => Promise<void>;
}) {
  const s = initial.session;
  const t = initial.timing;
  const [word, setWord] = useState<ActiveWord>(initial.word!);
  const [listens, setListens] = useState(initial.word!.listensUsed);
  const [playing, setPlaying] = useState<'word' | 'definition' | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [after, setAfter] = useState<Pick<AnswerResponse, 'next' | 'finished'> | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [score, setScore] = useState({ correct: s.correct, answered: s.answered });
  const [quit, setQuit] = useState(false);
  const [ending, setEnding] = useState(false);
  const [leaving, setLeaving] = useState<'end' | 'withdraw' | null>(null);
  const shownAt = useRef(performance.now());
  const typeRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const rec = useRecorder(t.maxRecordingSeconds);

  useEffect(() => {
    void prefetch(word.audio);
    void prefetch(word.audioDefinition);
    shownAt.current = performance.now();
  }, [word.audio, word.audioDefinition]);

  useEffect(() => () => stopAudio(), []);

  useEffect(() => {
    if (result && !canRetry) nextRef.current?.focus();
  }, [result, canRetry]);

  const left = Math.max(0, t.studyMaxListens - listens);
  const listenLabel = left === 0 ? 'No listens left' : listens === 0 ? `Listen (${left} left)` : `Listen again (${left} left)`;
  const answered = !!result && !canRetry;

  const play = async (kind: 'word' | 'definition') => {
    if (playing) return;
    if (kind === 'word' && left === 0) return;
    setErr(null);
    setPlaying(kind);
    try {
      const r = await api<{ listensUsed: number }>(`/sessions/${s.id}/words/${word.idx}/listen`, { body: { kind } });
      if (kind === 'word') setListens(r.listensUsed);
      await playClip(kind === 'word' ? word.audio : word.audioDefinition);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'The audio could not be played. Check your volume and connection.');
    } finally {
      setPlaying(null);
      if (kind === 'word' && method === 'type') typeRef.current?.focus();
    }
  };

  const handle = (res: AnswerResponse) => {
    stopAudio();
    setResult(res.result);
    setCanRetry(res.canRetry);
    if (!res.canRetry) {
      setAfter({ next: res.next, finished: res.finished });
      if (res.next) void prefetch(res.next.audio);
      const v = res.result?.verdict;
      setScore((p) => ({ correct: p.correct + (v === 'correct' ? 1 : 0), answered: p.answered + 1 }));
    }
  };

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.code === 'daily_limit') {
      setMethod('type');
      setErr(e.message);
    } else if (e instanceof ApiError && e.code === 'wrong_word') {
      setErr('This session changed in another tab. Please reload the page.');
    } else {
      setErr(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    }
  };

  const answerMs = () => Math.round(performance.now() - shownAt.current);

  const submitVoice = async () => {
    const r = rec.recording;
    if (!r) return;
    if (isSilent(r)) {
      setErr("We couldn't hear anything in that recording. Check your microphone and record again.");
      return;
    }
    setErr(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('audio', r.blob, 'answer.wav');
      fd.append('answerMs', String(answerMs()));
      handle(await api<AnswerResponse>(`/sessions/${s.id}/words/${word.idx}/answer`, { body: fd }));
    } catch (e) {
      fail(e);
    } finally {
      setSubmitting(false);
    }
  };

  const submitTyped = async () => {
    if (!typed.trim()) {
      setErr('Type your spelling first.');
      return;
    }
    setErr(null);
    setSubmitting(true);
    try {
      handle(await api<AnswerResponse>(`/sessions/${s.id}/words/${word.idx}/answer`, { body: { typed: typed.trim(), answerMs: answerMs() } }));
    } catch (e) {
      fail(e);
    } finally {
      setSubmitting(false);
    }
  };

  const skip = async () => {
    setSubmitting(true);
    try {
      const res = await api<AnswerResponse>(`/sessions/${s.id}/words/${word.idx}/answer`, { body: { skip: true, answerMs: answerMs() } });
      handle({ ...res, canRetry: false });
    } catch (e) {
      fail(e);
    } finally {
      setSubmitting(false);
    }
  };

  const tryAgain = () => {
    setResult(null);
    setCanRetry(false);
    setErr(null);
    rec.cancel();
  };

  const next = async () => {
    if (!after) return;
    stopAudio();
    if (after.finished || !after.next) {
      setEnding(true);
      await onFinish(false);
      return;
    }
    rec.cancel();
    setWord(after.next);
    setListens(after.next.listensUsed);
    setResult(null);
    setCanRetry(false);
    setAfter(null);
    setTyped('');
    setErr(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const withdraw = async () => {
    setLeaving('withdraw');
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
    stopAudio();
    rec.cancel();
    await onFinish(true);
  };

  return (
    <>
      <SessionBar
        mode="study"
        index={word.idx}
        total={s.total}
        onQuit={() => setQuit(true)}
        right={
          <span className="hidden shrink-0 rounded-full bg-leaf-50 px-2.5 py-1 text-xs font-bold text-leaf-700 ring-1 ring-leaf-100 sm:inline">
            {score.correct} correct
          </span>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <Card className="p-5 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink-500">
              Word {word.idx + 1} of {s.total}
            </p>
            {word.pos && <span className="text-sm text-ink-400 italic">{word.pos}</span>}
          </div>

          {/* Listen */}
          <div className="mt-5 flex flex-col items-center text-center">
            <button
              onClick={() => void play('word')}
              disabled={left === 0 || !!playing || answered}
              className={cx(
                'relative grid size-28 place-items-center rounded-full transition-all sm:size-32',
                left === 0 || answered ? 'bg-cream-200 text-ink-300' : 'bg-honey-500 text-ink-900 shadow-pop hover:scale-[1.03] active:scale-95',
              )}
              aria-label={listenLabel}
            >
              {playing === 'word' && <span className="absolute inset-0 animate-pulse-ring rounded-full" />}
              <Volume2 className="size-12" />
            </button>
            <p className="mt-3 font-display text-lg font-bold">{playing === 'word' ? 'Listening…' : listenLabel}</p>
            <div className="mt-1.5 flex gap-1.5" aria-hidden>
              {Array.from({ length: t.studyMaxListens }, (_, i) => (
                <span key={i} className={cx('size-2.5 rounded-full', i < listens ? 'bg-cream-300' : 'bg-honey-500')} />
              ))}
            </div>
            <p className="mt-2 max-w-sm text-sm text-ink-500">
              You can listen to each word up to {t.studyMaxListens} times. After that the Listen button is turned off.
            </p>
            {word.audioDefinition && (
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => void play('definition')} disabled={!!playing}>
                <BookOpen className="size-4" /> {playing === 'definition' ? 'Playing definition…' : 'Hear the definition and a sentence'}
              </Button>
            )}
          </div>

          <div className="my-6 h-px bg-cream-200" />

          {/* Answer */}
          {submitting && !canRetry ? (
            <Checking method={method} />
          ) : !result || canRetry ? (
            <div className="space-y-4">
              {canRetry && result && (
                <Alert tone="honey" title="We couldn't hear that clearly">
                  {result.reason ?? 'Please try again, a little slower and closer to the microphone.'}
                </Alert>
              )}
              {!canRetry &&
                (method === 'speak' ? (
                  <SpeakPanel rec={rec} maxSeconds={t.maxRecordingSeconds} submitting={submitting} disabled={listens === 0} onSubmit={() => void submitVoice()} />
                ) : (
                  <div className="space-y-3">
                    <TypeBox ref={typeRef} value={typed} onChange={setTyped} onSubmit={() => void submitTyped()} disabled={listens === 0} submitting={submitting} />
                    <TypingNote onUseVoice={canUseVoice && s.method === 'speak' ? () => setMethod('speak') : undefined} />
                  </div>
                ))}
              {canRetry && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button size="lg" onClick={tryAgain}>
                    <RotateCcw className="size-5" /> Try again
                  </Button>
                  <Button size="lg" variant="secondary" onClick={() => void skip()} loading={submitting}>
                    <SkipForward className="size-5" /> Skip this word
                  </Button>
                </div>
              )}
              {listens === 0 && !canRetry && <p className="text-center text-sm text-ink-400">Listen to the word first.</p>}
              {method === 'speak' && !canRetry && (
                <div className="text-center">
                  <button type="button" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 underline-offset-2 hover:text-ink-900 hover:underline" onClick={() => setMethod('type')}>
                    <Keyboard className="size-4" /> Type instead
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <ResultCard r={result} />
              <Button ref={nextRef} size="xl" className="w-full" onClick={() => void next()} loading={ending}>
                {after?.finished ? 'See my results' : 'Next word'} {!ending && <ArrowRight className="size-5" />}
              </Button>
            </div>
          )}

          {err && (
            <Alert tone="berry" className="mt-4">
              {err}
            </Alert>
          )}
        </Card>
      </div>

      <QuitDialog
        open={quit}
        onClose={() => setQuit(false)}
        mode="study"
        answered={score.answered}
        total={s.total}
        busy={leaving}
        onEnd={() => void end()}
        onWithdraw={() => void withdraw()}
      />
    </>
  );
}
