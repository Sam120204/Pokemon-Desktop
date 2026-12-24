import { describe, expect, it } from 'vitest';
import {
  ATLAS_COLUMNS,
  ATLAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  CODEX_ANIMATION_ROWS,
  V1_ATLAS_HEIGHT,
  V2_ATLAS_HEIGHT,
  angleToLookPose,
  inspectWebpHeader,
  sanitizeTransparentRgba,
  validateAtlasRgba,
  validatePetJson,
  type SpriteContractVersion,
} from '../src/index.js';

function makeValidAtlas(version: SpriteContractVersion): Uint8Array {
  const height = version === 2 ? V2_ATLAS_HEIGHT : V1_ATLAS_HEIGHT;
  const data = new Uint8Array(ATLAS_WIDTH * height * 4);
  const totalRows = version === 2 ? 11 : 9;

  for (let row = 0; row < totalRows; row++) {
    const activeCols = row < 9 ? CODEX_ANIMATION_ROWS[row].frames : ATLAS_COLUMNS;
    for (let col = 0; col < activeCols; col++) {
      // Paint a single crisp opaque pixel in the center of each active cell
      const x = col * CELL_WIDTH + 96;
      const y = row * CELL_HEIGHT + 104;
      const idx = (y * ATLAS_WIDTH + x) * 4;
      data[idx] = 40;
      data[idx + 1] = 90;
      data[idx + 2] = 110;
      data[idx + 3] = 255;
    }
  }
  return data;
}

describe('@pokemon-desktop/core contract & validator', () => {
  it('validates a clean v1 atlas (1536x1872)', () => {
    const data = makeValidAtlas(1);
    const res = validateAtlasRgba({ width: ATLAS_WIDTH, height: V1_ATLAS_HEIGHT, data }, 1);
    expect(res.valid).toBe(true);
    expect(res.issues).toHaveLength(0);
    expect(res.stats.activeCellCount).toBe(57);
  });

  it('validates a clean v2 atlas (1536x2288)', () => {
    const data = makeValidAtlas(2);
    const res = validateAtlasRgba({ width: ATLAS_WIDTH, height: V2_ATLAS_HEIGHT, data }, 2);
    expect(res.valid).toBe(true);
    expect(res.issues).toHaveLength(0);
    expect(res.stats.activeCellCount).toBe(73);
  });

  it('rejects mismatched v1/v2 dimensions', () => {
    const data = makeValidAtlas(1);
    const res = validateAtlasRgba({ width: ATLAS_WIDTH, height: V1_ATLAS_HEIGHT, data }, 2);
    expect(res.valid).toBe(false);
    expect(res.issues[0]?.code).toBe('WRONG_DIMENSIONS');
  });

  it('rejects non-empty trailing cells', () => {
    const data = makeValidAtlas(1);
    // Row 3 (waving) only uses cols 0..3; dirty col 5
    const x = 5 * CELL_WIDTH + 10;
    const y = 3 * CELL_HEIGHT + 10;
    const idx = (y * ATLAS_WIDTH + x) * 4;
    data[idx] = 255;
    data[idx + 3] = 255;

    const res = validateAtlasRgba({ width: ATLAS_WIDTH, height: V1_ATLAS_HEIGHT, data }, 1);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === 'DIRTY_TRAILING_CELL' && i.row === 3 && i.col === 5)).toBe(true);
  });

  it('flags transparent RGB residue and cleans it via sanitizeTransparentRgba', () => {
    const data = makeValidAtlas(2);
    data[0] = 255;
    data[1] = 0;
    data[2] = 255;
    data[3] = 0;

    const before = validateAtlasRgba({ width: ATLAS_WIDTH, height: V2_ATLAS_HEIGHT, data }, 2);
    expect(before.valid).toBe(false);
    expect(before.stats.dirtyTransparentPixels).toBe(1);

    const cleaned = sanitizeTransparentRgba(data);
    expect(cleaned).toBe(1);

    const after = validateAtlasRgba({ width: ATLAS_WIDTH, height: V2_ATLAS_HEIGHT, data }, 2);
    expect(after.valid).toBe(true);
  });

  it('validates pet.json schema and folder match', () => {
    const ok = validatePetJson(
      {
        id: 'snorlax',
        displayName: 'Snorlax',
        description: 'Sleepy giant.',
        spriteVersionNumber: 2,
        spritesheetPath: 'spritesheet.webp',
      },
      'snorlax',
    );
    expect(ok.valid).toBe(true);

    const badFolder = validatePetJson(
      {
        id: 'gengar',
        displayName: 'Gengar',
        description: 'Shadow prankster.',
        spritesheetPath: 'spritesheet.webp',
      },
      'snorlax',
    );
    expect(badFolder.valid).toBe(false);
    expect(badFolder.issues[0]?.code).toBe('FOLDER_ID_MISMATCH');

    const badPath = validatePetJson({
      id: 'pikachu',
      displayName: 'Pikachu',
      description: 'Electric mouse.',
      spritesheetPath: '../evil.webp',
    });
    expect(badPath.valid).toBe(false);

    const communityPet = validatePetJson(
      {
        id: 'anya--chenxin-dlut',
        displayName: 'Anya',
        description: 'Community chibi pet.',
        spritesheetPath: 'spritesheet.webp',
      },
      'anya--chenxin-dlut',
    );
    expect(communityPet.valid).toBe(true);
  });

  it('maps clockwise angles to v2 look poses (0 deg = North)', () => {
    expect(angleToLookPose(0).compass).toBe('N');
    expect(angleToLookPose(90).compass).toBe('E');
    expect(angleToLookPose(180).compass).toBe('S');
    expect(angleToLookPose(270).compass).toBe('W');
    expect(angleToLookPose(-45).compass).toBe('NW');
  });

  it('parses VP8L lossless WebP header dimensions', () => {
    const w = 1536 - 1;
    const h = 2288 - 1;
    const buf = new Uint8Array(32);
    buf.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
    buf.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
    buf.set([0x56, 0x50, 0x38, 0x4c], 12); // VP8L
    buf[20] = 0x2f;
    buf[21] = w & 0xff;
    buf[22] = ((w >> 8) & 0x3f) | ((h & 0x03) << 6);
    buf[23] = (h >> 2) & 0xff;
    buf[24] = (h >> 10) & 0x0f;

    const info = inspectWebpHeader(buf);
    expect(info).toEqual({ isWebp: true, format: 'VP8L', width: 1536, height: 2288 });
  });
});
