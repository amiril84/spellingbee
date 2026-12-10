import { BookOpen, Info, Keyboard, Mic, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { Level, Method, Mode, SessionState, Source } from '../../shared/api';
import { Alert, Button, Card, PageHeader, Segmented, cx } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { deviceInfo } from '../lib/device';

const QUICK = [5, 10, 20, 30];

export default function PracticeSetup() {
  const { me } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [mode, setMode] = useState<Mode>((sp.get('mode') as Mode) === 'exam' ? 'exam' : 'study');
  const [method, setMethod] = useState<Method>(me?.prefs.defaultMethod ?? 'speak');
  const [count, setCount] = useState(10);
  const [custom, setCustom] = useState('');
  const [source, setSource] = useState<Source>(sp.get('source') === 'tricky' ? 'tricky' : 'all');
  const [level, setLevel] = useState<Level>('all');
  const [tricky, setTricky] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api<{ words: unknown[] }>('/tricky-words')
      .then((r) => setTricky(r.words.length))
      .catch(() => setTricky(0));
  }, []);

  const effectiveCount = custom ? Math.max(1, Math.min(50, Number(custom) || 0)) : count;
  const customInvalid = custom !== '' && (!Number(custom) || Number(custom) < 1 || Number(custom) > 50);

  const start = async () => {
    setBusy(true);
    setErr(null);
    try {
      const s = await api<SessionState>('/sessions', { body: { mode, method, count: effectiveCount, source, level, device: deviceInfo() } });
      nav(`/practice/${s.session.id}`, { state: { fresh: true } });
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New practice session" subtitle="Pick how you want to practise. You can change these every time." />
      <div className="space-y-5">
        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">Mode</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <ModeCard
              active={mode === 'study'}
              onClick={() => setMode('study')}
              icon={<BookOpen className="size-5" />}
              tone="sky"
              title="Study mode"
              lines={['No timer', 'Listen up to 2 times + definition', 'Checked right after each answer']}
            />
            <ModeCard
              active={mode === 'exam'}
              onClick={() => setMode('exam')}
              icon={<Timer className="size-5" />}
              tone="berry"
              title="Exam mode"
              lines={['Each word read twice automatically', '45 seconds to answer', 'Results at the end']}
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">How many words?</h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {QUICK.map((n) => (
              <button
                key={n}
                onClick={() => {
                  setCount(n);
                  setCustom('');
                }}
                className={cx(
                  'h-11 min-w-14 rounded-xl px-4 font-semibold tabular-nums ring-1 ring-inset',
                  !custom && count === n ? 'bg-ink-900 text-cream-50 ring-ink-900' : 'bg-white ring-cream-300 hover:ring-ink-300',
                )}
              >
                {n}
              </button>
            ))}
            <div className="flex items-center gap-2">
              <label htmlFor="custom-count" className="text-sm text-ink-500">
                or
              </label>
              <input
                id="custom-count"
                inputMode="numeric"
                placeholder="1–50"
                value={custom}
                onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 2))}
                className={cx('h-11 w-20 rounded-xl bg-white px-3 text-center font-semibold ring-1 ring-inset focus:ring-2 focus:outline-none', customInvalid ? 'ring-berry-500' : 'ring-cream-300 focus:ring-honey-500')}
                aria-label="Custom number of words (1 to 50)"
              />
            </div>
          </div>
          {customInvalid && <p className="mt-2 text-sm text-berry-600">Choose a number from 1 to 50.</p>}
          {source === 'tricky' && tricky !== null && effectiveCount > tricky && <p className="mt-2 text-sm text-ink-500">You have {tricky} tricky words, so the session will have {tricky}.</p>}
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">Which words?</h2>
          <Segmented
            className="mt-3"
            label="Word source"
            value={source}
            onChange={setSource}
            options={[
              { value: 'all', label: 'All words', hint: '200 words' },
              { value: 'tricky', label: 'My tricky words', hint: tricky === null ? '…' : `${tricky} words`, disabled: !tricky },
            ]}
          />
          {source === 'all' && (
            <>
              <h3 className="mt-5 text-sm font-semibold text-ink-600">Difficulty</h3>
              <Segmented
                className="mt-2 !grid-cols-2 sm:!grid-cols-4"
                label="Difficulty"
                value={level}
                onChange={setLevel}
                options={[
                  { value: 'all', label: 'All levels' },
                  { value: '2', label: 'Easier' },
                  { value: '3', label: 'Medium' },
                  { value: '4', label: 'Harder' },
                ]}
              />
            </>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">How will you answer?</h2>
          <Segmented
            className="mt-3"
            label="Answer method"
            value={method}
            onChange={setMethod}
            options={[
              { value: 'speak', label: <span className="inline-flex items-center gap-1.5"><Mic className="size-4" /> Speak</span>, hint: 'Like a real spelling bee' },
              { value: 'type', label: <span className="inline-flex items-center gap-1.5"><Keyboard className="size-4" /> Type</span>, hint: 'Fallback option' },
            ]}
          />
          {method === 'type' && (
            <Alert tone="honey" className="mt-4" icon={<Info className="size-5 text-honey-700" />} title="About typing mode">
              Typing practises your spelling only. In a real spelling bee you answer out loud, so the speaking routine (say the word, spell it, say it again) is not
              checked in typing mode.
            </Alert>
          )}
          {method === 'speak' && me?.aiLeftToday !== null && me?.aiLeftToday !== undefined && me.aiLeftToday < effectiveCount && (
            <Alert tone="berry" className="mt-4">
              You have {me.aiLeftToday} AI-scored answers left today. After that you can keep practising with typing.
            </Alert>
          )}
        </Card>

        {err && <Alert tone="berry">{err}</Alert>}
        <div className="sticky bottom-20 z-10 md:bottom-4">
          <Button size="xl" className="w-full shadow-pop" onClick={start} loading={busy} disabled={customInvalid || (source === 'tricky' && !tricky)}>
            Start {mode === 'exam' ? 'exam' : 'studying'} · {source === 'tricky' && tricky !== null ? Math.min(effectiveCount, tricky) : effectiveCount} words
          </Button>
        </div>
      </div>
    </div>
  );
}

function ModeCard({ active, onClick, icon, title, lines, tone }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; lines: string[]; tone: 'sky' | 'berry' }) {
  return (
    <button
      onClick={onClick}
      role="radio"
      aria-checked={active}
      className={cx(
        'rounded-2xl p-4 text-left ring-inset transition-all',
        active ? 'bg-honey-50 ring-2 ring-honey-500' : 'bg-white ring-1 ring-cream-300 hover:ring-ink-300',
      )}
    >
      <div className="flex items-center gap-3">
        <div className={cx('grid size-10 place-items-center rounded-xl', tone === 'sky' ? 'bg-sky-50 text-sky-700' : 'bg-berry-50 text-berry-600')}>{icon}</div>
        <p className="font-display text-lg font-bold">{title}</p>
        <span className={cx('ml-auto size-5 rounded-full ring-2 ring-inset', active ? 'bg-honey-500 ring-ink-900 [box-shadow:inset_0_0_0_4px_white]' : 'ring-cream-300')} />
      </div>
      <ul className="mt-3 space-y-1 text-sm text-ink-600">
        {lines.map((l) => (
          <li key={l}>• {l}</li>
        ))}
      </ul>
    </button>
  );
}
