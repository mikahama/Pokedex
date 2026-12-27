import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArtworkCacheStatus,
  AuthState,
  DexPayload,
  EntriesMap,
  PendingOp,
  PokemonEntry,
  SyncState,
} from '../types';
import { ApiError, fetchServerDex, pushOps, replaceDex } from '../lib/api';
import { loadCachedDex, loadPendingOps, saveCachedDex, savePendingOps } from '../lib/storage';

interface UseDexOptions {
  auth: AuthState;
  onUnauthorized: () => void;
  notify: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}

export function useDex({ auth, onUnauthorized, notify }: UseDexOptions) {
  const [catalog, setCatalog] = useState<PokemonEntry[]>([]);
  const [entries, setEntries] = useState<EntriesMap>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [serverDex, setServerDex] = useState<DexPayload>(() => {
    return (
      loadCachedDex() || {
        format: 'pokeapi-slugs-v1',
        updatedAt: null,
        revision: 0,
        caught: [],
      }
    );
  });

  const [pendingOps, setPendingOps] = useState<Record<string, PendingOp>>(() => loadPendingOps());
  const [syncState, setSyncState] = useState<SyncState>(() =>
    navigator.onLine ? 'idle' : 'offline'
  );
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [artworkStatus, setArtworkStatus] = useState<ArtworkCacheStatus>({
    cached: 0,
    total: 0,
    warming: false,
  });

  const flushingRef = useRef(false);
  const flushTimerRef = useRef<number | null>(null);
  const pendingRef = useRef(pendingOps);
  pendingRef.current = pendingOps;

  const authRef = useRef(auth);
  authRef.current = auth;

  // Load static catalog & dex entries JSON (precached by SW)
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('./data/catalog.json').then((r) => {
        if (!r.ok) throw new Error('Failed to load catalog.json');
        return r.json() as Promise<PokemonEntry[]>;
      }),
      fetch('./data/entries.json').then((r) => {
        if (!r.ok) throw new Error('Failed to load entries.json');
        return r.json() as Promise<EntriesMap>;
      }),
    ])
      .then(([cat, ent]) => {
        if (cancelled) return;
        setCatalog(cat);
        setEntries(ent);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load Pokédex data');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch latest server dex.json
  const refreshFromServer = useCallback(async (silent = false) => {
    if (!navigator.onLine) {
      setSyncState('offline');
      return;
    }
    if (!silent) setSyncState('syncing');
    try {
      const data = await fetchServerDex();
      setServerDex(data);
      saveCachedDex(data);
      const pendingCount = Object.keys(pendingRef.current).length;
      setSyncState(pendingCount > 0 ? 'pending' : 'synced');
    } catch {
      setSyncState(Object.keys(pendingRef.current).length > 0 ? 'pending' : 'offline');
    }
  }, []);

  useEffect(() => {
    refreshFromServer(true);
  }, [refreshFromServer]);

  // Flush pending toggle operations to api.php
  const flushPending = useCallback(async () => {
    const opsList = Object.values(pendingRef.current);
    if (opsList.length === 0) {
      setSyncState(navigator.onLine ? 'synced' : 'offline');
      return;
    }
    if (!navigator.onLine) {
      setSyncState('offline');
      return;
    }
    if (!authRef.current.authenticated) {
      setSyncState('auth-required');
      return;
    }
    if (flushingRef.current) return;

    flushingRef.current = true;
    setSyncState('syncing');
    try {
      const snapshotTs = new Map(opsList.map((o) => [o.slug, o.ts]));
      const updated = await pushOps(opsList, authRef.current.token);
      setServerDex(updated);
      saveCachedDex(updated);

      // Remove only ops that weren't modified again while the request was in flight
      setPendingOps((prev) => {
        const next: Record<string, PendingOp> = {};
        for (const [slug, op] of Object.entries(prev)) {
          const sentTs = snapshotTs.get(slug);
          if (sentTs === undefined || op.ts > sentTs) {
            next[slug] = op;
          }
        }
        savePendingOps(next);
        const remaining = Object.keys(next).length;
        setSyncState(remaining > 0 ? 'pending' : 'synced');
        return next;
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSyncState('auth-required');
        onUnauthorized();
        notify('Session expired. Log in again to sync your pending changes.', 'error');
      } else {
        setSyncState(navigator.onLine ? 'pending' : 'offline');
      }
    } finally {
      flushingRef.current = false;
    }
  }, [notify, onUnauthorized]);

  const scheduleFlush = useCallback(
    (delayMs = 450) => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
      flushTimerRef.current = window.setTimeout(() => {
        flushTimerRef.current = null;
        void flushPending();
      }, delayMs);
    },
    [flushPending]
  );

  // Sync automatically when back online, tab becomes visible, or user logs in
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void flushPending().then(() => refreshFromServer(true));
    };
    const onOffline = () => {
      setIsOnline(false);
      setSyncState('offline');
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        if (Object.keys(pendingRef.current).length > 0 && authRef.current.authenticated) {
          void flushPending();
        } else {
          void refreshFromServer(true);
        }
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [flushPending, refreshFromServer]);

  useEffect(() => {
    if (auth.authenticated && Object.keys(pendingRef.current).length > 0 && navigator.onLine) {
      void flushPending();
    }
  }, [auth.authenticated, flushPending]);

  // Listen to SW artwork cache progress
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        cached?: number;
        total?: number;
        warming?: boolean;
      };
      if (data?.type === 'ARTWORK_PROGRESS') {
        setArtworkStatus({
          cached: data.cached ?? 0,
          total: data.total ?? 0,
          warming: Boolean(data.warming),
        });
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    navigator.serviceWorker.ready.then((reg) => {
      reg.active?.postMessage({ type: 'GET_ARTWORK_STATUS' });
    });
    return () => {
      navigator.serviceWorker.removeEventListener('message', onMessage);
    };
  }, []);

  const triggerArtworkWarmup = useCallback(() => {
    if (!('serviceWorker' in navigator)) {
      notify('Service Worker is active in production builds.', 'info');
      return;
    }
    navigator.serviceWorker.ready.then((reg) => {
      reg.active?.postMessage({ type: 'WARM_ARTWORK' });
    });
  }, [notify]);

  // Effective caught set = server caught overlaid with pending offline ops
  const caughtSet = useMemo(() => {
    const set = new Set(serverDex.caught);
    for (const op of Object.values(pendingOps)) {
      if (op.caught) set.add(op.slug);
      else set.delete(op.slug);
    }
    return set;
  }, [serverDex.caught, pendingOps]);

  const bySlug = useMemo(() => {
    const map = new Map<string, PokemonEntry>();
    for (const p of catalog) map.set(p.slug, p);
    return map;
  }, [catalog]);

  const toggleCaught = useCallback(
    (slug: string) => {
      if (!auth.authenticated) {
        notify('Log in to update your Pokédex.', 'info');
        return;
      }
      const nextCaught = !caughtSet.has(slug);
      const entry = bySlug.get(slug);
      setPendingOps((prev) => {
        const next = {
          ...prev,
          [slug]: { slug, caught: nextCaught, ts: Date.now() },
        };
        savePendingOps(next);
        return next;
      });
      setSyncState(navigator.onLine ? 'pending' : 'offline');
      if (entry) {
        notify(
          nextCaught ? `Caught ${entry.name}!` : `Unmarked ${entry.name}`,
          nextCaught ? 'success' : 'info'
        );
      }
      if (navigator.onLine) {
        scheduleFlush();
      }
    },
    [auth.authenticated, bySlug, caughtSet, notify, scheduleFlush]
  );

  const importCaughtList = useCallback(
    async (slugs: string[]) => {
      if (!auth.authenticated) {
        notify('Log in to import a Pokédex list.', 'error');
        return false;
      }
      const validSet = new Set(catalog.map((c) => c.slug));
      const clean = [...new Set(slugs.filter((s) => typeof s === 'string' && validSet.has(s)))];
      setSyncState('syncing');
      try {
        const updated = await replaceDex(clean, auth.token);
        setServerDex(updated);
        saveCachedDex(updated);
        setPendingOps({});
        savePendingOps({});
        setSyncState('synced');
        notify(`Imported ${updated.caught.length} Pokémon.`, 'success');
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized();
          setSyncState('auth-required');
        } else {
          setSyncState('error');
        }
        notify(err instanceof Error ? err.message : 'Import failed', 'error');
        return false;
      }
    },
    [auth.authenticated, auth.token, catalog, notify, onUnauthorized]
  );

  const exportDexJson = useCallback(() => {
    const sorted = [...caughtSet].sort();
    const payload: DexPayload = {
      format: 'pokeapi-slugs-v1',
      updatedAt: new Date().toISOString(),
      revision: serverDex.revision,
      caught: sorted,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dex.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported dex.json backup.', 'success');
  }, [caughtSet, notify, serverDex.revision]);

  return {
    catalog,
    entries,
    bySlug,
    loading,
    loadError,
    caughtSet,
    serverDex,
    pendingCount: Object.keys(pendingOps).length,
    syncState,
    isOnline,
    artworkStatus,
    toggleCaught,
    flushPending,
    refreshFromServer,
    triggerArtworkWarmup,
    importCaughtList,
    exportDexJson,
  };
}
