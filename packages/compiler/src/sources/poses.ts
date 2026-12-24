import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  CODEX_ANIMATION_ROWS,
  type CodexPetStateName,
} from '@pokemon-desktop/core';
import sharp from 'sharp';

/** State name -> full 192x208 RGBA cells, in playback order */
export type StatePoses = Map<CodexPetStateName, Uint8Array[]>;

/**
 * Loads optional per-state artwork from <spritesDir>/<id>/<state>/*.png.
 * Frames play in filename order and must be exactly one cell in size, so the artist
 * controls placement. States without a folder keep the generated row.
 */
export async function loadStatePoses(spritesDir: string, id: string): Promise<StatePoses> {
  const poses: StatePoses = new Map();
  for (const { state } of CODEX_ANIMATION_ROWS) {
    const dir = path.join(spritesDir, id, state);
    let files: string[];
    try {
      files = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith('.png'));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw err;
    }
    files.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    const cells: Uint8Array[] = [];
    for (const file of files) {
      const { data, info } = await sharp(await readFile(path.join(dir, file)))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      if (info.width !== CELL_WIDTH || info.height !== CELL_HEIGHT) {
        throw new Error(
          `${id}/${state}/${file} is ${info.width}x${info.height}; pose frames must be ${CELL_WIDTH}x${CELL_HEIGHT}`,
        );
      }
      cells.push(new Uint8Array(data));
    }
    if (cells.length > 0) poses.set(state, cells);
  }
  return poses;
}
