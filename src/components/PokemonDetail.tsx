import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DexFlavorEntry, PokemonEntry } from '../types';
import { formatDexNumber, formatType, formatVersion } from '../lib/filter';
import { PokeballIcon } from './PokeballIcon';

interface PokemonDetailProps {
  pokemon: PokemonEntry;
  flavorEntries: DexFlavorEntry[];
  relatedForms: PokemonEntry[];
  caught: boolean;
  canEdit: boolean;
  onClose: () => void;
  onSelectForm: (slug: string) => void;
  onToggleCaught: (slug: string) => void;
}

const STAT_META: Array<{ key: keyof PokemonEntry['stats']; label: string }> = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'ATK' },
  { key: 'def', label: 'DEF' },
  { key: 'spa', label: 'SPA' },
  { key: 'spd', label: 'SPD' },
  { key: 'spe', label: 'SPE' },
];

function statColor(val: number): string {
  if (val >= 120) return '#10b981';
  if (val >= 90) return '#22c55e';
  if (val >= 70) return '#eab308';
  if (val >= 50) return '#f97316';
  return '#ef4444';
}

export function PokemonDetail({
  pokemon,
  flavorEntries,
  relatedForms,
  caught,
  canEdit,
  onClose,
  onSelectForm,
  onToggleCaught,
}: PokemonDetailProps) {
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);

  useEffect(() => {
    setSelectedVersionIdx(0);
  }, [pokemon.slug]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const bst =
    pokemon.stats.hp +
    pokemon.stats.atk +
    pokemon.stats.def +
    pokemon.stats.spa +
    pokemon.stats.spd +
    pokemon.stats.spe;

  const activeEntry = flavorEntries[selectedVersionIdx] || flavorEntries[0];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={pokemon.name}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="dex-num">{formatDexNumber(pokemon.speciesId)} · {pokemon.region}</div>
            <h2 className="modal-title">{pokemon.name}</h2>
            {pokemon.genus && <div className="modal-subtitle">{pokemon.genus}</div>}
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="detail-hero">
          <div className="detail-art-box">
            <img
              src={`./artwork/${pokemon.slug}.webp`}
              alt={pokemon.name}
              width={256}
              height={256}
            />
          </div>

          <div className="detail-hero-info">
            <div className="type-row">
              {pokemon.types.map((t) => (
                <span key={t} className="type-badge" style={{ background: `var(--type-${t})` }}>
                  {formatType(t)}
                </span>
              ))}
              {pokemon.category !== 'base' && pokemon.formLabel && (
                <span className="ability-pill">{pokemon.formLabel}</span>
              )}
            </div>

            {canEdit ? (
              <button
                type="button"
                className={`catch-cta ${caught ? 'caught' : ''}`}
                onClick={() => onToggleCaught(pokemon.slug)}
              >
                <PokeballIcon caught={caught} size={20} />
                <span>{caught ? 'Caught!' : 'Mark as Caught'}</span>
              </button>
            ) : (
              <div className="ability-pill" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <PokeballIcon caught={caught} size={16} />
                <span>{caught ? 'Caught' : 'Not caught yet'}</span>
              </div>
            )}
          </div>
        </div>

        <div className="detail-meta-grid">
          <div className="meta-tile">
            <span className="meta-label">Height</span>
            <span className="meta-value">{(pokemon.height / 10).toFixed(1)} m</span>
          </div>
          <div className="meta-tile">
            <span className="meta-label">Weight</span>
            <span className="meta-value">{(pokemon.weight / 10).toFixed(1)} kg</span>
          </div>
          <div className="meta-tile">
            <span className="meta-label">Base Total</span>
            <span className="meta-value">{bst}</span>
          </div>
        </div>

        {relatedForms.length > 1 && (
          <div className="detail-section">
            <h3 className="section-heading">Forms ({relatedForms.length})</h3>
            <div className="forms-strip">
              {relatedForms.map((form) => (
                <button
                  key={form.slug}
                  type="button"
                  className={`form-chip-btn ${form.slug === pokemon.slug ? 'active' : ''}`}
                  onClick={() => onSelectForm(form.slug)}
                >
                  <img src={`./artwork/${form.slug}.webp`} alt={form.name} loading="lazy" />
                  <span>{form.isDefault ? 'Base' : form.formLabel || form.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="detail-section">
          <h3 className="section-heading">Abilities</h3>
          <div className="abilities-row">
            {pokemon.abilities.map((ab) => (
              <span key={ab.name + (ab.hidden ? '-h' : '')} className={`ability-pill ${ab.hidden ? 'hidden' : ''}`}>
                {ab.name}
                {ab.hidden ? ' (Hidden)' : ''}
              </span>
            ))}
          </div>
        </div>

        <div className="detail-section">
          <h3 className="section-heading">
            <span>Base Stats</span>
            <span>BST {bst}</span>
          </h3>
          <div className="stats-list">
            {STAT_META.map(({ key, label }) => {
              const val = pokemon.stats[key];
              const pct = Math.min(100, Math.round((val / 200) * 100));
              return (
                <div key={key} className="stat-row">
                  <span className="stat-name">{label}</span>
                  <span className="stat-val">{val}</span>
                  <div className="stat-bar-bg">
                    <div
                      className="stat-bar-fill"
                      style={{ width: `${pct}%`, background: statColor(val) }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {flavorEntries.length > 0 && (
          <div className="detail-section">
            <h3 className="section-heading">Pokédex Entries</h3>
            <div className="chip-row">
              {flavorEntries.map((entry, idx) => (
                <button
                  key={entry.version}
                  type="button"
                  className={`chip ${idx === selectedVersionIdx ? 'active' : ''}`}
                  onClick={() => setSelectedVersionIdx(idx)}
                >
                  {formatVersion(entry.version)}
                </button>
              ))}
            </div>
            {activeEntry && <p className="flavor-box">{activeEntry.text}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
