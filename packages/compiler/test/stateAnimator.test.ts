import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ATLAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  CODEX_ANIMATION_ROWS,
  V2_ATLAS_HEIGHT,
  validateAtlasRgba,
} from '@pokemon-desktop/core';
import { compileGen5Species } from '../src/gen5Composer.js';

let root: string;

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'state-anim-'));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('9-state pixel-art pose synthesizer', () => {
  it('generates distinct animated frames across all 9 states and passes strict v2 validation', async () => {
    // Create an asymmetric 160x160 test sprite so left/right flips and transforms are clearly measurable
    const w = 160;
    const h = 160;
    const raw = Buffer.alloc(w * h * 4);
    for (let y = 16; y < 148; y++) {
      for (let x = 20; x < 132; x++) {
        const idx = (y * w + x) * 4;
        raw[idx] = x < 70 ? 60 : 210;
        raw[idx + 1] = 150;
        raw[idx + 2] = 190;
        raw[idx + 3] = 255;
      }
    }
    const pngBuf = await sharp(raw, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();

    await compileGen5Species({
      asset: {
        frontBuffer: pngBuf,
        frontIsAnimated: false,
        backBuffer: null,
        backIsAnimated: false,
        credits: ['test'],
      },
      entry: {
        id: 'snorlax',
        dexId: 143,
        displayName: 'Snorlax',
        description: 'Test Snorlax',
        generation: 1,
        types: ['normal'],
        isShiny: false,
        source: 'board',
        facesRight: false,
        scaleOverride: 1,
      },
      outputPetsDir: path.join(root, 'out'),
      qaOutputDir: path.join(root, 'qa'),
    });

    const { data, info } = await sharp(await readFile(path.join(root, 'out/snorlax/v2/spritesheet.webp')))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const rgba = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const check = validateAtlasRgba({ width: info.width, height: info.height, data: rgba }, 2);
    expect(check.valid).toBe(true);
    expect(info.width).toBe(ATLAS_WIDTH);
    expect(info.height).toBe(V2_ATLAS_HEIGHT);

    // Hash each row's pixels and verify every one of the 9 states is visually distinct
    const rowHashes = new Set<string>();
    for (const spec of CODEX_ANIMATION_ROWS) {
      const rowStart = spec.row * CELL_HEIGHT * ATLAS_WIDTH * 4;
      const rowEnd = (spec.row + 1) * CELL_HEIGHT * ATLAS_WIDTH * 4;
      rowHashes.add(createHash('sha256').update(rgba.subarray(rowStart, rowEnd)).digest('hex'));

      // Verify animation within the row has at least 2 distinct frames
      const frameHashes = new Set<string>();
      for (let col = 0; col < spec.frames; col++) {
        const hsh = createHash('sha256');
        for (let y = 0; y < CELL_HEIGHT; y++) {
          const start = ((spec.row * CELL_HEIGHT + y) * ATLAS_WIDTH + col * CELL_WIDTH) * 4;
          hsh.update(rgba.subarray(start, start + CELL_WIDTH * 4));
        }
        frameHashes.add(hsh.digest('hex'));
      }
      expect(frameHashes.size).toBeGreaterThanOrEqual(2);
    }
    expect(rowHashes.size).toBe(9);
  });
});
