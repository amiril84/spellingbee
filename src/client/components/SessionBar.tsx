import { Flag, LogOut, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Mode } from '../../shared/api';
import { Badge, Button, Modal, ProgressBar, Spinner } from './ui';

export function SessionBar({ mode, index, total, onQuit, right }: { mode: Mode; index: number; total: number; onQuit: () => void; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-cream-200/80 bg-cream-100/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4">
        <button onClick={onQuit} className="grid size-10 shrink-0 place-items-center rounded-xl text-ink-500 hover:bg-cream-200 hover:text-ink-900" aria-label={mode === 'exam' ? 'Quit exam' : 'End session'}>
          <X className="size-5" />
        </button>
        <Badge tone={mode === 'exam' ? 'berry' : 'sky'}>{mode === 'exam' ? 'Exam' : 'Study'}</Badge>
        <div className="min-w-0 flex-1">
          <ProgressBar value={index} max={total} />
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-ink-600">
          {Math.min(index + 1, total)} / {total}
        </span>
        {right}
      </div>
    </header>
  );
}

/** Leaving a session: keep the answers and see results, or withdraw without saving anything. */
export function QuitDialog({
  open,
  onClose,
  mode,
  answered,
  total,
  busy,
  onEnd,
  onWithdraw,
}: {
  open: boolean;
  onClose: () => void;
  mode: Mode;
  answered: number;
  total: number;
  busy: 'end' | 'withdraw' | null;
  onEnd: () => void;
  onWithdraw: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'exam' ? 'Leave the exam?' : 'Leave this session?'}
      footer={
        <Button variant="ghost" onClick={onClose} disabled={!!busy}>
          {mode === 'exam' ? 'Keep going' : 'Keep practising'}
        </Button>
      }
    >
      <p>
        You have answered {answered} of {total} {total === 1 ? 'word' : 'words'}.
        {mode === 'exam' && ' The timer keeps running while this box is open.'}
      </p>
      <div className="mt-4 grid gap-2">
        <button
          onClick={onEnd}
          disabled={!!busy || answered === 0}
          className="flex items-start gap-3 rounded-2xl p-4 text-left ring-1 ring-cream-300 transition-colors ring-inset hover:bg-cream-50 hover:ring-ink-300 disabled:opacity-50 disabled:hover:bg-transparent"
        >
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-leaf-50 text-leaf-700">{busy === 'end' ? <Spinner className="size-4" /> : <Flag className="size-4" />}</span>
          <span>
            <span className="block font-semibold text-ink-900">End and see results</span>
            <span className="text-sm text-ink-500">{answered === 0 ? 'Answer at least one word first.' : 'The words you answered are scored and saved. The rest do not count.'}</span>
          </span>
        </button>
        <button
          onClick={onWithdraw}
          disabled={!!busy}
          className="flex items-start gap-3 rounded-2xl p-4 text-left ring-1 ring-cream-300 transition-colors ring-inset hover:bg-berry-50 hover:ring-berry-100 disabled:opacity-50"
        >
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-berry-50 text-berry-600">{busy === 'withdraw' ? <Spinner className="size-4" /> : <LogOut className="size-4" />}</span>
          <span>
            <span className="block font-semibold text-ink-900">Withdraw</span>
            <span className="text-sm text-ink-500">Leave without saving. This session is not scored and does not appear in your history or progress.</span>
          </span>
        </button>
      </div>
    </Modal>
  );
}
