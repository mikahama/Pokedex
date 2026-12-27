import { AuthState, DexPayload, PendingOp } from '../types';

const KEYS = {
  dex: 'pokedex_cache_v1',
  pending: 'pokedex_pending_ops_v1',
  auth: 'pokedex_auth_v1',
  theme: 'pokedex_theme_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota full or unavailable
  }
}

export function loadCachedDex(): DexPayload | null {
  return readJson<DexPayload | null>(KEYS.dex, null);
}

export function saveCachedDex(payload: DexPayload): void {
  writeJson(KEYS.dex, payload);
}

export function loadPendingOps(): Record<string, PendingOp> {
  return readJson<Record<string, PendingOp>>(KEYS.pending, {});
}

export function savePendingOps(ops: Record<string, PendingOp>): void {
  writeJson(KEYS.pending, ops);
}

export function loadAuthState(): AuthState {
  return readJson<AuthState>(KEYS.auth, {
    authenticated: false,
    username: null,
    token: null,
  });
}

export function saveAuthState(auth: AuthState): void {
  if (!auth.authenticated) {
    try {
      localStorage.removeItem(KEYS.auth);
    } catch {
      // ignore
    }
    return;
  }
  writeJson(KEYS.auth, auth);
}

export function loadTheme(): 'dark' | 'light' {
  try {
    const v = localStorage.getItem(KEYS.theme);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
}
