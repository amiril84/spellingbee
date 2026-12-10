// One shared <audio> element: unlocked once in a user gesture so later plays work on iOS.
const SILENT = '/silence.mp3';

let el: HTMLAudioElement | null = null;
let unlocked = false;
const cache = new Map<string, string>();
let speed = 1;

function player(): HTMLAudioElement {
  if (!el) {
    el = new Audio();
    el.preload = 'auto';
    (el as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
  }
  return el;
}

export function setSpeed(s: number) {
  speed = s;
}

/** Call inside a click/tap handler. */
export async function unlockAudio() {
  if (unlocked) return;
  const a = player();
  try {
    a.src = SILENT;
    a.muted = true;
    await a.play();
    a.pause();
  } catch {
    /* ignore */
  } finally {
    a.muted = false;
    unlocked = true;
  }
}

export async function prefetch(url: string): Promise<string> {
  if (!url) return url;
  const hit = cache.get(url);
  if (hit) return hit;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    const obj = URL.createObjectURL(await r.blob());
    cache.set(url, obj);
    return obj;
  } catch {
    return url;
  }
}

let stopCurrent: (() => void) | null = null;

/** Play a clip to the end. Resolves when it ends; rejects if it cannot play. */
export async function playClip(url: string): Promise<void> {
  stopAudio();
  const a = player();
  const src = await prefetch(url);
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error('audio_failed'));
    };
    const cleanup = () => {
      a.removeEventListener('ended', done);
      a.removeEventListener('error', fail);
      stopCurrent = null;
    };
    a.addEventListener('ended', done);
    a.addEventListener('error', fail);
    stopCurrent = () => {
      a.pause();
      done();
    };
    a.src = src;
    a.playbackRate = speed;
    a.play().catch(fail);
  });
}

export function stopAudio() {
  stopCurrent?.();
  stopCurrent = null;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
