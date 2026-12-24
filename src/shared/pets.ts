export const PET_IDS = ['wattle', 'mossnap', 'cursling'] as const;
export type PetId = (typeof PET_IDS)[number];

/** What the pet can be doing. Each one is a CSS animation set in style.css. */
export type Action = 'idle' | 'walk' | 'sleep' | 'trick' | 'hop' | 'held';

export interface PetState {
  pet: PetId;
  action: Action;
  /** 1 faces right, -1 faces left. */
  facing: 1 | -1;
}

export function isPetId(value: unknown): value is PetId {
  return PET_IDS.some((id) => id === value);
}
