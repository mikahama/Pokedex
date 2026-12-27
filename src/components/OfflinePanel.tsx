import { useEffect, useRef } from 'react';
import { Download, HardDriveDownload, RefreshCw, Upload, X } from 'lucide-react';
import { ArtworkCacheStatus, AuthState, SyncState } from '../types';

interface OfflinePanelProps {
  isOnline: boolean;
  syncState: SyncState;
  pendingCount: number;
  lastUpdated: string | null;
  revision: number;
  artworkStatus: ArtworkCacheStatus;
  auth: AuthState;
  onClose: () => void;
  onSyncNow: () => void;
  onWarmArtwork: () => void;
  onExport: () => void;
  onImport: (slugs: string[]) => Promise<boolean>;
}

export function OfflinePanel({
  isOnline,
  syncState,
  pendingCount,
  lastUpdated,
  revision,
  artworkStatus,
  auth,
  onClose,
  onSyncNow,
  onWarmArtwork,
  onExport,
  onImport,
}: OfflinePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const artPct =
    artworkStatus.total > 0
      ? Math.min(100, Math.round((artworkStatus.cached / artworkStatus.total) * 100))
      : 0;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text) as { caught?: unknown };
      if (!Array.isArray(json.caught)) {
        alert('Invalid dex.json file: expected a { "caught": [...] } object.');
        return;
      }
      const slugs = json.caught.filter((x): x is string => typeof x === 'string');
      await onImport(slugs);
    } catch {
      alert('Could not parse JSON file.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Offline and Sync">
      <div className="modal-sheet narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Offline &amp; Sync</h2>
            <div className="modal-subtitle">
              Manage server sync, offline image caching, and JSON backups.
            </div>
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="offline-card">
          <div className="offline-row">
            <span>Network</span>
            <span style={{ color: isOnline ? 'var(--caught)' : 'var(--accent)' }}>
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <div className="offline-row">
            <span>Sync state</span>
            <span>{syncState}</span>
          </div>
          <div className="offline-row">
            <span>Pending edits</span>
            <span>{pendingCount}</span>
          </div>
          <div className="offline-row">
            <span>Server revision</span>
            <span>#{revision}</span>
          </div>
          {lastUpdated && (
            <div className="offline-row">
              <span>Last updated</span>
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {new Date(lastUpdated).toLocaleString()}
              </span>
            </div>
          )}
          <div className="btn-row" style={{ marginTop: '0.35rem' }}>
            <button type="button" className="btn-secondary" onClick={onSyncNow} disabled={!isOnline}>
              <RefreshCw size={15} />
              <span>Sync now</span>
            </button>
          </div>
        </div>

        <div className="offline-card">
          <div className="offline-row">
            <span>Offline artwork cache</span>
            <span>
              {artworkStatus.total > 0
                ? `${artworkStatus.cached} / ${artworkStatus.total} (${artPct}%)`
                : 'Ready on install'}
            </span>
          </div>
          {artworkStatus.total > 0 && (
            <div className="progress-track" style={{ height: 6 }}>
              <div className="progress-fill subtle" style={{ width: `${artPct}%` }} />
            </div>
          )}
          <p className="hint-text">
            All artwork is bundled locally (~14.5 MB WebP) and warmed in the background into Cache
            Storage so the app works offline immediately after install.
          </p>
          <div className="btn-row">
            <button
              type="button"
              className="btn-secondary"
              onClick={onWarmArtwork}
              disabled={artworkStatus.warming}
            >
              <HardDriveDownload size={15} />
              <span>{artworkStatus.warming ? 'Caching…' : 'Verify / Cache all images'}</span>
            </button>
          </div>
        </div>

        <div className="offline-card">
          <div className="offline-row">
            <span>Backup (dex.json)</span>
          </div>
          <div className="btn-row">
            <button type="button" className="btn-secondary" onClick={onExport}>
              <Download size={15} />
              <span>Export dex.json</span>
            </button>
            {auth.authenticated && (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>Import dex.json</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
