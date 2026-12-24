import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { loadPet, savePet } from '../src/main/settings';

const file = () => join(mkdtempSync(join(tmpdir(), 'pet-')), 'pet.json');

test('remembers the chosen pet', () => {
  const path = file();
  savePet(path, 'mossnap');
  expect(loadPet(path)).toBe('mossnap');
});

test.each(['', 'not json', 'null', '{"pet":"unknown"}', '{"pet":3}'])(
  'falls back to the default for %j',
  (content) => {
    const path = file();
    writeFileSync(path, content);
    expect(loadPet(path)).toBe('wattle');
  },
);

test('falls back to the default on first run', () => {
  expect(loadPet(file())).toBe('wattle');
});
