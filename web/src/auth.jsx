import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from './lib/api.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [config, setConfig] = useState(null);
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0); // bump to make pages refetch

  useEffect(() => {
    (async () => {
      try { setConfig(await api('/config')); } catch { /* server down */ }
      if (tokenStore.get()) {
        try { setUser(await api('/me')); } catch { tokenStore.set(null); }
      }
      setReady(true);
    })();
  }, []);

  const signIn = useCallback((token, u) => { tokenStore.set(token); setUser(u); }, []);
  const signOut = useCallback(async () => {
    try { await api('/logout', { method: 'POST' }); } catch { /* ignore */ }
    tokenStore.set(null);
    setUser(null);
  }, []);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  return (
    <AuthCtx.Provider value={{ user, setUser, config, ready, signIn, signOut, version, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}
