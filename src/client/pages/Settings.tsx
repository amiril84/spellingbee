import { Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Method } from '../../shared/api';
import { Alert, Button, Card, Field, Modal, PageHeader, Segmented } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { playClip, setSpeed, unlockAudio } from '../lib/audio';
import { useAuth } from '../lib/auth';

const SAMPLE = '/audio/tutorial/examiner-necessary.mp3';

export default function Settings() {
  const { me, setMe, updatePrefs } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState(me?.name ?? '');
  const [saved, setSaved] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [del, setDel] = useState(false);
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!me) return null;
  const p = me.prefs;

  const flash = (m: string) => {
    setSaved(m);
    setTimeout(() => setSaved(null), 2000);
  };

  const save = async (patch: Parameters<typeof updatePrefs>[0], msg = 'Saved') => {
    setErr(null);
    try {
      await updatePrefs(patch);
      flash(msg);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not save.');
    }
  };

  const saveName = async () => {
    if (!name.trim()) return;
    try {
      await api('/me', { method: 'PATCH', body: { name: name.trim() } });
      setMe({ ...me, name: name.trim() });
      flash('Name saved');
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not save.');
    }
  };

  const tryVoice = async (s: number) => {
    await unlockAudio();
    setSpeed(s);
    await playClip(SAMPLE).catch(() => undefined);
  };

  const startDelete = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ devCode?: string }>('/me/delete/start', { method: 'POST' });
      setDevCode(r.devCode ?? null);
      setCodeSent(true);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not send the code.');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api('/me/delete/confirm', { body: { code } });
      setMe(null);
      nav('/', { replace: true });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not delete the account.');
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Settings" />
      {saved && (
        <div className="fixed inset-x-0 top-20 z-40 mx-auto flex w-fit animate-pop-in items-center gap-2 rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-cream-50 shadow-pop" role="status">
          <Check className="size-4" /> {saved}
        </div>
      )}
      {err && !del && <Alert tone="berry">{err}</Alert>}

      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold">Profile</h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="flex-1" />
          <Button variant="secondary" onClick={() => void saveName()} disabled={!name.trim() || name.trim() === me.name}>
            Save name
          </Button>
        </div>
        <p className="text-sm text-ink-500">
          Email: <span className="font-medium text-ink-700">{me.email}</span>
        </p>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold">Practice</h2>
        <div>
          <p className="mb-2 text-sm font-semibold">Voice speed</p>
          <Segmented<number>
            label="Voice speed"
            value={p.speed ?? 1}
            onChange={(v) => {
              void save({ speed: v as 0.8 | 0.9 | 1 }, 'Speed saved');
              void tryVoice(v);
            }}
            options={[
              { value: 0.8, label: 'Slow', hint: '0.8×' },
              { value: 0.9, label: 'Relaxed', hint: '0.9×' },
              { value: 1, label: 'Normal', hint: '1×' },
            ]}
          />
          <p className="mt-1.5 text-xs text-ink-400">Choosing a speed plays a short sample.</p>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Default way to answer</p>
          <Segmented<Method>
            label="Default answer method"
            value={p.defaultMethod ?? 'speak'}
            onChange={(v) => void save({ defaultMethod: v })}
            options={[
              { value: 'speak', label: 'Speak', hint: 'Recommended' },
              { value: 'type', label: 'Type', hint: 'Spelling only' },
            ]}
          />
        </div>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 accent-honey-500" checked={!p.skipTutorial} onChange={(e) => void save({ skipTutorial: !e.target.checked })} />
          <span>
            <span className="block text-sm font-semibold">Show “How to answer” before each session</span>
            <span className="text-sm text-ink-500">You can always see it again in Help.</span>
          </span>
        </label>
        <div className="flex items-center justify-between gap-3 border-t border-cream-200 pt-4">
          <div>
            <p className="text-sm font-semibold">Microphone check</p>
            <p className="text-sm text-ink-500">Run the microphone check again before your next spoken session.</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              localStorage.removeItem('sb_mic_ok');
              flash('Mic check will run next time');
            }}
          >
            Reset
          </Button>
        </div>
      </Card>

      <Card className="space-y-3 p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-berry-700">Delete account</h2>
        <p className="text-sm text-ink-600">This permanently deletes your account, practice history and recordings data. It cannot be undone.</p>
        <Button variant="danger" onClick={() => setDel(true)}>
          <Trash2 className="size-4" /> Delete my account
        </Button>
      </Card>

      <Modal
        open={del}
        onClose={() => {
          setDel(false);
          setErr(null);
        }}
        title="Delete your account?"
        footer={
          codeSent ? (
            <Button variant="danger" onClick={() => void confirmDelete()} loading={busy} disabled={code.length !== 6}>
              Delete permanently
            </Button>
          ) : (
            <Button variant="danger" onClick={() => void startDelete()} loading={busy}>
              Email me a code
            </Button>
          )
        }
      >
        <div className="space-y-3">
          <p className="text-ink-600">To confirm, we will send a 6-digit code to {me.email}.</p>
          {codeSent && (
            <>
              <Field label="Code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
              {devCode && <p className="text-xs text-ink-400">Development code: {devCode}</p>}
            </>
          )}
          {err && <Alert tone="berry">{err}</Alert>}
        </div>
      </Modal>
    </div>
  );
}
