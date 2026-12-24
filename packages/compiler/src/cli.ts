import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CatalogManifestSchema,
  RosterFileSchema,
  SpeciesOverrideSchema,
  type CatalogManifest,
  type SpeciesOverride,
} from '@pokemon-desktop/core';
import { compileSpecies } from './composer.js';
import { parseCreditNames } from './parser/animdata.js';
import { SpriteCollabClient } from './sources/spritecollab.js';

function resolveRepoRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, '../../..');
}

function parseArgs(argv: string[]) {
  let speciesFilter: Set<string> | null = null;
  let outDir: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--species' && argv[i + 1]) {
      speciesFilter = new Set(
        argv[i + 1]
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      );
      i++;
    } else if (arg === '--out' && argv[i + 1]) {
      outDir = argv[i + 1];
      i++;
    }
  }

  return { speciesFilter, outDir };
}

async function loadOverride(overridesDir: string, id: string): Promise<SpeciesOverride | undefined> {
  const filePath = path.join(overridesDir, `${id}.json`);
  try {
    const raw = await readFile(filePath, 'utf8');
    return SpeciesOverrideSchema.parse(JSON.parse(raw));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }
    throw err;
  }
}

async function main() {
  const repoRoot = resolveRepoRoot();
  const { speciesFilter, outDir } = parseArgs(process.argv.slice(2));

  const rosterPath = path.join(repoRoot, 'catalog/roster.json');
  const overridesDir = path.join(repoRoot, 'catalog/overrides');
  const outputPetsDir = outDir
    ? path.resolve(repoRoot, outDir)
    : path.join(repoRoot, 'apps/web/public/pets');
  const qaOutputDir = path.join(repoRoot, 'catalog/qa');
  const manifestPath = path.join(repoRoot, 'catalog/manifest.json');
  const cacheDir = path.join(repoRoot, '.cache/spritecollab');

  const roster = RosterFileSchema.parse(JSON.parse(await readFile(rosterPath, 'utf8')));
  const targets = speciesFilter
    ? roster.pets.filter((p) => speciesFilter.has(p.id))
    : roster.pets;

  if (targets.length === 0) {
    throw new Error('No matching species found in catalog/roster.json');
  }

  const client = new SpriteCollabClient(cacheDir);
  console.log(`Fetching PMDCollab credit index...`);
  const creditNamesRaw = await client.fetchCreditNames();
  const creditNames = parseCreditNames(creditNamesRaw);

  const manifestEntries = [];
  for (const entry of targets) {
    const t0 = Date.now();
    const override = await loadOverride(overridesDir, entry.id);
    const res = await compileSpecies({
      client,
      creditNames,
      entry,
      override,
      outputPetsDir,
      qaOutputDir,
    });
    const elapsed = Date.now() - t0;
    manifestEntries.push(res.manifestEntry);
    console.log(
      `✓ Compiled ${entry.displayName} (#${String(entry.dexId).padStart(4, '0')}) — scale ${res.scaleFactor}x | v1 ${(res.v1Bytes / 1024).toFixed(1)} KB | v2 ${(res.v2Bytes / 1024).toFixed(1)} KB | credits: ${res.manifestEntry.credits.join(', ')} (${elapsed}ms)`,
    );
  }

  const manifest: CatalogManifest = CatalogManifestSchema.parse({
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    pets: manifestEntries,
  });

  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`\nWrote manifest (${manifest.pets.length} pets) -> ${manifestPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
