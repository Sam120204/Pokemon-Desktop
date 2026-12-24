import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { zipSync } from 'fflate';
import sharp from 'sharp';
import {
  ATLAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  CODEX_ANIMATION_ROWS,
  V1_ATLAS_HEIGHT,
  V2_ATLAS_HEIGHT,
  inspectWebpHeader,
  sanitizeTransparentRgba,
  validateAtlasRgba,
  type ManifestPetEntry,
  type PetJson,
  type RosterEntry,
  type SpriteContractVersion,
} from '@pokemon-desktop/core';
import type { Gen5SpriteAsset } from './sources/gen5.js';
import type { StatePoses } from './sources/poses.js';

interface TrimmedFrame {
  width: number;
  height: number;
  /** Tightly packed RGBA of opaque bbox */
  data: Uint8Array;
}

const TARGET_X = Math.floor(CELL_WIDTH / 2); // 96
const BASE_GROUND_Y = 202;

function sha256Hex(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}

async function decodeAllFrames(buf: Buffer): Promise<TrimmedFrame[]> {
  const meta = await sharp(buf, { animated: true }).metadata();
  const pages = Math.max(1, meta.pages ?? 1);

  const rawFrames: Array<{
    width: number;
    height: number;
    data: Uint8Array;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }> = [];

  for (let p = 0; p < pages; p++) {
    const { data, info } = await sharp(buf, { page: p })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    let minX = info.width;
    let maxX = -1;
    let minY = info.height;
    let maxY = -1;

    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        if (data[(y * info.width + x) * 4 + 3] > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX >= minX && maxY >= minY) {
      rawFrames.push({
        width: info.width,
        height: info.height,
        data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
        minX,
        maxX,
        minY,
        maxY,
      });
    }
  }

  if (rawFrames.length === 0) {
    throw new Error('Decoded sprite contained zero opaque frames');
  }

  return rawFrames.map((rf) => {
    const w = rf.maxX - rf.minX + 1;
    const h = rf.maxY - rf.minY + 1;
    const cropped = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const src = ((rf.minY + y) * rf.width + rf.minX) * 4;
      cropped.set(rf.data.subarray(src, src + w * 4), y * w * 4);
    }
    return { width: w, height: h, data: cropped };
  });
}

function flipFrameHorizontal(frame: TrimmedFrame): TrimmedFrame {
  const out = new Uint8Array(frame.width * frame.height * 4);
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const s = (y * frame.width + x) * 4;
      const d = (y * frame.width + (frame.width - 1 - x)) * 4;
      out[d] = frame.data[s];
      out[d + 1] = frame.data[s + 1];
      out[d + 2] = frame.data[s + 2];
      out[d + 3] = frame.data[s + 3];
    }
  }
  return { ...frame, data: out };
}

function dimFrameForFailed(frame: TrimmedFrame, factor = 0.72): TrimmedFrame {
  const out = new Uint8Array(frame.data.length);
  for (let i = 0; i < frame.data.length; i += 4) {
    const a = frame.data[i + 3];
    if (a === 0) continue;
    // Slight cool/deflated tint for unmistakably readable error state
    const r = frame.data[i];
    const g = frame.data[i + 1];
    const b = frame.data[i + 2];
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    out[i] = Math.round((r * 0.65 + lum * 0.35) * factor);
    out[i + 1] = Math.round((g * 0.65 + lum * 0.35) * factor);
    out[i + 2] = Math.round((b * 0.72 + lum * 0.28) * Math.min(1, factor + 0.06));
    out[i + 3] = a;
  }
  return { ...frame, data: out };
}

/**
 * Tiny crisp pixel-art status glyphs (drawn on a 4px pixel grid) placed in the upper corner
 * of waiting/running/failed/review cells so every Codex state is immediately legible.
 */
const PIXEL_GLYPHS: Record<string, string[]> = {
  zBig: [
    '.OOOOO.',
    'OXXXXX.',
    '.OOOXO.',
    '..OXO..',
    '.OXOOO.',
    'OXXXXXO',
    '.OOOOO.',
  ],
  zSmall: [
    'OOOO',
    'OXXO',
    '.OXO',
    'OXXO',
    'OOOO',
  ],
  spark: [
    '...O...',
    '..OXO..',
    '.OXXXO.',
    'OXXXXXO',
    '.OXXXO.',
    '..OXO..',
    '...O...',
  ],
  sweat: [
    '..OO..',
    '.OXXO.',
    'OXWWXO',
    'OXXXXO',
    'OXXXXO',
    '.OOOO.',
  ],
  question: [
    '.OOOO.',
    'OXXXXO',
    'OO..XO',
    '..OXO.',
    '..OXO.',
    '..OO..',
    '..OXO.',
    '..OO..',
  ],
};

