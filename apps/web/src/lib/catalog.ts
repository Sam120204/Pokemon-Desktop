import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  CatalogManifestSchema,
  type CatalogManifest,
  type ManifestPetEntry,
} from '@pokemon-desktop/core';

function resolveManifestPath(): string {
  // apps/web -> repo root -> catalog/manifest.json
  return path.resolve(process.cwd(), '../../catalog/manifest.json');
}

export async function loadCatalogManifest(): Promise<CatalogManifest> {
  const filePath = resolveManifestPath();
  const raw = await readFile(filePath, 'utf8');
  return CatalogManifestSchema.parse(JSON.parse(raw));
}

export async function loadPetBySlug(slug: string): Promise<ManifestPetEntry | null> {
  const manifest = await loadCatalogManifest();
  return manifest.pets.find((p) => p.id === slug) ?? null;
}
