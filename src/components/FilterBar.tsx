import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { FilterState, FormCategory, SortOrder, StatusFilter } from '../types';
import { POKEMON_TYPES, formatType } from '../lib/filter';

interface FilterBarProps {
  filter: FilterState;
  resultCount: number;
  totalCount: number;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

const DEFAULT_FILTER: FilterState = {
  query: '',
  status: 'all',
  category: 'all',
  region: 'all',
  type: 'all',
  sort: 'dex',
};

export function FilterBar({ filter, resultCount, totalCount, onChange, onReset }: FilterBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const hasActiveFilters =
    filter.query !== '' ||
    filter.status !== DEFAULT_FILTER.status ||
    filter.category !== DEFAULT_FILTER.category ||
    filter.region !== DEFAULT_FILTER.region ||
    filter.type !== DEFAULT_FILTER.type ||
    filter.sort !== DEFAULT_FILTER.sort;

  const setField = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onChange({ ...filter, [key]: value });
  };

  const advancedCount =
    (filter.type !== 'all' ? 1 : 0) + (filter.sort !== 'dex' ? 1 : 0);

  return (
    <section className="filter-bar" aria-label="Search and filters">
      <div className="search-row">
        <div className="search-input-wrap">
          <Search size={17} className="search-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Search name, #number, form, or species…"
            value={filter.query}
            onChange={(e) => setField('query', e.target.value)}
            aria-label="Search Pokémon"
          />
          {filter.query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setField('query', '')}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          className={`icon-btn ${showAdvanced || advancedCount > 0 ? 'primary' : ''}`}
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          aria-label="Toggle advanced filters"
        >
          <SlidersHorizontal size={16} />
          <span className="btn-label-desktop">Filters</span>
          {advancedCount > 0 && <span className="badge-count">{advancedCount}</span>}
        </button>
      </div>

      <div className="chip-row" role="tablist" aria-label="Quick filters">
        {(['all', 'caught', 'missing'] as StatusFilter[]).map((status) => (
          <button
            key={status}
            type="button"
            className={`chip ${status === 'caught' ? 'caught-chip' : ''} ${
              filter.status === status ? 'active' : ''
            }`}
            onClick={() => setField('status', status)}
          >
            {status === 'all' ? 'All' : status === 'caught' ? 'Caught' : 'Missing'}
          </button>
        ))}

        {(['base', 'regional', 'mega', 'alternate'] as FormCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            className={`chip ${filter.category === cat ? 'active' : ''}`}
            onClick={() => setField('category', filter.category === cat ? 'all' : cat)}
          >
            {cat === 'base'
              ? 'Base'
              : cat === 'regional'
                ? 'Regional'
                : cat === 'mega'
                  ? 'Mega'
                  : 'Alt Forms'}
          </button>
        ))}
      </div>

      {showAdvanced && (
        <div className="advanced-filters">
          <div className="field-group">
            <label htmlFor="filter-type">Type</label>
            <select
              id="filter-type"
              value={filter.type}
              onChange={(e) => setField('type', e.target.value)}
            >
              <option value="all">All types</option>
              {POKEMON_TYPES.map((t) => (
                <option key={t} value={t}>
                  {formatType(t)}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="filter-sort">Sort by</label>
            <select
              id="filter-sort"
              value={filter.sort}
              onChange={(e) => setField('sort', e.target.value as SortOrder)}
            >
              <option value="dex">Dex number</option>
              <option value="name">Name (A–Z)</option>
              <option value="caught">Caught first</option>
              <option value="missing">Missing first</option>
            </select>
          </div>
        </div>
      )}

      <div className="results-meta">
        <span>
          Showing {resultCount} of {totalCount} entries
        </span>
        {hasActiveFilters && (
          <button type="button" className="link-btn" onClick={onReset}>
            Reset filters
          </button>
        )}
      </div>
    </section>
  );
}
