import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { CatalogManifestSchema, type CatalogManifest } from '@pokemon-desktop/core';

export const DEFAULT_MANIFEST_URL =
  process.env.POKEMON_CODEX_PET_MANIFEST_URL || 'http://localhost:3000/api/manifest';

function isHttpUrl(target: string): boolean {
  return /^https?:\/\//i.test(target);
}

export function resolveAssetUrl(manifestUrl: string, assetPath: string): string {
  if (isHttpUrl(assetPath)) {
    return assetPath;
  }
  if (isHttpUrl(manifestUrl)) {
    const base = new URL(manifestUrl);
    return new URL(assetPath, base).toString();
  }
  // Local filesystem manifest (e.g. ./catalog/manifest.json -> assets in ./apps/web/public/pets/...)
  const resolvedManifest = path.resolve(manifestUrl);
  const repoRoot = path.resolve(path.dirname(resolvedManifest), '..');
  const trimmed = assetPath.replace(/^\/+/, '');
  return path.join(repoRoot, 'apps/web/public', trimmed);
}

export async function fetchManifest(manifestUrl: string = DEFAULT_MANIFEST_URL): Promise<CatalogManifest> {
  if (!isHttpUrl(manifestUrl)) {
    const raw = await readFile(path.resolve(manifestUrl), 'utf8');
    return CatalogManifestSchema.parse(JSON.parse(raw));
  }

  const parsedUrl = new URL(manifestUrl);
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error(`Unsupported manifest URL protocol: ${parsedUrl.protocol}`);
  }

  const res = await fetch(parsedUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch manifest from ${manifestUrl}: HTTP ${res.status}`);
  }

  const json: unknown = await res.json();
  return CatalogManifestSchema.parse(json);
}

export async function downloadBytes(url: string, maxBytes = 10 * 1024 * 1024): Promise<Buffer> {
  if (!isHttpUrl(url)) {
    const buf = await readFile(path.resolve(url));
    if (buf.byteLength > maxBytes) {
      throw new Error(`File ${url} exceeded safety cap (${maxBytes} bytes)`);
    }
    return buf;
  }

  const res = await fetch(url, {
    signal: AbortSignal.timeout(60_000),
  });

  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > maxBytes) {
    throw new Error(`Download from ${url} exceeded safety cap (${maxBytes} bytes)`);
  }
  return buf;
}
