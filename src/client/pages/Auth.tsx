import { ArrowLeft, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { PublicLayout } from '../components/Layout';
import { Alert, Button, Card, Field } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';

interface StartResponse {
  ok: true;
  mode?: 'register' | 'login';
  message?: string;
  devCode?: string;
}

interface VerifyState {
  email: string;
  purpose: 'register' | 'login';
  notice?: string;
  devCode?: string;
  name?: string;
  inviteCode?: string;
}

export function Register() {
  const nav = useNavigate();
  const { me } = useAuth();
  const [sp] = useSearchParams();
  const [invite, setInvite] = useState(() => (sp.get('code') ?? '').toUpperCase().slice(0, 12));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null);
  if (me) return <Navigate to="/home" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await api<StartResponse>('/auth/register/start', { body: { inviteCode: invite, name, email } });
      const state: VerifyState = {
        email: email.trim().toLowerCase(),
        purpose: r.mode === 'login' ? 'login' : 'register',
        notice: r.message,
        devCode: r.devCode,
        name,
        inviteCode: invite,
      };
      nav('/verify', { state });
    } catch (e) {
      const ae = e as ApiError;
      setErr({ field: ae.code?.startsWith('invite') ? 'invite' : ae.code === 'bad_input' ? 'form' : undefined, msg: ae.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <Card className="w-full max-w-md animate-pop-in p-6 sm:p-8">
        <div className="grid size-12 place-items-center rounded-2xl bg-honey-500">
          <KeyRound className="size-6 text-ink-900" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold">Join with an invite code</h1>
        <p className="mt-1 text-ink-500">Spelling Bee Coach is invite-only. Enter the code you received, then we'll email you a sign-in code.</p>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field
            label="Invite code"
            placeholder="SB-XXXX-XXXX"
            value={invite}
            onChange={(e) => setInvite(e.target.value.toUpperCase())}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            error={err?.field === 'invite' ? err.msg : null}
            hint="Don't have one? Ask the owner of this app for an invite."
          />
          <Field label="Your name" placeholder="e.g. Alia" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={60} />
          <Field label="Email" type="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          {err && err.field !== 'invite' && <Alert tone="berry">{err.msg}</Alert>}
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!name.trim() || !email.trim()}>
            Email me a code
          </Button>
        </form>
        <p className="mt-5 flex items-start gap-2 text-xs text-ink-400">
          <ShieldCheck className="size-4 shrink-0" />
          No password needed. Your voice recordings are only used to check your answers and are never stored.
        </p>
        <p className="mt-6 text-center text-sm text-ink-500">
          Already have an account?{' '}
          <Link to="/signin" className="font-semibold text-ink-900 underline decoration-honey-500 decoration-2 underline-offset-4">
            Sign in
          </Link>
        </p>
      </Card>
    </PublicLayout>
  );
}

export function SignIn() {
  const nav = useNavigate();
  const { me } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (me) return <Navigate to="/home" replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await api<StartResponse>('/auth/login/start', { body: { email } });
      const state: VerifyState = { email: email.trim().toLowerCase(), purpose: r.mode === 'register' ? 'register' : 'login', devCode: r.devCode, notice: r.mode === 'register' ? r.message : undefined };
      nav('/verify', { state });
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PublicLayout>
      <Card className="w-full max-w-md animate-pop-in p-6 sm:p-8">
        <div className="grid size-12 place-items-center rounded-2xl bg-ink-900">
          <Mail className="size-6 text-honey-400" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold">Sign in</h1>
        <p className="mt-1 text-ink-500">Enter your email and we'll send you a 6-digit code.</p>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label="Email" type="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus />
          {err && <Alert tone="berry">{err}</Alert>}
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!email.trim()}>
            Email me a code
          </Button>
        </form>
        <div className="mt-6 flex gap-2.5 rounded-xl bg-cream-100 p-3.5 text-sm text-ink-600">
          <Lock className="mt-0.5 size-4 shrink-0 text-honey-700" />
          <p>
            New here? This app is invite-only.{' '}
            <Link to="/register" className="font-semibold text-ink-900 underline decoration-honey-500 decoration-2 underline-offset-4">
              Join with an invite code
            </Link>
          </p>
        </div>
      </Card>
    </PublicLayout>
  );
}

