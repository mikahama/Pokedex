import { FilterState, PokemonEntry } from '../types';

export const REGIONS = [
  'Kanto',
  'Johto',
  'Hoenn',
  'Sinnoh',
  'Unova',
  'Kalos',
  'Alola',
  'Galar',
  'Paldea',
] as const;

export const POKEMON_TYPES = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
] as const;

export const VERSION_LABELS: Record<string, string> = {
  'legends-za': 'Legends: Z-A',
  violet: 'Violet',
  scarlet: 'Scarlet',
  'legends-arceus': 'Legends: Arceus',
  'shining-pearl': 'Shining Pearl',
  'brilliant-diamond': 'Brilliant Diamond',
  shield: 'Shield',
  sword: 'Sword',
  'lets-go-eevee': "Let's Go, Eevee!",
  'lets-go-pikachu': "Let's Go, Pikachu!",
  'ultra-moon': 'Ultra Moon',
  'ultra-sun': 'Ultra Sun',
  moon: 'Moon',
  sun: 'Sun',
  'alpha-sapphire': 'Alpha Sapphire',
  'omega-ruby': 'Omega Ruby',
  y: 'Y',
  x: 'X',
  'white-2': 'White 2',
  'black-2': 'Black 2',
  white: 'White',
  black: 'Black',
  soulsilver: 'SoulSilver',
  heartgold: 'HeartGold',
  platinum: 'Platinum',
  pearl: 'Pearl',
  diamond: 'Diamond',
  leafgreen: 'LeafGreen',
  firered: 'FireRed',
  emerald: 'Emerald',
  sapphire: 'Sapphire',
  ruby: 'Ruby',
  crystal: 'Crystal',
  silver: 'Silver',
  gold: 'Gold',
  yellow: 'Yellow',
  blue: 'Blue',
  red: 'Red',
};

export function formatDexNumber(num: number): string {
  return `#${String(num).padStart(4, '0')}`;
}

export function formatVersion(version: string): string {
  return VERSION_LABELS[version] || version.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatType(type: string): string {
  return type ? type[0].toUpperCase() + type.slice(1) : '';
}

export function filterAndSortPokemon(
  catalog: PokemonEntry[],
  caughtSet: Set<string>,
  filter: FilterState
): PokemonEntry[] {
  const q = filter.query.trim().toLowerCase().replace(/^#/, '');

  const filtered = catalog.filter((p) => {
    if (filter.status === 'caught' && !caughtSet.has(p.slug)) return false;
    if (filter.status === 'missing' && caughtSet.has(p.slug)) return false;
    if (filter.category !== 'all' && p.category !== filter.category) return false;
    if (filter.region !== 'all' && p.region !== filter.region) return false;
    if (filter.type !== 'all' && !p.types.includes(filter.type)) return false;
    if (q && !p.searchText.includes(q)) return false;
    return true;
  });

  if (filter.sort === 'name') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else if (filter.sort === 'caught') {
    filtered.sort((a, b) => {
      const ca = caughtSet.has(a.slug) ? 0 : 1;
      const cb = caughtSet.has(b.slug) ? 0 : 1;
      if (ca !== cb) return ca - cb;
      return a.speciesId - b.speciesId;
    });
  } else if (filter.sort === 'missing') {
    filtered.sort((a, b) => {
      const ca = caughtSet.has(a.slug) ? 1 : 0;
      const cb = caughtSet.has(b.slug) ? 1 : 0;
      if (ca !== cb) return ca - cb;
      return a.speciesId - b.speciesId;
    });
  }
  // 'dex' uses catalog's pre-sorted order (speciesId, default first, then regional/mega/alternate)

  return filtered;
}
