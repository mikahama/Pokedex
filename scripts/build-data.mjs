import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, '.cache');
const OUT_DATA_DIR = path.join(ROOT, 'public', 'data');

const CONCURRENCY = 16;

const GENERATION_MAP = {
  'generation-i': { num: 1, region: 'Kanto' },
  'generation-ii': { num: 2, region: 'Johto' },
  'generation-iii': { num: 3, region: 'Hoenn' },
  'generation-iv': { num: 4, region: 'Sinnoh' },
  'generation-v': { num: 5, region: 'Unova' },
  'generation-vi': { num: 6, region: 'Kalos' },
  'generation-vii': { num: 7, region: 'Alola' },
  'generation-viii': { num: 8, region: 'Galar' },
  'generation-ix': { num: 9, region: 'Paldea' },
};

// Preferred game version order (newest first) for compacting/displaying dex entries
const VERSION_ORDER = [
  'legends-za',
  'violet',
  'scarlet',
  'legends-arceus',
  'shining-pearl',
  'brilliant-diamond',
  'shield',
  'sword',
  'lets-go-eevee',
  'lets-go-pikachu',
  'ultra-moon',
  'ultra-sun',
  'moon',
  'sun',
  'alpha-sapphire',
  'omega-ruby',
  'y',
  'x',
  'white-2',
  'black-2',
  'white',
  'black',
  'soulsilver',
  'heartgold',
  'platinum',
  'pearl',
  'diamond',
  'leafgreen',
  'firered',
  'emerald',
  'sapphire',
  'ruby',
  'crystal',
  'silver',
  'gold',
  'yellow',
  'blue',
  'red',
];
const VERSION_RANK = new Map(VERSION_ORDER.map((v, i) => [v, i]));

// Explicitly curated alternate forms (outside base default varieties, regional forms, and megas/primals)
const ALLOWED_ALTERNATES = new Set([
  // Gen 3
  'deoxys-attack',
  'deoxys-defense',
  'deoxys-speed',
  'castform-sunny',
  'castform-rainy',
  'castform-snowy',
  // Gen 4
  'wormadam-sandy',
  'wormadam-trash',
  'rotom-heat',
  'rotom-wash',
  'rotom-frost',
  'rotom-fan',
  'rotom-mow',
  'giratina-origin',
  'shaymin-sky',
  // Gen 5
  'basculin-blue-striped',
  'basculin-white-striped',
  'darmanitan-zen',
  'tornadus-therian',
  'thundurus-therian',
  'landorus-therian',
  'kyurem-black',
  'kyurem-white',
  'keldeo-resolute',
  'meloetta-pirouette',
  // Gen 6
  'greninja-ash',
  'floette-eternal',
  'meowstic-female',
  'aegislash-blade',
  'zygarde-10',
  'zygarde-complete',
  'hoopa-unbound',
  // Gen 7
  'oricorio-pom-pom',
  'oricorio-pau',
  'oricorio-sensu',
  'lycanroc-midnight',
  'lycanroc-dusk',
  'wishiwashi-school',
  'necrozma-dusk',
  'necrozma-dawn',
  'necrozma-ultra',
  // Gen 8
  'toxtricity-low-key',
  'eiscue-noice',
  'indeedee-female',
  'morpeko-hangry',
  'zacian-crowned',
  'zamazenta-crowned',
  'eternatus-eternamax',
  'urshifu-rapid-strike',
  'zarude-dada',
  'calyrex-ice',
  'calyrex-shadow',
  // Hisui / Gen 8.5
  'dialga-origin',
  'palkia-origin',
  'basculegion-female',
  'enamorus-therian',
  // Gen 9
  'oinkologne-female',
  'maushold-family-of-three',
  'palafin-hero',
  'tatsugiri-droopy',
  'tatsugiri-stretchy',
  'dudunsparce-three-segment',
  'gimmighoul-roaming',
  'ursaluna-bloodmoon',
  'ogerpon-wellspring-mask',
  'ogerpon-hearthflame-mask',
  'ogerpon-cornerstone-mask',
  'terapagos-terastal',
  'terapagos-stellar',
]);

