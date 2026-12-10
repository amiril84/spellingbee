import { cx } from './ui';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cx('shrink-0', className ?? 'size-9')} aria-hidden>
      <path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="#f5b70a" />
      <path d="M32 13l16.5 9.5v19L32 51 15.5 41.5v-19z" fill="#1f2430" />
      <g fill="#f5b70a">
        <ellipse cx="32" cy="33" rx="7.5" ry="9.5" />
      </g>
      <g stroke="#1f2430" strokeWidth="2.4" strokeLinecap="round">
        <path d="M25.5 30.5h13M25 35h14M26.5 39.5h11" />
      </g>
      <g fill="#fffdf8" opacity=".9">
        <ellipse cx="25" cy="24.5" rx="5" ry="3.2" transform="rotate(-28 25 24.5)" />
        <ellipse cx="39" cy="24.5" rx="5" ry="3.2" transform="rotate(28 39 24.5)" />
      </g>
    </svg>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      {!compact && (
        <span className="font-display text-lg leading-none font-bold tracking-tight">
          Spelling Bee <span className="text-honey-600">Coach</span>
        </span>
      )}
    </span>
  );
}
