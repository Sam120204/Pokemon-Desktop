import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { zipSync } from 'fflate';
import sharp from 'sharp';
import {
  ATLAS_COLUMNS,
  ATLAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  CODEX_ANIMATION_ROWS,
  V1_ATLAS_HEIGHT,
  V2_ATLAS_HEIGHT,
  inspectWebpHeader,
  sanitizeTransparentRgba,
  validateAtlasRgba,
  type CodexPetStateName,
  type ManifestPetEntry,
  type PetJson,
  type RosterEntry,
  type SpeciesOverride,
  type SpriteContractVersion,
  type StateOverride,
} from '@pokemon-desktop/core';
import {
  decodePngRgba,
  extractActionFrame,
  type DecodedRgbaSheet,
  type ExtractedFrame,
} from './anchor.js';
import {
  parseAnimDataXml,
  parseSpeciesCredits,
  type ParsedAnimData,
} from './parser/animdata.js';
import type { SpriteCollabClient } from './sources/spritecollab.js';

interface ResolvedPick {
  action: string;
  dirRow: number;
  frame: number;
  dxPx: number;
  dyPx: number;
}

interface PlacedFrame {
  row: number;
  col: number;
  frame: ExtractedFrame;
  dxPx: number;
  dyPx: number;
}

const DEFAULT_TARGET_X = Math.floor(CELL_WIDTH / 2); // 96
const DEFAULT_TARGET_GROUND_Y = 184;
const SAFE_MARGIN = 6;

function sha256Hex(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}

function sampleIndices(sourceCount: number, targetCount: number): number[] {
  if (sourceCount <= 0) return Array(targetCount).fill(0);
  if (sourceCount === targetCount) {
    return Array.from({ length: targetCount }, (_, i) => i);
  }
  if (sourceCount < targetCount) {
    // Repeat smoothly (e.g., 4 walk frames -> 8 frames; 2 sleep frames -> 0,0,0,1,1,1)
    if (sourceCount === 2) {
      return Array.from({ length: targetCount }, (_, i) => (i < Math.ceil(targetCount / 2) ? 0 : 1));
    }
    return Array.from({ length: targetCount }, (_, i) => i % sourceCount);
  }
  // Evenly sample across full arc including first and last frame
  return Array.from({ length: targetCount }, (_, i) =>
    Math.round((i * (sourceCount - 1)) / Math.max(1, targetCount - 1)),
  );
}

function firstAvailableAction(animData: ParsedAnimData, candidates: string[]): string {
  for (const name of candidates) {
    if (animData.anims.has(name)) return name;
  }
  if (animData.anims.has('Idle')) return 'Idle';
  if (animData.anims.has('Walk')) return 'Walk';
  const first = animData.anims.keys().next().value;
  if (!first) throw new Error('AnimData.xml contains no usable animations');
  return first;
}

