import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEX_PATH = path.join(ROOT, 'dex.json');
const LEGACY_BACKUP_PATH = path.join(ROOT, 'dex.legacy.json');
const CATALOG_PATH = path.join(ROOT, 'public', 'data', 'catalog.json');

// Explicit mapping for edge cases or alternate names that don't follow simple normalization
const EXPLICIT_OVERRIDES = {
  'nidoran♂': 'nidoran-m',
  'nidoran♀': 'nidoran-f',
  'farfetchd': 'farfetchd',
  'sirfetchd': 'sirfetchd',
  'mr. mime': 'mr-mime',
  'mr. rime': 'mr-rime',
  'mime jr.': 'mime-jr',
  'type: null': 'type-null',
  'flabebe': 'flabebe',
  'ash-greninja': 'greninja-ash',
  'ultra necrozma': 'necrozma-ultra',
  'primal kyogre': 'kyogre-primal',
  'primal groudon': 'groudon-primal',
  'zygarde (complete forme)': 'zygarde-complete',
  'zacian (crowned sword)': 'zacian-crowned',
  'zamazenta (crowned shield)': 'zamazenta-crowned',
  'palafin (hero form)': 'palafin-hero',
  'shaymin (sky forme)': 'shaymin-sky',
  'gimmighoul (roaming form)': 'gimmighoul-roaming',
  'eiscue (noice face)': 'eiscue-noice',
};

function normalizeStr(s) {
  return s
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, '')
    .replace(/é/g, 'e')
    .replace(/♀/g, '♀')
    .replace(/♂/g, '♂');
}

function toCandidateSlug(raw) {
  const norm = normalizeStr(raw);
  if (EXPLICIT_OVERRIDES[norm]) return EXPLICIT_OVERRIDES[norm];

  // Regional prefixes: "Alolan Vulpix" -> "vulpix-alola"
  const regionalPrefixes = [
    ['alolan ', 'alola'],
    ['galarian ', 'galar'],
    ['hisuian ', 'hisui'],
    ['paldean ', 'paldea'],
  ];
  for (const [prefix, suffix] of regionalPrefixes) {
    if (norm.startsWith(prefix)) {
      const rest = norm.slice(prefix.length).trim().replace(/\s+/g, '-');
      return `${rest}-${suffix}`;
    }
  }

  // Mega prefixes: "Mega Raichu X" -> "raichu-mega-x", "Mega Victreebel" -> "victreebel-mega"
  if (norm.startsWith('mega ')) {
    const rest = norm.slice(5).trim();
    const m = rest.match(/^(.+?)\s+(x|y)$/);
    if (m) {
      return `${m[1].replace(/\s+/g, '-')}-mega-${m[2]}`;
    }
    return `${rest.replace(/\s+/g, '-')}-mega`;
  }

  return norm.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
}

async function main() {
  const rawDexText = await fs.readFile(DEX_PATH, 'utf-8');
  const rawDex = JSON.parse(rawDexText);

  if (rawDex.format === 'pokeapi-slugs-v1') {
    console.log('dex.json is already migrated to pokeapi-slugs-v1.');
    return;
  }

  const catalog = JSON.parse(await fs.readFile(CATALOG_PATH, 'utf-8'));
  const slugSet = new Set(catalog.map((c) => c.slug));
  const byName = new Map();
  const byBaseNameDefault = new Map();

  for (const item of catalog) {
    byName.set(normalizeStr(item.name), item.slug);
    if (item.isDefault) {
      byBaseNameDefault.set(normalizeStr(item.baseName), item.slug);
    }
  }

  const legacyCaught = rawDex.caught || [];
  const mapped = [];
  const unmapped = [];
  const specialReport = [];

  for (const entry of legacyCaught) {
    const norm = normalizeStr(entry);
    let slug = null;

    if (EXPLICIT_OVERRIDES[norm] && slugSet.has(EXPLICIT_OVERRIDES[norm])) {
      slug = EXPLICIT_OVERRIDES[norm];
    } else if (byName.has(norm)) {
      slug = byName.get(norm);
    } else if (byBaseNameDefault.has(norm)) {
      slug = byBaseNameDefault.get(norm);
    } else {
      const candidate = toCandidateSlug(entry);
      if (slugSet.has(candidate)) {
        slug = candidate;
      }
    }

    if (!slug) {
      unmapped.push(entry);
      continue;
    }

    mapped.push(slug);
    if (/alolan|galarian|hisuian|paldean|mega |ultra |ash-|\(|♂|♀|’|'|mr\.|ho-oh|porygon/i.test(entry)) {
      specialReport.push(`${entry} -> ${slug}`);
    }
  }

  if (unmapped.length > 0) {
    console.error(`FAILED: ${unmapped.length} unmapped entries:`);
    for (const u of unmapped) console.error('  -', JSON.stringify(u));
    process.exit(1);
  }

  const unique = [...new Set(mapped)];
  if (unique.length !== legacyCaught.length) {
    const seen = new Map();
    for (let i = 0; i < legacyCaught.length; i++) {
      const s = mapped[i];
      if (seen.has(s)) {
        console.error(`Duplicate mapping for ${s}: "${seen.get(s)}" and "${legacyCaught[i]}"`);
      } else {
        seen.set(s, legacyCaught[i]);
      }
    }
    throw new Error(`Expected ${legacyCaught.length} unique slugs, got ${unique.length}`);
  }

  // Sort by catalog order for clean, stable diffs
  const order = new Map(catalog.map((c, i) => [c.slug, i]));
  unique.sort((a, b) => (order.get(a) ?? 9999) - (order.get(b) ?? 9999));

  // Save backup if it doesn't exist yet
  try {
    await fs.access(LEGACY_BACKUP_PATH);
  } catch {
    await fs.writeFile(LEGACY_BACKUP_PATH, rawDexText, 'utf-8');
    console.log(`Backed up original dex.json to ${path.basename(LEGACY_BACKUP_PATH)}`);
  }

  const migrated = {
    format: 'pokeapi-slugs-v1',
    updatedAt: new Date().toISOString(),
    revision: 1,
    caught: unique,
  };
  await fs.writeFile(DEX_PATH, JSON.stringify(migrated, null, 2) + '\n', 'utf-8');

  console.log(`Successfully migrated ${unique.length}/${legacyCaught.length} entries!`);
  console.log('Special/form mappings:');
  for (const line of specialReport.sort()) {
    console.log('  ' + line);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
