import { useEffect, useRef, useState } from 'react';
import { PokemonEntry } from '../types';
import { PokemonCard } from './PokemonCard';

interface PokemonGridProps {
  items: PokemonEntry[];
  caughtSet: Set<string>;
  canEdit: boolean;
  resetKey: string;
  onSelect: (slug: string) => void;
  onToggleCaught: (slug: string) => void;
  onResetFilters: () => void;
}

const INITIAL_BATCH = 60;
const LOAD_STEP = 60;

export function PokemonGrid({
  items,
  caughtSet,
  canEdit,
  resetKey,
  onSelect,
  onToggleCaught,
  onResetFilters,
}: PokemonGridProps) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Reset pagination when filters/sort change, preserving scroll when toggling a single Pokémon
  useEffect(() => {
    setVisibleCount(INITIAL_BATCH);
  }, [resetKey]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || visibleCount >= items.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(prev + LOAD_STEP, items.length));
        }
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [items.length, visibleCount]);

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <h3>No Pokémon match these filters</h3>
        <p>Try clearing your search term or switching back to all forms and regions.</p>
        <button type="button" className="btn-secondary" onClick={onResetFilters}>
          Reset filters
        </button>
      </div>
    );
  }

  const visible = items.slice(0, visibleCount);

  return (
    <>
      <section className="pokemon-grid" aria-label="Pokémon list">
        {visible.map((p) => (
          <PokemonCard
            key={p.slug}
            pokemon={p}
            caught={caughtSet.has(p.slug)}
            canEdit={canEdit}
            onSelect={onSelect}
            onToggleCaught={onToggleCaught}
          />
        ))}
      </section>

      {visibleCount < items.length && (
        <div ref={sentinelRef} className="grid-sentinel">
          Loading more ({visibleCount} / {items.length})…
        </div>
      )}
    </>
  );
}
