export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

type Json = Record<string, unknown> | unknown[];

const listeners = new Set<() => void>();
export const onSignedOut = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export async function api<T>(path: string, opts: { method?: string; body?: Json | FormData; signal?: AbortSignal } = {}): Promise<T> {
  const method = opts.method ?? (opts.body ? 'POST' : 'GET');
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) body = opts.body;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  if (method !== 'GET') headers['X-SB'] = '1';
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method, headers, body, credentials: 'same-origin', signal: opts.signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'offline', "We couldn't reach the server. Check your internet connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth')) listeners.forEach((fn) => fn());
    throw new ApiError(res.status, data.error ?? 'error', data.message ?? 'Something went wrong. Please try again.');
  }
  return data as T;
}

/** Retry on network / 5xx errors with backoff (1s, 3s). */
export async function apiRetry<T>(path: string, opts: Parameters<typeof api>[1], delays = [1000, 3000]): Promise<T> {
  let last: unknown;
  for (let i = 0; i <= delays.length; i++) {
    try {
      return await api<T>(path, opts);
    } catch (e) {
      last = e;
      const retriable = e instanceof ApiError && (e.status === 0 || e.status >= 500);
      if (!retriable || i === delays.length) throw e;
      await new Promise((r) => setTimeout(r, delays[i]));
    }
  }
  throw last;
}
