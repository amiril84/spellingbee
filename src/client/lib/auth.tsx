import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Me, Prefs } from '../../shared/api';
import { api, ApiError, onSignedOut } from './api';
import { setSpeed } from './audio';

interface AuthCtx {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<Me | null>;
  updatePrefs: (p: Partial<Prefs>) => Promise<void>;
  setMe: (m: Me | null) => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMeState] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const setMe = useCallback((m: Me | null) => {
    setMeState(m);
    if (m) setSpeed(m.prefs.speed ?? 1);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const m = await api<Me>('/me');
      setMe(m);
      return m;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setMe(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [setMe]);

  useEffect(() => {
    void refresh();
    return onSignedOut(() => setMe(null));
  }, [refresh, setMe]);

  const updatePrefs = useCallback(
    async (p: Partial<Prefs>) => {
      const r = await api<{ prefs: Prefs }>('/me', { method: 'PATCH', body: { prefs: p } });
      setMeState((m) => (m ? { ...m, prefs: r.prefs } : m));
      if (p.speed) setSpeed(p.speed);
    },
    [],
  );

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setMe(null);
  }, [setMe]);

  return <Ctx.Provider value={{ me, loading, refresh, updatePrefs, setMe, signOut }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside provider');
  return c;
}
