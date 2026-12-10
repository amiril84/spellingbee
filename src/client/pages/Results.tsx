import { ChevronDown, Home as HomeIcon, RefreshCw, RotateCcw, Sparkles, Star } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { AttemptResult, SessionState } from '../../shared/api';
import { ResultCard, verdictInfo } from '../components/ResultCard';
import { Alert, Badge, Button, ButtonLink, Card, cx, Skeleton, Spinner } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { deviceInfo } from '../lib/device';
import { fmtDateTime, fmtDuration, pct } from '../lib/format';
import { keptAudio } from '../lib/keptAudio';

export default function Results() {
  const { id } = useParams();
  const nav = useNavigate();
  const [st, setSt] = useState<SessionState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [retrying, setRetrying] = useState(false);
  const polls = useRef(0);

  const load = useCallback(async () => {
    try {
      const s = await api<SessionState>(`/sessions/${id}`);
      setSt(s);
      return s;
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not load the results.');
      return null;
    }
  }, [id]);

  useEffect(() => {
    let off = false;
    let timer: number | undefined;
    const tick = async () => {
      const s = await load();
      if (off || !s) return;
      const pending = s.results?.some((r) => r.verdict === 'pending');
      if (pending && polls.current < 40) {
        polls.current++;
        timer = window.setTimeout(tick, 2500);
      }
    };
    void tick();
    return () => {
      off = true;
      window.clearTimeout(timer);
    };
  }, [load]);

  if (err)
    return (
      <div className="mx-auto max-w-md py-10">
        <Alert tone="berry">{err}</Alert>
      </div>
    );
  if (!st)
    return (
      <div className="space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );

  const s = st.session;
  if (s.status === 'active')
    return (
      <Card className="mx-auto max-w-md p-6 text-center">
        <p className="font-display text-xl font-bold">This session is still in progress</p>
        <ButtonLink to={`/practice/${s.id}`} className="mt-4">
          Continue
        </ButtonLink>
      </Card>
    );

  const results = st.results ?? [];
  const pending = results.filter((r) => r.verdict === 'pending').length;
  const done = results.filter((r) => r.verdict === 'correct' || r.verdict === 'incorrect' || r.verdict === 'no_answer' || r.verdict === 'unclear');
  const correct = results.filter((r) => r.verdict === 'correct').length;
  const wrong = results.filter((r) => r.verdict === 'incorrect' || r.verdict === 'no_answer' || r.verdict === 'unclear');
  const score = pct(correct, results.length);
  const duration = s.finishedAt ? s.finishedAt - s.startedAt : null;
  const msg = score >= 90 ? 'Outstanding!' : score >= 70 ? 'Great work!' : score >= 50 ? 'Good effort!' : 'Keep practising!';

  const practiseMistakes = async () => {
    setRetrying(true);
    try {
      const n = await api<SessionState>('/sessions', {
        body: { mode: s.mode, method: s.method, count: Math.min(50, wrong.length), source: 'retry', fromSession: s.id, level: 'all', device: deviceInfo() },
      });
      nav(`/practice/${n.session.id}`, { state: { fresh: true } });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not start the practice.');
      setRetrying(false);
    }
  };

  const R = 46;
  const C = 2 * Math.PI * R;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:p-8">
          <div className="relative size-32 shrink-0">
            <svg viewBox="0 0 100 100" className="size-full -rotate-90">
              <circle cx="50" cy="50" r={R} fill="none" strokeWidth="8" className="stroke-cream-200" />
              <circle cx="50" cy="50" r={R} fill="none" strokeWidth="8" strokeLinecap="round" className={score >= 70 ? 'stroke-leaf-500' : 'stroke-honey-500'} strokeDasharray={C} strokeDashoffset={C * (1 - score / 100)} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="font-display text-3xl font-extrabold tabular-nums">{score}%</p>
                <p className="text-xs font-semibold text-ink-400">
                  {correct} of {results.length}
                </p>
              </div>
            </div>
          </div>
          <div className="text-center sm:text-left">
            <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              <Badge tone={s.mode === 'exam' ? 'berry' : 'sky'}>{s.mode === 'exam' ? 'Exam' : 'Study'}</Badge>
              <Badge>{s.method === 'speak' ? 'Spoken' : 'Typed'}</Badge>
              {s.status === 'ended_early' && <Badge tone="honey">Ended early</Badge>}
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold">{pending ? 'Scoring your answers…' : msg}</h1>
            <p className="mt-1 text-sm text-ink-500">
              {fmtDateTime(s.startedAt)}
              {duration ? ` · ${fmtDuration(duration)}` : ''}
              {s.status === 'ended_early' ? ` · ${results.length} of ${s.total} words answered` : ''}
            </p>
          </div>
        </div>
        {pending > 0 && (
          <div className="flex items-center gap-2 border-t border-cream-200 bg-sky-50 px-6 py-3 text-sm font-semibold text-sky-700" aria-live="polite">
            <Spinner className="size-4" /> Checking {pending} {pending === 1 ? 'answer' : 'answers'}… This usually takes a few seconds.
          </div>
        )}
      </Card>

      <div className="grid gap-2 sm:auto-cols-fr sm:grid-flow-col">
        {wrong.length > 0 && done.length === results.length && (
          <Button size="lg" onClick={() => void practiseMistakes()} loading={retrying}>
            {!retrying && <RotateCcw className="size-5" />} Practise {wrong.length} {wrong.length === 1 ? 'mistake' : 'mistakes'}
          </Button>
        )}
        <ButtonLink to="/practice/new" size="lg" variant={wrong.length ? 'secondary' : 'primary'}>
          <Sparkles className="size-5" /> New practice
        </ButtonLink>
        <ButtonLink to="/home" size="lg" variant="secondary">
          <HomeIcon className="size-5" /> Home
        </ButtonLink>
      </div>

      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Your answers</h2>
        {results.length === 0 ? (
          <Card className="p-6 text-center text-ink-500">No words were answered in this session.</Card>
        ) : (
          <Card className="divide-y divide-cream-200 overflow-hidden">
            {results.map((r) => (
              <Row key={r.id} r={r} sessionId={s.id} open={open === r.idx} onToggle={() => setOpen(open === r.idx ? null : r.idx)} onUpdate={(nr) => setSt((p) => (p ? { ...p, results: p.results!.map((x) => (x.id === nr.id ? nr : x)) } : p))} />
            ))}
          </Card>
        )}
      </section>

      <Rating sessionId={s.id} />
    </div>
  );
}

