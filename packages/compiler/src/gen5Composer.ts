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
import {
  renderSynthesizedLookRows,
  renderSynthesizedStateRow,
  type TrimmedFrame,
} from './stateAnimator.js';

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

  function composeAtlas(version: SpriteContractVersion): Uint8Array {
    const height = version === 2 ? V2_ATLAS_HEIGHT : V1_ATLAS_HEIGHT;
    const atlas = new Uint8Array(ATLAS_WIDTH * height * 4);

    for (const spec of CODEX_ANIMATION_ROWS) {
      const customCells = poses.get(spec.state);
      if (customCells) {
        sampleFrom(customCells, spec.frames).forEach((cell, col) => {
          for (let y = 0; y < CELL_HEIGHT; y++) {
            const src = y * CELL_WIDTH * 4;
            const dst = ((spec.row * CELL_HEIGHT + y) * ATLAS_WIDTH + col * CELL_WIDTH) * 4;
            atlas.set(cell.subarray(src, src + CELL_WIDTH * 4), dst);
          }
        });
      } else {
        renderSynthesizedStateRow(spec.state, {
          atlas,
          entry,
          frontLeftFrames,
          frontRightFrames,
          scale,
        });
      }
    }

    // Rows 9–10 (v2 only): 16 clockwise pointer look poses starting at 0° = Up (North)
    if (version === 2) {
      renderSynthesizedLookRows(
        atlas,
        frontLeftFrames,
        frontRightFrames,
        backFrames,
        backFlippedFrames,
        scale,
      );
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
