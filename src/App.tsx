import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FilterState } from './types';
import { filterAndSortPokemon } from './lib/filter';
import { computeDexStats } from './lib/stats';
import { loadTheme, saveTheme } from './lib/storage';
import { useAuth } from './hooks/useAuth';
import { useDex } from './hooks/useDex';
import { Header } from './components/Header';
import { ProgressBar } from './components/ProgressBar';
import { RegionTabs } from './components/RegionTabs';
import { FilterBar } from './components/FilterBar';
import { PokemonGrid } from './components/PokemonGrid';
import { PokemonDetail } from './components/PokemonDetail';
import { LoginModal } from './components/LoginModal';
import { OfflinePanel } from './components/OfflinePanel';
import { Toast, ToastItem } from './components/Toast';

const DEFAULT_FILTER: FilterState = {
  query: '',
  status: 'all',
  category: 'all',
  region: 'all',
  type: 'all',
  sort: 'dex',
};

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [showProgress, setShowProgress] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showOffline, setShowOffline] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterState>(DEFAULT_FILTER);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  const notify = useCallback((message: string, kind: 'info' | 'success' | 'error' = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  const { auth, signIn, signOut, markUnauthorized } = useAuth();
  const dex = useDex({ auth, onUnauthorized: markUnauthorized, notify });

  const stats = useMemo(
    () => computeDexStats(dex.catalog, dex.caughtSet),
    [dex.catalog, dex.caughtSet]
  );

  const filtered = useMemo(
    () => filterAndSortPokemon(dex.catalog, dex.caughtSet, filter),
    [dex.catalog, dex.caughtSet, filter]
  );

  const selectedPokemon = selectedSlug ? dex.bySlug.get(selectedSlug) || null : null;
  const selectedForms = useMemo(() => {
    if (!selectedPokemon) return [];
    return selectedPokemon.relatedSlugs
      .map((s) => dex.bySlug.get(s))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [dex.bySlug, selectedPokemon]);

  const handleSelectRegion = useCallback((region: string) => {
    setFilter((prev) => ({ ...prev, region }));
  }, []);

  const handleLogout = async () => {
    await signOut();
    notify('Logged out (read-only mode).', 'info');
  };

  return (
    <div className="app-shell">
      <Header
        caughtCount={stats.caughtSpecies}
        totalCount={stats.totalSpecies}
        syncState={dex.syncState}
        pendingCount={dex.pendingCount}
        auth={auth}
        theme={theme}
        onToggleProgress={() => setShowProgress((v) => !v)}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenOffline={() => setShowOffline(true)}
        onOpenLogin={() => setShowLogin(true)}
        onLogout={handleLogout}
      />

      <main className="main-content">
        {showProgress && (
          <ProgressBar
            stats={stats}
            activeRegion={filter.region}
            onSelectRegion={handleSelectRegion}
          />
        )}

        <RegionTabs
          activeRegion={filter.region}
          stats={stats}
          onSelectRegion={handleSelectRegion}
        />

        <FilterBar
          filter={filter}
          resultCount={filtered.length}
          totalCount={dex.catalog.length}
          onChange={setFilter}
          onReset={() => setFilter(DEFAULT_FILTER)}
        />

        {dex.loading ? (
          <div className="empty-state">
            <h3>Loading Pokédex…</h3>
            <p>Preparing 1,250 Pokémon entries and forms.</p>
          </div>
        ) : dex.loadError ? (
          <div className="empty-state">
            <h3>Could not load Pokédex data</h3>
            <p>{dex.loadError}</p>
          </div>
        ) : (
          <PokemonGrid
            items={filtered}
            caughtSet={dex.caughtSet}
            canEdit={auth.authenticated}
            resetKey={`${filter.query}|${filter.status}|${filter.category}|${filter.region}|${filter.type}|${filter.sort}`}
            onSelect={setSelectedSlug}
            onToggleCaught={dex.toggleCaught}
            onResetFilters={() => setFilter(DEFAULT_FILTER)}
          />
        )}
      </main>

      {selectedPokemon && (
        <PokemonDetail
          pokemon={selectedPokemon}
          flavorEntries={dex.entries[String(selectedPokemon.speciesId)] || []}
          relatedForms={selectedForms}
          caught={dex.caughtSet.has(selectedPokemon.slug)}
          canEdit={auth.authenticated}
          onClose={() => setSelectedSlug(null)}
          onSelectForm={setSelectedSlug}
          onToggleCaught={dex.toggleCaught}
        />
      )}

      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onSubmit={async (u, p) => {
            await signIn(u, p);
            notify(`Signed in as ${u}. Edit mode enabled!`, 'success');
          }}
        />
      )}

      {showOffline && (
        <OfflinePanel
          isOnline={dex.isOnline}
          syncState={dex.syncState}
          pendingCount={dex.pendingCount}
          lastUpdated={dex.serverDex.updatedAt}
          revision={dex.serverDex.revision}
          artworkStatus={dex.artworkStatus}
          auth={auth}
          onClose={() => setShowOffline(false)}
          onSyncNow={() => {
            void dex.flushPending().then(() => dex.refreshFromServer(false));
          }}
          onWarmArtwork={dex.triggerArtworkWarmup}
          onExport={dex.exportDexJson}
          onImport={dex.importCaughtList}
        />
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
