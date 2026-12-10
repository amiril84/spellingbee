import { BookOpen, ChartColumn, CircleHelp, History, House, LogOut, MessageSquare, Settings, Shield, Sparkles } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth';
import { FeedbackDialog } from './FeedbackDialog';
import { Logo } from './Logo';
import { cx } from './ui';

const NAV = [
  { to: '/home', label: 'Home', icon: House },
  { to: '/practice/new', label: 'Practise', icon: Sparkles },
  { to: '/progress', label: 'Progress', icon: ChartColumn },
  { to: '/history', label: 'History', icon: History },
];

export function AppLayout() {
  const { me, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  const [fb, setFb] = useState(false);
  const out = async () => {
    await signOut();
    nav('/');
  };
  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-cream-200/80 bg-cream-100/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link to="/home" aria-label="Spelling Bee Coach home">
            <Logo />
          </Link>
          <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  cx('inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors', isActive ? 'bg-white text-ink-900 shadow-card' : 'text-ink-500 hover:text-ink-900')
                }
              >
                <n.icon className="size-4" />
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="relative ml-auto">
            <button
              onClick={() => setMenu((m) => !m)}
              className="flex items-center gap-2 rounded-full bg-white py-1 pr-3 pl-1 text-sm font-semibold shadow-card ring-1 ring-cream-200 hover:ring-cream-300"
              aria-expanded={menu}
              aria-haspopup="menu"
            >
              <span className="grid size-8 place-items-center rounded-full bg-honey-500 font-display text-ink-900">{me?.name.slice(0, 1).toUpperCase()}</span>
              <span className="hidden max-w-32 truncate sm:inline">{me?.name}</span>
            </button>
            {menu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
                <div role="menu" className="absolute right-0 z-50 mt-2 w-60 animate-pop-in overflow-hidden rounded-2xl bg-white p-1.5 shadow-pop ring-1 ring-cream-200" onClick={() => setMenu(false)}>
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-semibold">{me?.name}</p>
                    <p className="truncate text-xs text-ink-400">{me?.email}</p>
                  </div>
                  <MenuLink to="/tricky-words" icon={<BookOpen className="size-4" />}>My tricky words</MenuLink>
                  <MenuLink to="/settings" icon={<Settings className="size-4" />}>Settings</MenuLink>
                  <MenuLink to="/help" icon={<CircleHelp className="size-4" />}>Help & rules</MenuLink>
                  <button role="menuitem" onClick={() => setFb(true)} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-ink-700 hover:bg-cream-100">
                    <MessageSquare className="size-4" />
                    Send feedback
                  </button>
                  {me?.role === 'admin' && <MenuLink to="/admin" icon={<Shield className="size-4" />}>Admin</MenuLink>}
                  <div className="my-1 h-px bg-cream-200" />
                  <button role="menuitem" onClick={out} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-berry-600 hover:bg-berry-50">
                    <LogOut className="size-4" />
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8" key={loc.pathname}>
        <div className="animate-fade-up">
          <Outlet />
        </div>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-cream-200 bg-white/95 backdrop-blur-md md:hidden safe-bottom" aria-label="Main">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) => cx('flex flex-col items-center gap-0.5 pt-2.5 pb-1 text-[11px] font-semibold', isActive ? 'text-ink-900' : 'text-ink-400')}
            >
              {({ isActive }) => (
                <>
                  <span className={cx('grid h-8 w-12 place-items-center rounded-full transition-colors', isActive && 'bg-honey-100')}>
                    <n.icon className="size-5" />
                  </span>
                  {n.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
      <FeedbackDialog open={fb} onClose={() => setFb(false)} />
    </div>
  );
}

function MenuLink({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link role="menuitem" to={to} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-cream-100">
      {icon}
      {children}
    </Link>
  );
}

/** Minimal chrome for practice sessions (focus mode). */
export function FocusLayout() {
  return (
    <div className="min-h-dvh">
      <Outlet />
    </div>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
        <Link to="/" aria-label="Spelling Bee Coach">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:pt-0">{children}</main>
    </div>
  );
}
