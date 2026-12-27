import { useEffect, useRef } from 'react';
import { REGIONS } from '../lib/filter';
import { DexStats } from '../lib/stats';

interface RegionTabsProps {
  activeRegion: string;
  stats: DexStats;
  onSelectRegion: (region: string) => void;
}

export function RegionTabs({ activeRegion, stats, onSelectRegion }: RegionTabsProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeRegion]);

  const activeProgress =
    activeRegion === 'all'
      ? { caught: stats.caughtSpecies, total: stats.totalSpecies, pct: stats.speciesPct }
      : stats.byRegion[activeRegion] || { caught: 0, total: 0, pct: 0 };

  return (
    <section className="region-tabs-section" aria-label="Regions">
      <div className="region-tabs" role="tablist" aria-label="Browse Pokémon by region">
        <button
          ref={activeRegion === 'all' ? activeRef : null}
          type="button"
          role="tab"
          aria-selected={activeRegion === 'all'}
          className={`region-tab ${activeRegion === 'all' ? 'active' : ''}`}
          onClick={() => onSelectRegion('all')}
        >
          <span className="region-tab-name">All</span>
          <span className="region-tab-count">
            {stats.caughtSpecies}/{stats.totalSpecies}
          </span>
          <span className="region-tab-bar">
            <span className="region-tab-bar-fill" style={{ width: `${stats.speciesPct}%` }} />
          </span>
        </button>

        {REGIONS.map((region) => {
          const p = stats.byRegion[region] || { caught: 0, total: 0, pct: 0 };
          const isActive = activeRegion === region;
          return (
            <button
              key={region}
              ref={isActive ? activeRef : null}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`region-tab ${isActive ? 'active' : ''} ${
                p.total > 0 && p.caught === p.total ? 'complete' : ''
              }`}
              onClick={() => onSelectRegion(region)}
            >
              <span className="region-tab-name">{region}</span>
              <span className="region-tab-count">
                {p.caught}/{p.total}
              </span>
              <span className="region-tab-bar">
                <span className="region-tab-bar-fill" style={{ width: `${p.pct}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      {activeRegion !== 'all' && (
        <div className="region-summary-banner">
          <div className="region-summary-top">
            <span className="region-summary-title">{activeRegion} Pokédex</span>
            <span className="region-summary-stats">
              {activeProgress.caught} / {activeProgress.total} species ({activeProgress.pct.toFixed(1)}%)
            </span>
          </div>
          <div className="progress-track" style={{ height: 6 }}>
            <div className="progress-fill" style={{ width: `${activeProgress.pct}%` }} />
          </div>
        </div>
      )}
    </section>
  );
}
