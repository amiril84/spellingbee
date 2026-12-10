import { Check, Copy, Download, Plus, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Field, PageHeader, Segmented, Skeleton, Stat } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { fmtDate, fmtDateTime } from '../lib/format';

interface Invite {
  id: string;
  code: string;
  label: string;
  max_uses: number;
  used_count: number;
  expires_at: number | null;
  disabled: number;
  created_at: number;
  users: { name: string; email: string; createdAt: number }[];
}
interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at: number;
  last_seen_at: number | null;
  invite_label: string | null;
  sessions: number;
  words: number;
  correct: number | null;
  devices: string[];
}
interface Overview {
  testers: number;
  sessionsByMode: { mode: string; method: string; n: number }[];
  devices: Record<string, number>;
  rating: { average: number | null; count: number };
  voice: { answers: number; misheard: number; correct: number };
  aiToday: { provider: string; n: number; ms: number; failed: number }[];
  feedback: { id: string; kind: string; rating: number | null; comment: string | null; name: string | null; created_at: number; page: string | null }[];
  misheard: { id: string; word: string; letters: string | null; heard: string | null; name: string; created_at: number }[];
}

type Tab = 'uat' | 'invites' | 'users';

export default function Admin() {
  const [tab, setTab] = useState<Tab>('uat');
  return (
    <div className="space-y-5">
      <PageHeader
        title="Admin"
        subtitle="Invites, testers and user acceptance testing."
        actions={
          <Segmented<Tab>
            label="Section"
            value={tab}
            onChange={setTab}
            className="w-full sm:w-96"
            options={[
              { value: 'uat', label: 'UAT' },
              { value: 'invites', label: 'Invites' },
              { value: 'users', label: 'Users' },
            ]}
          />
        }
      />
      {tab === 'uat' && <Uat />}
      {tab === 'invites' && <Invites />}
      {tab === 'users' && <Users />}
    </div>
  );
}

