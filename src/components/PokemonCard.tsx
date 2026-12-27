import { memo } from 'react';
import { PokemonEntry } from '../types';
import { formatDexNumber, formatType } from '../lib/filter';
import { PokeballIcon } from './PokeballIcon';

interface PokemonCardProps {
  pokemon: PokemonEntry;
  caught: boolean;
  canEdit: boolean;
  onSelect: (slug: string) => void;
  onToggleCaught: (slug: string) => void;
}

function PokemonCardImpl({ pokemon, caught, canEdit, onSelect, onToggleCaught }: PokemonCardProps) {
  return (
    <article
      className={`poke-card ${caught ? 'caught' : 'uncaught'}`}
      onClick={() => onSelect(pokemon.slug)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(pokemon.slug);
        }
      }}
      aria-label={`${pokemon.name}, ${caught ? 'caught' : 'not caught'}. Tap for details.`}
    >
      <div className="card-top">
        <span className="dex-num">{formatDexNumber(pokemon.speciesId)}</span>

        {canEdit ? (
          <button
            type="button"
            className={`catch-toggle ${caught ? 'caught' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCaught(pokemon.slug);
            }}
            aria-label={caught ? `Unmark ${pokemon.name}` : `Mark ${pokemon.name} as caught`}
            title={caught ? 'Mark as missing' : 'Mark as caught'}
          >
            <PokeballIcon caught={caught} size={18} />
          </button>
        ) : (
          caught && (
            <span className="caught-badge-readonly" title="Caught">
              <PokeballIcon caught size={17} />
            </span>
          )
        )}
      </div>

      <div className="poke-art-wrap">
        <img
          src={`./artwork/${pokemon.slug}.webp`}
          alt={pokemon.name}
          className="poke-art"
          loading="lazy"
          decoding="async"
          width={256}
          height={256}
        />
        {pokemon.category !== 'base' && pokemon.formLabel && (
          <span className={`form-pill ${pokemon.category}`}>{pokemon.formLabel}</span>
        )}
      </div>

      <h3 className="poke-name" title={pokemon.name}>
        {pokemon.name}
      </h3>

      <div className="type-row">
        {pokemon.types.map((t) => (
          <span key={t} className="type-badge" style={{ background: `var(--type-${t})` }}>
            {formatType(t)}
          </span>
        ))}
      </div>
    </article>
  );
}

export const PokemonCard = memo(PokemonCardImpl);
