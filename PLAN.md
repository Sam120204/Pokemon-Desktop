# Pokemon-Desktop — Codex Pet Gallery, Compiler & CLI Plan

> **Goal:** Build a Pokémon-focused equivalent of [codex-pet.com](https://codex-pet.com/) — a fast web gallery, public manifest API, and one-command CLI installer (`npx ... add snorlax`) for OpenAI Codex desktop pets — where every Pokémon uses **authentic, pixel-perfect Pokémon sprite art** (modeled on **Snorlax #0143** as the canonical reference pet) and supports both **Codex Pet v1** and **Codex Pet v2** spritesheet contracts.

---

## 1. Product Vision & Design Principles

1. **Authentic Pokémon Fidelity ("Exact Snorlax" Standard)**
   - **No AI re-drawing, no chibi drift, no blurry upscaling.** Every sprite is compiled directly from authentic multi-action pixel art (primary source: `PMDCollab/SpriteCollab`, starting with Snorlax `#0143`).
   - **Crisp integer nearest-neighbor scaling** (`3x`/`4x`) so pixels stay sharp on Retina/HiDPI displays.
   - **Ground-anchor stabilization:** Every frame across every animation state (`idle`, `running-right`, `running-left`, `waving`, `jumping`, `failed`, `waiting`, `running`, `review`, and v2 look poses) is aligned to a single shared ground baseline using PMD `Shadow.png` / `Offsets.png`, preventing jitter or hopping during state transitions.
2. **One-Command Install UX (like `codex-pet.com`)**
   - Users browse and preview animated states in the web gallery, copy a single command (`npx pokemon-codex-pet add snorlax`), and get a verified package installed directly into `${CODEX_HOME:-$HOME/.codex}/pets/snorlax/` on macOS, Linux, and Windows.
   - Also supports direct `.zip` download for manual import and a client-side package validator.
3. **Dual Codex Contract Compatibility (v1 + v2)**
   - Emit and validate both **v1 (`8×9`, `1536×1872`)** and **v2 (`8×11`, `1536×2288`, `spriteVersionNumber: 2`)** so users on any Codex desktop release get native support — including pointer-tracking look directions in v2.
4. **Clean Fan-Project Licensing & Artist Attribution**
   - Split licensing: **MIT** for all source code, compiler scripts, CLI, and web UI; **non-commercial fan-use / CC BY-NC 4.0 attribution** for sprite artwork (preserving per-sprite `credits.txt` from `PMDCollab/SpriteCollab` and crediting Nintendo / Game Freak / Creatures Inc. / Spike Chunsoft).
   - Keep raw/compiled heavy media out of git history (cache locally during build; host compiled packages via CDN / GitHub Releases / object storage, committing only lightweight specs, manifests, overrides, and tiny test fixtures).

---

## 2. Authoritative Codex Pet Contract (v1 & v2)

### 2.1 Local Install Directory

OpenAI Codex discovers custom pets under:

- **macOS / Linux:** `${CODEX_HOME:-$HOME/.codex}/pets/<slug>/`
- **Windows:** `%CODEX_HOME%\pets\<slug>\` or `%USERPROFILE%\.codex\pets\<slug>\`

Each installed pet directory contains **only** the runtime files:

```text
<codex-home>/pets/<slug>/
├── pet.json
└── spritesheet.webp
```

> After installing, users select the pet in Codex Desktop (**Settings → Appearance → Pets**) and fully restart Codex if it was already running.

### 2.2 Manifest (`pet.json`) Schema

**v2 (default for modern Codex Desktop):**

```json
{
  "id": "snorlax",
  "displayName": "Snorlax",
  "description": "Sleepy giant Pokémon companion that naps while waiting and wakes up to work.",
  "spriteVersionNumber": 2,
  "spritesheetPath": "spritesheet.webp"
}
```

**v1 (legacy / widest compatibility):**

```json
{
  "id": "snorlax",
  "displayName": "Snorlax",
  "description": "Sleepy giant Pokémon companion that naps while waiting and wakes up to work.",
  "spritesheetPath": "spritesheet.webp"
}
```

> Rules: `id` must be lowercase kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) and match the enclosing folder name `<slug>`. `spritesheetPath` is case-sensitive and must match the exact file present alongside `pet.json`.

### 2.3 Atlas Geometry & Animation Rows

- **Cell size:** `192 × 208` px (zero gutters, zero borders, zero labels, zero grid lines)
- **Columns:** `8` (`width = 1536` px)
- **v1 Rows:** `9` (`height = 1872` px)
- **v2 Rows:** `11` (`height = 2288` px)
- **Cell origin:** zero-based column `c`, row `r` → `x = c * 192`, `y = r * 208`
- **Format:** Lossless RGBA WebP (`spritesheet.webp`) with transparent background

#### Rows 0–8 (Shared by v1 and v2)

| Row | State | Active Columns | Frames | Codex Timing (ms) | Semantic Role |
|---:|---|---|---:|---|---|
| 0 | `idle` | `0–5` | 6 | `280, 110, 110, 140, 140, 320` | Calm breathing/blinking; col 0 is reduced-motion frame |
| 1 | `running-right` | `0–7` | 8 | `120×7, 220` | Locomotion moving right |
| 2 | `running-left` | `0–7` | 8 | `120×7, 220` | Locomotion moving left |
| 3 | `waving` | `0–3` | 4 | `140×3, 280` | Greeting / attention gesture |
| 4 | `jumping` | `0–4` | 5 | `140×4, 280` | Anticipation → lift → peak → descent → settle |
| 5 | `failed` | `0–7` | 8 | `140×7, 240` | Error / hurt / deflated reaction |
| 6 | `waiting` | `0–5` | 6 | `150×5, 260` | Patient waiting / resting state |
| 7 | `running` | `0–5` | 6 | `120×5, 220` | Active task work loop (**NOT** foot locomotion) |
| 8 | `review` | `0–5` | 6 | `150×5, 280` | Focused / inspecting / thinking |

> **Trailing cells** (e.g., cols `6–7` on row 0, cols `4–7` on row 3, cols `5–7` on row 4) **must be 100% transparent** (`rgba(0,0,0,0)`).

#### Rows 9–10 (v2 Only — 16 Clockwise Pointer Look Poses)

- All 16 cells used (`0°` = 12 o'clock / looking Up, stepping `+22.5°` clockwise per cell):
  - **Row 9 (`y = 1872`):** `0°, 22.5°, 45°, 67.5°, 90°, 112.5°, 135°, 157.5°`
  - **Row 10 (`y = 2080`):** `180°, 202.5°, 225°, 247.5°, 270°, 292.5°, 315°, 337.5°`
- Codex uses `idle` for the pointer deadzone; v2 packages must author genuine directional poses (never stretch a v1 atlas).

### 2.4 Strict Validator Invariants

Every compiled or submitted package must pass all checks:
1. `pet.json` valid JSON, schema-compliant, `id === folderName`, `spritesheetPath` exists.
2. `spritesheet.webp` has valid RIFF/WEBP header and exact dimensions matching manifest version (`1536×1872` for v1, `1536×2288` for v2).
3. Every unused trailing cell in rows 0–8 has `0` non-transparent pixels.
4. Every active cell in rows 0–8 (and rows 9–10 for v2) has non-empty sprite pixels inside the `192×208` cell without clipping the cell edges.
5. **Zero invisible RGB residue:** For every pixel where `alpha === 0`, enforce `R === 0 && G === 0 && B === 0` (passes Codex Desktop's strict v2 authoring validator).
6. **Baseline stability check:** Ground-anchor Y-coordinate variance across non-jumping states stays within tolerance so the pet does not visually pop between states.

---

## 3. Authentic Sprite Pipeline ("Exact Snorlax" Compiler)

### 3.1 Primary Source: `PMDCollab/SpriteCollab`

- Upstream repository: `https://github.com/PMDCollab/SpriteCollab` (also accessible via `https://spriteserver.pmdcollab.org/graphql` and `raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/<dex>/`).
- Coverage: 960+ Pokémon species in `EXISTS` or `FULL` tier, including **Snorlax (`0143`)**, plus shiny variants (`<dex>/0000/0001`).
- Each species folder provides:
  - `AnimData.xml` — frame width/height, durations (60 fps ticks), `CopyOf` aliases
  - `<Action>-Anim.png` — raw pixel-art sprite sheet (`width = frames × FrameWidth`, `height = rows × FrameHeight`)
  - `<Action>-Offsets.png` — per-frame anchor markers (green = body center)
  - `<Action>-Shadow.png` — per-frame ground shadow (white = ground anchor)
  - `credits.txt` — author IDs mapped via root `credit_names.txt`

#### Verified PMDCollab Direction Row Order

Always compute `rowCount = Math.floor(sheetHeight / FrameHeight)` (never hardcode `8` — sheets like `Sleep-Anim.png` are 1-row facing Down).

For 8-row sheets:
- Row `0` → **Down (South, `180°`)**
- Row `1` → **Down-Right (SE, `135°`)**
- Row `2` → **Right (East, `90°`)**
- Row `3` → **Up-Right (NE, `45°`)**
- Row `4` → **Up (North, `0°`)**
- Row `5` → **Up-Left (NW, `315°`)**
- Row `6` → **Left (West, `270°`)**
- Row `7` → **Down-Left (SW, `225°`)**

### 3.2 Canonical Reference Mapping: Snorlax (`#0143`)

Verified animations available in `PMDCollab/SpriteCollab/sprite/0143/AnimData.xml`:
`Walk` (4f, 32×48), `Idle` (6f, 32×64), `Sleep` (2f, 40×24), `Hop` (10f, 32×96), `Hurt` (2f, 48×64), `Attack` (10f, 64×88), `Stomp` (14f, 80×104), `Shoot` (12f, 40×56), `Swing` (9f, 72×80), `Double` (16f, 56×80), `Charge` (10f, 32×48), `Rotate` (9f, 32×48).

| Codex Row | State | Target Frames | Snorlax PMD Source & Mapping |
|---:|---|---:|---|
| 0 | `idle` | 6 | `Idle-Anim.png` row `0` (Down), all 6 native frames (`0..5`) |
| 1 | `running-right` | 8 | `Walk-Anim.png` row `2` (Right), 2× cycle of 4 native frames (`0,1,2,3,0,1,2,3`) |
| 2 | `running-left` | 8 | `Walk-Anim.png` row `6` (Left), 2× cycle of 4 native frames (`0,1,2,3,0,1,2,3`) — authentic left-facing frames |
| 3 | `waving` | 4 | `Double-Anim.png` or `Swing-Anim.png` row `0` (Down), 4 hand-raise/wave key frames (configurable in `overrides/snorlax.json`) |
| 4 | `jumping` | 5 | `Hop-Anim.png` row `0` (Down), 5 sampled arc frames (crouch → launch → peak → fall → land, e.g. indices `0, 2, 4, 7, 9`) |
| 5 | `failed` | 8 | `Hurt-Anim.png` row `0` (Down), 2 native hurt frames held/pulsed across 8 frames (`0,1,1,0,1,1,0,0`) with optional ±1 source-pixel horizontal recoil |
| 6 | `waiting` | 6 | `Sleep-Anim.png` row `0` (1-row sheet), Snorlax curled up sleeping (`0,0,0,1,1,1` gentle breathing loop) |
| 7 | `running` (working) | 6 | `Charge-Anim.png` row `0` (Down), 6 active focused-energy frames (`0,1,2,4,6,8`) — clearly distinct from walking |
| 8 | `review` | 6 | Directional head-glance inspect sequence from `Idle-Anim.png` frame `0` across Down → DownRight → Down → DownLeft → Down → `Idle` blink frame (or `Shoot` inspect frames) |
| 9 | `look` (`0°..157.5°`) | 8 | Exact 8-direction `Idle-Anim.png` (frame 0) / `Walk-Anim.png` (frame 0) mapped to compass angles (see table below) |
| 10 | `look` (`180°..337.5°`) | 8 | Exact 8-direction `Idle-Anim.png` (frame 0) / `Walk-Anim.png` (frame 0) mapped to compass angles (see table below) |

#### v2 16-Angle Clockwise Look Mapping (Zero-Blur Pixel Art)

PMD sprites provide 8 true compass directions (`N, NE, E, SE, S, SW, W, NW`). Map the 16 clockwise angles (`0°` = Up/North) deterministically without blurry image rotation:

| Cell | Angle | Primary PMD Dir (Row) | Intermediate Handling (`22.5°` steps) |
|---|---|---|---|
| Row 9 Col 0 | `0°` | Up (`row 4`) | Native frame 0 |
| Row 9 Col 1 | `22.5°` | Up / UpRight | Up (`row 4`) with +1 source-px right lean (or `row 3` frame 0) |
| Row 9 Col 2 | `45°` | UpRight (`row 3`) | Native frame 0 |
| Row 9 Col 3 | `67.5°` | UpRight / Right | UpRight (`row 3`) or Right (`row 2`) biased look |
| Row 9 Col 4 | `90°` | Right (`row 2`) | Native frame 0 |
| Row 9 Col 5 | `112.5°` | Right / DownRight | DownRight (`row 1`) with subtle step frame |
| Row 9 Col 6 | `135°` | DownRight (`row 1`) | Native frame 0 |
| Row 9 Col 7 | `157.5°` | DownRight / Down | DownRight (`row 1`) biased toward front |
| Row 10 Col 0 | `180°` | Down (`row 0`) | Native frame 0 |
| Row 10 Col 1 | `202.5°` | Down / DownLeft | DownLeft (`row 7`) biased toward front |
| Row 10 Col 2 | `225°` | DownLeft (`row 7`) | Native frame 0 |
| Row 10 Col 3 | `247.5°` | DownLeft / Left | DownLeft (`row 7`) or Left (`row 6`) biased look |
| Row 10 Col 4 | `270°` | Left (`row 6`) | Native frame 0 |
| Row 10 Col 5 | `292.5°` | Left / UpLeft | UpLeft (`row 5`) biased look |
| Row 10 Col 6 | `315°` | UpLeft (`row 5`) | Native frame 0 |
| Row 10 Col 7 | `337.5°` | UpLeft / Up | Up (`row 4`) with -1 source-px left lean |

> **Design rule:** Never apply arbitrary-angle bitmap rotation (`SRT`) to pixel art; keep every pixel strictly axis-aligned on the integer scale grid so Snorlax looks like genuine Nintendo DS/GBA sprite art.

### 3.3 Ground-Anchor & Scaling Algorithm

1. Parse `AnimData.xml` to obtain per-action `FrameWidth`, `FrameHeight`, `Durations`, and resolve any `<CopyOf>` aliases.
2. For each selected frame `(action, dirRow, frameIndex)`:
   - Slice the frame from `<Action>-Anim.png`, `<Action>-Shadow.png` (if present), and `<Action>-Offsets.png` (if present).
   - Compute ground anchor `(gx, gy)`:
     - Primary: centroid `(x, y)` of white/opaque pixels in `<Action>-Shadow.png` for that frame (with horizontal center refined by green marker in `Offsets.png` when present).
     - Fallback: `(bboxCenterX, bboxBottomY)` of opaque pixels in `<Action>-Anim.png`.
3. Compute a **single uniform integer scale factor `S`** across all actions of the species:
   - Inspect bounding extents relative to `(gx, gy)` across all used frames (excluding extreme attack VFX frames or clamping safe box to `176 × 192` inside `192 × 208`).
   - Choose the largest integer `S` (typically `3` or `4`, minimum `2`) such that all frames fit inside `192 × 208` when anchored at `(targetX = 96, targetGroundY = 186)` without edge clipping.
   - *(Special case for `Hop` / `jumping`: compute scale so peak jump altitude stays cleanly inside `y >= 8` without shrinking Snorlax's base body scale unnecessarily.)*
4. Upscale every frame by `S` using **nearest-neighbor (`kernel: 'nearest'`)**.
5. Blit onto a clean `192 × 208` RGBA buffer aligned so `(gx * S, gy * S)` lands on `(96, 186)` (integer-snapped).
6. Sanitize transparent pixels (`alpha === 0 → R=0, G=0, B=0`).
7. Assemble the 8×9 (v1) and 8×11 (v2) atlases and encode as **lossless WebP** (`sharp(...).webp({ lossless: true, effort: 6 })`).

### 3.4 Generic Species Fallback Rules (Scaling Beyond Snorlax)

When compiling any other Pokémon from `PMDCollab/SpriteCollab`:
- Check `AnimData.xml` action availability (`EXISTS` tier guarantees `Idle`, `Walk`, `Sleep`, `Rotate`, and usually `Hop`, `Hurt`, `Attack`, `Charge`, `Swing`, `Double`).
- Use priority fallback chains per Codex state:
  - `waving`: `Appeal` → `Pose` → `Wave` → `Double` → `Swing` → `Attack` → `Idle`
  - `jumping`: `Hop` → `LeapForth` → `Idle` (with deterministic integer-pixel vertical jump arc `[0, -4, -12, -4, 0]` px)
  - `failed`: `Faint` → `Pain` → `Hurt` → `Cringe` → `Idle`
  - `waiting`: `Sleep` → `EventSleep` → `Sit` → `Laying` → `Idle`
  - `running` (working): `Charge` → `Eat` → `Work` → `Double` → `Attack` → `Walk`
  - `review`: `LookUp` → `Shoot` → directional `Idle` glance → `Idle`
- Support per-species override files (`catalog/overrides/<slug>.json`) so flagship Pokémon (starting with `snorlax.json`) can hand-pick exact actions, frame indices, and custom descriptions.

---

## 4. Monorepo & Technical Architecture

Use a TypeScript-first **pnpm workspace** (Node.js 22+) so the validator, manifest schema, CLI, compiler, and web gallery share a single source of truth.

```text
Pokemon-Desktop/
├── AGENTS.md                       # Codex execution rules & invariants
├── PLAN.md                         # This implementation plan
├── LICENSE                         # MIT (code) + fan-use sprite notice
├── NOTICE.md                       # Pokémon & PMDCollab sprite credits/attribution
├── package.json                    # Root pnpm workspace scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── packages/
│   ├── core/                       # Shared types, Zod schemas, v1/v2 contract & validator
│   │   ├── src/
│   │   │   ├── contract.ts         # Exact grid constants, row metadata, timings, v2 angles
│   │   │   ├── schema.ts           # pet.json & manifest.json Zod schemas
│   │   │   ├── validator.ts        # Node + browser-compatible atlas & manifest validator
│   │   │   └── index.ts
│   │   └── test/
│   ├── compiler/                   # Authentic Pokémon sprite compiler (PMDCollab -> Codex v1/v2)
│   │   ├── src/
│   │   │   ├── sources/
│   │   │   │   └── spritecollab.ts # Fetch & cache AnimData.xml, PNGs, credits.txt
│   │   │   ├── parser/
│   │   │   │   └── animdata.ts     # XML parser + CopyOf resolution + dynamic row count
│   │   │   ├── anchor.ts           # Shadow.png & Offsets.png ground-anchor solver
│   │   │   ├── composer.ts         # Integer nearest-neighbor scaler + v1/v2 atlas builder
│   │   │   ├── preview.ts          # Generates animated GIF/WebP preview + QA contact sheet
│   │   │   └── cli.ts              # `pnpm compile --species snorlax --formats v1,v2`
│   │   └── test/
│   └── cli/                        # End-user installer CLI (`npx pokemon-codex-pet add snorlax`)
│       ├── src/
│       │   ├── index.ts            # Commands: add, list, search, remove, doctor, info
│       │   ├── paths.ts            # Cross-platform CODEX_HOME resolver (macOS/Linux/Win)
│       │   ├── installer.ts        # Atomic download -> SHA-256 + WebP + schema verify -> swap
│       │   └── manifest.ts         # Fetches & caches `/api/manifest`
│       └── test/
├── apps/
│   └── web/                        # codex-pet.com-inspired gallery & previewer (Next.js App Router)
│       ├── src/
│       │   ├── app/
│       │   │   ├── page.tsx        # Hero + live Snorlax terminal preview + searchable gallery
│       │   │   ├── pets/[slug]/    # Per-Pokémon interactive previewer (9 states + v2 pointer look)
│       │   │   ├── docs/           # CLI & Codex Desktop setup + Windows/WSL troubleshooting
│       │   │   ├── validate/       # Client-side v1/v2 package checker & contributor previewer
│       │   │   └── api/manifest/   # Public JSON manifest endpoint for the CLI
│       │   ├── components/
│       │   │   ├── SpritePlayer.tsx        # Pixel-perfect Canvas/CSS 9-state + v2 look player
│       │   │   ├── TerminalHeroDemo.tsx    # Simulated Codex session with live Snorlax reactions
│       │   │   ├── InstallCommandBox.tsx   # Copyable `npx` command + v1/v2 selector + ZIP dl
│       │   │   └── GalleryGrid.tsx         # Filter by gen, type, shiny, search query
│       │   └── lib/
│       └── public/
│           └── pets/               # Built assets (or served via CDN base URL in production)
└── catalog/
    ├── roster.json                 # Curated Pokémon list (dex #, slug, gen, types, shiny flag)
    ├── overrides/
    │   └── snorlax.json            # Canonical hand-tuned Snorlax frame mapping
    └── manifest.json               # Generated index with SHA-256 checksums, v1/v2 URLs, credits
```

### 4.1 Manifest API Contract (`/api/manifest`)

Inspired by `codex-pet.com/api/manifest` and hardened with checksums & dual v1/v2 URLs:

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-24T00:00:00Z",
  "baseAssetUrl": "https://...",
  "pets": [
    {
      "id": "snorlax",
      "dexId": 143,
      "displayName": "Snorlax",
      "description": "Sleepy giant Pokémon companion that naps while waiting and wakes up to work.",
      "generation": 1,
      "types": ["normal"],
      "isShiny": false,
      "source": "pmd-collab",
      "credits": ["CHUNSOFT"],
      "previewUrl": "/pets/snorlax/preview.webp",
      "variants": {
        "v2": {
          "spriteVersionNumber": 2,
          "petJsonUrl": "/pets/snorlax/v2/pet.json",
          "spritesheetUrl": "/pets/snorlax/v2/spritesheet.webp",
          "zipUrl": "/pets/snorlax/v2/snorlax-v2.zip",
          "sha256": {
            "petJson": "...",
            "spritesheet": "..."
          },
          "bytes": 184320
        },
        "v1": {
          "spriteVersionNumber": 1,
          "petJsonUrl": "/pets/snorlax/v1/pet.json",
          "spritesheetUrl": "/pets/snorlax/v1/spritesheet.webp",
          "zipUrl": "/pets/snorlax/v1/snorlax-v1.zip",
          "sha256": {
            "petJson": "...",
            "spritesheet": "..."
          },
          "bytes": 152100
        }
      }
    }
  ]
}
```

### 4.2 End-User CLI Specification (`packages/cli`)

Package name suggestion: `pokemon-codex-pet` (or `@sam120204/pokemon-codex-pet`, binary `pokemon-codex-pet` / `pokepet`).

Commands:
- `npx pokemon-codex-pet add <slug> [--v1 | --v2] [--force] [--codex-home <path>]`
  - Installs `<slug>` (defaulting to `v2`, or `--v1` for legacy Codex builds) into `${CODEX_HOME:-$HOME/.codex}/pets/<slug>/`.
  - Supports installing multiple Pokémon in one call (`add snorlax pikachu gengar`).
  - Downloads to a temp staging folder, validates SHA-256, RIFF/WEBP header, exact dimensions (`1536×1872` or `1536×2288`), and `pet.json` schema **before** atomically moving into place (rolls back on any error; refuses to overwrite symlinks or unmanaged directories without `--force`).
- `npx pokemon-codex-pet list [--gen <1-9>] [--shiny]` — lists available Pokémon pets.
- `npx pokemon-codex-pet search <query>` — fuzzy/prefix search by name, slug, or Pokédex number (`143` → `snorlax`).
- `npx pokemon-codex-pet remove <slug>` — cleanly uninstalls a pet directory.
- `npx pokemon-codex-pet doctor` — inspects `${CODEX_HOME:-$HOME/.codex}/pets/` and validates all installed pets against the v1/v2 contract (great for debugging).
- `npx pokemon-codex-pet --help` / `--version`.

---

## 5. Phased Execution Roadmap

Execute these phases **strictly in order**. Do not scale to dozens of Pokémon until **Phase 1 (Exact Snorlax)** passes both automated validation and visual QA.

### Phase 0 — Monorepo Scaffold & Core Contract (`packages/core`)
- **Tasks:**
  1. Initialize root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore` (ignore `.cache/`, `dist/`, `.next/`, generated build artifacts), and `NOTICE.md`.
  2. Implement `packages/core/src/contract.ts` with exact v1/v2 constants (`192×208`, 8 cols, 9/11 rows, frame counts, frame timings, v2 16-angle table).
  3. Implement `packages/core/src/schema.ts` (Zod schemas for `pet.json` v1/v2, `roster.json`, `overrides/*.json`, and `manifest.json`).
  4. Implement `packages/core/src/validator.ts`:
     - Pure pixel/buffer validation (dimensions, transparent trailing cells, non-empty active cells, zero RGB residue on `alpha === 0`, manifest version parity).
  5. Write unit tests (`vitest`) covering valid v1, valid v2, mismatched version/dimensions, dirty transparent-pixel RGB, non-empty trailing cells, and invalid `id`.
- **Exit Criteria:** `pnpm --filter @pokemon-desktop/core test` passes 100%.

### Phase 1 — Flagship Trio Vertical Slice: Snorlax (`#0143`), Gengar (`#0094`) & Pikachu (`#0025`) (`packages/compiler`)
- **Tasks:**
  1. Implement `spritecollab.ts` to download and locally cache `PMDCollab/SpriteCollab/sprite/<dex>/` (`AnimData.xml`, `*-Anim.png`, `*-Offsets.png`, `*-Shadow.png`, `credits.txt`) and root `credit_names.txt`.
  2. Implement `animdata.ts` XML parser with `<CopyOf>` resolution and dynamic `rowCount = height / FrameHeight`.
  3. Implement `anchor.ts` ground-anchor solver using `Shadow.png` centroid + `Offsets.png` center marker (with bbox fallback).
  4. Implement `composer.ts` integer nearest-neighbor scaler + RGBA zero-alpha sanitizer + v1 (`1536×1872`) and v2 (`1536×2288`) lossless WebP atlas builder + ZIP packager.
  5. Create `catalog/overrides/snorlax.json`, `catalog/overrides/gengar.json`, and `catalog/overrides/pikachu.json` hand-tuning exact frames across all 9 states + 16 v2 look poses.
  6. Generate QA contact sheets and preview assets for visual verification on light, dark, and checkerboard backgrounds.
  7. Run `packages/core` strict validator over both v1 and v2 outputs for Snorlax, Gengar, and Pikachu.
- **Exit Criteria:**
  - `snorlax`, `gengar`, and `pikachu` v1 (`1536×1872`) and v2 (`1536×2288`) compile deterministically and pass every validator check.
  - Visual QA confirms crisp nearest-neighbor pixel art, zero edge clipping, zero baseline jitter across states, and smooth 360° pointer tracking in v2.

### Phase 2 — Cross-Platform Installer CLI (`packages/cli`)
- **Tasks:**
  1. Implement `paths.ts` resolving `CODEX_HOME`, `~/.codex/pets` (macOS/Linux), and `%USERPROFILE%\.codex\pets` (Windows), with strict path-traversal rejection.
  2. Implement `manifest.ts` supporting remote `--registry <url>` (defaulting to the site's `/api/manifest`) and local file/HTTP dev server override via `POKEMON_CODEX_PET_MANIFEST_URL`.
  3. Implement `installer.ts` with atomic temp staging, SHA-256 verification, WebP header & dimension check, `pet.json` validation, `--force` overwrite safety, and rollback on failure.
  4. Implement CLI commands: `add`, `list`, `search`, `remove`, `doctor`.
  5. Add integration tests that spin up a local mock manifest HTTP server serving the compiled Snorlax v1/v2 packages, install into a temp `CODEX_HOME`, verify files, test `--v1`/`--v2`, test `--force`, test `doctor`, and test `remove`.
- **Exit Criteria:** `pnpm --filter @pokemon-desktop/cli test` passes 100%; running `node packages/cli/dist/index.js add snorlax --codex-home /tmp/test-codex` installs a validated Snorlax package cleanly.

### Phase 3 — Web Gallery & Interactive Previewer (`apps/web`)
- **Tasks:**
  1. Scaffold `apps/web` (Next.js App Router + Tailwind CSS) with a clean, crisp developer-tool aesthetic inspired by `codex-pet.com` (dark-first with light-surface preview toggle, monospace CLI command blocks, crisp `image-rendering: pixelated` sprites).
  2. Build `SpritePlayer.tsx`:
     - Canvas-based nearest-neighbor renderer reading the exact `192×208` cells and Codex frame timings from `@pokemon-desktop/core`.
     - Interactive controls: switch between all 9 states, toggle v1/v2, toggle light/dark/checkerboard backdrop, and enable **Interactive Pointer Look Mode** (moves Snorlax's gaze across all 16 v2 angles as the user moves their mouse around the stage!).
  3. Build `TerminalHeroDemo.tsx`:
     - Live simulated Codex CLI / Desktop session header (`~/projects $ codex › running tests...`) where **Snorlax** reacts live as simulated states cycle (`waiting` sleeping → `running` working → `review` inspecting → `waving` done → `failed` error).
     - Prominent one-click copy command: `$ npx pokemon-codex-pet add snorlax`.
  4. Build `/` Gallery Grid:
     - Instant client-side search (name, slug, Pokédex `#`), filters (Generation, Type, Shiny toggle, v2-ready badge), live animated sprite cards, one-click copy install command.
  5. Build `/pets/[slug]` Detail Page:
     - Large interactive `SpritePlayer`, v1/v2 format toggle, copyable CLI command, manual `.zip` download, atlas specs table, and per-sprite artist attribution from `credits.txt`.
  6. Build `/docs` Page:
     - Quickstart (`npx` + global install), where pets live on macOS/Linux/Windows, Codex Desktop activation steps (`Settings → Appearance → Pets`), WSL / restart troubleshooting, and public `/api/manifest` API documentation.
  7. Build `/validate` (and Submit Guide) Page:
     - Drag-and-drop local folder or `.zip` validator running `@pokemon-desktop/core` directly in the browser, previewing all 9 states + 16 v2 look poses, reporting exact errors (dimensions, trailing cells, RGB alpha residue), and linking to the GitHub PR contribution template.
  8. Expose `/api/manifest` returning the generated `catalog/manifest.json`.
- **Exit Criteria:** `pnpm --filter web build` succeeds cleanly; Playwright / browser smoke tests verify `/`, `/pets/snorlax`, `/docs`, `/validate`, and `/api/manifest` return 200 with working sprite playback.

### Phase 4 — Scaling the Authentic Pokédex Catalog
- **Tasks:**
  1. Curate an initial high-impact **Starter Roster** (`catalog/roster.json`) of ~30–50 iconic Pokémon across Gens 1–9 (starting with Snorlax `#0143`, Pikachu `#0025`, Eevee `#0133`, Gengar `#0094`, Bulbasaur `#0001`, Charmander `#0004`, Squirtle `#0007`, Mew `#0151`, Jigglypuff `#0039`, Psyduck `#0054`, Umbreon `#0197`, Lucario `#0448`, Mimikyu `#0778`, etc.), plus shiny variants.
  2. Run batch compilation + automated validator across the entire starter roster; produce a QA summary report listing any species needing custom overrides in `catalog/overrides/`.
  3. Add support for batch-scaling to all `EXISTS`/`FULL` PMDCollab species (900+) with resumable caching and incremental manifest generation.
  4. Configure static asset hosting (e.g., Cloudflare R2 / GitHub Releases / Vercel Blob) so the git repo stays tiny while `/api/manifest` serves fast CDN asset URLs with immutable SHA-256 hashes.
- **Exit Criteria:** 100% of roster entries pass automated v1 + v2 validation and render cleanly in the gallery.

### Phase 5 — CI, Community Workflow & Release
- **Tasks:**
  1. Add GitHub Actions CI (`.github/workflows/ci.yml`): lint, typecheck, unit/integration tests, Snorlax fixture validation, web build.
  2. Add PR validation workflow for community-submitted species overrides or custom Pokémon packages.
  3. Run `npm pack --dry-run` on `packages/cli`, verify published CLI install against staging manifest, and publish `pokemon-codex-pet` to npm before deploying `apps/web`.
  4. Update `README.md` with animated Snorlax preview, one-line install command, gallery link, and full `NOTICE.md` sprite attributions.

---

## 6. Key Risks & Mitigations

| Risk | Mitigation |
|---|---|
| **Baseline hopping between states** (e.g., Snorlax `Idle` 32×64 vs `Sleep` 40×24 vs `Hop` 32×96) | Anchor every frame via `Shadow.png` / `Offsets.png` to fixed `(96, 186)` inside `192×208` and assert anchor variance in compiler tests. |
| **Blurry pixel art or chroma halos** | Strict integer nearest-neighbor scaling (`kernel: 'nearest'`), lossless WebP, no arbitrary-angle bitmap rotation, and explicit `alpha === 0 → RGB = 0` cleanup. |
| **Codex v1 vs v2 client mismatch** | Emit both v1 (`1536×1872`) and v2 (`1536×2288`) for every Pokémon; CLI supports `--v1` and `--v2` (and `doctor` detects mismatches). |
| **Repo bloat from thousands of WebP files** | Never commit bulk compiled `.webp`/`.zip` catalogs to git; commit only `roster.json`, `overrides/*.json`, and small fixtures, hosting built packs on CDN / GitHub Releases. |
| **Windows / WSL install friction** | CLI resolves `CODEX_HOME` and `%USERPROFILE%\.codex\pets`, prints clear restart + Windows WSL guidance in CLI output and `/docs`. |
| **IP & Artist Attribution** | Non-commercial fan-project notice in `LICENSE`/`NOTICE.md`, automatic ingestion of `PMDCollab` `credits.txt` displayed on every `/pets/[slug]` page and in `manifest.json`. |

---

## 7. Immediate Next Step (Start Here)

Begin with **Phase 0 + Phase 1** in a feature branch (`feat/snorlax-core-compiler`):
1. Bootstrap the `pnpm` workspace and `packages/core` v1/v2 validator.
2. Build `packages/compiler` and compile **Snorlax (`#0143`)** into validated v1 (`1536×1872`) and v2 (`1536×2288`) packages.
3. Visually inspect Snorlax across all 9 states + 16 v2 look poses before moving to Phase 2 (CLI) and Phase 3 (Gallery Web App).
