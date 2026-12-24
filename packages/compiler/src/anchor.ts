import sharp from 'sharp';
import type { ParsedAnimEntry } from './parser/animdata.js';

export interface DecodedRgbaSheet {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface ExtractedFrame {
  width: number;
  height: number;
  data: Uint8Array;
  /** Ground anchor X in source frame coordinates */
  anchorX: number;
  /** Ground anchor Y in source frame coordinates */
  anchorY: number;
  /** Opaque sprite bounding box in source frame coordinates */
  bbox: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } | null;
}

export async function decodePngRgba(buf: Buffer): Promise<DecodedRgbaSheet> {
  const { data, info } = await sharp(buf)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  return {
    width: info.width,
    height: info.height,
    data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
  };
}

export function sliceSubRect(
  sheet: DecodedRgbaSheet,
  x: number,
  y: number,
  w: number,
  h: number,
): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  for (let py = 0; py < h; py++) {
    const srcY = y + py;
    if (srcY < 0 || srcY >= sheet.height) continue;
    const srcStart = (srcY * sheet.width + x) * 4;
    const dstStart = py * w * 4;
    const copyWidth = Math.max(0, Math.min(w, sheet.width - x));
    if (copyWidth > 0) {
      out.set(sheet.data.subarray(srcStart, srcStart + copyWidth * 4), dstStart);
    }
  }
  return out;
}

function findOpaqueBbox(
  data: Uint8Array,
  w: number,
  h: number,
): { minX: number; maxX: number; minY: number; maxY: number } | null {
  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { minX, maxX, minY, maxY };
}

/**
 * Computes the per-frame ground anchor using PMDCollab's Shadow.png (white ellipse centroid)
 * and Offsets.png (green channel center marker), falling back to sprite bottom-center bbox.
 */
function solveFrameAnchor(
  animData: Uint8Array,
  shadowData: Uint8Array | null,
  offsetsData: Uint8Array | null,
  w: number,
  h: number,
  bbox: { minX: number; maxX: number; minY: number; maxY: number } | null,
): { anchorX: number; anchorY: number } {
  let shadowX: number | null = null;
  let shadowY: number | null = null;

  if (shadowData) {
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    // PMDCollab Shadow.png uses white (255,255,255,255) pixels to mark the ground shadow
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const r = shadowData[idx];
        const g = shadowData[idx + 1];
        const b = shadowData[idx + 2];
        const a = shadowData[idx + 3];
        if (a > 0 && r > 200 && g > 200 && b > 200) {
          sumX += x;
          sumY += y;
          count++;
        }
      }
    }
    if (count > 0) {
      shadowX = sumX / count;
      shadowY = sumY / count;
    }
  }

  let offsetCenterX: number | null = null;
  if (offsetsData) {
    // PMDCollab Offsets.png marks body center with pure green (G>=200), overlapping channels combine into white/yellow/cyan
    let sumX = 0;
    let count = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const g = offsetsData[idx + 1];
        const a = offsetsData[idx + 3];
        if (a > 0 && g >= 200) {
          sumX += x;
          count++;
        }
      }
    }
    if (count > 0) {
      offsetCenterX = sumX / count;
    }
  }

  const fallbackX = bbox ? (bbox.minX + bbox.maxX) / 2 : w / 2;
  const fallbackY = bbox ? bbox.maxY : h - 1;

  // Prefer Shadow centroid for ground Y (preserves real jump height in Hop!), and Shadow/Offsets X for horizontal alignment
  const anchorX = Math.round(shadowX ?? offsetCenterX ?? fallbackX);
  const anchorY = Math.round(shadowY ?? fallbackY);

  return { anchorX, anchorY };
}

export function extractActionFrame(
  entry: ParsedAnimEntry,
  sheets: {
    anim: DecodedRgbaSheet;
    shadow: DecodedRgbaSheet | null;
    offsets: DecodedRgbaSheet | null;
  },
  requestedDirRow: number,
  requestedFrame: number,
): ExtractedFrame {
  // Always compute row count dynamically from sheet height (1-row sheets like Sleep face Down)
  const rowCount = Math.max(1, Math.floor(sheets.anim.height / entry.frameHeight));
  const colCount = Math.max(1, Math.floor(sheets.anim.width / entry.frameWidth));

  const dirRow = rowCount === 1 ? 0 : Math.min(requestedDirRow, rowCount - 1);
  const frameIdx = ((requestedFrame % colCount) + colCount) % colCount;

  const sx = frameIdx * entry.frameWidth;
  const sy = dirRow * entry.frameHeight;

  const animData = sliceSubRect(sheets.anim, sx, sy, entry.frameWidth, entry.frameHeight);
  const shadowData =
    sheets.shadow &&
    sx + entry.frameWidth <= sheets.shadow.width &&
    sy + entry.frameHeight <= sheets.shadow.height
      ? sliceSubRect(sheets.shadow, sx, sy, entry.frameWidth, entry.frameHeight)
      : null;
  const offsetsData =
    sheets.offsets &&
    sx + entry.frameWidth <= sheets.offsets.width &&
    sy + entry.frameHeight <= sheets.offsets.height
      ? sliceSubRect(sheets.offsets, sx, sy, entry.frameWidth, entry.frameHeight)
      : null;

  const bbox = findOpaqueBbox(animData, entry.frameWidth, entry.frameHeight);
  const { anchorX, anchorY } = solveFrameAnchor(
    animData,
    shadowData,
    offsetsData,
    entry.frameWidth,
    entry.frameHeight,
    bbox,
  );

  return {
    width: entry.frameWidth,
    height: entry.frameHeight,
    data: animData,
    anchorX,
    anchorY,
    bbox,
  };
}
