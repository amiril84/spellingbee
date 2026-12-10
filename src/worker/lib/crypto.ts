const enc = new TextEncoder();

export function randomId(bytes = 12): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function randomToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomDigits(n = 6): string {
  // rejection sampling for a uniform distribution
  let out = '';
  while (out.length < n) {
    const b = crypto.getRandomValues(new Uint8Array(16));
    for (const x of b) if (x < 250 && out.length < n) out += String(x % 10);
  }
  return out;
}

const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
export function inviteCode(): string {
  const pick = (n: number) => {
    let s = '';
    while (s.length < n) {
      for (const x of crypto.getRandomValues(new Uint8Array(16))) {
        if (x < 248 && s.length < n) s += INVITE_ALPHABET[x % INVITE_ALPHABET.length];
      }
    }
    return s;
  };
  return `SB-${pick(4)}-${pick(4)}`;
}

/** Canonical form for comparing invite codes typed by people. */
export function normaliseInvite(code: string): string {
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = c.startsWith('SB') ? c.slice(2) : c;
  return body.length === 8 ? `SB-${body.slice(0, 4)}-${body.slice(4)}` : code.trim().toUpperCase();
}

export async function sha256Hex(s: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function hmacHex(secret: string, s: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(s));
  return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Constant-time string comparison for equal-length hex digests. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
