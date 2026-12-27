import { FormCategory, PokemonEntry } from '../types';
import { REGIONS } from './filter';

export interface RegionProgress {
  caught: number;
  total: number;
  pct: number;
}

export interface DexStats {
  totalSpecies: number;
  caughtSpecies: number;
  caughtSpeciesIds: Set<number>;
  speciesPct: number;
  totalForms: number;
  caughtForms: number;
  byRegion: Record<string, RegionProgress>;
  byCategory: Record<FormCategory, { caught: number; total: number }>;
}

/**
 * Computes Pokédex-style species counts (any caught form counts the species as caught)
 * alongside individual form counts for the breakdown panel.
 */
export function computeDexStats(catalog: PokemonEntry[], caughtSet: Set<string>): DexStats {
  const allSpeciesIds = new Set<number>();
  const caughtSpeciesIds = new Set<number>();
  const regionTotal: Record<string, Set<number>> = {};
  const regionCaught: Record<string, Set<number>> = {};

  for (const r of REGIONS) {
    regionTotal[r] = new Set<number>();
    regionCaught[r] = new Set<number>();
  }

  const byCategory: Record<FormCategory, { caught: number; total: number }> = {
    base: { caught: 0, total: 0 },
    regional: { caught: 0, total: 0 },
    mega: { caught: 0, total: 0 },
    alternate: { caught: 0, total: 0 },
  };

  let caughtForms = 0;

  for (const p of catalog) {
    const isCaught = caughtSet.has(p.slug);
    allSpeciesIds.add(p.speciesId);

    if (regionTotal[p.region]) {
      regionTotal[p.region].add(p.speciesId);
    }

    byCategory[p.category].total++;
    if (isCaught) {
      caughtForms++;
      caughtSpeciesIds.add(p.speciesId);
      byCategory[p.category].caught++;
      if (regionCaught[p.region]) {
        regionCaught[p.region].add(p.speciesId);
      }
    }
  }

  const byRegion: Record<string, RegionProgress> = {};
  for (const r of REGIONS) {
    const total = regionTotal[r].size;
    const caught = regionCaught[r].size;
    byRegion[r] = {
      caught,
      total,
      pct: total > 0 ? (caught / total) * 100 : 0,
    };
  }

  const totalSpecies = allSpeciesIds.size;
  const caughtSpecies = caughtSpeciesIds.size;

  return {
    totalSpecies,
    caughtSpecies,
    caughtSpeciesIds,
    speciesPct: totalSpecies > 0 ? (caughtSpecies / totalSpecies) * 100 : 0,
    totalForms: catalog.length,
    caughtForms,
    byRegion,
    byCategory,
  };
}