export function Verify() {
  const loc = useLocation();
  const nav = useNavigate();
  const { refresh } = useAuth();
  const st = loc.state as VerifyState | null;
  const [code, setCode] = useState(st?.devCode ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(st?.notice ?? null);
  const [cooldown, setCooldown] = useState(60);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  if (!st?.email) return <Navigate to="/signin" replace />;

  const submit = async (value = code) => {
    if (value.length !== 6) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ ok: true; created: boolean }>('/auth/verify', { body: { email: st.email, code: value } });
      await refresh();
      nav(r.created ? '/home?welcome=1' : '/home', { replace: true });
    } catch (e) {
      setErr((e as ApiError).message);
      setCode('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setErr(null);
    try {
      const r =
        st.purpose === 'register' && st.name
          ? await api<StartResponse>('/auth/register/start', { body: { inviteCode: st.inviteCode ?? '', name: st.name ?? '', email: st.email } })
          : await api<StartResponse>('/auth/login/start', { body: { email: st.email } });
      setInfo('A new code is on its way. Codes sent earlier no longer work.');
      if (r.devCode) setCode(r.devCode);
      setCooldown(60);
    } catch (e) {
      setErr((e as ApiError).message);
    }
  };

  return (
    <PublicLayout>
      <Card className="w-full max-w-md animate-pop-in p-6 sm:p-8">
        <Link to={st.purpose === 'register' ? '/register' : '/signin'} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink-900">
          <ArrowLeft className="size-4" /> Back
        </Link>
        <h1 className="mt-4 font-display text-2xl font-bold">Check your email</h1>
        <p className="mt-1 text-ink-500">
          {st.purpose === 'login' ? 'If an account exists for ' : 'We sent a 6-digit code to '}
          <strong className="text-ink-900">{st.email}</strong>
          {st.purpose === 'login' ? ", we've sent it a 6-digit code." : '.'} It expires in 10 minutes.
        </p>
        {info && <Alert tone="sky" className="mt-4">{info}</Alert>}
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label htmlFor="otp" className="mb-1.5 block text-sm font-semibold">
            Sign-in code
          </label>
          <input
            ref={inputRef}
            id="otp"
            value={code}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '').slice(0, 6);
              setCode(v);
              if (v.length === 6) void submit(v);
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            autoFocus
            placeholder="••••••"
            className="h-16 w-full rounded-2xl bg-white text-center font-mono text-3xl tracking-[0.5em] ring-1 ring-cream-300 ring-inset placeholder:text-cream-300 focus:ring-2 focus:ring-honey-500 focus:outline-none"
            aria-describedby="otp-help"
          />
          {st.purpose === 'login' && (
            <p className="mt-3 rounded-xl bg-cream-100 p-3 text-sm text-ink-600">
              No email? You might not have an account yet.{' '}
              <Link to="/register" className="font-semibold text-ink-900 underline decoration-honey-500 decoration-2 underline-offset-4">
                Register with your invite code
              </Link>
              .
            </p>
          )}
          <p id="otp-help" className="mt-2 text-sm text-ink-400">
            Can't find it? Check your spam or promotions folder. Still nothing after a few minutes? Ask the person who invited you for a sign-in code.
          </p>
          {err && <Alert tone="berry" className="mt-4">{err}</Alert>}
          <Button type="submit" size="lg" className="mt-5 w-full" loading={busy} disabled={code.length !== 6}>
            {st.purpose === 'register' ? 'Create my account' : 'Sign in'}
          </Button>
        </form>
        <div className="mt-5 text-center text-sm text-ink-500">
          {cooldown > 0 ? (
            <span>You can ask for a new code in {cooldown} s</span>
          ) : (
            <button onClick={resend} className="font-semibold text-ink-900 underline decoration-honey-500 decoration-2 underline-offset-4">
              Send a new code
            </button>
          )}
        </div>
      </Card>
    </PublicLayout>
  );
}