function drawPixelGlyph(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  glyphName: keyof typeof PIXEL_GLYPHS,
  cellX: number,
  cellY: number,
  pixelSize: number,
  fillRgb: [number, number, number],
  outlineRgb: [number, number, number] = [20, 24, 32],
): void {
  const pattern = PIXEL_GLYPHS[glyphName];
  if (!pattern) return;
  const originX = col * CELL_WIDTH;
  const originY = row * CELL_HEIGHT;

  for (let gy = 0; gy < pattern.length; gy++) {
    const line = pattern[gy];
    for (let gx = 0; gx < line.length; gx++) {
      const ch = line[gx];
      if (ch === '.') continue;
      const color =
        ch === 'O'
          ? outlineRgb
          : ch === 'W'
            ? ([245, 252, 255] as [number, number, number])
            : fillRgb;

      for (let oy = 0; oy < pixelSize; oy++) {
        const py = cellY + gy * pixelSize + oy;
        if (py < 2 || py >= CELL_HEIGHT - 2) continue;
        for (let ox = 0; ox < pixelSize; ox++) {
          const px = cellX + gx * pixelSize + ox;
          if (px < 2 || px >= CELL_WIDTH - 2) continue;
          const idx = ((originY + py) * atlasWidth + (originX + px)) * 4;
          atlas[idx] = color[0];
          atlas[idx + 1] = color[1];
          atlas[idx + 2] = color[2];
          atlas[idx + 3] = 255;
        }
      }
    }
  }
}

function pickCleanFrames(frames: TrimmedFrame[], scale: number): TrimmedFrame[] {
  const maxW = Math.floor(CELL_WIDTH / scale);
  const maxH = Math.floor(CELL_HEIGHT / scale);
  const fitting = frames.filter((f) => f.width <= maxW && f.height <= maxH);
  return fitting.length > 0 ? fitting : [frames[0]];
}

function sampleFrom<T>(arr: T[], count: number): T[] {
  if (arr.length === 0) throw new Error('Cannot sample from empty frame array');
  if (arr.length === 1) return Array(count).fill(arr[0]);
  return Array.from({ length: count }, (_, i) => {
    const idx = Math.floor((i * arr.length) / count) % arr.length;
    return arr[idx];
  });
}

function blitTrimmedNearest(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  frame: TrimmedFrame,
  scale: number,
): void {
  const sw = frame.width * scale;
  const sh = frame.height * scale;

  let originX = Math.round(TARGET_X - sw / 2);
  // Feet always rest on the ground baseline, whatever the frame's height
  let originY = BASE_GROUND_Y - sh;

  // Soft clamp inside 192x208 cell so zero pixels ever get clipped off an edge
  if (originX < 0) originX = 0;
  if (originX + sw > CELL_WIDTH) originX = Math.max(0, CELL_WIDTH - sw);
  if (originY < 0) originY = 0;
  if (originY + sh > CELL_HEIGHT) originY = Math.max(0, CELL_HEIGHT - sh);

  const cellOriginX = col * CELL_WIDTH;
  const cellOriginY = row * CELL_HEIGHT;

  for (let sy = 0; sy < frame.height; sy++) {
    for (let sx = 0; sx < frame.width; sx++) {
      const sIdx = (sy * frame.width + sx) * 4;
      const a = frame.data[sIdx + 3];
      if (a === 0) continue;

      const r = frame.data[sIdx];
      const g = frame.data[sIdx + 1];
      const b = frame.data[sIdx + 2];

      const baseDx = originX + sx * scale;
      const baseDy = originY + sy * scale;

      for (let oy = 0; oy < scale; oy++) {
        const py = baseDy + oy;
        if (py < 0 || py >= CELL_HEIGHT) continue;
        for (let ox = 0; ox < scale; ox++) {
          const px = baseDx + ox;
          if (px < 0 || px >= CELL_WIDTH) continue;
          const dIdx = ((cellOriginY + py) * atlasWidth + (cellOriginX + px)) * 4;
          atlas[dIdx] = r;
          atlas[dIdx + 1] = g;
          atlas[dIdx + 2] = b;
          atlas[dIdx + 3] = a;
        }
      }
    }
  }
}

