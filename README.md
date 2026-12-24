# Pokemon-Desktop (`poképet`)

Pixel-art **Pokémon Codex Pets** — a deterministic sprite compiler, cross-platform CLI installer, and gallery website supporting both **Codex Pet v1 (`1536×1872`)** and **Codex Pet v2 (`1536×2288`, 16 clockwise pointer look poses)**.

### Roster (35 Pokémon)
- **Board pets (30)**: still sprites committed in `catalog/sprites/`, one 192×208-ready PNG per pet. No download needed.
- **Gen 5 pets (5)**: Psyduck, Ditto, Mega Charizard X, Mega Charizard Y and Greninja, fetched from Pokémon Showdown at compile time.

Pets stay planted: the compiler adds no positional offsets to any row, and idle is a single held frame. A small corner symbol shows the Codex state.

## Quick Start (Run Locally)

```bash
pnpm install
pnpm compile:all     # Compiles & validates all 35 pets (needs access to play.pokemonshowdown.com)
pnpm compile:board   # Or: only the 30 board pets, fully offline
pnpm install:pets    # Installs all 35 directly into ~/.codex/pets/ (Codex v2 default)
pnpm doctor:pets     # Verifies every installed pet.json & WebP dimensions
pnpm dev:web         # Opens the interactive gallery
```

*(Use `pnpm install:pets:v1` if your Codex Desktop build uses legacy v1 `1536×1872`.)*

Then fully quit and reopen **Codex Desktop** → **Settings → Appearance → Pets**.

## Verification

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Attribution & License

See [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md). Code is MIT-licensed; Board pet artwork was supplied by the project owner; the other sprites are non-commercial fan art sourced from authentic Gen 5 Game Freak / Smogon / Pokémon Showdown pixel art with attribution preserved in `manifest.json` and every pet page.
