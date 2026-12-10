import { CircleCheck, Ear, Keyboard, Mic, MicOff, Pause, Play, Send, Timer, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Method, Mode, Timing } from '../../shared/api';
import { playClip, stopAudio, unlockAudio } from '../lib/audio';
import { initAudioContext, micErrorMessage, Recorder } from '../lib/recorder';
import { Alert, Button, Card, cx } from './ui';

const EXAMINER_CLIP = '/audio/tutorial/examiner-necessary.mp3';
const SPELLER_CLIP = '/audio/tutorial/speller-necessary.mp3';
// where each part of the speller's answer starts, as a share of the clip
const SPELLER_MARKS = { spell: 0.2, again: 0.86 }; // measured: letters start 1.36 s, repeat 5.52 s of 6.4 s

type Step = 'idle' | 'examiner' | 'say' | 'spell' | 'again' | 'submit';

export function HowToAnswer({
  mode,
  method,
  timing,
  onDone,
  dontShowAgain,
  setDontShowAgain,
}: {
  mode: Mode;
  method: Method;
  timing: Timing;
  onDone: () => void;
  dontShowAgain: boolean;
  setDontShowAgain: (v: boolean) => void;
}) {
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<Step>('idle');
  const [playing, setPlaying] = useState(false);
  const cancelled = useRef(false);

  useEffect(
    () => () => {
      cancelled.current = true;
      stopAudio();
    },
    [],
  );

  const playDemo = async () => {
    await unlockAudio();
    cancelled.current = false;
    setPlaying(true);
    try {
      setStep('examiner');
      await playClip(EXAMINER_CLIP);
      if (cancelled.current) return;
      setStep('say');
      const audio = document.createElement('audio');
      audio.src = SPELLER_CLIP;
      await new Promise<void>((resolve) => {
        audio.ontimeupdate = () => {
          const f = audio.duration ? audio.currentTime / audio.duration : 0;
          setStep(f >= SPELLER_MARKS.again ? 'again' : f >= SPELLER_MARKS.spell ? 'spell' : 'say');
        };
        audio.onended = () => resolve();
        audio.onerror = () => {
          // no recorded answer available: read it with the browser voice
          const u = new SpeechSynthesisUtterance('Necessary. N, E, C, E, S, S, A, R, Y. Necessary.');
          u.lang = 'en-GB';
          u.rate = 0.85;
          setStep('spell');
          u.onend = () => resolve();
          speechSynthesis.speak(u);
        };
        audio.play().catch(() => audio.onerror?.(new Event('error')));
      });
      if (!cancelled.current) setStep('submit');
    } catch {
      setStep('idle');
    } finally {
      setPlaying(false);
    }
  };

  const stop = () => {
    cancelled.current = true;
    stopAudio();
    speechSynthesis.cancel?.();
    setPlaying(false);
    setStep('idle');
  };

  const steps: { key: Step; icon: React.ReactNode; title: string; text: string }[] =
    method === 'speak'
      ? [
          { key: 'say', icon: <Mic className="size-5" />, title: 'Say the word', text: '“Necessary.”' },
          { key: 'spell', icon: <span className="font-mono text-sm font-bold">A-Z</span>, title: 'Spell it letter by letter', text: '“N - E - C - E - S - S - A - R - Y.”' },
          { key: 'again', icon: <Mic className="size-5" />, title: 'Say the word again', text: '“Necessary.”' },
          { key: 'submit', icon: <Send className="size-5" />, title: mode === 'exam' ? 'Press Submit (or wait for the timer)' : 'Stop, then press Submit', text: 'Your answer is sent for checking.' },
        ]
      : [
          { key: 'say', icon: <Keyboard className="size-5" />, title: 'Type the word', text: 'Type the spelling you heard, e.g. “necessary”.' },
          { key: 'submit', icon: <Send className="size-5" />, title: 'Press Submit', text: 'Or press Enter.' },
        ];

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <p className="text-sm font-semibold text-honey-700">Before you start</p>
      <h1 className="mt-1 font-display text-3xl font-bold">How to answer</h1>
      <p className="mt-2 text-ink-600">
        {method === 'speak'
          ? 'Answer out loud, like in a real spelling bee. Would you like to see an example first?'
          : 'You chose to type your answers. Here is how it works.'}
      </p>

      {!show && method === 'speak' ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Button size="xl" variant="dark" onClick={() => setShow(true)}>
            <Play className="size-5" /> Show me how
          </Button>
          <Button size="xl" onClick={onDone}>
            Skip, start now
          </Button>
        </div>
      ) : (
        <>
          <Card className="mt-6 p-5 sm:p-6">
            {method === 'speak' && (
              <div className={cx('mb-4 flex items-center gap-3 rounded-2xl p-3 transition-colors', step === 'examiner' ? 'bg-sky-50 ring-2 ring-sky-500' : 'bg-cream-100')}>
                <div className="grid size-10 shrink-0 place-items-center rounded-full bg-sky-500 text-white">
                  <Volume2 className="size-5" />
                </div>
                <div className="text-sm">
                  <p className="font-semibold">Examiner</p>
                  <p className="text-ink-600">“Necessary. … (example sentence) … Necessary.”</p>
                </div>
              </div>
            )}
            <ol className="space-y-2">
              {steps.map((s, i) => (
                <li key={s.key} className={cx('flex items-center gap-3 rounded-2xl p-3 transition-all', step === s.key ? 'bg-honey-50 ring-2 ring-honey-500' : 'bg-white ring-1 ring-cream-200')}>
                  <div className={cx('grid size-10 shrink-0 place-items-center rounded-full', step === s.key ? 'bg-honey-500 text-ink-900' : 'bg-cream-200 text-ink-600')}>{s.icon}</div>
                  <div className="text-sm">
                    <p className="font-semibold">
                      {i + 1}. {s.title}
                    </p>
                    <p className="text-ink-600">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            {method === 'speak' && (
              <Button className="mt-4 w-full" variant={playing ? 'secondary' : 'dark'} onClick={playing ? stop : playDemo}>
                {playing ? <><Pause className="size-4" /> Stop example</> : <><Play className="size-4" /> {step === 'submit' ? 'Play example again' : 'Play the example'}</>}
              </Button>
            )}
          </Card>

          <Card className="mt-4 p-5 text-sm sm:p-6">
            <p className="font-semibold">Tips</p>
            <ul className="mt-2 space-y-1.5 text-ink-600">
              {method === 'speak' && <li>• Speak clearly and leave a small pause between letters.</li>}
              {method === 'speak' && <li>• You may say “double S” for two S's.</li>}
              {method === 'speak' && <li>• Once you say a letter you can't change it — changing letters counts as wrong, like in a real spelling bee.</li>}
              {mode === 'study' && method === 'speak' && <li>• In Study mode you can record again before you press Submit.</li>}
              {mode === 'study' ? (
                <li>
                  • You can press <strong>Listen</strong> up to {timing.studyMaxListens} times per word, and <strong>Definition</strong> as often as you like.
                </li>
              ) : (
                <li>
                  • Each word is read {timing.examReadCount} times with a {timing.examGapSeconds}-second pause. Then you have {timing.examAnswerSeconds} seconds; when time runs
                  out your answer is submitted automatically.
                </li>
              )}
            </ul>
          </Card>

          <label className="mt-5 flex items-center gap-2.5 text-sm text-ink-600">
            <input type="checkbox" className="size-5 accent-ink-900" checked={dontShowAgain} onChange={(e) => setDontShowAgain(e.target.checked)} />
            Don't show this again (you can find it in Help)
          </label>
          <Button size="xl" className="mt-5 w-full" onClick={onDone}>
            I'm ready
          </Button>
        </>
      )}
    </div>
  );
}

export function MicCheck({ onOk, onUseTyping }: { onOk: () => void; onUseTyping: () => void }) {
  const [state, setState] = useState<'idle' | 'listening' | 'recorded' | 'error'>('idle');
  const [level, setLevel] = useState(0);
  const [maxLevel, setMaxLevel] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const rec = useRef<Recorder | null>(null);
  const url = useRef<string | null>(null);

  useEffect(
    () => () => {
      rec.current?.cancel();
      if (url.current) URL.revokeObjectURL(url.current);
    },
    [],
  );

  const test = async () => {
    setErr(null);
    try {
      await unlockAudio();
      await initAudioContext();
      const r = new Recorder();
      r.onLevel = (l) => {
        setLevel(l);
        setMaxLevel((m) => Math.max(m, l));
      };
      rec.current = r;
      await r.start();
      setState('listening');
      setTimeout(async () => {
        const out = await r.stop();
        setLevel(0);
        if (url.current) URL.revokeObjectURL(url.current);
        url.current = URL.createObjectURL(out.blob);
        setState('recorded');
      }, 3500);
    } catch (e) {
      setErr(micErrorMessage(e));
      setState('error');
    }
  };

  const bars = 14;
  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-14">
      <Card className="p-6 text-center sm:p-8">
        <div className={cx('mx-auto grid size-20 place-items-center rounded-full', state === 'error' ? 'bg-berry-50 text-berry-600' : 'bg-honey-500 text-ink-900')}>
          {state === 'error' ? <MicOff className="size-9" /> : <Mic className="size-9" />}
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold">Microphone check</h1>
        <p className="mt-1 text-ink-600">Let's make sure we can hear you. Press the button and say “Hello, I am ready to spell.”</p>

        <div className="mx-auto mt-6 flex h-14 max-w-xs items-end justify-center gap-1" aria-hidden>
          {Array.from({ length: bars }, (_, i) => {
            const on = level * bars > i;
            return <span key={i} className={cx('w-3 rounded-full transition-all duration-75', on ? 'bg-leaf-500' : 'bg-cream-200')} style={{ height: `${18 + (i % 5) * 8 + (on ? 12 : 0)}px` }} />;
          })}
        </div>

        {state === 'listening' && <p className="mt-3 text-sm font-semibold text-berry-600" aria-live="polite">● Recording for 3 seconds…</p>}
        {state === 'recorded' && (
          <div className="mt-4 space-y-3" aria-live="polite">
            {maxLevel < 0.05 ? (
              <Alert tone="berry">We could barely hear you. Check that the right microphone is selected and not muted, then try again.</Alert>
            ) : (
              <Alert tone="leaf" icon={<CircleCheck className="size-5" />}>We can hear you. Play it back to check it sounds clear.</Alert>
            )}
            <Button variant="secondary" onClick={() => url.current && new Audio(url.current).play()}>
              <Ear className="size-4" /> Play my recording
            </Button>
          </div>
        )}
        {err && <Alert tone="berry" className="mt-4 text-left">{err}</Alert>}

        <div className="mt-6 grid gap-2">
          {state === 'recorded' && maxLevel >= 0.05 ? (
            <Button size="lg" onClick={onOk}>
              Sounds good, continue
            </Button>
          ) : null}
          <Button size="lg" variant={state === 'recorded' && maxLevel >= 0.05 ? 'secondary' : 'primary'} onClick={test} disabled={state === 'listening'}>
            <Mic className="size-5" /> {state === 'idle' ? 'Test my microphone' : 'Test again'}
          </Button>
          <Button variant="ghost" onClick={onUseTyping}>
            <Keyboard className="size-4" /> Use typing instead
          </Button>
        </div>
        <p className="mt-4 text-xs text-ink-400">This test recording stays on your device.</p>
      </Card>
    </div>
  );
}

export function ExamRules({ timing, method, onStart, resuming }: { timing: Timing; method: Method; onStart: () => void; resuming?: boolean }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-14">
      <Card className="p-6 sm:p-8">
        <div className="grid size-14 place-items-center rounded-2xl bg-berry-500 text-white">
          <Timer className="size-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold">{resuming ? 'Resume your exam' : 'Exam rules'}</h1>
        {resuming && <Alert tone="honey" className="mt-3">The word that was interrupted counts as “No answer”. The exam continues with the next word.</Alert>}
        <ul className="mt-4 space-y-3 text-ink-700">
          <li className="flex gap-3">
            <Volume2 className="mt-0.5 size-5 shrink-0 text-ink-400" />
            Each word is read <strong>{timing.examReadCount} times</strong>, with a {timing.examGapSeconds}-second pause. There is no Listen button.
          </li>
          <li className="flex gap-3">
            <Timer className="mt-0.5 size-5 shrink-0 text-ink-400" />
            After the last reading you have <strong>{timing.examAnswerSeconds} seconds</strong> to answer.
          </li>
          <li className="flex gap-3">
            {method === 'speak' ? <Mic className="mt-0.5 size-5 shrink-0 text-ink-400" /> : <Keyboard className="mt-0.5 size-5 shrink-0 text-ink-400" />}
            {method === 'speak' ? 'Recording starts automatically after the reading. Press Submit when you finish.' : 'Type your answer and press Submit or Enter.'}
          </li>
          <li className="flex gap-3">
            <Send className="mt-0.5 size-5 shrink-0 text-ink-400" />
            When time runs out, your answer is <strong>submitted automatically</strong>.
          </li>
          <li className="flex gap-3">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-ink-400" />
            Your score and the correct spellings are shown at the end.
          </li>
        </ul>
        <p className="mt-5 text-sm text-ink-500">Find a quiet place and turn your volume up.</p>
        <Button size="xl" className="mt-6 w-full" onClick={onStart}>
          {resuming ? 'Continue exam' : 'Start exam'}
        </Button>
      </Card>
    </div>
  );
}
