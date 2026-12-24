# Pokemon-Desktop (`poképet`)

Pixel-art **Pokémon Codex Pets** — a deterministic sprite compiler, cross-platform CLI installer, and gallery website supporting both **Codex Pet v1 (`1536×1872`)** and **Codex Pet v2 (`1536×2288`, 16 clockwise pointer look poses)**.

### Roster

All 35 Pokémon and Bobbin compile offline. The gallery previews nine animations per pet. Running shows the pet at work, while Running right and Running left show movement.

- Psyduck uses separated, re-inked Gen 5 layers in `catalog/sprites/psyduck/layers.png`. The webbed feet, head and arm move independently.
- Ditto, Greninja, Mega Charizard X and Mega Charizard Y use custom frame sequences. To regenerate these four sets and Psyduck, run `python catalog/sprites/draw_chibi_classics.py` with Pillow installed.
- The other 30 Pokémon use the supplied sticker art, with individual eye, mouth and paw placement in `packages/compiler/src/boardPoses.ts`. The compiler animates those features with the body and draws state-specific props.
- Bobbin is an original thread-spool character with its own artwork in `catalog/sprites/bobbin/`.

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
pnpm lint
pnpm compile:all
pnpm check:states    # Checks both versions, cell edges and distinct loops for every Pokémon
pnpm build
```

## Attribution & License

See [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md). Code is MIT-licensed. Pokémon artwork is for non-commercial fan use. See each pet’s gallery page and the generated manifest for credits.
