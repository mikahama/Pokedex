import { FormCategory } from '../types';
import { REGIONS } from '../lib/filter';
import { DexStats } from '../lib/stats';

interface ProgressBarProps {
  stats: DexStats;
  activeRegion: string;
  onSelectRegion: (region: string) => void;
}

const CATEGORY_LABELS: Array<{ key: FormCategory; label: string }> = [
  { key: 'base', label: 'Base Forms' },
  { key: 'regional', label: 'Regional' },
  { key: 'mega', label: 'Mega / Primal' },
  { key: 'alternate', label: 'Alternate' },
];

export function ProgressBar({ stats, activeRegion, onSelectRegion }: ProgressBarProps) {
  const pct = stats.speciesPct.toFixed(1);

  return (
    <section className="progress-panel" aria-label="Completion breakdown">
      <div className="progress-main-row">
        <div className="progress-label-row">
          <span>Overall Pokédex (Species)</span>
          <span>
            {stats.caughtSpecies} / {stats.totalSpecies} ({pct}%)
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <p className="hint-text">
          Having any form (regional, Mega, or alternate) counts that species as caught.
        </p>
      </div>

      <div className="progress-region-label">By Region (Species)</div>
      <div className="progress-grid">
        {REGIONS.map((region) => {
          const s = stats.byRegion[region];
          const p = Math.round(s.pct);
          return (
            <button
              key={region}
              type="button"
              className={`progress-stat-card clickable ${
                activeRegion === region ? 'active-region' : ''
              }`}
              onClick={() => onSelectRegion(activeRegion === region ? 'all' : region)}
            >
              <div className="progress-stat-top">
                <span>{region}</span>
                <span>
                  {s.caught}/{s.total}
                </span>
              </div>
              <div className="progress-track" style={{ height: 5 }}>
                <div className="progress-fill subtle" style={{ width: `${p}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      <div className="progress-region-label">
        Individual Forms ({stats.caughtForms}/{stats.totalForms})
      </div>
      <div className="progress-grid">
        {CATEGORY_LABELS.map(({ key, label }) => {
          const s = stats.byCategory[key];
          const p = s.total > 0 ? Math.round((s.caught / s.total) * 100) : 0;
          return (
            <div key={key} className="progress-stat-card">
              <div className="progress-stat-top">
                <span>{label}</span>
                <span>
                  {s.caught}/{s.total}
                </span>
              </div>
              <div className="progress-track" style={{ height: 5 }}>
                <div className="progress-fill subtle" style={{ width: `${p}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