function resolveStatePicks(
  state: CodexPetStateName,
  targetFrames: number,
  animData: ParsedAnimData,
  override?: StateOverride,
): ResolvedPick[] {
  if (override) {
    if ('picks' in override) {
      return override.picks.slice(0, targetFrames).map((p) => ({
        action: animData.anims.has(p.action) ? p.action : firstAvailableAction(animData, ['Idle', 'Walk']),
        dirRow: p.dirRow ?? 0,
        frame: p.frame,
        dxPx: p.dxPx ?? 0,
        dyPx: p.dyPx ?? 0,
      }));
    }
    const action = animData.anims.has(override.action)
      ? override.action
      : firstAvailableAction(animData, ['Idle', 'Walk']);
    return override.frames.slice(0, targetFrames).map((frame, i) => ({
      action,
      dirRow: override.dirRow ?? 0,
      frame,
      dxPx: override.offsetsPx?.[i]?.[0] ?? 0,
      dyPx: override.offsetsPx?.[i]?.[1] ?? 0,
    }));
  }

  // Generic PMDCollab fallback chains for any species without hand-tuned overrides
  if (state === 'idle') {
    const action = firstAvailableAction(animData, ['Idle', 'Walk']);
    const count = animData.anims.get(action)!.frameCount;
    return sampleIndices(count, targetFrames).map((f) => ({ action, dirRow: 0, frame: f, dxPx: 0, dyPx: 0 }));
  }

  if (state === 'running-right') {
    const action = firstAvailableAction(animData, ['Walk', 'Idle']);
    const count = animData.anims.get(action)!.frameCount;
    return sampleIndices(count, targetFrames).map((f) => ({ action, dirRow: 2, frame: f, dxPx: 0, dyPx: 0 }));
  }

  if (state === 'running-left') {
    const action = firstAvailableAction(animData, ['Walk', 'Idle']);
    const count = animData.anims.get(action)!.frameCount;
    return sampleIndices(count, targetFrames).map((f) => ({ action, dirRow: 6, frame: f, dxPx: 0, dyPx: 0 }));
  }

  if (state === 'waving') {
    const action = firstAvailableAction(animData, ['Appeal', 'Pose', 'Double', 'Swing', 'Attack', 'Idle']);
    const count = animData.anims.get(action)!.frameCount;
    return sampleIndices(count, targetFrames).map((f) => ({ action, dirRow: 0, frame: f, dxPx: 0, dyPx: 0 }));
  }

  if (state === 'jumping') {
    if (animData.anims.has('Hop') || animData.anims.has('LeapForth')) {
      const action = animData.anims.has('Hop') ? 'Hop' : 'LeapForth';
      const count = animData.anims.get(action)!.frameCount;
      return sampleIndices(count, targetFrames).map((f) => ({ action, dirRow: 0, frame: f, dxPx: 0, dyPx: 0 }));
    }
    const action = firstAvailableAction(animData, ['Idle', 'Walk']);
    const arc = [0, -3, -8, -3, 0];
    return Array.from({ length: targetFrames }, (_, i) => ({
      action,
      dirRow: 0,
      frame: 0,
      dxPx: 0,
      dyPx: arc[i] ?? 0,
    }));
  }

  if (state === 'failed') {
    const action = firstAvailableAction(animData, ['Pain', 'Faint', 'Hurt', 'Cringe', 'Idle']);
    const count = animData.anims.get(action)!.frameCount;
    return sampleIndices(count, targetFrames).map((f) => ({ action, dirRow: 0, frame: f, dxPx: 0, dyPx: 0 }));
  }

  if (state === 'waiting') {
    const action = firstAvailableAction(animData, ['Sleep', 'EventSleep', 'Sit', 'Laying', 'Idle']);
    const count = animData.anims.get(action)!.frameCount;
    return sampleIndices(count, targetFrames).map((f) => ({ action, dirRow: 0, frame: f, dxPx: 0, dyPx: 0 }));
  }

  if (state === 'running') {
    const action = firstAvailableAction(animData, ['Charge', 'Eat', 'Double', 'Attack', 'Walk']);
    const count = animData.anims.get(action)!.frameCount;
    return sampleIndices(count, targetFrames).map((f) => ({ action, dirRow: 0, frame: f, dxPx: 0, dyPx: 0 }));
  }

  // review
  if (animData.anims.has('LookUp') && animData.anims.has('Nod')) {
    return [
      { action: 'LookUp', dirRow: 0, frame: 0, dxPx: 0, dyPx: 0 },
      { action: 'LookUp', dirRow: 0, frame: 1, dxPx: 0, dyPx: 0 },
      { action: 'LookUp', dirRow: 0, frame: 2, dxPx: 0, dyPx: 0 },
      { action: 'Nod', dirRow: 0, frame: 0, dxPx: 0, dyPx: 0 },
      { action: 'Nod', dirRow: 0, frame: 1, dxPx: 0, dyPx: 0 },
      { action: 'Nod', dirRow: 0, frame: 2, dxPx: 0, dyPx: 0 },
    ];
  }
  const action = firstAvailableAction(animData, ['Idle', 'Walk']);
  return [
    { action, dirRow: 0, frame: 0, dxPx: 0, dyPx: 0 },
    { action, dirRow: 1, frame: 0, dxPx: 0, dyPx: 0 },
    { action, dirRow: 1, frame: 1, dxPx: 0, dyPx: 0 },
    { action, dirRow: 0, frame: 0, dxPx: 0, dyPx: 0 },
    { action, dirRow: 7, frame: 0, dxPx: 0, dyPx: 0 },
    { action, dirRow: 7, frame: 1, dxPx: 0, dyPx: 0 },
  ];
}

