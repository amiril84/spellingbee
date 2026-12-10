import { forwardRef, useEffect, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
type Size = 'sm' | 'md' | 'lg' | 'xl';

const variants: Record<Variant, string> = {
  primary: 'bg-honey-500 text-ink-900 hover:bg-honey-400 active:bg-honey-600 shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] disabled:bg-cream-300 disabled:text-ink-400 disabled:shadow-none',
  dark: 'bg-ink-900 text-cream-50 hover:bg-ink-700 active:bg-ink-800 disabled:bg-ink-300',
  secondary: 'bg-white text-ink-900 ring-1 ring-inset ring-cream-300 hover:bg-cream-50 hover:ring-ink-300 active:bg-cream-200 disabled:text-ink-300 disabled:hover:bg-white',
  ghost: 'text-ink-700 hover:bg-cream-200/70 active:bg-cream-200 disabled:text-ink-300',
  danger: 'bg-berry-500 text-white hover:bg-berry-600 active:bg-berry-700 disabled:bg-berry-100',
};
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-5 text-[15px] gap-2 rounded-xl',
  lg: 'h-13 px-6 text-base gap-2 rounded-xl',
  xl: 'h-16 px-8 text-lg gap-3 rounded-2xl',
};

export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', extra?: string) =>
  cx('inline-flex select-none items-center justify-center font-semibold transition-colors duration-150 whitespace-nowrap', variants[variant], sizes[size], extra);

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, children, className, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading ? <Spinner className="size-4" /> : icon}
      {children}
    </button>
  );
});

export function ButtonLink({ variant = 'primary', size = 'md', className, ...rest }: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx('animate-spin', className ?? 'size-5')} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Card({ className, children, as: As = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' }) {
  // a background or ring colour passed in replaces the default (otherwise CSS order decides)
  const c = className ?? '';
  return (
    <As className={cx('rounded-2xl shadow-card ring-1', !/(^|\s)bg-/.test(c) && 'bg-white', !/(^|\s)ring-(?!\d|inset)[a-z]/.test(c) && 'ring-cream-200', className)}>{children}</As>
  );
}

type Tone = 'neutral' | 'honey' | 'leaf' | 'berry' | 'sky' | 'dark';
const tones: Record<Tone, string> = {
  neutral: 'bg-cream-200 text-ink-700',
  honey: 'bg-honey-100 text-honey-800',
  leaf: 'bg-leaf-50 text-leaf-700 ring-1 ring-inset ring-leaf-100',
  berry: 'bg-berry-50 text-berry-700 ring-1 ring-inset ring-berry-100',
  sky: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-100',
  dark: 'bg-ink-900 text-cream-50',
};
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>{children}</span>;
}

export function Alert({ tone = 'honey', title, children, className, icon }: { tone?: 'honey' | 'berry' | 'sky' | 'leaf'; title?: string; children?: ReactNode; className?: string; icon?: ReactNode }) {
  const t = {
    honey: 'bg-honey-50 ring-honey-200 text-ink-800',
    berry: 'bg-berry-50 ring-berry-100 text-berry-700',
    sky: 'bg-sky-50 ring-sky-100 text-ink-800',
    leaf: 'bg-leaf-50 ring-leaf-100 text-leaf-700',
  }[tone];
  return (
    <div className={cx('flex gap-3 rounded-xl p-3.5 text-sm ring-1 ring-inset', t, className)} role={tone === 'berry' ? 'alert' : undefined}>
      {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title && 'mt-0.5', 'leading-relaxed')}>{children}</div>}
      </div>
    </div>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: ReactNode;
  error?: string | null;
}
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, hint, error, className, id, ...rest }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={fid} className="mb-1.5 block text-sm font-semibold text-ink-800">
        {label}
      </label>
      <input
        ref={ref}
        id={fid}
        aria-invalid={!!error}
        aria-describedby={hint || error ? `${fid}-d` : undefined}
        className={cx(
          'h-12 w-full rounded-xl bg-white px-4 text-base text-ink-900 ring-1 ring-inset placeholder:text-ink-300 focus:outline-none focus:ring-2',
          error ? 'ring-berry-500 focus:ring-berry-500' : 'ring-cream-300 focus:ring-honey-500',
        )}
        {...rest}
      />
      {(error || hint) && (
        <p id={`${fid}-d`} className={cx('mt-1.5 text-sm', error ? 'text-berry-600' : 'text-ink-500')}>
          {error || hint}
        </p>
      )}
    </div>
  );
});

export function ProgressBar({ value, max, className, tone = 'honey' }: { value: number; max: number; className?: string; tone?: 'honey' | 'leaf' }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={cx('h-2 overflow-hidden rounded-full bg-cream-200', className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className={cx('h-full rounded-full transition-[width] duration-500', tone === 'leaf' ? 'bg-leaf-500' : 'bg-honey-500')} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-cream-300 bg-cream-50/60 px-6 py-12 text-center">
      {icon && <div className="mb-3 text-honey-600">{icon}</div>}
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-ink-500">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-cream-200', className)} />;
}

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink-900/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-md animate-pop-in rounded-t-3xl bg-white p-6 shadow-pop sm:rounded-3xl safe-bottom">
        <h2 className="font-display text-xl font-bold">{title}</h2>
        <div className="mt-3 text-ink-600">{children}</div>
        {footer && <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; hint?: string; disabled?: boolean }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('grid gap-2', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cx(
              'min-h-11 rounded-xl px-3 py-2 text-sm font-semibold ring-1 ring-inset transition-colors',
              active ? 'bg-ink-900 text-cream-50 ring-ink-900' : 'bg-white text-ink-700 ring-cream-300 hover:ring-ink-300',
              o.disabled && 'opacity-40',
            )}
          >
            {o.label}
            {o.hint && <span className={cx('block text-xs font-normal', active ? 'text-cream-200' : 'text-ink-400')}>{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl bg-white p-4 shadow-card ring-1 ring-cream-200', className)}>
      <p className="text-xs font-semibold tracking-wide text-ink-400 uppercase">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-500">{sub}</p>}
    </div>
  );
}
