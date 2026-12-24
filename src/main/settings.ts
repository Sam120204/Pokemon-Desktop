import { readFileSync, writeFileSync } from 'node:fs';
import { isPetId, type PetId } from '../shared/pets';

const DEFAULT_PET: PetId = 'wattle';

/** Reads the saved pet. A missing or damaged file means the default. */
export function loadPet(file: string): PetId {
  try {
    const saved: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (saved && typeof saved === 'object' && 'pet' in saved) {
      if (isPetId(saved.pet)) return saved.pet;
    }
  } catch {
    // First run, or a file we can't read.
  }
  return DEFAULT_PET;
}

export function savePet(file: string, pet: PetId): void {
  try {
    writeFileSync(file, JSON.stringify({ pet }));
  } catch (error) {
    console.error('Could not remember the chosen pet', error);
  }
}