function Uat() {
  const [o, setO] = useState<Overview | null>(null);
  useEffect(() => {
    api<Overview>('/admin/overview').then(setO).catch(() => undefined);
  }, []);
  if (!o) return <Skeleton className="h-96" />;
  const modes = (m: string) => o.sessionsByMode.filter((x) => x.mode === m).reduce((a, x) => a + x.n, 0);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Testers" value={o.testers} sub={o.testers >= 3 ? 'Goal of 3 reached' : `${3 - o.testers} more to reach 3`} />
        <Stat label="Sessions" value={`${modes('study')} / ${modes('exam')}`} sub="study / exam" />
        <Stat label="Average rating" value={o.rating.average ?? '—'} sub={`${o.rating.count} ratings`} />
        <Stat label="Voice answers" value={o.voice.answers} sub={`${o.voice.misheard} reported misheard`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">Devices tested</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(o.devices).length === 0 && <p className="text-sm text-ink-400">No sessions yet.</p>}
            {Object.entries(o.devices).map(([k, n]) => (
              <Badge key={k} tone="sky">
                {k}: {n}
              </Badge>
            ))}
          </div>
          <h2 className="mt-5 font-display text-lg font-bold">AI calls today</h2>
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-ink-400">
              <tr>
                <th className="py-1 font-medium">Provider</th>
                <th className="font-medium">Calls</th>
                <th className="font-medium">Avg time</th>
                <th className="font-medium">Failed</th>
              </tr>
            </thead>
            <tbody>
              {o.aiToday.map((a) => (
                <tr key={a.provider} className="border-t border-cream-200">
                  <td className="py-1.5 font-medium">{a.provider}</td>
                  <td className="tabular-nums">{a.n}</td>
                  <td className="tabular-nums">{Math.round(a.ms)} ms</td>
                  <td className="tabular-nums">{a.failed}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-5 flex flex-wrap gap-2">
            {(['attempts', 'sessions', 'feedback', 'users'] as const).map((t) => (
              <a key={t} href={`/api/admin/export?format=csv&table=${t}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold ring-1 ring-cream-300 hover:ring-ink-300">
                <Download className="size-4" /> {t}.csv
              </a>
            ))}
            <a href="/api/admin/export?format=json" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold ring-1 ring-cream-300 hover:ring-ink-300">
              <Download className="size-4" /> all.json
            </a>
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">Reported “misheard”</h2>
          {o.misheard.length === 0 ? (
            <p className="mt-2 text-sm text-ink-400">None yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-cream-200 text-sm">
              {o.misheard.map((m) => (
                <li key={m.id} className="py-2">
                  <p>
                    <span className="font-semibold">{m.word}</span> · heard <span className="font-mono">{m.letters ?? '—'}</span>
                  </p>
                  <p className="text-ink-400">
                    {m.name} · {fmtDateTime(m.created_at)}
                    {m.heard ? ` · “${m.heard}”` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">Feedback</h2>
        {o.feedback.length === 0 ? (
          <p className="mt-2 text-sm text-ink-400">No feedback yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-cream-200 text-sm">
            {o.feedback.map((f) => (
              <li key={f.id} className="flex gap-3 py-2.5">
                <Badge tone={f.kind === 'bug' ? 'berry' : f.kind === 'idea' ? 'sky' : 'neutral'}>{f.kind.replace('_', ' ')}</Badge>
                <div className="min-w-0 flex-1">
                  {f.rating && (
                    <p className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star key={i} className={`size-3.5 ${i < f.rating! ? 'fill-honey-500 text-honey-500' : 'text-cream-300'}`} />
                      ))}
                    </p>
                  )}
                  {f.comment && <p className="whitespace-pre-wrap text-ink-700">{f.comment}</p>}
                  <p className="text-ink-400">
                    {f.name ?? 'Deleted user'} · {fmtDateTime(f.created_at)}
                    {f.page ? ` · ${f.page}` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Invites() {
  const [list, setList] = useState<Invite[] | null>(null);
  const [label, setLabel] = useState('');
  const [uses, setUses] = useState('1');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = () =>
    api<{ invites: Invite[] }>('/admin/invites')
      .then((r) => setList(r.invites))
      .catch(() => setList([]));
  useEffect(() => {
    void load();
  }, []);

  const create = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api('/admin/invites', { body: { label: label.trim(), maxUses: Math.max(1, Math.min(100, Number(uses) || 1)), expiresInDays: 30 } });
      setLabel('');
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not create the invite.');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (i: Invite) => {
    await api(`/admin/invites/${i.id}`, { method: 'PATCH', body: { disabled: !i.disabled } }).catch(() => undefined);
    await load();
  };

  const copy = async (i: Invite) => {
    const text = `You're invited to Spelling Bee Coach!\n${location.origin}/register?code=${i.code}\nInvite code: ${i.code}`;
    await navigator.clipboard.writeText(text).catch(() => undefined);
    setCopied(i.id);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">New invite</h2>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (label.trim()) void create();
          }}
        >
          <Field label="Who is it for?" placeholder="e.g. Teaching assistant" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} className="flex-1" />
          <Field label="Uses" type="number" min={1} max={100} value={uses} onChange={(e) => setUses(e.target.value)} className="sm:w-24" />
          <Button type="submit" loading={busy} disabled={!label.trim()}>
            <Plus className="size-4" /> Create
          </Button>
        </form>
        <p className="mt-2 text-xs text-ink-400">Invites expire after 30 days.</p>
        {err && <Alert tone="berry" className="mt-3">{err}</Alert>}
      </Card>
      {!list ? (
        <Skeleton className="h-40" />
      ) : (
        <Card className="divide-y divide-cream-200 overflow-hidden">
          {list.length === 0 && <p className="p-5 text-sm text-ink-400">No invites yet.</p>}
          {list.map((i) => {
            const expired = i.expires_at !== null && i.expires_at < Date.now();
            const full = i.used_count >= i.max_uses;
            return (
              <div key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold tracking-wider">{i.code}</span>
                    {i.disabled ? <Badge tone="berry">Disabled</Badge> : expired ? <Badge>Expired</Badge> : full ? <Badge>Used up</Badge> : <Badge tone="leaf">Active</Badge>}
                  </p>
                  <p className="text-sm text-ink-500">
                    {i.label} · used {i.used_count}/{i.max_uses}
                    {i.expires_at ? ` · until ${fmtDate(i.expires_at)}` : ''}
                    {i.users.length > 0 && ` · ${i.users.map((u) => u.name).join(', ')}`}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => void copy(i)}>
                  {copied === i.id ? <Check className="size-4" /> : <Copy className="size-4" />} {copied === i.id ? 'Copied' : 'Copy message'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void toggle(i)}>
                  {i.disabled ? 'Enable' : 'Disable'}
                </Button>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}

function SignInCode() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<{ code: string; purpose: string; name: string | null } | null>(null);
  const issue = async () => {
    setBusy(true);
    setErr(null);
    setRes(null);
    try {
      setRes(await api<{ code: string; purpose: string; name: string | null }>('/admin/otp', { body: { email: email.trim() } }));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not create a code.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-bold">Sign-in code for a tester</h2>
      <p className="text-sm text-ink-500">If a tester's email does not arrive, create a fresh code here and send it to them (for example on WhatsApp). The code works for 10 minutes and replaces any earlier code.</p>
      <form
        className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) void issue();
        }}
      >
        <Field label="Tester's email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="flex-1" />
        <Button type="submit" loading={busy} disabled={!email.trim()}>
          Create code
        </Button>
      </form>
      {err && <Alert tone="berry" className="mt-3">{err}</Alert>}
      {res && (
        <div className="mt-3 rounded-xl bg-honey-50 p-4 ring-1 ring-honey-200">
          <p className="font-mono text-3xl font-bold tracking-[0.3em]">{res.code}</p>
          <p className="mt-1 text-sm text-ink-600">
            {res.purpose === 'register' ? 'Finishes the registration' : 'Signs in'} {res.name ? `for ${res.name}` : ''}. They type it on the “Check your email” page.
          </p>
        </div>
      )}
    </Card>
  );
}

function Users() {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  useEffect(() => {
    api<{ users: UserRow[] }>('/admin/users')
      .then((r) => setUsers(r.users))
      .catch(() => setUsers([]));
  }, []);
  if (!users) return <Skeleton className="h-60" />;
  return (
    <div className="space-y-4">
    <SignInCode />
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-cream-50 text-left text-ink-500">
          <tr>
            <th className="px-4 py-2.5 font-semibold">Name</th>
            <th className="px-4 font-semibold">Invite</th>
            <th className="px-4 font-semibold">Sessions</th>
            <th className="px-4 font-semibold">Words</th>
            <th className="px-4 font-semibold">Devices</th>
            <th className="px-4 font-semibold">Last seen</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t border-cream-200 align-top">
              <td className="px-4 py-2.5">
                <p className="font-semibold">
                  {u.name} {u.role === 'admin' && <Badge tone="dark">admin</Badge>}
                </p>
                <p className="text-ink-400">{u.email}</p>
              </td>
              <td className="px-4 py-2.5">{u.invite_label ?? '—'}</td>
              <td className="px-4 py-2.5 tabular-nums">{u.sessions}</td>
              <td className="px-4 py-2.5 tabular-nums">
                {u.correct ?? 0}/{u.words}
              </td>
              <td className="px-4 py-2.5">{u.devices.join(', ') || '—'}</td>
              <td className="px-4 py-2.5 text-ink-500">{u.last_seen_at ? fmtDateTime(u.last_seen_at) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
    </div>
  );
}
