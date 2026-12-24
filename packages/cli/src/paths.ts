import os from 'node:os';
import path from 'node:path';
import { SLUG_REGEX } from '@pokemon-desktop/core';

export function resolveCodexHome(override?: string, env: NodeJS.ProcessEnv = process.env): string {
  if (override && override.trim()) {
    return path.resolve(override.trim());
  }
  if (env.CODEX_HOME && env.CODEX_HOME.trim()) {
    return path.resolve(env.CODEX_HOME.trim());
  }
  const home = env.USERPROFILE || env.HOME || os.homedir();
  return path.join(home, '.codex');
}

export function resolvePetsDir(codexHomeOverride?: string, env: NodeJS.ProcessEnv = process.env): string {
  return path.join(resolveCodexHome(codexHomeOverride, env), 'pets');
}

export function assertSafeSlug(slug: string): string {
  const normalized = slug.trim().toLowerCase();
  if (!SLUG_REGEX.test(normalized)) {
    throw new Error(
      `Invalid pet slug "${slug}". Expected lowercase letters, digits, and hyphens (e.g. "snorlax").`,
    );
  }
  return normalized;
}

export function resolveSafePetPath(petsDir: string, slug: string): string {
  const safeSlug = assertSafeSlug(slug);
  const resolvedPetsDir = path.resolve(petsDir);
  const target = path.resolve(resolvedPetsDir, safeSlug);

  if (path.dirname(target) !== resolvedPetsDir) {
    throw new Error(`Refusing unsafe pet path outside ${resolvedPetsDir}: ${slug}`);
  }
  return target;
}
