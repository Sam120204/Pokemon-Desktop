import http from 'node:http';
import { mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertSafeSlug,
  fetchManifest,
  inspectInstalledPets,
  installPet,
  removePet,
  resolvePetsDir,
  resolveSafePetPath,
} from '../src/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../..');
const manifestFile = path.join(repoRoot, 'catalog/manifest.json');
const publicDir = path.join(repoRoot, 'apps/web/public');

describe('pokemon-codex-pet CLI', () => {
  let server: http.Server;
  let baseUrl = '';
  let tmpHome = '';

  beforeAll(async () => {
    tmpHome = await mkdtemp(path.join(os.tmpdir(), 'pokepet-cli-test-'));

    server = http.createServer(async (req, res) => {
      try {
        const urlPath = (req.url || '/').split('?')[0];
        if (urlPath === '/api/manifest') {
          const data = await readFile(manifestFile);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(data);
          return;
        }
        if (urlPath.startsWith('/pets/')) {
          const filePath = path.join(publicDir, urlPath);
          const data = await readFile(filePath);
          res.writeHead(200);
          res.end(data);
          return;
        }
        res.writeHead(404);
        res.end('Not found');
      } catch {
        res.writeHead(500);
        res.end('Error');
      }
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (tmpHome) {
      await rm(tmpHome, { recursive: true, force: true });
    }
  });

  it('rejects path traversal and invalid slugs', () => {
    expect(() => assertSafeSlug('../etc')).toThrow();
    expect(() => assertSafeSlug('snorlax/evil')).toThrow();
    expect(assertSafeSlug('Snorlax')).toBe('snorlax');
    const petsDir = resolvePetsDir(tmpHome);
    expect(resolveSafePetPath(petsDir, 'gengar')).toBe(path.join(petsDir, 'gengar'));
  });

  it('installs Snorlax (v2), Gengar (v2), and Pikachu (v1), passes doctor, and supports --force & remove', async () => {
    const manifestUrl = `${baseUrl}/api/manifest`;
    const manifest = await fetchManifest(manifestUrl);
    const petsDir = resolvePetsDir(tmpHome);

    const snorlax = await installPet({
      manifest,
      manifestUrl,
      slug: 'snorlax',
      petsDir,
      preferredVersion: 2,
      force: false,
    });
    expect(snorlax.version).toBe(2);

    const gengar = await installPet({
      manifest,
      manifestUrl,
      slug: 'gengar',
      petsDir,
      preferredVersion: 2,
      force: false,
    });
    expect(gengar.version).toBe(2);

    const pikachu = await installPet({
      manifest,
      manifestUrl,
      slug: 'pikachu',
      petsDir,
      preferredVersion: 1,
      force: false,
    });
    expect(pikachu.version).toBe(1);

    // Duplicate without --force must fail
    await expect(
      installPet({
        manifest,
        manifestUrl,
        slug: 'snorlax',
        petsDir,
        preferredVersion: 1,
        force: false,
      }),
    ).rejects.toThrow(/already installed/);

    // Duplicate with --force swaps atomically to v1
    const snorlaxV1 = await installPet({
      manifest,
      manifestUrl,
      slug: 'snorlax',
      petsDir,
      preferredVersion: 1,
      force: true,
    });
    expect(snorlaxV1.version).toBe(1);

    // Doctor verifies all installed pets
    const reports = await inspectInstalledPets(petsDir);
    expect(reports).toHaveLength(3);
    expect(reports.every((r) => r.valid)).toBe(true);
    expect(reports.find((r) => r.folder === 'snorlax')?.dimensions).toBe('1536x1872');
    expect(reports.find((r) => r.folder === 'gengar')?.dimensions).toBe('1536x2288');

    // Refuses to overwrite a symlink
    const symDir = path.join(petsDir, 'pikachu');
    await removePet(petsDir, 'pikachu');
    // Windows directory junctions exercise the same lstat guard without elevation.
    await symlink(path.join(petsDir, 'gengar'), symDir, process.platform === 'win32' ? 'junction' : 'dir');
    await expect(
      installPet({
        manifest,
        manifestUrl,
        slug: 'pikachu',
        petsDir,
        preferredVersion: 2,
        force: true,
      }),
    ).rejects.toThrow(/symlink/i);
  });

  it('rejects tampered SHA-256 checksums before touching target dir', async () => {
    const manifestUrl = `${baseUrl}/api/manifest`;
    const manifest = await fetchManifest(manifestUrl);
    const badManifest = structuredClone(manifest);
    const snorlaxEntry = badManifest.pets.find((p) => p.id === 'snorlax')!;
    snorlaxEntry.variants.v2!.sha256.spritesheet = '0'.repeat(64);

    const isolatedPetsDir = path.join(tmpHome, 'tamper-test-pets');
    await expect(
      installPet({
        manifest: badManifest,
        manifestUrl,
        slug: 'snorlax',
        petsDir: isolatedPetsDir,
        preferredVersion: 2,
        force: true,
      }),
    ).rejects.toThrow(/SHA-256 mismatch/);
  });
});
