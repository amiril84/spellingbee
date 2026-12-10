import { useState } from 'react';
import { useLocation } from 'react-router';
import { api, ApiError } from '../lib/api';
import { deviceInfo } from '../lib/device';
import { Alert, Button, Modal, Segmented } from './ui';

export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const loc = useLocation();
  const [kind, setKind] = useState<'bug' | 'idea' | 'other'>('bug');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const close = () => {
    onClose();
    setTimeout(() => {
      setSent(false);
      setText('');
      setErr(null);
    }, 200);
  };
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api('/feedback', { body: { kind, comment: text, page: loc.pathname, device: deviceInfo() } });
      setSent(true);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not send feedback.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title={sent ? 'Thank you!' : 'Send feedback'}
      footer={
        sent ? (
          <Button onClick={close}>Close</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={close}>Cancel</Button>
            <Button onClick={send} loading={busy} disabled={!text.trim()}>Send</Button>
          </>
        )
      }
    >
      {sent ? (
        <p>Your feedback helps make Spelling Bee Coach better.</p>
      ) : (
        <div className="space-y-4">
          <Segmented label="Feedback type" value={kind} onChange={setKind} options={[{ value: 'bug', label: 'Problem' }, { value: 'idea', label: 'Idea' }, { value: 'other', label: 'Other' }]} />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder={kind === 'bug' ? 'What happened? What did you expect?' : 'Tell us more…'}
            className="w-full rounded-xl bg-white p-3 text-base ring-1 ring-cream-300 ring-inset focus:ring-2 focus:ring-honey-500 focus:outline-none"
            aria-label="Feedback"
          />
          <p className="text-xs text-ink-400">Your device type and the current page are included to help us fix problems.</p>
          {err && <Alert tone="berry">{err}</Alert>}
        </div>
      )}
    </Modal>
  );
}