const FORM_LABEL_OVERRIDES = {
  'deoxys-normal': 'Normal',
  'deoxys-attack': 'Attack',
  'deoxys-defense': 'Defense',
  'deoxys-speed': 'Speed',
  'wormadam-plant': 'Plant Cloak',
  'wormadam-sandy': 'Sandy Cloak',
  'wormadam-trash': 'Trash Cloak',
  'giratina-altered': 'Altered',
  'giratina-origin': 'Origin',
  'shaymin-land': 'Land',
  'shaymin-sky': 'Sky',
  'dialga-origin': 'Origin',
  'palkia-origin': 'Origin',
  'castform-sunny': 'Sunny',
  'castform-rainy': 'Rainy',
  'castform-snowy': 'Snowy',
  'rotom-heat': 'Heat',
  'rotom-wash': 'Wash',
  'rotom-frost': 'Frost',
  'rotom-fan': 'Fan',
  'rotom-mow': 'Mow',
  'basculin-red-striped': 'Red-Striped',
  'basculin-blue-striped': 'Blue-Striped',
  'basculin-white-striped': 'White-Striped',
  'darmanitan-standard': 'Standard',
  'darmanitan-zen': 'Zen',
  'darmanitan-galar-zen': 'Galarian Zen',
  'tornadus-incarnate': 'Incarnate',
  'tornadus-therian': 'Therian',
  'thundurus-incarnate': 'Incarnate',
  'thundurus-therian': 'Therian',
  'landorus-incarnate': 'Incarnate',
  'landorus-therian': 'Therian',
  'enamorus-incarnate': 'Incarnate',
  'enamorus-therian': 'Therian',
  'kyurem-black': 'Black',
  'kyurem-white': 'White',
  'keldeo-ordinary': 'Ordinary',
  'keldeo-resolute': 'Resolute',
  'meloetta-aria': 'Aria',
  'meloetta-pirouette': 'Pirouette',
  'greninja-ash': 'Ash-Greninja',
  'floette-eternal': 'Eternal Flower',
  'meowstic-male': 'Male',
  'meowstic-female': 'Female',
  'aegislash-shield': 'Shield',
  'aegislash-blade': 'Blade',
  'zygarde-10': '10%',
  'zygarde-50': '50%',
  'zygarde-complete': 'Complete',
  'hoopa-unbound': 'Unbound',
  'oricorio-baile': 'Baile',
  'oricorio-pom-pom': 'Pom-Pom',
  'oricorio-pau': "Pa'u",
  'oricorio-sensu': 'Sensu',
  'lycanroc-midday': 'Midday',
  'lycanroc-midnight': 'Midnight',
  'lycanroc-dusk': 'Dusk',
  'wishiwashi-solo': 'Solo',
  'wishiwashi-school': 'School',
  'mimikyu-disguised': 'Disguised',
  'necrozma-dusk': 'Dusk Mane',
  'necrozma-dawn': 'Dawn Wings',
  'necrozma-ultra': 'Ultra',
  'toxtricity-amped': 'Amped',
  'toxtricity-low-key': 'Low Key',
  'eiscue-ice': 'Ice Face',
  'eiscue-noice': 'Noice Face',
  'indeedee-male': 'Male',
  'indeedee-female': 'Female',
  'morpeko-full-belly': 'Full Belly',
  'morpeko-hangry': 'Hangry',
  'zacian-crowned': 'Crowned Sword',
  'zamazenta-crowned': 'Crowned Shield',
  'eternatus-eternamax': 'Eternamax',
  'urshifu-single-strike': 'Single Strike',
  'urshifu-rapid-strike': 'Rapid Strike',
  'zarude-dada': 'Dada',
  'calyrex-ice': 'Ice Rider',
  'calyrex-shadow': 'Shadow Rider',
  'basculegion-male': 'Male',
  'basculegion-female': 'Female',
  'oinkologne-male': 'Male',
  'oinkologne-female': 'Female',
  'maushold-family-of-four': 'Family of Four',
  'maushold-family-of-three': 'Family of Three',
  'palafin-zero': 'Zero',
  'palafin-hero': 'Hero',
  'tatsugiri-curly': 'Curly',
  'tatsugiri-droopy': 'Droopy',
  'tatsugiri-stretchy': 'Stretchy',
  'dudunsparce-two-segment': 'Two-Segment',
  'dudunsparce-three-segment': 'Three-Segment',
  'gimmighoul-roaming': 'Roaming',
  'ursaluna-bloodmoon': 'Bloodmoon',
  'ogerpon-wellspring-mask': 'Wellspring Mask',
  'ogerpon-hearthflame-mask': 'Hearthflame Mask',
  'ogerpon-cornerstone-mask': 'Cornerstone Mask',
  'terapagos-terastal': 'Terastal',
  'terapagos-stellar': 'Stellar',
  'kyogre-primal': 'Primal',
  'groudon-primal': 'Primal',
  'tauros-paldea-combat-breed': 'Paldean Combat',
  'tauros-paldea-blaze-breed': 'Paldean Blaze',
  'tauros-paldea-aqua-breed': 'Paldean Aqua',
  'meowstic-male-mega': 'Mega (Male)',
  'meowstic-female-mega': 'Mega (Female)',
  'tatsugiri-curly-mega': 'Mega (Curly)',
  'tatsugiri-droopy-mega': 'Mega (Droopy)',
  'tatsugiri-stretchy-mega': 'Mega (Stretchy)',
  'magearna-original-mega': 'Mega (Original)',
  'floette-eternal-mega': 'Mega (Eternal)',
  'raichu-mega-x': 'Mega X',
  'raichu-mega-y': 'Mega Y',
  'charizard-mega-x': 'Mega X',
  'charizard-mega-y': 'Mega Y',
  'mewtwo-mega-x': 'Mega X',
  'mewtwo-mega-y': 'Mega Y',
};