/**
 * 16 clockwise look poses for Codex v2 (rows 9-10, 0° = Up/12 o'clock, +22.5° steps).
 * Uses PMDCollab's 8 native compass directions (0:S, 1:SE, 2:E, 3:NE, 4:N, 5:NW, 6:W, 7:SW)
 * with pixel-aligned 1-source-px directional leans on intermediate 22.5° half-steps (zero blurry rotation).
 */
function resolveV2LookPicks(animData: ParsedAnimData, preferredAction?: string): ResolvedPick[] {
  const action = preferredAction && animData.anims.has(preferredAction)
    ? preferredAction
    : firstAvailableAction(animData, ['Idle', 'Walk']);

  const specs: Array<{ dirRow: number; dxPx: number; dyPx: number }> = [
    // Row 9: 0°, 22.5°, 45°, 67.5°, 90°, 112.5°, 135°, 157.5°
    { dirRow: 4, dxPx: 0, dyPx: 0 }, // 0° N
    { dirRow: 4, dxPx: 1, dyPx: 0 }, // 22.5° NNE
    { dirRow: 3, dxPx: 0, dyPx: 0 }, // 45° NE
    { dirRow: 3, dxPx: 1, dyPx: 0 }, // 67.5° ENE
    { dirRow: 2, dxPx: 0, dyPx: 0 }, // 90° E
    { dirRow: 1, dxPx: 1, dyPx: 0 }, // 112.5° ESE
    { dirRow: 1, dxPx: 0, dyPx: 0 }, // 135° SE
    { dirRow: 1, dxPx: -1, dyPx: 0 }, // 157.5° SSE
    // Row 10: 180°, 202.5°, 225°, 247.5°, 270°, 292.5°, 315°, 337.5°
    { dirRow: 0, dxPx: 0, dyPx: 0 }, // 180° S
    { dirRow: 7, dxPx: 1, dyPx: 0 }, // 202.5° SSW
    { dirRow: 7, dxPx: 0, dyPx: 0 }, // 225° SW
    { dirRow: 7, dxPx: -1, dyPx: 0 }, // 247.5° WSW
    { dirRow: 6, dxPx: 0, dyPx: 0 }, // 270° W
    { dirRow: 5, dxPx: -1, dyPx: 0 }, // 292.5° WNW
    { dirRow: 5, dxPx: 0, dyPx: 0 }, // 315° NW
    { dirRow: 4, dxPx: -1, dyPx: 0 }, // 337.5° NNW
  ];

  return specs.map((s) => ({
    action,
    dirRow: s.dirRow,
    frame: 0,
    dxPx: s.dxPx,
    dyPx: s.dyPx,
  }));
}

/**
 * Computes the largest crisp integer nearest-neighbor scale factor that fits the species'
 * core poses cleanly inside a 192x208 cell while maintaining consistent proportions across all states.
 */
