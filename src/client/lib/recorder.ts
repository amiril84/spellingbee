// Microphone recorder → 16 kHz mono 16-bit WAV (same format on every browser).
const TARGET_RATE = 16000;

let ctx: AudioContext | null = null;
let workletReady: Promise<void> | null = null;

export class MicError extends Error {
  constructor(public kind: 'denied' | 'notfound' | 'busy' | 'unsupported' | 'other', message: string) {
    super(message);
  }
}

export function micErrorMessage(e: unknown): string {
  if (e instanceof MicError) return e.message;
  return 'The microphone could not be started.';
}

/** Create / resume the AudioContext. Call from a click or tap the first time. */
export async function initAudioContext(): Promise<AudioContext> {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) throw new MicError('unsupported', 'This browser cannot record audio. Please use typing instead.');
    ctx = new AC();
  }
  if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined);
  if (!workletReady) workletReady = ctx.audioWorklet.addModule('/recorder-worklet.js');
  await workletReady;
  return ctx;
}

async function openMic(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported', 'This browser cannot use the microphone. Please use typing instead.');
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  } catch (e) {
    const n = (e as DOMException).name;
    if (n === 'NotAllowedError' || n === 'SecurityError') throw new MicError('denied', 'Microphone access is blocked. Allow the microphone for this site in your browser settings, then try again.');
    if (n === 'NotFoundError' || n === 'OverconstrainedError') throw new MicError('notfound', 'No microphone was found on this device.');
    if (n === 'NotReadableError' || n === 'AbortError') throw new MicError('busy', 'The microphone is being used by another app. Close it and try again.');
    throw new MicError('other', 'The microphone could not be started.');
  }
}

export interface Recording {
  blob: Blob;
  seconds: number;
  peak: number; // 0..1, loudest sample
}

export class Recorder {
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private chunks: Float32Array[] = [];
  private peak = 0;
  private startedAt = 0;
  onLevel: (level: number) => void = () => undefined;

  get recording() {
    return this.startedAt > 0;
  }

  async start(): Promise<void> {
    const ac = await initAudioContext();
    this.stream = await openMic();
    this.source = ac.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(ac, 'recorder-processor');
    this.chunks = [];
    this.peak = 0;
    this.node.port.onmessage = (e: MessageEvent<{ pcm?: Float32Array; level?: number }>) => {
      if (e.data.pcm) {
        this.chunks.push(e.data.pcm);
        for (const v of e.data.pcm) if (Math.abs(v) > this.peak) this.peak = Math.abs(v);
      }
      if (e.data.level !== undefined) this.onLevel(Math.min(1, e.data.level * 1.6));
    };
    this.source.connect(this.node);
    // the node must reach the destination to be processed in some browsers; keep it silent
    const mute = ac.createGain();
    mute.gain.value = 0;
    this.node.connect(mute).connect(ac.destination);
    this.node.port.postMessage('start');
    this.startedAt = performance.now();
  }

  /** Stop and return a WAV recording. */
  async stop(): Promise<Recording> {
    const ac = ctx!;
    this.node?.port.postMessage('stop');
    await new Promise((r) => setTimeout(r, 120)); // let the last frames arrive
    const seconds = (performance.now() - this.startedAt) / 1000;
    this.release();
    const pcm = concat(this.chunks);
    this.chunks = [];
    const down = downsample(pcm, ac.sampleRate, TARGET_RATE);
    return { blob: encodeWav(down, TARGET_RATE), seconds, peak: this.peak };
  }

  /** Stop without keeping anything. */
  cancel() {
    this.node?.port.postMessage('stop');
    this.release();
    this.chunks = [];
  }

  private release() {
    this.startedAt = 0;
    try {
      this.source?.disconnect();
      this.node?.disconnect();
    } catch {
      /* ignore */
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.source = null;
    this.node = null;
  }
}

function concat(chunks: Float32Array[]): Float32Array {
  const len = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Float32Array(len);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

function downsample(buf: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return buf;
  const ratio = from / to;
  const len = Math.floor(buf.length / ratio);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(buf.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += buf[j];
    out[i] = sum / Math.max(1, end - start);
  }
  return out;
}

function encodeWav(samples: Float32Array, rate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buffer);
  const w = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  let o = 44;
  for (const s of samples) {
    const c = Math.max(-1, Math.min(1, s));
    v.setInt16(o, c < 0 ? c * 0x8000 : c * 0x7fff, true);
    o += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/** A recording that is almost silent: skip AI and ask to try again. */
export const isSilent = (r: Recording) => r.peak < 0.02 || r.seconds < 0.6;
