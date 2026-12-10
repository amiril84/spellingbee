import { ChartColumn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { ProgressData } from '../../shared/api';
import { ButtonLink, Card, cx, EmptyState, PageHeader, Segmented, Skeleton, Stat } from '../components/ui';
import { api } from '../lib/api';
import { fmtDate, pct } from '../lib/format';

type Filter = 'all' | 'speak' | 'type';

export default function Progress() {
  const [filter, setFilter] = useState<Filter>('all');
  const [data, setData] = useState<ProgressData | null>(null);

  useEffect(() => {
    setData(null);
    api<ProgressData>(`/progress${filter === 'all' ? '' : `?method=${filter}`}`)
      .then(setData)
      .catch(() => undefined);
  }, [filter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress"
        subtitle="How your spelling is improving over time."
        actions={
          <Segmented<Filter>
            label="Answer method"
            value={filter}
            onChange={setFilter}
            className="w-full sm:w-80"
            options={[
              { value: 'all', label: 'All' },
              { value: 'speak', label: 'Spoken' },
              { value: 'type', label: 'Typed' },
            ]}
          />
        }
      />
      {!data ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
          <Skeleton className="h-64 sm:col-span-4" />
        </div>
      ) : data.totals.words === 0 ? (
        <EmptyState icon={<ChartColumn className="size-7" />} title="No scored words yet" action={<ButtonLink to="/practice/new">Start practising</ButtonLink>}>
          Finish a session to see your progress here.
        </EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <Stat label="Accuracy" value={data.totals.accuracy === null ? '—' : `${data.totals.accuracy}%`} sub={`${data.totals.correct} of ${data.totals.words} words`} />
            <Stat label="Last 7 days" value={data.last7.accuracy === null ? '—' : `${data.last7.accuracy}%`} sub={`${data.last7.words} words`} />
            <Stat label="Mastered" value={data.totals.mastered} sub="correct at least twice" />
            <Stat label="Tricky words" value={<Link to="/tricky-words" className="underline decoration-cream-300 underline-offset-4 hover:decoration-ink-900">{data.totals.tricky}</Link>} sub="to practise again" />
          </div>

          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold">Accuracy per session</h2>
            <p className="text-sm text-ink-500">Your last {data.trend.length} {data.trend.length === 1 ? 'session' : 'sessions'}, oldest on the left. Hover or tap a bar for details.</p>
            <TrendChart trend={data.trend} />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold">Accuracy by spelling pattern</h2>
              <p className="text-sm text-ink-500">Which kinds of words are hardest for you.</p>
              <TrapBars traps={data.traps.slice(0, 8)} />
            </Card>
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold">Spelling bee procedure</h2>
              <p className="text-sm text-ink-500">In spoken answers, how often you said the word before and after spelling it.</p>
              {data.procedure.checked === 0 ? (
                <p className="mt-6 text-sm text-ink-400">No spoken answers yet.</p>
              ) : (
                <div className="mt-5 space-y-4">
                  <Meter label="Said the word first" value={pct(data.procedure.start, data.procedure.checked)} />
                  <Meter label="Said the word again at the end" value={pct(data.procedure.end, data.procedure.checked)} />
                  <p className="text-xs text-ink-400">Based on {data.procedure.checked} spoken answers. This does not change your score.</p>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="font-medium text-ink-700">{label}</span>
        <span className="font-semibold tabular-nums">{value}%</span>
      </div>
      <div className="h-2 rounded-full bg-cream-200">
        <div className="h-full rounded-full bg-sky-500" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function TrendChart({ trend }: { trend: ProgressData['trend'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 420;
  const H = 190;
  const pad = { l: 36, r: 6, t: 10, b: 24 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const n = Math.max(trend.length, 1);
  const slot = iw / n;
  const bw = Math.min(28, slot - 2);
  const y = (v: number) => pad.t + ih - (v / 100) * ih;
  const h = hover !== null ? trend[hover] : null;
  return (
    <div className="relative mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Bar chart of accuracy per session">
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} className="stroke-cream-200" strokeWidth={1} />
            <text x={pad.l - 6} y={y(g) + 4} textAnchor="end" className="fill-ink-400 text-[12px]">
              {g}%
            </text>
          </g>
        ))}
        {trend.map((t, i) => {
          const x = pad.l + i * slot + (slot - bw) / 2;
          const top = y(t.accuracy);
          const bh = Math.max(2, pad.t + ih - top);
          const r = Math.min(4, bw / 2, bh);
          return (
            <g key={t.id} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)} className="cursor-pointer">
              <rect x={pad.l + i * slot} y={pad.t} width={slot} height={ih} fill="transparent" />
              <path
                d={`M${x},${pad.t + ih} V${pad.t + ih - bh + r} Q${x},${pad.t + ih - bh} ${x + r},${pad.t + ih - bh} H${x + bw - r} Q${x + bw},${pad.t + ih - bh} ${x + bw},${pad.t + ih - bh + r} V${pad.t + ih} Z`}
                className={cx(t.mode === 'exam' ? 'fill-ink-700' : 'fill-honey-500', hover !== null && hover !== i && 'opacity-40')}
              />
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={pad.t + ih} y2={pad.t + ih} className="stroke-ink-300" strokeWidth={1} />
        {trend.length > 0 && (
          <>
            <text x={pad.l} y={H - 6} className="fill-ink-400 text-[12px]">
              {fmtDate(trend[0].startedAt)}
            </text>
            {trend.length > 1 && (
              <text x={W - pad.r} y={H - 6} textAnchor="end" className="fill-ink-400 text-[12px]">
                {fmtDate(trend[trend.length - 1].startedAt)}
              </text>
            )}
          </>
        )}
      </svg>
      <div className="mt-2 flex gap-4 text-xs text-ink-500">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-honey-500" /> Study
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-ink-700" /> Exam
        </span>
      </div>
      {h && (
        <div className="pointer-events-none absolute top-0 right-0 rounded-xl bg-ink-900 px-3 py-2 text-xs text-cream-50 shadow-pop">
          <p className="font-semibold">
            {h.mode === 'exam' ? 'Exam' : 'Study'} · {fmtDate(h.startedAt)}
          </p>
          <p>
            {h.accuracy}% of {h.total} words
          </p>
        </div>
      )}
      <table className="sr-only">
        <caption>Accuracy per session</caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>Mode</th>
            <th>Words</th>
            <th>Accuracy</th>
          </tr>
        </thead>
        <tbody>
          {trend.map((t) => (
            <tr key={t.id}>
              <td>{fmtDate(t.startedAt)}</td>
              <td>{t.mode}</td>
              <td>{t.total}</td>
              <td>{t.accuracy}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TrapBars({ traps }: { traps: ProgressData['traps'] }) {
  if (!traps.length) return <p className="mt-6 text-sm text-ink-400">Not enough data yet.</p>;
  return (
    <ul className="mt-5 space-y-3">
      {traps.map((t) => (
        <li key={t.trap} title={`${t.correct} of ${t.attempts} correct`}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate font-medium text-ink-700">{t.trap}</span>
            <span className="shrink-0 tabular-nums text-ink-600">
              <span className="font-semibold text-ink-900">{t.accuracy}%</span> · {t.attempts} {t.attempts === 1 ? 'word' : 'words'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-cream-200">
            <div className="h-full rounded-full bg-honey-500" style={{ width: `${Math.max(2, t.accuracy)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
