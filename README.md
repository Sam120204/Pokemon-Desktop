# Pokemon-Desktop (`poképet`)

Pixel-art **Pokémon Codex Pets** — a deterministic sprite compiler, cross-platform CLI installer, and gallery website supporting both **Codex Pet v1 (`1536×1872`)** and **Codex Pet v2 (`1536×2288`, 16 clockwise pointer look poses)**.

### Roster (36 cohesive chibi pets — 100% offline)
- **Bobbin (1)**: original thread-spool pet with hand-drawn artwork for all nine states (`catalog/sprites/bobbin/draw.py`).
- **Chibi Classics (5)**: Ditto, Psyduck, Greninja, Mega Charizard X, and Mega Charizard Y — hand-drawn thick-outline chibi pixel art matching the sticker-board style with full 9-state animations (`catalog/sprites/draw_chibi_classics.py`).
- **Board Pokémon (30)**: Pikachu, Snorlax, Gengar, Charizard, Lucario, Eevee, starters, and favorites in `catalog/sprites/` with articulated 9-state pixel-art animations (grounded idle, split-leg run cycles, arm-waving, tucked jumping, collapsed teary failed, curled sleeping waiting, Codex laptop running, face-level magnifying-glass review, and 16-angle v2 pointer look poses).

### Override any state with custom pose frames
Add PNG frames, each exactly 192×208 with a transparent background, then recompile:

```
catalog/sprites/<pet id>/<state>/1.png, 2.png, ...
```

States: `idle`, `running-right`, `running-left`, `waving`, `jumping`, `failed`, `waiting`, `running`, `review`. Custom state folders always take priority over synthesized animations.

## Quick Start (Run Locally)

```bash
pnpm install
pnpm compile:all     # Compiles & validates all 36 pets completely offline
pnpm install:pets    # Installs all 36 directly into ~/.codex/pets/ (Codex v2 default)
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
