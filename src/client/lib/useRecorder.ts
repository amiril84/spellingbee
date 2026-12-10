import { useEffect, useRef, useState } from 'react';
import { stopAudio } from './audio';
import { micErrorMessage, Recorder, type Recording } from './recorder';

export type RecState = 'idle' | 'starting' | 'recording' | 'stopping' | 'recorded';

/** Recorder state for one answer. All internals live in refs so callbacks never go stale. */
export function useRecorder(maxSeconds: number) {
  const [state, setState] = useState<RecState>('idle');
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rec = useRef<Recorder | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const starting = useRef<Promise<boolean> | null>(null);
  const stopping = useRef<Promise<Recording | null> | null>(null);
  const last = useRef<Recording | null>(null);
  const playback = useRef<HTMLAudioElement | null>(null);

  const clearTimer = () => {
    if (timer.current !== undefined) window.clearInterval(timer.current);
    timer.current = undefined;
  };

  const stop = async (): Promise<Recording | null> => {
    if (stopping.current) return stopping.current;
    if (starting.current) await starting.current;
    const r = rec.current;
    if (!r || !r.recording) return last.current;
    clearTimer();
    setState('stopping');
    stopping.current = r
      .stop()
      .then((out) => {
        rec.current = null;
        last.current = out;
        setLevel(0);
        setRecording(out);
        setState('recorded');
        return out;
      })
      .catch(() => {
        rec.current = null;
        setState('idle');
        return null;
      })
      .finally(() => {
        stopping.current = null;
      });
    return stopping.current;
  };

  const start = async (): Promise<boolean> => {
    if (rec.current?.recording || starting.current) return true;
    setError(null);
    setRecording(null);
    last.current = null;
    stopAudio();
    playback.current?.pause();
    const r = new Recorder();
    r.onLevel = setLevel;
    rec.current = r;
    setState('starting');
    starting.current = r
      .start()
      .then(() => {
        const t0 = performance.now();
        setElapsed(0);
        setState('recording');
        timer.current = window.setInterval(() => {
          const s = (performance.now() - t0) / 1000;
          setElapsed(s);
          if (s >= maxSeconds) void stop();
        }, 200);
        return true;
      })
      .catch((e) => {
        rec.current = null;
        setError(micErrorMessage(e));
        setState('idle');
        return false;
      })
      .finally(() => {
        starting.current = null;
      });
    return starting.current;
  };

  const cancel = () => {
    clearTimer();
    rec.current?.cancel();
    rec.current = null;
    last.current = null;
    playback.current?.pause();
    setLevel(0);
    setElapsed(0);
    setRecording(null);
    setState('idle');
  };

  const play = () => {
    if (!last.current) return;
    playback.current?.pause();
    const a = new Audio(URL.createObjectURL(last.current.blob));
    playback.current = a;
    a.onended = () => URL.revokeObjectURL(a.src);
    void a.play().catch(() => undefined);
  };

  useEffect(
    () => () => {
      clearTimer();
      rec.current?.cancel();
      playback.current?.pause();
    },
    [],
  );

  return { state, level, elapsed, recording, error, setError, start, stop, cancel, play };
}
