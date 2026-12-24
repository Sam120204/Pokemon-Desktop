# Pokemon-Desktop (`poképet`)

Authentic pixel-art **Pokémon Codex Pets** — a deterministic sprite compiler, cross-platform CLI installer, and `codex-pet.com`-inspired gallery website supporting both **Codex Pet v1 (`1536×1872`)** and **Codex Pet v2 (`1536×2288`, 16 clockwise pointer look poses)**.

Flagship launch trio:
- **Snorlax (`#0143`)** — sleeps when waiting, wakes up to charge through builds, waves joyfully
- **Gengar (`#0094`)** — mischievous grin, claw wave, ghostly charge, cheeky tongue-blep idle
- **Pikachu (`#0025`)** — cheerful paw wave, electric charge, ear-perk review nod

## Quick Start

```bash
pnpm install
pnpm compile:flagship   # Compiles & validates Snorlax, Gengar, and Pikachu (v1 + v2)
pnpm test               # Runs core validator, compiler, and CLI integration tests
pnpm typecheck          # Typechecks all packages and web app
pnpm dev:web            # Launches the gallery at http://localhost:3000
```

## Installing Pets Locally into Codex

```bash
# 1. Install dependencies, compile Snorlax + Gengar + Pikachu (v1 & v2), and build CLI
pnpm install
pnpm compile:flagship
pnpm build

# 2. Install all 3 directly into ~/.codex/pets/ (v2 default, or use install:pets:v1 for v1)
pnpm install:pets
pnpm doctor:pets

# 3. Preview all animations & 360° v2 look directions in the local gallery
pnpm dev:web
```

Or install individual pets with the CLI directly:

```bash
node packages/cli/dist/bin.js add snorlax --registry ./catalog/manifest.json
node packages/cli/dist/bin.js add gengar pikachu --v1 --registry ./catalog/manifest.json
```

Then open Codex Desktop → **Settings → Appearance → Pets** (restart Codex if it was already open).

## Workspace Layout

- [`packages/core`](packages/core) — Codex Pet v1/v2 contract constants, Zod schemas, pure WebP header parser, and strict RGBA pixel-hygiene validator (shared by compiler, CLI, and browser).
- [`packages/compiler`](packages/compiler) — Fetches `PMDCollab/SpriteCollab` sheets, solves shared ground anchors via `Shadow.png`/`Offsets.png`, upscales with integer nearest-neighbor, enforces `alpha === 0 → RGB = 0`, outputs lossless WebP + `.zip` + QA contact sheets.
- [`packages/cli`](packages/cli) — Cross-platform installer (`add`, `list`, `search`, `remove`, `doctor`) with SHA-256 verification and atomic staging/rollback.
- [`apps/web`](apps/web) — Next.js App Router gallery, interactive 9-state + 360° v2 pointer-look previewer, `/docs`, `/validate`, and `/api/manifest`.
- [`catalog/`](catalog) — `roster.json` and hand-tuned species overrides (`snorlax.json`, `gengar.json`, `pikachu.json`).

## Attribution & License

See [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md). Code is MIT-licensed; Pokémon sprites are non-commercial fan art sourced from `PMDCollab/SpriteCollab` with per-species `credits.txt` attribution preserved in the manifest and gallery UI.
