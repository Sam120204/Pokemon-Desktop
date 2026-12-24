# Pokemon-Desktop (`poképet`)

Pixel-art **Pokémon Codex Pets** — a deterministic sprite compiler, cross-platform CLI installer, and gallery website supporting both **Codex Pet v1 (`1536×1872`)** and **Codex Pet v2 (`1536×2288`, 16 clockwise pointer look poses)**.

### Roster (38 pets)
- **Bobbin (1)**: an original character with its own artwork for all nine states. Edit and rerun `catalog/sprites/bobbin/draw.py` to change it.
- **Gen 5 pets (7)**: Mega Charizard X, Lucario Classic, Greninja, Ditto, Psyduck, Pikachu Classic and Mega Charizard Y, fetched from Pokémon Showdown at compile time. Idle plays the sprite's own loop.
- **Board pets (30)**: still sprites committed in `catalog/sprites/`. No download needed.

Every Pokémon without custom per-state artwork automatically gets distinct, crisp pixel-art animations for all nine Codex states (grounded idle, planted left/right walk cycles that keep the original sprite unchanged and face the travel direction, cheerful waving, squash-and-stretch jumping, slumped storm-cloud failed, cozy zZz waiting, Codex laptop running, magnifying-glass review, plus 16-angle v2 pointer look poses).

### Override any state with custom pose frames
Add PNG frames, each exactly 192×208 with a transparent background, then recompile:

```
catalog/sprites/<pet id>/<state>/1.png, 2.png, ...
```

States: `idle`, `running-right`, `running-left`, `waving`, `jumping`, `failed`, `waiting`, `running`, `review`. Custom state folders always take priority over synthesized animations.

## Quick Start (Run Locally)

```bash
pnpm install
pnpm compile:all     # Compiles & validates all 38 pets (needs access to play.pokemonshowdown.com)
pnpm compile:board   # Or: only Bobbin and the 30 board pets, fully offline
pnpm install:pets    # Installs all 38 directly into ~/.codex/pets/ (Codex v2 default)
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
