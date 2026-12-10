import { ArrowLeft, BookOpen, Keyboard, Mic, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { AnswerResponse, Method, SessionState } from '../../shared/api';
import { ExamRules, HowToAnswer, MicCheck } from '../components/Intro';
import { Alert, Button, ButtonLink, Card, Spinner } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { unlockAudio } from '../lib/audio';
import { useAuth } from '../lib/auth';
import { initAudioContext, micErrorMessage } from '../lib/recorder';
import { ExamSession } from './ExamSession';
import { StudySession } from './StudySession';

function IntroBar({ onLeave, label, busy }: { onLeave: () => void; label: string; busy: boolean }) {
  return (
    <div className="mx-auto flex max-w-2xl items-center px-4 pt-4">
      <button
        onClick={onLeave}
        disabled={busy}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-ink-500 hover:bg-cream-200 hover:text-ink-900 disabled:opacity-50"
      >
        {busy ? <Spinner className="size-4" /> : <ArrowLeft className="size-4" />} {label}
      </button>
    </div>
  );
}

type Phase = 'loading' | 'tutorial' | 'mic' | 'start' | 'run' | 'error';
const MIC_OK = 'sb_mic_ok';

export default function PracticeRunner() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const { me, updatePrefs } = useAuth();
  const fresh = !!(loc.state as { fresh?: boolean } | null)?.fresh;
  const [st, setSt] = useState<SessionState | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [method, setMethod] = useState<Method>('speak');
  const [voiceBlocked, setVoiceBlocked] = useState(false);
  const [dontShow, setDontShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [leavingIntro, setLeavingIntro] = useState(false);

  const afterTutorial = useCallback((m: Method) => {
    if (m === 'speak' && !localStorage.getItem(MIC_OK)) setPhase('mic');
    else setPhase('start');
  }, []);

  useEffect(() => {
    let off = false;
    api<SessionState>(`/sessions/${id}`)
      .then((s) => {
        if (off) return;
        if (s.session.status !== 'active' || !s.word) {
          nav(`/sessions/${id}`, { replace: true });
          return;
        }
        setSt(s);
        setMethod(s.session.method);
        if (fresh && !me?.prefs.skipTutorial) setPhase('tutorial');
        else afterTutorial(s.session.method);
      })
      .catch((e) => {
        if (off) return;
        setErr(e instanceof ApiError ? e.message : 'This session could not be loaded.');
        setPhase('error');
      });
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const finish = useCallback(
    async (endEarly: boolean) => {
      try {
        if (endEarly) await api(`/sessions/${id}/finish`, { method: 'POST' });
      } catch {
        /* the results page shows whatever was saved */
      }
      nav(`/sessions/${id}`, { replace: true });
    },
    [id, nav],
  );

  const withdraw = useCallback(async () => {
    try {
      await api(`/sessions/${id}/withdraw`, { method: 'POST' });
    } catch (e) {
      // already ended (e.g. the last answer finished it): show the results instead
      if (e instanceof ApiError && e.code === 'session_closed') {
        nav(`/sessions/${id}`, { replace: true });
        return;
      }
      throw e;
    }
    nav('/home', { replace: true });
  }, [id, nav]);

  const changeMethod = (m: Method) => {
    if (m === 'speak' && voiceBlocked) return;
    setMethod(m);
  };

  const start = async () => {
    if (!st) return;
    setStarting(true);
    setErr(null);
    await unlockAudio();
    if (method === 'speak') {
      try {
        await initAudioContext();
      } catch (e) {
        setMethod('type');
        setVoiceBlocked(true);
        setErr(`${micErrorMessage(e)} This session continues with typing.`);
      }
    }
    // Exam resume: the word that was interrupted counts as "No answer".
    if (st.session.mode === 'exam' && st.word && st.word.listensUsed > 0) {
      try {
        const r = await api<AnswerResponse>(`/sessions/${id}/words/${st.word.idx}/abandon`, { method: 'POST' });
        if (r.finished || !r.next) {
          await finish(false);
          return;
        }
        setSt({ ...st, currentIndex: r.nextIndex, word: r.next });
      } catch (e) {
        setErr(e instanceof ApiError ? e.message : 'Could not resume the exam.');
        setStarting(false);
        return;
      }
    }
    setStarting(false);
    setPhase('run');
  };

  if (phase === 'loading')
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner className="size-8 text-honey-600" />
      </div>
    );

  if (phase === 'error' || !st)
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Alert tone="berry" title="Something went wrong">
          {err}
        </Alert>
        <ButtonLink to="/home" className="mt-4" variant="secondary">
          Back to home
        </ButtonLink>
      </div>
    );

  const s = st.session;
  // A brand-new session is withdrawn; one with answers already is kept to continue later.
  const hasProgress = st.currentIndex > 0 || (st.word?.listensUsed ?? 0) > 0;
  const leave = async () => {
    if (hasProgress) {
      nav('/home');
      return;
    }
    setLeavingIntro(true);
    try {
      await withdraw();
    } catch {
      setLeavingIntro(false);
    }
  };
  const bar = <IntroBar onLeave={() => void leave()} label={hasProgress ? 'Back to home' : 'Cancel'} busy={leavingIntro} />;

  if (phase === 'tutorial')
    return (
      <>
        {bar}
        <HowToAnswer
          mode={s.mode}
          method={method}
          timing={st.timing}
          dontShowAgain={dontShow}
          setDontShowAgain={setDontShow}
          onDone={() => {
            if (dontShow) void updatePrefs({ skipTutorial: true }).catch(() => undefined);
            afterTutorial(method);
          }}
        />
      </>
    );

  if (phase === 'mic')
    return (
      <>
        {bar}
        <MicCheck
          onOk={() => {
            localStorage.setItem(MIC_OK, '1');
            setPhase('start');
          }}
          onUseTyping={() => {
            setMethod('type');
            setPhase('start');
          }}
        />
      </>
    );

  if (phase === 'start') {
    if (s.mode === 'exam')
      return (
        <>
          {bar}
          {err && (
            <div className="mx-auto max-w-lg px-4 pt-6">
              <Alert tone="berry">{err}</Alert>
            </div>
          )}
          <ExamRules timing={st.timing} method={method} onStart={() => void start()} resuming={!!st.word && st.word.listensUsed > 0} />
        </>
      );
    const resuming = !fresh && st.currentIndex > 0;
    return (
      <>
        {bar}
        <div className="mx-auto max-w-lg px-4 py-6 sm:py-10">
          <Card className="p-6 sm:p-8">
            <div className="grid size-14 place-items-center rounded-2xl bg-sky-500 text-white">
              <BookOpen className="size-7" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold">{resuming ? 'Continue your study session' : 'Study mode'}</h1>
            <p className="mt-1 text-ink-600">
              {resuming ? `You are on word ${st.currentIndex + 1} of ${s.total}.` : `${s.total} words. No timer, so take your time.`}
            </p>
            <ul className="mt-4 space-y-3 text-ink-700">
              <li className="flex gap-3">
                <Volume2 className="mt-0.5 size-5 shrink-0 text-ink-400" />
                <span>
                  Press <strong>Listen</strong> to hear the word. You can listen <strong>up to {st.timing.studyMaxListens} times</strong> per word.
                </span>
              </li>
              <li className="flex gap-3">
                {method === 'speak' ? <Mic className="mt-0.5 size-5 shrink-0 text-ink-400" /> : <Keyboard className="mt-0.5 size-5 shrink-0 text-ink-400" />}
                {method === 'speak' ? 'Record your answer: say the word, spell it, say it again. Then submit.' : 'Type the spelling and press Submit.'}
              </li>
              <li className="flex gap-3">
                <BookOpen className="mt-0.5 size-5 shrink-0 text-ink-400" />
                You see your score and the correct spelling straight after each word.
              </li>
            </ul>
            {err && (
              <Alert tone="berry" className="mt-4">
                {err}
              </Alert>
            )}
            <Button size="xl" className="mt-6 w-full" onClick={() => void start()} loading={starting}>
              {resuming ? 'Continue' : 'Start'}
            </Button>
          </Card>
        </div>
      </>
    );
  }

  return s.mode === 'study' ? (
    <StudySession initial={st} method={method} setMethod={changeMethod} canUseVoice={!voiceBlocked} onFinish={finish} onWithdraw={withdraw} />
  ) : (
    <ExamSession initial={st} method={method} setMethod={changeMethod} onFinish={finish} onWithdraw={withdraw} />
  );
}
