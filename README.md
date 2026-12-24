# Pokemon-Desktop (`poképet`)

Authentic high-res Gen 5 pixel-art **Pokémon Codex Pets** — a deterministic sprite compiler, cross-platform CLI installer, and `codex-pet.com`-inspired gallery website supporting both **Codex Pet v1 (`1536×1872`)** and **Codex Pet v2 (`1536×2288`, 16 clockwise pointer look poses)**.

### Launch Roster (9 Pokémon)
- **Snorlax (`#0143`)** — big `3×` sitting Gen 5 Snorlax with sleeping `Zzz` waiting state
- **Gengar (`#0094`)** — `3×` vibrant grinning Gengar with crisp red eyes & spiky back
- **Pikachu (`#0025`)** — `4×` lively golden Pikachu with full lightning tail & waving paw
- **Psyduck (`#0054`)** — `4×` puzzled head-holding Psyduck
- **Ditto (`#0132`)** — `4×` squishy wobbling pink-lavender Ditto
- **Mega Charizard X (`#0006`)** — `2×` black-and-azure blue-flame Mega Charizard X (96 native frames)
- **Mega Charizard Y (`#0006`)** — `2×` soaring winged Mega Charizard Y
- **Greninja (`#0658`)** — `2×` crouched shadow-ninja Greninja with flowing scarf
- **Lucario (`#0448`)** — `3×` battle-ready Aura Lucario

## Quick Start (Run Locally)

```bash
pnpm install
pnpm compile:all     # Compiles & validates all 9 Pokémon (v1 + v2 lossless WebP + ZIPs)
pnpm install:pets    # Installs all 9 directly into ~/.codex/pets/ (Codex v2 default)
pnpm doctor:pets     # Verifies every installed pet.json & WebP dimensions
pnpm dev:web         # Opens the interactive gallery & 9-state previewer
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

See [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md). Code is MIT-licensed; Pokémon sprites are non-commercial fan art sourced from authentic Gen 5 Game Freak / Smogon / Pokémon Showdown pixel art with attribution preserved in `manifest.json` and every pet page.