function computeUniformIntegerScale(
  placed: PlacedFrame[],
  targetX: number,
  targetGroundY: number,
  scaleOverride?: number,
): number {
  if (scaleOverride && scaleOverride >= 1) return scaleOverride;

  let maxLeft = 1;
  let maxRight = 1;
  let maxAbove = 1;
  let maxBelow = 1;
  let maxCellWidth = 1;
  let maxCellHeight = 1;

  for (const p of placed) {
    const b = p.frame.bbox;
    if (!b) continue;
    const bw = b.maxX - b.minX + 1;
    const bh = b.maxY - b.minY + 1;
    maxCellWidth = Math.max(maxCellWidth, bw);
    maxCellHeight = Math.max(maxCellHeight, bh);

    // Core body rows (idle, walk, waiting, review, look) drive anchor-relative scale
    if (p.row === 0 || p.row === 1 || p.row === 2 || p.row === 6 || p.row >= 8) {
      maxLeft = Math.max(maxLeft, p.frame.anchorX - b.minX + Math.abs(p.dxPx));
      maxRight = Math.max(maxRight, b.maxX - p.frame.anchorX + 1 + Math.abs(p.dxPx));
      maxAbove = Math.max(maxAbove, p.frame.anchorY - b.minY + Math.abs(p.dyPx));
      maxBelow = Math.max(maxBelow, b.maxY - p.frame.anchorY + 1 + Math.abs(p.dyPx));
    }
  }

  const availLeft = targetX - SAFE_MARGIN;
  const availRight = CELL_WIDTH - targetX - SAFE_MARGIN;
  const availAbove = targetGroundY - SAFE_MARGIN;
  const availBelow = CELL_HEIGHT - targetGroundY - SAFE_MARGIN;

  const maxScaleFloat = Math.min(
    availLeft / maxLeft,
    availRight / maxRight,
    availAbove / maxAbove,
    availBelow / maxBelow,
    (CELL_WIDTH - SAFE_MARGIN * 2) / maxCellWidth,
    (CELL_HEIGHT - SAFE_MARGIN * 2) / maxCellHeight,
  );

  // Clamp to crisp pixel-art integer scales (2x..5x) so sprites fill the 192x208 cell naturally
  return Math.max(2, Math.min(5, Math.floor(maxScaleFloat)));
}

/**
 * Nearest-neighbor integer-scaled blit of one extracted frame into an atlas RGBA buffer,
 * strictly anchored to (targetX, targetGroundY) with soft edge clamping so zero pixels clip.
 */
function blitFrameNearest(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  frame: ExtractedFrame,
  scale: number,
  targetX: number,
  targetGroundY: number,
  dxPx: number,
  dyPx: number,
): void {
  const b = frame.bbox;
  if (!b) return;

  const cellOriginX = col * CELL_WIDTH;
  const cellOriginY = row * CELL_HEIGHT;

  // Base destination origin for source pixel (0, 0) inside the cell
  let originX = targetX - (frame.anchorX - dxPx) * scale;
  let originY = targetGroundY - (frame.anchorY - dyPx) * scale;

  // Check if opaque bbox would cross cell boundaries; if so, nudge strictly inside cell
  const dstMinX = originX + b.minX * scale;
  const dstMaxX = originX + (b.maxX + 1) * scale;
  const dstMinY = originY + b.minY * scale;
  const dstMaxY = originY + (b.maxY + 1) * scale;

  if (dstMinX < 2) originX += 2 - dstMinX;
  if (dstMaxX > CELL_WIDTH - 2) originX -= dstMaxX - (CELL_WIDTH - 2);
  if (dstMinY < 2) originY += 2 - dstMinY;
  if (dstMaxY > CELL_HEIGHT - 2) originY -= dstMaxY - (CELL_HEIGHT - 2);

  for (let sy = b.minY; sy <= b.maxY; sy++) {
    for (let sx = b.minX; sx <= b.maxX; sx++) {
      const sIdx = (sy * frame.width + sx) * 4;
      const a = frame.data[sIdx + 3];
      if (a === 0) continue;

      const r = frame.data[sIdx];
      const g = frame.data[sIdx + 1];
      const bl = frame.data[sIdx + 2];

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
          atlas[dIdx + 2] = bl;
          atlas[dIdx + 3] = a;
        }
      }
    }
  }
}

