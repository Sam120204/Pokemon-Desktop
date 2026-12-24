import { createHash, randomBytes } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  ATLAS_WIDTH,
  expectedAtlasHeight,
  inspectWebpHeader,
  resolveContractVersion,
  validatePetJson,
  type CatalogManifest,
  type ManifestPetEntry,
  type SpriteContractVersion,
} from '@pokemon-desktop/core';
import { downloadBytes, resolveAssetUrl } from './manifest.js';
import { resolveSafePetPath } from './paths.js';

function sha256Hex(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}

async function pathStatOrNull(p: string) {
  try {
    return await lstat(p);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

export interface InstallPetOptions {
  manifest: CatalogManifest;
  manifestUrl: string;
  slug: string;
  petsDir: string;
  preferredVersion: SpriteContractVersion;
  force: boolean;
}

export interface InstallPetResult {
  id: string;
  displayName: string;
  version: SpriteContractVersion;
  installPath: string;
  bytes: number;
}

export function findPetInManifest(manifest: CatalogManifest, query: string): ManifestPetEntry | undefined {
  const normalized = query.trim().toLowerCase();
  return manifest.pets.find(
    (p) =>
      p.id === normalized ||
      p.displayName.toLowerCase() === normalized ||
      String(p.dexId) === normalized.replace(/^#/, ''),
  );
}

export async function installPet(opts: InstallPetOptions): Promise<InstallPetResult> {
  const pet = findPetInManifest(opts.manifest, opts.slug);
  if (!pet) {
    throw new Error(
      `Pet "${opts.slug}" not found in manifest. Available: ${opts.manifest.pets.map((p) => p.id).join(', ')}`,
    );
  }

  const variant =
    opts.preferredVersion === 2
      ? pet.variants.v2 ?? pet.variants.v1
      : pet.variants.v1 ?? pet.variants.v2;

  if (!variant) {
    throw new Error(`Pet "${pet.id}" has no downloadable variants in manifest`);
  }

  const petsDir = path.resolve(opts.petsDir);
  const targetDir = resolveSafePetPath(petsDir, pet.id);
  await mkdir(petsDir, { recursive: true });

  const existingStat = await pathStatOrNull(targetDir);
  if (existingStat) {
    if (existingStat.isSymbolicLink()) {
      throw new Error(`Refusing to overwrite symlink at ${targetDir}`);
    }
    if (!opts.force) {
      throw new Error(
        `Pet "${pet.id}" is already installed at ${targetDir}. Re-run with --force to replace it.`,
      );
    }
  }

  // Download runtime files
  const petJsonUrl = resolveAssetUrl(opts.manifestUrl, variant.petJsonUrl);
  const spritesheetUrl = resolveAssetUrl(opts.manifestUrl, variant.spritesheetUrl);

  const [petJsonBuf, spritesheetBuf] = await Promise.all([
    downloadBytes(petJsonUrl, 64 * 1024),
    downloadBytes(spritesheetUrl, 10 * 1024 * 1024),
  ]);

  // 1. Verify SHA-256 checksums
  const petJsonHash = sha256Hex(petJsonBuf);
  if (petJsonHash !== variant.sha256.petJson) {
    throw new Error(
      `SHA-256 mismatch for ${pet.id} pet.json (expected ${variant.sha256.petJson}, got ${petJsonHash})`,
    );
  }
  const sheetHash = sha256Hex(spritesheetBuf);
  if (sheetHash !== variant.sha256.spritesheet) {
    throw new Error(
      `SHA-256 mismatch for ${pet.id} spritesheet.webp (expected ${variant.sha256.spritesheet}, got ${sheetHash})`,
    );
  }

  // 2. Validate pet.json schema and contract version parity
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(petJsonBuf.toString('utf8'));
  } catch {
    throw new Error(`Downloaded pet.json for ${pet.id} is not valid JSON`);
  }
  const petCheck = validatePetJson(parsedJson, pet.id);
  if (!petCheck.valid || !petCheck.data) {
    throw new Error(
      `Downloaded pet.json failed validation: ${petCheck.issues.map((i) => i.message).join('; ')}`,
    );
  }
  const actualVersion = resolveContractVersion(petCheck.data);
  if (actualVersion !== variant.spriteVersionNumber) {
    throw new Error(
      `Version mismatch for ${pet.id}: manifest says v${variant.spriteVersionNumber}, pet.json says v${actualVersion}`,
    );
  }

  // 3. Validate WebP header & exact atlas dimensions
  const header = inspectWebpHeader(spritesheetBuf);
  const expectedH = expectedAtlasHeight(actualVersion);
  if (!header.isWebp || header.width !== ATLAS_WIDTH || header.height !== expectedH) {
    throw new Error(
      `Invalid spritesheet.webp for ${pet.id}: expected ${ATLAS_WIDTH}x${expectedH} WebP, got ${JSON.stringify(header)}`,
    );
  }

  // 4. Atomic temp staging + swap with rollback on failure
  const nonce = randomBytes(6).toString('hex');
  const stageDir = path.join(petsDir, `.tmp-${pet.id}-${nonce}`);
  const backupDir = path.join(petsDir, `.bak-${pet.id}-${nonce}`);

  await mkdir(stageDir, { recursive: true });
  try {
    await writeFile(path.join(stageDir, 'pet.json'), petJsonBuf);
    await writeFile(path.join(stageDir, petCheck.data.spritesheetPath), spritesheetBuf);

    let movedExisting = false;
    try {
      if (existingStat) {
        await rename(targetDir, backupDir);
        movedExisting = true;
      }
      await rename(stageDir, targetDir);
      if (movedExisting) {
        await rm(backupDir, { recursive: true, force: true });
      }
    } catch (swapErr) {
      if (movedExisting) {
        await rename(backupDir, targetDir).catch(() => {});
      }
      throw swapErr;
    }
  } catch (err) {
    await rm(stageDir, { recursive: true, force: true }).catch(() => {});
    throw err;
  }

  return {
    id: pet.id,
    displayName: pet.displayName,
    version: actualVersion,
    installPath: targetDir,
    bytes: spritesheetBuf.byteLength,
  };
}

export async function removePet(petsDir: string, slug: string): Promise<string> {
  const targetDir = resolveSafePetPath(petsDir, slug);
  const st = await pathStatOrNull(targetDir);
  if (!st) {
    throw new Error(`Pet "${slug}" is not installed at ${targetDir}`);
  }
  if (st.isSymbolicLink()) {
    throw new Error(`Refusing to remove symlink at ${targetDir}`);
  }
  await rm(targetDir, { recursive: true, force: false });
  return targetDir;
}

export interface DoctorPetReport {
  folder: string;
  valid: boolean;
  version?: SpriteContractVersion;
  dimensions?: string;
  errors: string[];
}

export async function inspectInstalledPets(petsDir: string): Promise<DoctorPetReport[]> {
  const resolved = path.resolve(petsDir);
  const st = await pathStatOrNull(resolved);
  if (!st || !st.isDirectory()) {
    return [];
  }

  const entries = await readdir(resolved, { withFileTypes: true });
  const reports: DoctorPetReport[] = [];

  for (const dirent of entries) {
    if (dirent.name.startsWith('.')) continue;
    const folderPath = path.join(resolved, dirent.name);
    const errors: string[] = [];

    if (dirent.isSymbolicLink()) {
      reports.push({ folder: dirent.name, valid: false, errors: ['Symlinked pet directory'] });
      continue;
    }
    if (!dirent.isDirectory()) continue;

    let petJsonRaw: unknown;
    try {
      const text = await readFile(path.join(folderPath, 'pet.json'), 'utf8');
      petJsonRaw = JSON.parse(text);
    } catch (err) {
      errors.push(`Missing or invalid pet.json: ${err instanceof Error ? err.message : String(err)}`);
      reports.push({ folder: dirent.name, valid: false, errors });
      continue;
    }

    const check = validatePetJson(petJsonRaw, dirent.name);
    if (!check.valid || !check.data) {
      errors.push(...check.issues.map((i) => i.message));
      reports.push({ folder: dirent.name, valid: false, errors });
      continue;
    }

    const version = resolveContractVersion(check.data);
    const expectedH = expectedAtlasHeight(version);
    const sheetPath = path.join(folderPath, check.data.spritesheetPath);

    let dimensions: string | undefined;
    try {
      const sheetBytes = await readFile(sheetPath);
      const header = inspectWebpHeader(sheetBytes);
      if (!header.isWebp) {
        errors.push(`${check.data.spritesheetPath} does not have a valid RIFF/WEBP header`);
      } else {
        dimensions = `${header.width ?? '?'}x${header.height ?? '?'}`;
        if (header.width !== ATLAS_WIDTH || header.height !== expectedH) {
          errors.push(
            `Expected v${version} dimensions ${ATLAS_WIDTH}x${expectedH}, found ${dimensions}`,
          );
        }
      }
    } catch (err) {
      errors.push(
        `Missing ${check.data.spritesheetPath}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    reports.push({
      folder: dirent.name,
      valid: errors.length === 0,
      version,
      dimensions,
      errors,
    });
  }

  return reports.sort((a, b) => a.folder.localeCompare(b.folder));
}
