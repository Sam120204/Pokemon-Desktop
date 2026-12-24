import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Gen5SpriteAsset } from './gen5.js';

/** Loads a committed still sprite from catalog/sprites, already sized for a 192x208 cell. */
export async function loadBoardSprite(
  spritesDir: string,
  id: string,
  source: 'board' | 'original',
): Promise<Gen5SpriteAsset> {
  return {
    frontBuffer: await readFile(path.join(spritesDir, `${id}.png`)),
    frontIsAnimated: false,
    backBuffer: null,
    backIsAnimated: false,
    credits: [
      source === 'original'
        ? 'Original character made for this project'
        : 'Sticker board artwork supplied by the project owner',
    ],
  };
}
