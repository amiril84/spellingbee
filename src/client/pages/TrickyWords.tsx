import { BookOpen, PartyPopper, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { SessionState, TrickyWord } from '../../shared/api';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Skeleton } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { deviceInfo } from '../lib/device';
import { fmtDate } from '../lib/format';

export default function TrickyWords() {
  const { me } = useAuth();
  const nav = useNavigate();
  const [words, setWords] = useState<TrickyWord[] | null>(null);
  const [busy, setBusy] = useState<'study' | 'exam' | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api<{ words: TrickyWord[] }>('/tricky-words')
      .then((r) => setWords(r.words))
      .catch(() => setWords([]));
  }, []);

  const start = async (mode: 'study' | 'exam') => {
    if (!words?.length) return;
    setBusy(mode);
    setErr(null);
    try {
      const s = await api<SessionState>('/sessions', {
        body: { mode, method: me?.prefs.defaultMethod ?? 'speak', count: Math.min(20, words.length), source: 'tricky', level: 'all', device: deviceInfo() },
      });
      nav(`/practice/${s.session.id}`, { state: { fresh: true } });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not start the practice.');
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="My tricky words"
        subtitle="Words you got wrong. Spell a word correctly twice in a row and it leaves this list."
        actions={
          words && words.length > 0 ? (
            <div className="flex gap-2">
              <Button onClick={() => void start('study')} loading={busy === 'study'} disabled={!!busy}>
                <BookOpen className="size-4" /> Study these
              </Button>
              <Button variant="secondary" onClick={() => void start('exam')} loading={busy === 'exam'} disabled={!!busy}>
                Exam
              </Button>
            </div>
          ) : undefined
        }
      />
      {err && <Alert tone="berry" className="mb-4">{err}</Alert>}
      {words === null ? (
        <Skeleton className="h-60" />
      ) : words.length === 0 ? (
        <EmptyState icon={<PartyPopper className="size-7" />} title="No tricky words right now">
          When you misspell a word, it is added here so you can practise it again.
        </EmptyState>
      ) : (
        <Card className="divide-y divide-cream-200 overflow-hidden">
          {words.map((w) => (
            <div key={w.wordId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold">{w.word}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {w.trapLabels.map((t) => (
                    <Badge key={t} tone="honey">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="text-right text-sm">
                <p className="font-semibold text-berry-600">
                  Missed {w.wrong}×
                </p>
                <p className="text-ink-400">
                  {w.streak > 0 ? `${w.streak} of 2 correct in a row` : w.lastSeenAt ? `Last seen ${fmtDate(w.lastSeenAt)}` : ''}
                </p>
              </div>
            </div>
          ))}
        </Card>
      )}
      {words && words.length > 0 && (
        <p className="mt-4 flex items-center gap-2 text-sm text-ink-500">
          <Sparkles className="size-4" /> Tip: read each spelling, practise it in Study mode, then test yourself in Exam mode.
        </p>
      )}
    </div>
  );
}