async function renderQaContactSheet(
  atlasRgba: Uint8Array,
  atlasHeight: number,
  targetGroundY: number,
  outPath: string,
): Promise<void> {
  // Composite v2 atlas over a crisp checkerboard + subtle cell grid + red ground-baseline guides
  const width = ATLAS_WIDTH;
  const height = atlasHeight;
  const bg = new Uint8Array(width * height * 4);
  const rows = Math.floor(height / CELL_HEIGHT);

  for (let y = 0; y < height; y++) {
    const cellY = y % CELL_HEIGHT;
    const isRowBorder = cellY === 0;
    const isBaseline = cellY === targetGroundY;

    for (let x = 0; x < width; x++) {
      const cellX = x % CELL_WIDTH;
      const isColBorder = cellX === 0;
      const isCenterX = cellX === DEFAULT_TARGET_X;
      const idx = (y * width + x) * 4;

      const checker = ((Math.floor(x / 16) + Math.floor(y / 16)) & 1) === 0;
      let r = checker ? 28 : 38;
      let g = checker ? 32 : 42;
      let b = checker ? 40 : 52;

      if (isRowBorder || isColBorder) {
        r = 75;
        g = 85;
        b = 105;
      } else if (isBaseline) {
        r = 220;
        g = 60;
        b = 80;
      } else if (isCenterX && cellY > targetGroundY - 12 && cellY < targetGroundY + 12) {
        r = 220;
        g = 60;
        b = 80;
      }

      // Alpha-blend sprite pixel on top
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
    .resize(Math.floor(width / 2), Math.floor((rows * CELL_HEIGHT) / 2), { kernel: 'nearest' })
    .png()
    .toFile(outPath);
}

export interface CompileSpeciesOptions {
  client: SpriteCollabClient;
  creditNames: Map<string, string>;
  entry: RosterEntry;
  override?: SpeciesOverride;
  outputPetsDir: string;
  qaOutputDir: string;
  publicBaseUrlPath?: string;
}

export interface CompileSpeciesResult {
  manifestEntry: ManifestPetEntry;
  scaleFactor: number;
  v1Bytes: number;
  v2Bytes: number;
}

export async function compileSpecies(opts: CompileSpeciesOptions): Promise<CompileSpeciesResult> {
  const { client, creditNames, entry, override, outputPetsDir, qaOutputDir } = opts;
  const publicBase = opts.publicBaseUrlPath ?? '/pets';

  const [xml, creditsTxt] = await Promise.all([
    client.fetchAnimDataXml(entry.dexId, entry.spriteSubpath),
    client.fetchCreditsTxt(entry.dexId, entry.spriteSubpath),
  ]);

  const animData = parseAnimDataXml(xml);
  const credits = parseSpeciesCredits(creditsTxt, creditNames);

  // Collect all picks for rows 0..8 and v2 look rows 9..10
  const rowPicks: Array<{ row: number; col: number; pick: ResolvedPick }> = [];

  for (const rowSpec of CODEX_ANIMATION_ROWS) {
    const picks = resolveStatePicks(
      rowSpec.state,
      rowSpec.frames,
      animData,
      override?.states?.[rowSpec.state],
    );
    if (picks.length !== rowSpec.frames) {
      throw new Error(
        `Species ${entry.id} row ${rowSpec.state}: expected ${rowSpec.frames} frames, got ${picks.length}`,
      );
    }
    picks.forEach((pick, col) => rowPicks.push({ row: rowSpec.row, col, pick }));
  }

  const lookPicks = resolveV2LookPicks(animData, override?.lookSourceAction);
  lookPicks.forEach((pick, idx) => {
    const row = idx < 8 ? 9 : 10;
    const col = idx % 8;
    rowPicks.push({ row, col, pick });
  });

  // Fetch & decode every unique source action sheet once
  const uniqueSourceNames = new Set<string>();
  for (const item of rowPicks) {
    const meta = animData.anims.get(item.pick.action);
    if (!meta) throw new Error(`Missing animation "${item.pick.action}" for ${entry.id}`);
    uniqueSourceNames.add(meta.sourceName);
  }

  const decodedSheets = new Map<
    string,
    { anim: DecodedRgbaSheet; shadow: DecodedRgbaSheet | null; offsets: DecodedRgbaSheet | null }
  >();

  await Promise.all(
    Array.from(uniqueSourceNames).map(async (sourceName) => {
      const raw = await client.fetchActionSheets(entry.dexId, sourceName, entry.spriteSubpath);
      const [anim, shadow, offsets] = await Promise.all([
        decodePngRgba(raw.anim),
        raw.shadow ? decodePngRgba(raw.shadow) : Promise.resolve(null),
        raw.offsets ? decodePngRgba(raw.offsets) : Promise.resolve(null),
      ]);
      decodedSheets.set(sourceName, { anim, shadow, offsets });
    }),
  );

  // Extract all frames with ground anchors
  const placed: PlacedFrame[] = rowPicks.map(({ row, col, pick }) => {
    const meta = animData.anims.get(pick.action)!;
    const sheets = decodedSheets.get(meta.sourceName)!;
    const frame = extractActionFrame(meta, sheets, pick.dirRow, pick.frame);
    return { row, col, frame, dxPx: pick.dxPx, dyPx: pick.dyPx };
  });

  const targetGroundY = override?.targetGroundY ?? DEFAULT_TARGET_GROUND_Y;
  const scale = computeUniformIntegerScale(
    placed,
    DEFAULT_TARGET_X,
    targetGroundY,
    override?.scaleOverride,
  );

  const description = override?.description ?? entry.description;
  const petDir = path.join(outputPetsDir, entry.id);

  async function buildVariant(version: SpriteContractVersion) {
    const height = version === 2 ? V2_ATLAS_HEIGHT : V1_ATLAS_HEIGHT;
    const maxRow = version === 2 ? 10 : 8;
    const atlas = new Uint8Array(ATLAS_WIDTH * height * 4);

    for (const item of placed) {
      if (item.row > maxRow) continue;
      blitFrameNearest(
        atlas,
        ATLAS_WIDTH,
        item.row,
        item.col,
        item.frame,
        scale,
        DEFAULT_TARGET_X,
        targetGroundY,
        item.dxPx,
        item.dyPx,
      );
    }

    // Strict Codex alpha hygiene: enforce R=G=B=0 wherever alpha === 0
    sanitizeTransparentRgba(atlas);

    // Pre-encode strict validation
    const preCheck = validateAtlasRgba({ width: ATLAS_WIDTH, height, data: atlas }, version);
    if (!preCheck.valid) {
      throw new Error(
        `Pre-encode validation failed for ${entry.id} v${version}: ${preCheck.issues.map((i) => i.message).join('; ')}`,
      );
    }

    const webpBuffer = await sharp(atlas, {
      raw: { width: ATLAS_WIDTH, height, channels: 4 },
    })
      .webp({ lossless: true, effort: 6 })
      .toBuffer();

    // Round-trip WebP header & decoded pixel validation
    const header = inspectWebpHeader(webpBuffer);
    if (!header.isWebp || header.width !== ATLAS_WIDTH || header.height !== height) {
      throw new Error(
        `WebP header check failed for ${entry.id} v${version}: ${JSON.stringify(header)}`,
      );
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
            description,
            spriteVersionNumber: 2,
            spritesheetPath: 'spritesheet.webp',
          }
        : {
            id: entry.id,
            displayName: entry.displayName,
            description,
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

  // Export crisp idle frame 0 preview WebP for gallery cards
  const previewCell = new Uint8Array(CELL_WIDTH * CELL_HEIGHT * 4);
  for (let y = 0; y < CELL_HEIGHT; y++) {
    const srcStart = y * ATLAS_WIDTH * 4;
    previewCell.set(v2Res.atlas.subarray(srcStart, srcStart + CELL_WIDTH * 4), y * CELL_WIDTH * 4);
  }
  sanitizeTransparentRgba(previewCell);
  const previewBuf = await sharp(previewCell, {
    raw: { width: CELL_WIDTH, height: CELL_HEIGHT, channels: 4 },
  })
    .webp({ lossless: true, effort: 6 })
    .toBuffer();

  await mkdir(petDir, { recursive: true });
  await writeFile(path.join(petDir, 'preview.webp'), previewBuf);

  // Render visual QA contact sheet for inspection
  const qaPath = path.join(qaOutputDir, `${entry.id}-v2-contact.png`);
  await renderQaContactSheet(v2Res.atlas, V2_ATLAS_HEIGHT, targetGroundY, qaPath);

  const manifestEntry: ManifestPetEntry = {
    id: entry.id,
    dexId: entry.dexId,
    displayName: entry.displayName,
    description,
    generation: entry.generation,
    types: entry.types,
    isShiny: entry.isShiny ?? false,
    source: 'pmd-collab',
    credits,
    scaleFactor: scale,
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
