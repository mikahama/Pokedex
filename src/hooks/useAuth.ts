import { useCallback, useEffect, useState } from 'react';
import { AuthState } from '../types';
import { checkSession, login as apiLogin, logout as apiLogout } from '../lib/api';
import { loadAuthState, saveAuthState } from '../lib/storage';

export function useAuth() {
  const [auth, setAuth] = useState<AuthState>(() => loadAuthState());

  // Verify existing token/cookie when online
  useEffect(() => {
    if (!navigator.onLine) return;
    let cancelled = false;
    checkSession(auth.token)
      .then((res) => {
        if (cancelled) return;
        if (res.authenticated && res.username) {
          const next: AuthState = {
            authenticated: true,
            username: res.username,
            token: auth.token,
          };
          setAuth(next);
          saveAuthState(next);
        } else if (auth.authenticated) {
          // Session expired on server; clear auth so UI shows read-only/re-login prompt
          const next: AuthState = { authenticated: false, username: null, token: null };
          setAuth(next);
          saveAuthState(next);
        }
      })
      .catch(() => {
        // Ignore network errors / offline / static preview
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    const res = await apiLogin(username, password);
    const next: AuthState = {
      authenticated: true,
      username: res.username,
      token: res.token,
    };
    setAuth(next);
    saveAuthState(next);
    return next;
  }, []);

  const signOut = useCallback(async () => {
    const prevToken = auth.token;
    const next: AuthState = { authenticated: false, username: null, token: null };
    setAuth(next);
    saveAuthState(next);
    await apiLogout(prevToken);
  }, [auth.token]);

  const markUnauthorized = useCallback(() => {
    const next: AuthState = { authenticated: false, username: null, token: null };
    setAuth(next);
    saveAuthState(next);
  }, []);

  return { auth, signIn, signOut, markUnauthorized };
}
