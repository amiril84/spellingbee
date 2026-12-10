import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export class ApiFail extends Error {
  constructor(public status: ContentfulStatusCode, public code: string, message: string) {
    super(message);
  }
}

export const fail = (status: ContentfulStatusCode, code: string, message: string): never => {
  throw new ApiFail(status, code, message);
};

export const now = () => Date.now();

export function clientIp(c: Context): string {
  return c.req.header('cf-connecting-ip') ?? '0.0.0.0';
}

export function deviceInfo(ua: string | undefined) {
  const s = ua ?? '';
  const os = /iPad|Macintosh.*Mobile/.test(s)
    ? 'iPadOS'
    : /iPhone/.test(s)
      ? 'iOS'
      : /Android/.test(s)
        ? 'Android'
        : /Windows/.test(s)
          ? 'Windows'
          : /Mac OS X/.test(s)
            ? 'macOS'
            : /Linux/.test(s)
              ? 'Linux'
              : 'Other';
  const browser = /Edg\//.test(s)
    ? 'Edge'
    : /CriOS|Chrome\//.test(s)
      ? 'Chrome'
      : /FxiOS|Firefox\//.test(s)
        ? 'Firefox'
        : /Safari\//.test(s)
          ? 'Safari'
          : 'Other';
  const type = os === 'iPadOS' || /Tablet/.test(s) ? 'tablet' : /Mobile|iPhone|Android/.test(s) ? 'phone' : 'desktop';
  return { os, browser, type };
}

/** Start of "today" in WIB (UTC+7), in ms. */
export function startOfDayWib(t = Date.now()): number {
  const off = 7 * 3600_000;
  return Math.floor((t + off) / 86400_000) * 86400_000 - off;
}
