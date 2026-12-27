import { Cloud, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import { AuthState, SyncState } from '../types';
import { PokeballIcon } from './PokeballIcon';

interface HeaderProps {
  caughtCount: number;
  totalCount: number;
  syncState: SyncState;
  pendingCount: number;
  auth: AuthState;
  theme: 'dark' | 'light';
  onToggleProgress: () => void;
  onToggleTheme: () => void;
  onOpenOffline: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
}

const SYNC_LABEL: Record<SyncState, string> = {
  idle: 'Ready',
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline',
  pending: 'Pending sync',
  'auth-required': 'Log in to sync',
  error: 'Sync error',
};

export function Header({
  caughtCount,
  totalCount,
  syncState,
  pendingCount,
  auth,
  theme,
  onToggleProgress,
  onToggleTheme,
  onOpenOffline,
  onOpenLogin,
  onLogout,
}: HeaderProps) {
  const pct = totalCount > 0 ? Math.round((caughtCount / totalCount) * 100) : 0;

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <PokeballIcon caught size={28} className="brand-mark" />
          <div>
            <h1 className="brand-title">Pokédex</h1>
            <div className="brand-subtitle">
              <span className={`status-dot ${syncState}`} />
              <span>
                {auth.authenticated ? SYNC_LABEL[syncState] : `Read-only · ${SYNC_LABEL[syncState]}`}
              </span>
            </div>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="progress-pill"
            onClick={onToggleProgress}
            title="Species caught (any form counts). Click for breakdown."
          >
            <span>
              {caughtCount} / {totalCount}
            </span>
            <span className="progress-pill-pct">{pct}%</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onOpenOffline}
            aria-label="Offline and sync settings"
            title="Offline & Sync"
          >
            <Cloud size={17} />
            {pendingCount > 0 && <span className="badge-count">{pendingCount}</span>}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            title="Toggle light/dark theme"
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {auth.authenticated ? (
            <button
              type="button"
              className="icon-btn authenticated"
              onClick={onLogout}
              title={`Signed in as ${auth.username}. Click to log out.`}
              aria-label="Log out"
            >
              <LogOut size={16} />
              <span className="btn-label-desktop">{auth.username}</span>
            </button>
          ) : (
            <button
              type="button"
              className="icon-btn primary"
              onClick={onOpenLogin}
              title="Log in to edit your Pokédex"
              aria-label="Log in"
            >
              <LogIn size={16} />
              <span className="btn-label-desktop">Log in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
