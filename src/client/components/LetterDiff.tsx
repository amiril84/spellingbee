import { alignLetters, closestVariant } from '../../shared/scoring';
import { cx } from './ui';

/** Shows the learner's letters against the correct spelling, marking each difference. */
export function LetterDiff({ letters, variants, size = 'md' }: { letters: string; variants: string[]; size?: 'sm' | 'md' }) {
  const target = closestVariant(letters, variants);
  const cells = alignLetters(target, letters);
  const box = size === 'sm' ? 'h-7 min-w-6 text-xs' : 'h-10 min-w-8 text-base';
  return (
    <div className="space-y-2">
      <Row label="Heard">
        {cells.map((c, i) =>
          c.got ? (
            <span
              key={i}
              className={cx(
                'grid place-items-center rounded-lg px-1 font-mono font-bold',
                box,
                c.op === 'same' && 'bg-white text-ink-800 ring-1 ring-cream-300',
                c.op === 'sub' && 'bg-berry-100 text-berry-700 ring-1 ring-berry-500/40',
                c.op === 'extra' && 'bg-berry-100 text-berry-700 line-through ring-1 ring-berry-500/40',
              )}
              title={c.op === 'sub' ? `Should be ${c.expected}` : c.op === 'extra' ? 'Extra letter' : undefined}
            >
              {c.got}
            </span>
          ) : (
            <span key={i} className={cx('grid place-items-center rounded-lg border-2 border-dashed border-berry-500/60 px-1 font-mono text-berry-400', box)} title={`Missing ${c.expected}`}>
              ·
            </span>
          ),
        )}
      </Row>
      <Row label="Correct">
        {cells.map((c, i) =>
          c.expected ? (
            <span
              key={i}
              className={cx(
                'grid place-items-center rounded-lg px-1 font-mono font-bold',
                box,
                c.op === 'same' ? 'bg-leaf-50 text-leaf-700' : 'bg-leaf-500 text-white',
              )}
            >
              {c.expected}
            </span>
          ) : (
            <span key={i} className={cx('px-1', box)} />
          ),
        )}
      </Row>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-[11px] font-semibold tracking-wide text-ink-400 uppercase">{label}</span>
      <div className="flex flex-wrap gap-1" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
