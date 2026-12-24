import { describe, expect, test } from 'vitest';
import { duration, nextAction } from '../src/main/brain';
import { PET_IDS, type PetId } from '../src/shared/pets';

/** Counts what a pet picks across evenly spread rolls. */
function picks(pet: PetId, canWalk = true): Record<string, number> {
  const counts: Record<string, number> = {};
  for (let i = 0; i < 100; i++) {
    const action = nextAction(pet, 'idle', () => i / 100, canWalk);
    counts[action] = (counts[action] ?? 0) + 1;
  }
  return counts;
}

describe('nextAction', () => {
  test.each(PET_IDS)('%s walks, sleeps and does its trick', (pet) => {
    expect(Object.keys(picks(pet)).sort()).toEqual(['sleep', 'trick', 'walk']);
  });

  test('pauses between actions', () => {
    expect(nextAction('wattle', 'walk', () => 0)).toBe('idle');
    expect(nextAction('wattle', 'hop', () => 0)).toBe('idle');
  });

  test('Mossnap mostly sleeps and Wattle mostly walks', () => {
    expect(picks('mossnap').sleep).toBeGreaterThan(50);
    expect(picks('wattle').walk).toBeGreaterThan(50);
  });

  test('never walks when motion is reduced', () => {
    expect(picks('wattle', false).walk).toBeUndefined();
  });
});

describe('duration', () => {
  test('stays inside the range for the action', () => {
    expect(duration('idle', () => 0)).toBe(4000);
    expect(duration('idle', () => 1)).toBe(9000);
  });

  test('being held lasts until the user lets go', () => {
    expect(duration('held', () => 0)).toBe(Infinity);
  });
});