async function renderQaContactSheet(
  atlasRgba: Uint8Array,
  atlasHeight: number,
  outPath: string,
): Promise<void> {
  const width = ATLAS_WIDTH;
  const height = atlasHeight;
  const bg = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const cellY = y % CELL_HEIGHT;
    const isRowBorder = cellY === 0;
    const isBaseline = cellY === BASE_GROUND_Y;

    for (let x = 0; x < width; x++) {
      const cellX = x % CELL_WIDTH;
      const isColBorder = cellX === 0;
      const idx = (y * width + x) * 4;

      const checker = ((Math.floor(x / 16) + Math.floor(y / 16)) & 1) === 0;
      let r = checker ? 26 : 34;
      let g = checker ? 28 : 38;
      let b = checker ? 34 : 44;

      if (isRowBorder || isColBorder) {
        r = 68;
        g = 76;
        b = 92;
      } else if (isBaseline) {
        r = 64;
        g = 195;
        b = 132;
      }

      const sr = atlasRgba[idx];
      const sg = atlasRgba[idx + 1];
      const sb = atlasRgba[idx + 2];
      const sa = atlasRgba[idx + 3] / 255;

      bg[idx] = Math.round(sr * sa + r * (1 - sa));
      bg[idx + 1] = Math.round(sg * sa + g * (1 - sa));
      bg[idx + 2] = Math.round(sb * sa + b * (1 - sa));
      bg[idx + 3] = 255;
    }
  }

  await mkdir(path.dirname(outPath), { recursive: true });
  await sharp(bg, { raw: { width, height, channels: 4 } })
    .resize(Math.floor(width / 2), Math.floor(height / 2), { kernel: 'nearest' })
    .png()
    .toFile(outPath);
}

export interface CompileGen5Options {
  /** Decoded-on-demand source art: an animated GIF or a single still PNG */
  asset: Gen5SpriteAsset;
  /** Per-state artwork; replaces the generated row for each state present */
  poses?: StatePoses;
  entry: RosterEntry;
  outputPetsDir: string;
  qaOutputDir: string;
  publicBaseUrlPath?: string;
}