function Row({ r, sessionId, open, onToggle, onUpdate }: { r: AttemptResult; sessionId: string; open: boolean; onToggle: () => void; onUpdate: (r: AttemptResult) => void }) {
  const info = verdictInfo(r.verdict);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const answer = r.method === 'type' ? r.typedText : r.letters;
  const blob = r.method === 'speak' ? keptAudio(sessionId, r.idx) : undefined;
  const canRescore = r.verdict === 'not_scored' && (r.method === 'type' || !!blob);

  const rescore = async () => {
    setBusy(true);
    setErr(null);
    try {
      let body: FormData | Record<string, unknown> = {};
      if (blob) {
        const fd = new FormData();
        fd.append('audio', blob, 'answer.wav');
        fd.append('answerMs', String(r.answerMs ?? 0));
        body = fd;
      }
      const res = await api<{ result: AttemptResult }>(`/sessions/${sessionId}/words/${r.idx}/rescore`, { body: body as FormData });
      onUpdate(res.result);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Scoring failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-cream-50 sm:px-5" aria-expanded={open}>
        <span className="w-6 shrink-0 text-sm font-semibold text-ink-300 tabular-nums">{r.idx + 1}</span>
        <info.icon className={cx('size-5 shrink-0', info.tone === 'leaf' ? 'text-leaf-600' : info.tone === 'berry' ? 'text-berry-500' : info.tone === 'honey' ? 'text-honey-600' : 'text-ink-400')} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-bold">{r.word}</p>
          {r.verdict !== 'correct' && (
            <p className="truncate text-sm text-ink-500">
              {r.verdict === 'pending' ? 'Scoring…' : answer ? <>You: <span className="font-mono">{answer}</span></> : info.label}
            </p>
          )}
        </div>
        <Badge tone={info.tone}>{info.label}</Badge>
        <ChevronDown className={cx('size-5 shrink-0 text-ink-300 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-cream-100 bg-cream-50/50 px-4 py-4 sm:px-5">
          {r.verdict === 'not_scored' && (
            <Alert tone="honey" className="mb-3">
              <span>
                This answer could not be scored.{' '}
                {canRescore ? (
                  <button className="inline-flex items-center gap-1 font-semibold underline" onClick={() => void rescore()} disabled={busy}>
                    <RefreshCw className={cx('size-3.5', busy && 'animate-spin')} /> Score it again
                  </button>
                ) : (
                  'The recording is no longer available on this device.'
                )}
              </span>
            </Alert>
          )}
          {err && <Alert tone="berry" className="mb-3">{err}</Alert>}
          {r.verdict === 'pending' ? (
            <p className="flex items-center gap-2 text-sm text-ink-500">
              <Spinner className="size-4" /> Scoring…
            </p>
          ) : (
            <ResultCard r={r} compact />
          )}
        </div>
      )}
    </div>
  );
}

function Rating({ sessionId }: { sessionId: string }) {
  const key = `sb_rated_${sessionId}`;
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(() => !!localStorage.getItem(key));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (sent)
    return (
      <Card className="p-5 text-center text-sm text-ink-500">
        Thanks for your feedback! It helps improve Spelling Bee Coach.
      </Card>
    );
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api('/feedback', { body: { kind: 'session_rating', rating, comment: comment.trim() || undefined, sessionId, page: location.pathname, device: deviceInfo() } });
      localStorage.setItem(key, '1');
      setSent(true);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not send your feedback.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="font-display text-lg font-bold">How was this session?</h2>
      <p className="text-sm text-ink-500">Your rating helps us test and improve the app.</p>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} className="rounded-lg p-1 transition-transform hover:scale-110">
            <Star className={cx('size-8', n <= rating ? 'fill-honey-500 text-honey-500' : 'text-cream-300')} />
          </button>
        ))}
      </div>
      {rating > 0 && (
        <div className="mt-3 space-y-3 animate-fade-up">
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Anything that was confusing, slow or wrong? (optional)"
            className="w-full rounded-xl bg-white p-3 text-sm ring-1 ring-cream-300 outline-none focus:ring-2 focus:ring-honey-500"
          />
          {err && <Alert tone="berry">{err}</Alert>}
          <Button onClick={() => void send()} loading={busy}>
            Send feedback
          </Button>
        </div>
      )}
    </Card>
  );
}
