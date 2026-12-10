export function deviceInfo() {
  const ua = navigator.userAgent;
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const os = iPad ? 'iPadOS' : /iPhone|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Other';
  const browser = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Other';
  const type = iPad || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tablet' : /iPhone|Android|Mobile/.test(ua) ? 'phone' : 'desktop';
  return { os, browser, type, w: window.innerWidth, h: window.innerHeight };
}

export const isIOS = () => {
  const d = deviceInfo();
  return d.os === 'iOS' || d.os === 'iPadOS';
};