export async function compileGen5Species(opts: CompileGen5Options): Promise<{
  manifestEntry: ManifestPetEntry;
  scaleFactor: number;
  v1Bytes: number;
  v2Bytes: number;
}> {
  const { asset, poses = new Map() as StatePoses, entry, outputPetsDir, qaOutputDir } = opts;
  const publicBase = opts.publicBaseUrlPath ?? '/pets';

  const rawFront = await decodeAllFrames(asset.frontBuffer);
  const rawBack = asset.backBuffer ? await decodeAllFrames(asset.backBuffer) : null;

  // Determine optimal crisp integer nearest-neighbor scale filling 85%–98% of 192x208
  const baseW = rawFront[0].width;
  const baseH = rawFront[0].height;
  const autoScale = Math.max(
    1,
    Math.min(5, Math.floor(Math.min(CELL_WIDTH / baseW, CELL_HEIGHT / baseH))),
  );
  const scale = entry.scaleOverride ?? autoScale;

  // Keep only frames that cleanly fit inside 192x208 at this integer scale
  const frontLeftFrames = entry.facesRight
    ? pickCleanFrames(rawFront, scale).map(flipFrameHorizontal)
    : pickCleanFrames(rawFront, scale);
  const frontRightFrames = frontLeftFrames.map(flipFrameHorizontal);

  const backFrames = rawBack ? pickCleanFrames(rawBack, scale) : frontLeftFrames;
  const backFlippedFrames = backFrames.map(flipFrameHorizontal);

  const petDir = path.join(outputPetsDir, entry.id);

  const maxRenderedH = Math.max(...frontLeftFrames.map((f) => f.height * scale));
  // Anchor corner status glyphs cleanly near the top-right of each species' actual head
  const glyphBaseY = Math.max(8, Math.min(BASE_GROUND_Y - maxRenderedH - 12, 82));

  function composeAtlas(version: SpriteContractVersion): Uint8Array {
    const height = version === 2 ? V2_ATLAS_HEIGHT : V1_ATLAS_HEIGHT;
    const atlas = new Uint8Array(ATLAS_WIDTH * height * 4);

    // Sprites are planted: no row adds positional offsets. Codex loops every row, so even a
    // 2px "breathing" offset reads as constant bobbing. State is shown by the corner glyph.
    const rest = frontLeftFrames[0];
    const plant = (row: number, frames: TrimmedFrame[]) =>
      frames.forEach((f, col) => blitTrimmedNearest(atlas, ATLAS_WIDTH, row, col, f, scale));

    // Row 0: idle (6f) — the source art's own loop, or a held frame for single stills
    plant(0, sampleFrom(frontLeftFrames, 6));

    // Rows 1–2: walk right / left (8f) — Codex moves the pet horizontally itself
    plant(1, sampleFrom(frontRightFrames, 8));
    plant(2, sampleFrom(frontLeftFrames, 8));

    // Row 3: waving (4f) + spark
    plant(3, sampleFrom(frontLeftFrames, 4));
    for (const col of [1, 2]) {
      drawPixelGlyph(atlas, ATLAS_WIDTH, 3, col, 'spark', 164, glyphBaseY, 3, [255, 224, 92]);
    }

    // Row 4: jumping (5f) — held in place
    plant(4, sampleFrom(frontLeftFrames, 5));

    // Row 5: failed (8f) — deflated tint + sweatdrop
    plant(5, sampleFrom(frontLeftFrames, 8).map((f, col) => (col >= 2 ? dimFrameForFailed(f, 0.74) : f)));
    for (let col = 2; col < 8; col++) {
      drawPixelGlyph(atlas, ATLAS_WIDTH, 5, col, 'sweat', 162, glyphBaseY, 4, [94, 198, 255]);
    }

    // Row 6: waiting (6f) — still, with Zzz
    plant(6, Array(6).fill(rest));
    for (let col = 0; col < 6; col++) {
      drawPixelGlyph(atlas, ATLAS_WIDTH, 6, col, 'zSmall', 150, glyphBaseY + 18, 3, [156, 224, 255]);
      if (col >= 2) {
        drawPixelGlyph(atlas, ATLAS_WIDTH, 6, col, 'zBig', 166, glyphBaseY, 3, [216, 243, 255]);
      }
    }

    // Row 7: working (6f) — blinking spark
    plant(7, sampleFrom(frontLeftFrames, 6));
    for (const col of [0, 1, 2]) {
      drawPixelGlyph(atlas, ATLAS_WIDTH, 7, col, 'spark', 164, glyphBaseY, 3, [102, 232, 168]);
    }

    // Row 8: review (6f) — still, with question mark
    plant(8, Array(6).fill(rest));
    for (let col = 0; col < 6; col++) {
      drawPixelGlyph(atlas, ATLAS_WIDTH, 8, col, 'question', 166, glyphBaseY, 3, [255, 226, 122]);
    }

    // Rows 9–10 (v2 only): 16 clockwise pointer look poses starting at 0° = Up (North)
    if (version === 2) {
      const fLeft = frontLeftFrames[0];
      const fRight = frontRightFrames[0];
      const bLeft = backFrames[0];
      const bRight = backFlippedFrames[0];

      // Facing changes with the pointer; position does not.
      const lookFrames: TrimmedFrame[] = [
        // Row 9: N, NNE, NE, ENE, E, ESE, SE, SSE
        bLeft, bRight, bRight, fRight, fRight, fRight, fRight, fRight,
        // Row 10: S, SSW, SW, WSW, W, WNW, NW, NNW
        fLeft, fLeft, fLeft, fLeft, fLeft, bLeft, bLeft, bLeft,
      ];
      plant(9, lookFrames.slice(0, 8));
      plant(10, lookFrames.slice(8));
    }

    for (const spec of CODEX_ANIMATION_ROWS) {
      const cells = poses.get(spec.state);
      if (!cells) continue;
      sampleFrom(cells, spec.frames).forEach((cell, col) => {
        for (let y = 0; y < CELL_HEIGHT; y++) {
          const src = y * CELL_WIDTH * 4;
          const dst = ((spec.row * CELL_HEIGHT + y) * ATLAS_WIDTH + col * CELL_WIDTH) * 4;
          atlas.set(cell.subarray(src, src + CELL_WIDTH * 4), dst);
        }
      });
    }

    sanitizeTransparentRgba(atlas);
    return atlas;
  }

  async function buildVariant(version: SpriteContractVersion) {
    const height = version === 2 ? V2_ATLAS_HEIGHT : V1_ATLAS_HEIGHT;
    const atlas = composeAtlas(version);

    const preCheck = validateAtlasRgba({ width: ATLAS_WIDTH, height, data: atlas }, version);
    if (!preCheck.valid) {
      throw new Error(
        `Pre-encode validation failed for ${entry.id} v${version}: ${preCheck.issues.map((i) => i.message).join('; ')}`,
      );
    }

    const webpBuffer = await sharp(atlas, {
      raw: { width: ATLAS_WIDTH, height, channels: 4 },
    })
      .webp({ lossless: true, exact: true, effort: 6 })
      .toBuffer();

    const header = inspectWebpHeader(webpBuffer);
    if (!header.isWebp || header.width !== ATLAS_WIDTH || header.height !== height) {
      throw new Error(`WebP header check failed for ${entry.id} v${version}: ${JSON.stringify(header)}`);
    }

    const decodedBack = await sharp(webpBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const roundTrip = validateAtlasRgba(
      {
        width: decodedBack.info.width,
        height: decodedBack.info.height,
        data: new Uint8Array(
          decodedBack.data.buffer,
          decodedBack.data.byteOffset,
          decodedBack.data.byteLength,
        ),
      },
      version,
    );
    if (!roundTrip.valid) {
      throw new Error(
        `Round-trip WebP validation failed for ${entry.id} v${version}: ${roundTrip.issues.map((i) => i.message).join('; ')}`,
      );
    }

    const petJsonObj: PetJson =
      version === 2
        ? {
            id: entry.id,
            displayName: entry.displayName,
            description: entry.description,
            spriteVersionNumber: 2,
            spritesheetPath: 'spritesheet.webp',
          }
        : {
            id: entry.id,
            displayName: entry.displayName,
            description: entry.description,
            spritesheetPath: 'spritesheet.webp',
          };

    const petJsonBuf = Buffer.from(`${JSON.stringify(petJsonObj, null, 2)}\n`, 'utf8');
    const zipBytes = zipSync({
      'pet.json': petJsonBuf,
      'spritesheet.webp': new Uint8Array(webpBuffer),
    });

    const variantDir = path.join(petDir, `v${version}`);
    await mkdir(variantDir, { recursive: true });
    await Promise.all([
      writeFile(path.join(variantDir, 'pet.json'), petJsonBuf),
      writeFile(path.join(variantDir, 'spritesheet.webp'), webpBuffer),
      writeFile(path.join(variantDir, `${entry.id}-v${version}.zip`), zipBytes),
    ]);

    return {
      atlas,
      variant: {
        spriteVersionNumber: version,
        width: ATLAS_WIDTH,
        height,
        petJsonUrl: `${publicBase}/${entry.id}/v${version}/pet.json`,
        spritesheetUrl: `${publicBase}/${entry.id}/v${version}/spritesheet.webp`,
        zipUrl: `${publicBase}/${entry.id}/v${version}/${entry.id}-v${version}.zip`,
        sha256: {
          petJson: sha256Hex(petJsonBuf),
          spritesheet: sha256Hex(webpBuffer),
          zip: sha256Hex(zipBytes),
        },
        bytes: webpBuffer.byteLength,
      },
    };
  }

  const [v1Res, v2Res] = await Promise.all([buildVariant(1), buildVariant(2)]);

  // Export crisp idle frame 0 preview WebP
  const previewCell = new Uint8Array(CELL_WIDTH * CELL_HEIGHT * 4);
  for (let y = 0; y < CELL_HEIGHT; y++) {
    const srcStart = y * ATLAS_WIDTH * 4;
    previewCell.set(v2Res.atlas.subarray(srcStart, srcStart + CELL_WIDTH * 4), y * CELL_WIDTH * 4);
  }
  sanitizeTransparentRgba(previewCell);
  const previewBuf = await sharp(previewCell, {
    raw: { width: CELL_WIDTH, height: CELL_HEIGHT, channels: 4 },
  })
    .webp({ lossless: true, exact: true, effort: 6 })
    .toBuffer();

  await mkdir(petDir, { recursive: true });
  await writeFile(path.join(petDir, 'preview.webp'), previewBuf);

  const qaPath = path.join(qaOutputDir, `${entry.id}-v2-contact.png`);
  await renderQaContactSheet(v2Res.atlas, V2_ATLAS_HEIGHT, qaPath);

  const manifestEntry: ManifestPetEntry = {
    id: entry.id,
    dexId: entry.dexId,
    displayName: entry.displayName,
    description: entry.description,
    generation: entry.generation,
    types: entry.types,
    isShiny: entry.isShiny ?? false,
    source: entry.source,
    credits: asset.credits,
    scaleFactor: scale,
    animated: rawFront.length > 1,
    posedStates: [...poses.keys()],
    previewUrl: `${publicBase}/${entry.id}/preview.webp`,
    variants: {
      v2: v2Res.variant,
      v1: v1Res.variant,
    },
  };

  return {
    manifestEntry,
    scaleFactor: scale,
    v1Bytes: v1Res.variant.bytes,
    v2Bytes: v2Res.variant.bytes,
  };
}
