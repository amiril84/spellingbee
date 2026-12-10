import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Mode } from '../../shared/api';
import { Badge, ProgressBar } from './ui';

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
