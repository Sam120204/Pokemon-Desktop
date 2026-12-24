import type { SpriteContractVersion } from '@pokemon-desktop/core';
import {
  findPetInManifest,
  inspectInstalledPets,
  installPet,
  removePet,
} from './installer.js';
import { DEFAULT_MANIFEST_URL, fetchManifest } from './manifest.js';
import { resolvePetsDir } from './paths.js';

export const CLI_VERSION = '0.1.0';

export function printHelp(): void {
  console.log(`pokemon-codex-pet v${CLI_VERSION} — Authentic Pokémon Pets for OpenAI Codex

Usage:
  pokemon-codex-pet add <slug...> [options]   Install one or more Pokémon pets
  pokemon-codex-pet list [options]            List available Pokémon pets
  pokemon-codex-pet search <query>            Search by name, slug, or Pokédex #
  pokemon-codex-pet remove <slug...>          Uninstall one or more pets
  pokemon-codex-pet doctor [options]          Validate pets installed in ~/.codex/pets

Options:
  --v2                     Install Codex v2 (8x11, 1536x2288 with 16 look poses) [default]
  --v1                     Install Codex v1 (8x9, 1536x1872 legacy compatible)
  --force                  Overwrite an existing installed pet
  --codex-home <path>      Override CODEX_HOME directory (default: ~/.codex)
  --registry <url>         Override manifest URL (default: ${DEFAULT_MANIFEST_URL})
  --gen <1-9>              Filter list by generation
  -v, --version            Show version
  -h, --help               Show this help

Examples:
  npx pokemon-codex-pet add snorlax
  npx pokemon-codex-pet add snorlax gengar pikachu
  npx pokemon-codex-pet add snorlax --v1 --force
  npx pokemon-codex-pet doctor
`);
}

interface ParsedCliArgs {
  command: string;
  positionals: string[];
  version: SpriteContractVersion;
  force: boolean;
  codexHome?: string;
  registry: string;
  gen?: number;
  showHelp: boolean;
  showVersion: boolean;
}

export function parseCliArgs(argv: string[]): ParsedCliArgs {
  let version: SpriteContractVersion = 2;
  let force = false;
  let codexHome: string | undefined;
  let registry = DEFAULT_MANIFEST_URL;
  let gen: number | undefined;
  let showHelp = false;
  let showVersion = false;
  const rest: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--v1') {
      version = 1;
    } else if (arg === '--v2') {
      version = 2;
    } else if (arg === '--force' || arg === '-f') {
      force = true;
    } else if (arg === '--codex-home' && argv[i + 1]) {
      codexHome = argv[++i];
    } else if (arg === '--registry' && argv[i + 1]) {
      registry = argv[++i];
    } else if (arg === '--gen' && argv[i + 1]) {
      gen = Number(argv[++i]);
    } else if (arg === '-h' || arg === '--help') {
      showHelp = true;
    } else if (arg === '-v' || arg === '--version') {
      showVersion = true;
    } else if (!arg.startsWith('-')) {
      rest.push(arg);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return {
    command: rest[0] ?? '',
    positionals: rest.slice(1),
    version,
    force,
    codexHome,
    registry,
    gen,
    showHelp,
    showVersion,
  };
}

export async function runCli(argv: string[]): Promise<number> {
  const args = parseCliArgs(argv);

  if (args.showVersion) {
    console.log(CLI_VERSION);
    return 0;
  }
  if (args.showHelp || !args.command) {
    printHelp();
    return 0;
  }

  const petsDir = resolvePetsDir(args.codexHome);

  if (args.command === 'add' || args.command === 'install') {
    if (args.positionals.length === 0) {
      console.error('Usage: pokemon-codex-pet add <slug...> [--v1|--v2] [--force]');
      return 1;
    }
    const manifest = await fetchManifest(args.registry);
    for (const slug of args.positionals) {
      const res = await installPet({
        manifest,
        manifestUrl: args.registry,
        slug,
        petsDir,
        preferredVersion: args.version,
        force: args.force,
      });
      console.log(
        `✓ Installed ${res.displayName} (v${res.version}, ${(res.bytes / 1024).toFixed(1)} KB) -> ${res.installPath}`,
      );
    }
    console.log('\nNext: Open Codex Desktop -> Settings -> Appearance -> Pets (restart Codex if already running).');
    return 0;
  }

  if (args.command === 'list') {
    const manifest = await fetchManifest(args.registry);
    const filtered = args.gen
      ? manifest.pets.filter((p) => p.generation === args.gen)
      : manifest.pets;
    for (const p of filtered) {
      const formats = [p.variants.v1 ? 'v1' : null, p.variants.v2 ? 'v2' : null]
        .filter(Boolean)
        .join('/');
      console.log(
        `${p.dexId ? `#${String(p.dexId).padStart(4, '0')}` : '  -  '}  ${p.id.padEnd(14)} ${p.displayName.padEnd(14)} [${formats}]  ${p.types.join(', ')}`,
      );
    }
    return 0;
  }

  if (args.command === 'search') {
    const query = args.positionals.join(' ').trim().toLowerCase();
    if (!query) {
      console.error('Usage: pokemon-codex-pet search <query>');
      return 1;
    }
    const manifest = await fetchManifest(args.registry);
    const matches = manifest.pets.filter(
      (p) =>
        p.id.includes(query) ||
        p.displayName.toLowerCase().includes(query) ||
        String(p.dexId) === query.replace(/^#/, '') ||
        p.types.some((t) => t.toLowerCase().includes(query)),
    );
    if (matches.length === 0) {
      console.log(`No Pokémon matching "${query}".`);
      return 0;
    }
    for (const p of matches) {
      console.log(`${p.dexId ? `#${String(p.dexId).padStart(4, '0')}` : '  -  '}  ${p.id.padEnd(14)} ${p.displayName} — ${p.description}`);
    }
    return 0;
  }

  if (args.command === 'remove' || args.command === 'uninstall') {
    if (args.positionals.length === 0) {
      console.error('Usage: pokemon-codex-pet remove <slug...>');
      return 1;
    }
    for (const slug of args.positionals) {
      const removed = await removePet(petsDir, slug);
      console.log(`✓ Removed ${removed}`);
    }
    return 0;
  }

  if (args.command === 'doctor') {
    const reports = await inspectInstalledPets(petsDir);
    if (reports.length === 0) {
      console.log(`No installed pets found in ${petsDir}.`);
      return 0;
    }
    let hasErrors = false;
    for (const r of reports) {
      if (r.valid) {
        console.log(`✓ ${r.folder} (v${r.version}, ${r.dimensions})`);
      } else {
        hasErrors = true;
        console.log(`✗ ${r.folder}: ${r.errors.join('; ')}`);
      }
    }
    return hasErrors ? 1 : 0;
  }

  // Convenience: if user passes a pet slug directly (`pokemon-codex-pet snorlax`)
  const manifest = await fetchManifest(args.registry);
  if (findPetInManifest(manifest, args.command)) {
    const res = await installPet({
      manifest,
      manifestUrl: args.registry,
      slug: args.command,
      petsDir,
      preferredVersion: args.version,
      force: args.force,
    });
    console.log(`✓ Installed ${res.displayName} (v${res.version}) -> ${res.installPath}`);
    return 0;
  }

  console.error(`Unknown command: ${args.command}`);
  printHelp();
  return 1;
}

export * from './installer.js';
export * from './manifest.js';
export * from './paths.js';
