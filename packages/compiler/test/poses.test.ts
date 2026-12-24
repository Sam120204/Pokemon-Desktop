import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compileGen5Species } from '../src/gen5Composer.js';
import { loadStatePoses } from '../src/sources/poses.js';

let root: string;
const block = (w: number, h: number, color: string) =>
  sharp({ create: { width: w, height: h, channels: 4, background: color } }).png();

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'poses-'));
  await mkdir(path.join(root, 'blob/waving'), { recursive: true });
  await mkdir(path.join(root, 'bad/idle'), { recursive: true });
  await block(192, 208, '#ff0000').toFile(path.join(root, 'blob/waving/2.png'));
  await block(192, 208, '#0000ff').toFile(path.join(root, 'blob/waving/10.png'));
  await block(50, 50, '#ff0000').toFile(path.join(root, 'bad/idle/1.png'));
});
afterAll(() => rm(root, { recursive: true, force: true }));

describe('per-state poses', () => {
  it('replaces only the posed row, in numeric filename order', async () => {
    const poses = await loadStatePoses(root, 'blob');
    const { manifestEntry } = await compileGen5Species({
      asset: {
        frontBuffer: await block(80, 80, '#00ff00').toBuffer(),
        frontIsAnimated: false,
        backBuffer: null,
        backIsAnimated: false,
        credits: ['test'],
      },
      poses,
      entry: {
        id: 'blob', dexId: 1, displayName: 'Blob', description: 'Test shape', generation: 1,
        types: ['normal'], isShiny: false, source: 'board', facesRight: false, scaleOverride: 1,
      },
      outputPetsDir: path.join(root, 'out'),
      qaOutputDir: path.join(root, 'qa'),
    });
    expect(manifestEntry.posedStates).toEqual(['waving']);
    expect(manifestEntry.animated).toBe(false);

    const { data, info } = await sharp(await readFile(path.join(root, 'out/blob/v2/spritesheet.webp')))
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = (row: number, col: number) => {
      const i = ((row * 208 + 180) * info.width + col * 192 + 96) * 4;
      return [...data.subarray(i, i + 3)];
    };
    expect(px(3, 0)).toEqual([255, 0, 0]);
    expect(px(3, 3)).toEqual([0, 0, 255]);
    expect(px(0, 0)).toEqual([0, 255, 0]);
  });

  it('rejects frames that are not one cell in size', async () => {
    await expect(loadStatePoses(root, 'bad')).rejects.toThrow('must be 192x208');
  });
});
