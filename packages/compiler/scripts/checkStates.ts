import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import {
  ATLAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  CODEX_ANIMATION_ROWS,
  RosterFileSchema,
  resolveContractVersion,
  validateAtlasRgba,
  validatePetJson,
} from '@pokemon-desktop/core';

const root = new URL('../../../', import.meta.url);
const roster = RosterFileSchema.parse(
  JSON.parse(await readFile(new URL('catalog/roster.json', root), 'utf8')),
);
const pokemon = roster.pets.filter((pet) => pet.dexId > 0);

async function decode(id: string, version: 1 | 2) {
  const folder = new URL(`apps/web/public/pets/${id}/v${version}/`, root);
  const json = JSON.parse(await readFile(new URL('pet.json', folder), 'utf8'));
  const pet = validatePetJson(json, id);
  assert(pet.valid && pet.data, `${id} v${version} invalid pet.json`);
  assert.equal(resolveContractVersion(pet.data), version);
  const { data, info } = await sharp(fileURLToPath(new URL(pet.data.spritesheetPath, folder)))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const result = validateAtlasRgba({ width: info.width, height: info.height, data }, version);
  assert(result.valid, `${id} v${version} ${JSON.stringify(result.issues)}`);
  return data;
}

// Compare active cells only. Different amounts of row padding must never
// make two otherwise identical animations appear to be different.
function verifyActions(id: string, data: Buffer) {
  const loops = new Set<string>();
  for (const spec of CODEX_ANIMATION_ROWS) {
    const frames: string[] = [];
    for (let col = 0; col < spec.frames; col++) {
      const hash = createHash('sha256');
      for (let y = 0; y < CELL_HEIGHT; y++) {
        const offset = ((spec.row * CELL_HEIGHT + y) * ATLAS_WIDTH + col * CELL_WIDTH) * 4;
        const line = data.subarray(offset, offset + CELL_WIDTH * 4);
        const stride = y === 0 || y === CELL_HEIGHT - 1 ? 4 : (CELL_WIDTH - 1) * 4;
        for (let i = 3; i < line.length; i += stride) {
          if (line[i]) throw new Error(`${id} ${spec.state} frame ${col + 1} touches a cell edge`);
        }
        hash.update(line);
      }
      frames.push(hash.digest('hex'));
    }
    const unique = new Set(frames);
    assert(unique.size >= 2, `${id} ${spec.state} is static`);
    loops.add([...unique].sort().join(','));
  }
  assert.equal(loops.size, CODEX_ANIMATION_ROWS.length, `${id} repeats a state`);
}

for (const { id } of pokemon) {
  const v1 = await decode(id, 1);
  const v2 = await decode(id, 2);
  assert(v1.equals(v2.subarray(0, v1.length)), `${id} shared rows differ between v1 and v2`);
  verifyActions(id, v1);
}
console.log(
  `Verified ${pokemon.length} Pokémon, both atlas formats and ${pokemon.length * CODEX_ANIMATION_ROWS.length} animation loops.`,
);