const DISPLAY_NAME_OVERRIDES = {
  'nidoran-f': 'Nidoran♀',
  'nidoran-m': 'Nidoran♂',
  'farfetchd': "Farfetch'd",
  'sirfetchd': "Sirfetch'd",
  'mr-mime': 'Mr. Mime',
  'mr-rime': 'Mr. Rime',
  'mime-jr': 'Mime Jr.',
  'ho-oh': 'Ho-Oh',
  'porygon-z': 'Porygon-Z',
  'type-null': 'Type: Null',
  'jangmo-o': 'Jangmo-o',
  'hakamo-o': 'Hakamo-o',
  'kommo-o': 'Kommo-o',
  'tapu-koko': 'Tapu Koko',
  'tapu-lele': 'Tapu Lele',
  'tapu-bulu': 'Tapu Bulu',
  'tapu-fini': 'Tapu Fini',
  'flabebe': 'Flabébé',
  'wo-chien': 'Wo-Chien',
  'chien-pao': 'Chien-Pao',
  'ting-lu': 'Ting-Lu',
  'chi-yu': 'Chi-Yu',
};

function titleCase(str) {
  return str
    .split('-')
    .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : ''))
    .join(' ');
}

function cleanText(text) {
  return text.replace(/[\f\n\r\t\u00ad]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function classifyVariety(slug, isDefault) {
  if (isDefault) return 'base';
  if (slug.includes('-totem') || slug.includes('-cap') || slug.includes('-gmax')) return null;
  if (slug.includes('-mega') || slug === 'kyogre-primal' || slug === 'groudon-primal') {
    return 'mega';
  }
  if (
    slug.endsWith('-alola') ||
    slug.endsWith('-galar') ||
    slug.endsWith('-hisui') ||
    slug.endsWith('-paldea') ||
    slug.includes('-paldea-') ||
    slug === 'darmanitan-galar-zen'
  ) {
    return 'regional';
  }
  if (ALLOWED_ALTERNATES.has(slug)) {
    return 'alternate';
  }
  return null;
}

function deriveFormLabel(slug, speciesSlug, category, isDefault) {
  if (FORM_LABEL_OVERRIDES[slug]) {
    // Keep default form labels concise where helpful, omit for plain base forms
    if (isDefault) {
      return FORM_LABEL_OVERRIDES[slug];
    }
    return FORM_LABEL_OVERRIDES[slug];
  }
  if (isDefault) return null;

  const suffix = slug.startsWith(speciesSlug + '-') ? slug.slice(speciesSlug.length + 1) : slug;
  if (category === 'regional') {
    if (suffix === 'alola') return 'Alolan';
    if (suffix === 'galar') return 'Galarian';
    if (suffix === 'hisui') return 'Hisuian';
    if (suffix === 'paldea') return 'Paldean';
    return titleCase(suffix)
      .replace(/\bAlola\b/, 'Alolan')
      .replace(/\bGalar\b/, 'Galarian')
      .replace(/\bHisui\b/, 'Hisuian')
      .replace(/\bPaldea\b/, 'Paldean');
  }
  if (category === 'mega') {
    if (suffix === 'mega') return 'Mega';
    if (suffix === 'mega-x') return 'Mega X';
    if (suffix === 'mega-y') return 'Mega Y';
    return titleCase(suffix);
  }
  return titleCase(suffix);
}

function deriveFullName(baseName, slug, formLabel, category, isDefault) {
  if (isDefault || !formLabel) return baseName;
  if (slug === 'greninja-ash') return 'Ash-Greninja';
  if (slug === 'necrozma-ultra') return 'Ultra Necrozma';
  if (slug === 'kyogre-primal') return 'Primal Kyogre';
  if (slug === 'groudon-primal') return 'Primal Groudon';
  if (category === 'regional') {
    if (slug.startsWith('tauros-paldea-')) return `${baseName} (${formLabel})`;
    return `${formLabel} ${baseName}`;
  }
  if (category === 'mega') {
    if (formLabel === 'Mega') return `Mega ${baseName}`;
    if (formLabel === 'Mega X') return `Mega ${baseName} X`;
    if (formLabel === 'Mega Y') return `Mega ${baseName} Y`;
    return `${formLabel} ${baseName}`;
  }
  return `${baseName} (${formLabel})`;
}

async function fetchJsonCached(url, cacheKey) {
  const filePath = path.join(CACHE_DIR, `${cacheKey}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    // fetch from network with retry
  }
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'PokedexPWA-Builder/1.0' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const data = await res.json();
      await fs.writeFile(filePath, JSON.stringify(data));
      return data;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let idx = 0;
  let done = 0;
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
      done++;
      if (done % 100 === 0 || done === items.length) {
        process.stdout.write(`\r  progress: ${done}/${items.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  process.stdout.write('\n');
  return results;
}

function getEnglishBaseName(species) {
  if (DISPLAY_NAME_OVERRIDES[species.name]) return DISPLAY_NAME_OVERRIDES[species.name];
  const en = species.names?.find((n) => n.language.name === 'en');
  if (en?.name) return en.name;
  return titleCase(species.name);
}

function getEnglishFlavorEntries(species) {
  const enEntries = (species.flavor_text_entries || []).filter((e) => e.language.name === 'en');
  const sorted = [...enEntries].sort((a, b) => {
    const ra = VERSION_RANK.has(a.version.name) ? VERSION_RANK.get(a.version.name) : 999;
    const rb = VERSION_RANK.has(b.version.name) ? VERSION_RANK.get(b.version.name) : 999;
    return ra - rb;
  });

  // Deduplicate identical cleaned text while keeping the newest game version for each unique entry
  const seen = new Set();
  const out = [];
  for (const e of sorted) {
    const text = cleanText(e.flavor_text);
    const norm = text.toLowerCase();
    if (!text || seen.has(norm)) continue;
    seen.add(norm);
    out.push({ version: e.version.name, text });
    if (out.length >= 6) break;
  }
  return out;
}

async function main() {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.mkdir(OUT_DATA_DIR, { recursive: true });

  console.log('1/3 Fetching species index...');
  const speciesList = await fetchJsonCached(
    'https://pokeapi.co/api/v2/pokemon-species?limit=2000',
    'species-index'
  );
  console.log(`Found ${speciesList.results.length} species.`);

  console.log('2/3 Fetching species details...');
  const speciesDetails = await mapLimit(speciesList.results, CONCURRENCY, (item) => {
    const id = item.url.split('/').filter(Boolean).pop();
    return fetchJsonCached(item.url, `species-${id}`);
  });
  speciesDetails.sort((a, b) => a.id - b.id);

  // Collect all curated varieties
  const jobs = [];
  const entriesMap = {};
  const speciesRelated = new Map();

  for (const sp of speciesDetails) {
    const defaultVar = sp.varieties.find((v) => v.is_default) || sp.varieties[0];
    const defaultSlug = defaultVar.pokemon.name;
    const genInfo = GENERATION_MAP[sp.generation?.name] || { num: 0, region: 'Unknown' };
    const baseName = getEnglishBaseName(sp);
    const genus = sp.genera?.find((g) => g.language.name === 'en')?.genus || '';
    entriesMap[sp.id] = getEnglishFlavorEntries(sp);

    const related = [];
    for (const v of sp.varieties) {
      const slug = v.pokemon.name;
      const category = classifyVariety(slug, v.is_default);
      if (!category) continue;
      related.push(slug);
      jobs.push({
        slug,
        url: v.pokemon.url,
        speciesId: sp.id,
        speciesSlug: sp.name,
        baseName,
        defaultSlug,
        isDefault: Boolean(v.is_default),
        category,
        genus,
        generation: genInfo.num,
        region: genInfo.region,
      });
    }
    speciesRelated.set(sp.id, related);
  }

  console.log(`3/3 Fetching ${jobs.length} curated Pokémon entries...`);
  const artworkSources = [];
  const catalog = await mapLimit(jobs, CONCURRENCY, async (job) => {
    const p = await fetchJsonCached(job.url, `pokemon-${job.slug}`);
    const formLabel = deriveFormLabel(job.slug, job.speciesSlug, job.category, job.isDefault);
    const name = deriveFullName(job.baseName, job.slug, formLabel, job.category, job.isDefault);
    const oa = p.sprites?.other?.['official-artwork']?.front_default || null;
    const home = p.sprites?.other?.home?.front_default || null;
    const fd = p.sprites?.front_default || null;
    const artUrl = oa || home || fd;
    if (artUrl) {
      artworkSources.push({ slug: job.slug, url: artUrl, fallbacks: [home, fd].filter(Boolean) });
    } else {
      console.warn(`\n  WARNING: No sprite URL for ${job.slug}`);
    }

    const stats = {};
    for (const s of p.stats || []) {
      stats[s.stat.name] = s.base_stat;
    }

    return {
      slug: job.slug,
      apiId: p.id,
      speciesId: job.speciesId,
      name,
      baseName: job.baseName,
      formLabel,
      category: job.category,
      isDefault: job.isDefault,
      defaultSlug: job.defaultSlug,
      relatedSlugs: speciesRelated.get(job.speciesId) || [job.slug],
      types: (p.types || []).sort((a, b) => a.slot - b.slot).map((t) => t.type.name),
      stats: {
        hp: stats.hp || 0,
        atk: stats.attack || 0,
        def: stats.defense || 0,
        spa: stats['special-attack'] || 0,
        spd: stats['special-defense'] || 0,
        spe: stats.speed || 0,
      },
      height: p.height || 0, // decimeters
      weight: p.weight || 0, // hectograms
      abilities: (p.abilities || [])
        .sort((a, b) => a.slot - b.slot)
        .map((a) => ({ name: titleCase(a.ability.name), hidden: Boolean(a.is_hidden) })),
      genus: job.genus,
      generation: job.generation,
      region: job.region,
      searchText: `${job.speciesId} ${name} ${job.baseName} ${formLabel || ''} ${job.slug} ${job.genus}`.toLowerCase(),
    };
  });

  // Sort by speciesId, default first, then category order
  const catRank = { base: 0, regional: 1, mega: 2, alternate: 3 };
  catalog.sort((a, b) => {
    if (a.speciesId !== b.speciesId) return a.speciesId - b.speciesId;
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    const ca = catRank[a.category] ?? 9;
    const cb = catRank[b.category] ?? 9;
    if (ca !== cb) return ca - cb;
    return a.apiId - b.apiId;
  });

  const counts = catalog.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {});

  await fs.writeFile(path.join(OUT_DATA_DIR, 'catalog.json'), JSON.stringify(catalog));
  await fs.writeFile(path.join(OUT_DATA_DIR, 'entries.json'), JSON.stringify(entriesMap));
  await fs.writeFile(
    path.join(CACHE_DIR, 'artwork-sources.json'),
    JSON.stringify(artworkSources, null, 2)
  );

  const catSize = (await fs.stat(path.join(OUT_DATA_DIR, 'catalog.json'))).size;
  const entSize = (await fs.stat(path.join(OUT_DATA_DIR, 'entries.json'))).size;
  console.log('\nDone!');
  console.log('Counts:', counts, 'Total:', catalog.length, 'Artwork URLs:', artworkSources.length);
  console.log(
    `catalog.json: ${(catSize / 1024).toFixed(1)} KB, entries.json: ${(entSize / 1024).toFixed(1)} KB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
