import {
  ATLAS_COLUMNS,
  ATLAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  CODEX_ANIMATION_ROWS,
  expectedAtlasHeight,
  type SpriteContractVersion,
} from './contract.js';
import { PetJsonSchema, type PetJson } from './schema.js';

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationIssue {
  code: string;
  severity: ValidationSeverity;
  message: string;
  row?: number;
  col?: number;
}

export interface AtlasValidationStats {
  version: SpriteContractVersion;
  width: number;
  height: number;
  activeCellCount: number;
  emptyActiveCells: number;
  dirtyTrailingCells: number;
  dirtyTransparentPixels: number;
}

export interface AtlasValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  stats: AtlasValidationStats;
}

export interface RgbaImageInput {
  width: number;
  height: number;
  /** Tightly packed RGBA bytes (width * height * 4) */
  data: Uint8Array;
}

export interface WebpHeaderInfo {
  isWebp: boolean;
  format?: 'VP8' | 'VP8L' | 'VP8X';
  width?: number;
  height?: number;
}

/**
 * Inspects a raw byte buffer for a valid RIFF/WEBP header and parses dimensions
 * for VP8, VP8L (lossless), and VP8X (extended) containers without external deps.
 */
export function inspectWebpHeader(bytes: Uint8Array): WebpHeaderInfo {
  if (bytes.length < 30) {
    return { isWebp: false };
  }
  const riff =
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46; // F
  const webp =
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50; // P

  if (!riff || !webp) {
    return { isWebp: false };
  }

  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);

  if (chunk === 'VP8X') {
    const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
    const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    return { isWebp: true, format: 'VP8X', width, height };
  }

  if (chunk === 'VP8L') {
    // Signature byte 0x2f at offset 20, followed by 14-bit (width-1) and 14-bit (height-1)
    if (bytes[20] !== 0x2f) {
      return { isWebp: true, format: 'VP8L' };
    }
    const b0 = bytes[21];
    const b1 = bytes[22];
    const b2 = bytes[23];
    const b3 = bytes[24];
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { isWebp: true, format: 'VP8L', width, height };
  }

  if (chunk === 'VP8 ') {
    // Keyframe start code 0x9d 0x01 0x2a at bytes 23..25
    if (bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
      return { isWebp: true, format: 'VP8', width, height };
    }
    return { isWebp: true, format: 'VP8' };
  }

  return { isWebp: true };
}

export function resolveContractVersion(petJson: PetJson): SpriteContractVersion {
  return petJson.spriteVersionNumber === 2 ? 2 : 1;
}

export function validatePetJson(
  raw: unknown,
  expectedFolderName?: string,
): { valid: boolean; data?: PetJson; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const parsed = PetJsonSchema.safeParse(raw);
  if (!parsed.success) {
    for (const err of parsed.error.issues) {
      issues.push({
        code: 'INVALID_PET_JSON',
        severity: 'error',
        message: `${err.path.join('.') || 'pet.json'}: ${err.message}`,
      });
    }
    return { valid: false, issues };
  }

  if (expectedFolderName && parsed.data.id !== expectedFolderName) {
    issues.push({
      code: 'FOLDER_ID_MISMATCH',
      severity: 'error',
      message: `pet.json id "${parsed.data.id}" must match folder name "${expectedFolderName}"`,
    });
  }

  return {
    valid: issues.length === 0,
    data: parsed.data,
    issues,
  };
}

/**
 * Validates decoded RGBA pixels against the exact Codex Pet v1 or v2 atlas contract.
 * Works identically in Node.js (with Sharp) and browsers (with Canvas ImageData).
 */
export function validateAtlasRgba(
  image: RgbaImageInput,
  version: SpriteContractVersion,
): AtlasValidationResult {
  const issues: ValidationIssue[] = [];
  const expectedHeight = expectedAtlasHeight(version);

  const stats: AtlasValidationStats = {
    version,
    width: image.width,
    height: image.height,
    activeCellCount: 0,
    emptyActiveCells: 0,
    dirtyTrailingCells: 0,
    dirtyTransparentPixels: 0,
  };

  if (image.width !== ATLAS_WIDTH || image.height !== expectedHeight) {
    issues.push({
      code: 'WRONG_DIMENSIONS',
      severity: 'error',
      message: `Expected v${version} atlas dimensions ${ATLAS_WIDTH}x${expectedHeight}, got ${image.width}x${image.height}`,
    });
    return { valid: false, issues, stats };
  }

  const expectedByteLength = image.width * image.height * 4;
  if (image.data.length !== expectedByteLength) {
    issues.push({
      code: 'INVALID_RGBA_BUFFER',
      severity: 'error',
      message: `Expected RGBA byte length ${expectedByteLength}, got ${image.data.length}`,
    });
    return { valid: false, issues, stats };
  }

  const totalRows = version === 2 ? 11 : 9;

  for (let row = 0; row < totalRows; row++) {
    const activeCols = row < 9 ? CODEX_ANIMATION_ROWS[row].frames : ATLAS_COLUMNS;

    for (let col = 0; col < ATLAS_COLUMNS; col++) {
      const isActive = col < activeCols;
      if (isActive) stats.activeCellCount++;

      let opaquePixels = 0;
      let cellDirtyAlpha = 0;
      const startX = col * CELL_WIDTH;
      const startY = row * CELL_HEIGHT;

      for (let py = 0; py < CELL_HEIGHT; py++) {
        const rowOffset = ((startY + py) * ATLAS_WIDTH + startX) * 4;
        for (let px = 0; px < CELL_WIDTH; px++) {
          const idx = rowOffset + px * 4;
          const r = image.data[idx];
          const g = image.data[idx + 1];
          const b = image.data[idx + 2];
          const a = image.data[idx + 3];

          if (a === 0) {
            if (r !== 0 || g !== 0 || b !== 0) {
              cellDirtyAlpha++;
            }
          } else {
            opaquePixels++;
          }
        }
      }

      stats.dirtyTransparentPixels += cellDirtyAlpha;

      if (isActive && opaquePixels === 0) {
        stats.emptyActiveCells++;
        issues.push({
          code: 'EMPTY_ACTIVE_CELL',
          severity: 'error',
          row,
          col,
          message: `Active cell (row ${row}, col ${col}) is completely transparent`,
        });
      }

      if (!isActive && opaquePixels > 0) {
        stats.dirtyTrailingCells++;
        issues.push({
          code: 'DIRTY_TRAILING_CELL',
          severity: 'error',
          row,
          col,
          message: `Trailing unused cell (row ${row}, col ${col}) has ${opaquePixels} non-transparent pixels`,
        });
      }

      if (cellDirtyAlpha > 0) {
        issues.push({
          code: 'TRANSPARENT_RGB_RESIDUE',
          severity: 'error',
          row,
          col,
          message: `Cell (row ${row}, col ${col}) has ${cellDirtyAlpha} transparent pixels with non-zero RGB values`,
        });
      }
    }
  }

  return {
    valid: issues.every((i) => i.severity !== 'error'),
    issues,
    stats,
  };
}

/**
 * Zeros out R, G, B channels for every pixel where alpha === 0 in-place.
 */
export function sanitizeTransparentRgba(data: Uint8Array): number {
  let cleaned = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0 && (data[i] !== 0 || data[i + 1] !== 0 || data[i + 2] !== 0)) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      cleaned++;
    }
  }
  return cleaned;
}
