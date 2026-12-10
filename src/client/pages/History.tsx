import { History as HistoryIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SessionSummary } from '../../shared/api';
import { Button, ButtonLink, Card, EmptyState, PageHeader, Skeleton } from '../components/ui';
import { api } from '../lib/api';
import { SessionRow } from './Home';

export default function History() {
  const [rows, setRows] = useState<SessionSummary[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (before?: number) => {
    setBusy(true);
    try {
      const r = await api<{ sessions: SessionSummary[]; nextBefore: number | null }>(`/history${before ? `?before=${before}` : ''}`);
      setRows((p) => [...(before && p ? p : []), ...r.sessions]);
      setNext(r.nextBefore);
    } catch {
      setRows((p) => p ?? []);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="History" subtitle="Every practice session, newest first. Open one to review the answers." />
      {rows === null ? (
        <Skeleton className="h-72" />
      ) : rows.length === 0 ? (
        <EmptyState icon={<HistoryIcon className="size-7" />} title="No sessions yet" action={<ButtonLink to="/practice/new">Start practising</ButtonLink>}>
          Your finished sessions will appear here.
        </EmptyState>
      ) : (
        <>
          <Card className="divide-y divide-cream-200 overflow-hidden">
            {rows.map((s) => (
              <SessionRow key={s.id} s={s} />
            ))}
          </Card>
          {next && (
            <div className="mt-4 text-center">
              <Button variant="secondary" onClick={() => void load(next)} loading={busy}>
                Show older sessions
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
