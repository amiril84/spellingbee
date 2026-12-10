import { ArrowRight, BookOpen, ChevronRight, Flame, PartyPopper, Sparkles, Target, Timer, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { ProgressData, SessionSummary } from '../../shared/api';
import { Alert, Badge, ButtonLink, Card, Skeleton, Stat } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDateTime, pct } from '../lib/format';

export default function Home() {
  const { me } = useAuth();
  const [sp] = useSearchParams();
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [recent, setRecent] = useState<SessionSummary[] | null>(null);

  useEffect(() => {
    api<ProgressData>('/progress').then(setProgress).catch(() => undefined);
    api<{ sessions: SessionSummary[] }>('/history').then((r) => setRecent(r.sessions.slice(0, 3))).catch(() => setRecent([]));
  }, []);

  const hour = new Date().getHours();
  const greet = hour < 11 ? 'Good morning' : hour < 15 ? 'Good afternoon' : hour < 19 ? 'Good evening' : 'Hello';
  const active = recent?.find((s) => s.status === 'active');

  return (
    <div className="space-y-6">
      {sp.get('welcome') && (
        <Alert tone="leaf" icon={<PartyPopper className="size-5" />} title={`Welcome, ${me?.name}!`}>
          Your account is ready. Start with a short Study session — we'll show you how to answer first.
        </Alert>
      )}
      <div>
        <p className="text-sm font-semibold text-ink-400">{greet},</p>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{me?.name} 🐝</h1>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="relative overflow-hidden bg-ink-900 p-6 text-cream-50 ring-ink-900 sm:p-8">
          <div className="hex-pattern pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
          <div className="relative">
            <Badge tone="honey">
              <Sparkles className="size-3.5" />
              Ready when you are
            </Badge>
            <h2 className="mt-4 font-display text-2xl font-bold sm:text-3xl">Start a practice session</h2>
            <p className="mt-2 max-w-md text-cream-200">Choose Study mode to learn with instant feedback, or Exam mode to practise under real spelling bee timing.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink to="/practice/new?mode=study" size="lg">
                <BookOpen className="size-5" /> Study mode
              </ButtonLink>
              <ButtonLink to="/practice/new?mode=exam" size="lg" variant="secondary">
                <Timer className="size-5" /> Exam mode
              </ButtonLink>
            </div>
            {active && (
              <Link to={`/practice/${active.id}`} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-honey-300 hover:text-honey-200">
                Continue your unfinished {active.mode} session ({active.answered}/{active.total}) <ArrowRight className="size-4" />
              </Link>
            )}
          </div>
        </Card>

        <Card className="flex flex-col p-6">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-berry-50 text-berry-600">
              <Target className="size-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">My tricky words</h2>
              <p className="text-sm text-ink-500">Words you missed. Get each one right twice in a row to clear it.</p>
            </div>
          </div>
          <p className="mt-5 font-display text-5xl font-extrabold tabular-nums">{progress ? progress.totals.tricky : '–'}</p>
          <div className="mt-auto flex flex-wrap gap-2 pt-5">
            <ButtonLink to="/practice/new?source=tricky&mode=study" variant="dark" size="sm" className={progress?.totals.tricky ? '' : 'pointer-events-none opacity-40'}>
              Practise them
            </ButtonLink>
            <ButtonLink to="/tricky-words" variant="ghost" size="sm">
              See list <ChevronRight className="size-4" />
            </ButtonLink>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {progress ? (
          <>
            <Stat label="Accuracy (7 days)" value={progress.last7.accuracy === null ? '–' : `${progress.last7.accuracy}%`} sub={`${progress.last7.words} words`} />
            <Stat label="Words practised" value={progress.totals.words} sub={`${progress.totals.sessions} sessions`} />
            <Stat label="Mastered" value={<span className="inline-flex items-center gap-1.5"><Trophy className="size-5 text-honey-600" />{progress.totals.mastered}</span>} sub="right twice, last try right" />
            <Stat
              label="Speaking routine"
              value={progress.procedure.checked ? `${pct(progress.procedure.start + progress.procedure.end, progress.procedure.checked * 2)}%` : '–'}
              sub="said the word before & after"
            />
          </>
        ) : (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)
        )}
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Recent sessions</h2>
          <Link to="/history" className="text-sm font-semibold text-ink-500 hover:text-ink-900">
            View all
          </Link>
        </div>
        {recent === null ? (
          <Skeleton className="h-40" />
        ) : recent.length === 0 ? (
          <Card className="flex items-center gap-4 p-5">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-honey-100 text-honey-700">
              <Flame className="size-5" />
            </div>
            <p className="text-sm text-ink-600">No sessions yet. Your first practice session will show up here.</p>
          </Card>
        ) : (
          <Card className="divide-y divide-cream-200">
            {recent.map((s) => (
              <SessionRow key={s.id} s={s} />
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

export function SessionRow({ s }: { s: SessionSummary }) {
  const to = s.status === 'active' ? `/practice/${s.id}` : `/sessions/${s.id}`;
  const score = s.scored ? pct(s.correct, s.answered || s.total) : null;
  return (
    <Link to={to} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-cream-50">
      <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${s.mode === 'exam' ? 'bg-berry-50 text-berry-600' : 'bg-sky-50 text-sky-700'}`}>
        {s.mode === 'exam' ? <Timer className="size-5" /> : <BookOpen className="size-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {s.mode === 'exam' ? 'Exam' : 'Study'} · {s.total} {s.total === 1 ? 'word' : 'words'}
          {s.method === 'type' && <span className="font-normal text-ink-400"> · typed</span>}
        </p>
        <p className="text-sm text-ink-400">
          {fmtDateTime(s.startedAt)}
          {s.status === 'active' && ' · in progress'}
          {s.status === 'ended_early' && ' · ended early'}
        </p>
      </div>
      <div className="text-right">
        {score !== null ? (
          <>
            <p className="font-display text-xl font-bold tabular-nums">{s.correct}/{s.answered}</p>
            <p className="text-xs text-ink-400">{score}%</p>
          </>
        ) : (
          <Badge tone="honey">{s.status === 'active' ? 'Continue' : '—'}</Badge>
        )}
      </div>
      <ChevronRight className="size-5 text-ink-300" />
    </Link>
  );
}
