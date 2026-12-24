# AGENTS.md — Pokemon-Desktop Engineering Guide

This repository builds a Pokémon-focused **Codex Pet** compiler, cross-platform CLI installer, and gallery website (inspired by `codex-pet.com`) using **authentic Pokémon pixel art** (benchmarked on **Snorlax #0143**) with full **Codex Pet v1 & v2** compatibility.

Follow `PLAN.md` phase by phase. Do not skip Phase 1 visual/automated verification of Snorlax before scaling the roster.

## Non-Negotiable Technical Invariants

1. **Authentic Pixel Art Only (Exact Snorlax Standard)**
   - Never use AI image generation to re-draw Pokémon or invent chibi reinterpretations.
   - Primary sprite source is high-resolution official Gen 5 Black & White / Smogon pixel art (`play.pokemonshowdown.com/sprites/gen5ani/`, `gen5ani-back/`, `gen5/`, `gen5-back/`) sized to fill ~85%–98% of the `192 × 208` cell, with optional `PMDCollab/SpriteCollab` support (`AnimData.xml`, `*-Anim.png`, `*-Offsets.png`, `*-Shadow.png`, `credits.txt`).
   - Always upscale sprites with **integer nearest-neighbor scaling** (`kernel: 'nearest'`). Never apply bilinear/bicubic resampling or arbitrary-angle bitmap rotation to pixel art.
   - Always compute PMD sheet row counts dynamically (`rows = Math.floor(height / FrameHeight)`); 1-row sheets (e.g., `Sleep-Anim.png`) face Down.
   - Always align frames across states to a shared ground anchor so the character does not jump or drift during state changes.

2. **Exact Codex Pet v1 & v2 Atlas Contracts**
   - Cell dimensions: `192 × 208` px, 8 columns (`1536` px wide), zero gutters, zero labels, zero borders.
   - **v1:** `1536 × 1872` (9 rows: `idle` 6f, `running-right` 8f, `running-left` 8f, `waving` 4f, `jumping` 5f, `failed` 8f, `waiting` 6f, `running` 6f, `review` 6f). `pet.json` omits `spriteVersionNumber` (or sets `1`).
   - **v2:** `1536 × 2288` (11 rows: rows 0–8 identical to v1; rows 9–10 hold 16 clockwise pointer look poses starting at `0°` = Up/12 o'clock, stepping `+22.5°`). `pet.json` sets `"spriteVersionNumber": 2`.
   - Trailing unused cells in rows 0–8 must be 100% transparent.
   - **Strict alpha hygiene:** Every pixel with `alpha === 0` must have `R = 0, G = 0, B = 0` (zero invisible RGB residue).
   - Output lossless RGBA WebP (`spritesheet.webp`) next to `pet.json` inside `${CODEX_HOME:-$HOME/.codex}/pets/<slug>/`.

3. **Safety, Performance & Repo Hygiene**
   - Do not commit large compiled sprite directories or `.zip` archives into git; keep `.cache/` and bulk generated assets ignored and host built packages externally (CDN / GitHub Releases).
   - CLI installation must stage downloads in a temp directory, verify SHA-256 + WebP header + dimensions + `pet.json` schema, reject path traversal and symlinks, and swap atomically with rollback on failure.
   - Preserve per-sprite `credits.txt` attribution from `PMDCollab/SpriteCollab` in `manifest.json` and the gallery UI, and maintain non-commercial fan-use notices in `NOTICE.md`.

## Verification Commands (Keep Updated as Packages Are Created)

- Run tests after each phase:
  - `pnpm test`
  - `pnpm lint`
  - `pnpm typecheck`
- Before finishing any compiler change, recompile `snorlax` (`v1` and `v2`) and run the strict validator from `packages/core`.
