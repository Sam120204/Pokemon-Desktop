import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CatalogManifestSchema,
  RosterFileSchema,
  SpeciesOverrideSchema,
  type CatalogManifest,
  type ManifestPetEntry,
  type SpeciesOverride,
} from '@pokemon-desktop/core';
import { compileSpecies } from './composer.js';
import { compileGen5Species } from './gen5Composer.js';
import { parseCreditNames } from './parser/animdata.js';
import { loadBoardSprite } from './sources/board.js';
import { loadStatePoses } from './sources/poses.js';
import { Gen5SpriteClient } from './sources/gen5.js';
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
  const boardSpritesDir = path.join(repoRoot, 'catalog/sprites');
  const outputPetsDir = outDir
    ? path.resolve(repoRoot, outDir)
    : path.join(repoRoot, 'apps/web/public/pets');
  const qaOutputDir = path.join(repoRoot, 'catalog/qa');
  const manifestPath = path.join(repoRoot, 'catalog/manifest.json');
  const pmdCacheDir = path.join(repoRoot, '.cache/spritecollab');
  const gen5CacheDir = path.join(repoRoot, '.cache/gen5-showdown');

  const roster = RosterFileSchema.parse(JSON.parse(await readFile(rosterPath, 'utf8')));
  const targets = speciesFilter
    ? roster.pets.filter((p) => speciesFilter.has(p.id))
    : roster.pets;

  if (targets.length === 0) {
    throw new Error('No matching species found in catalog/roster.json');
  }

  const gen5Client = new Gen5SpriteClient(gen5CacheDir);
  const pmdClient = new SpriteCollabClient(pmdCacheDir);
  let creditNames: Map<string, string> | null = null;

  const manifestEntries: ManifestPetEntry[] = new Array(targets.length);
  const compileAt = async (index: number) => {
    const entry = targets[index];
    const t0 = Date.now();
    let res;
    if (entry.source === 'pmd-collab') {
      if (!creditNames) {
        console.log(`Fetching PMDCollab credit index...`);
        creditNames = parseCreditNames(await pmdClient.fetchCreditNames());
      }
      const override = await loadOverride(overridesDir, entry.id);
      res = await compileSpecies({
        client: pmdClient,
        creditNames,
        entry,
        override,
        outputPetsDir,
        qaOutputDir,
      });
    } else {
      res = await compileGen5Species({
        asset:
          entry.source === 'board' || entry.source === 'original'
            ? await loadBoardSprite(boardSpritesDir, entry.id, entry.source)
            : await gen5Client.fetchSpecies(entry.showdownId ?? entry.id, entry.generation),
        poses: await loadStatePoses(boardSpritesDir, entry.id),
        entry,
        outputPetsDir,
        qaOutputDir,
      });
    }
    const elapsed = Date.now() - t0;
    manifestEntries[index] = res.manifestEntry;
    console.log(
      `✓ Compiled ${entry.displayName} (#${String(entry.dexId).padStart(4, '0')}) [${entry.source}] — scale ${res.scaleFactor}x | v1 ${(res.v1Bytes / 1024).toFixed(1)} KB | v2 ${(res.v2Bytes / 1024).toFixed(1)} KB (${elapsed}ms)`,
    );
  };

  let next = 0;
  const worker = async () => {
    while (next < targets.length) await compileAt(next++);
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));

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
