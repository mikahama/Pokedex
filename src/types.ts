export type FormCategory = 'base' | 'regional' | 'mega' | 'alternate';

export interface PokemonAbility {
  name: string;
  hidden: boolean;
}

export interface PokemonStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export interface PokemonEntry {
  slug: string;
  apiId: number;
  speciesId: number;
  name: string;
  baseName: string;
  formLabel: string | null;
  category: FormCategory;
  isDefault: boolean;
  defaultSlug: string;
  relatedSlugs: string[];
  types: string[];
  stats: PokemonStats;
  height: number; // decimeters
  weight: number; // hectograms
  abilities: PokemonAbility[];
  genus: string;
  generation: number;
  region: string;
  searchText: string;
}

export interface DexFlavorEntry {
  version: string;
  text: string;
}

export type EntriesMap = Record<string, DexFlavorEntry[]>;

export interface ArtworkManifest {
  version: number;
  count: number;
  totalBytes: number;
  files: string[];
}

export interface DexPayload {
  format?: string;
  updatedAt: string | null;
  revision: number;
  caught: string[];
}

export interface PendingOp {
  slug: string;
  caught: boolean;
  ts: number;
}

export interface AuthState {
  authenticated: boolean;
  username: string | null;
  token: string | null;
}

export type StatusFilter = 'all' | 'caught' | 'missing';
export type SortOrder = 'dex' | 'name' | 'caught' | 'missing';

export interface FilterState {
  query: string;
  status: StatusFilter;
  category: 'all' | FormCategory;
  region: string; // 'all' or region name
  type: string; // 'all' or type slug
  sort: SortOrder;
}

export interface ArtworkCacheStatus {
  cached: number;
  total: number;
  warming: boolean;
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'pending' | 'auth-required' | 'error';
