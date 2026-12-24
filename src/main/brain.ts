import type { Action, PetId } from '../shared/pets';

type Choice = 'walk' | 'trick' | 'sleep';

interface Personality {
  name: string;
  /** Menu label for this pet's own trick. */
  trick: string;
  /** Pixels moved per walking step. */
  speed: number;
  /** How often each action is picked, relative to the others. */
  weights: Record<Choice, number>;
}

export const PERSONALITIES: Record<PetId, Personality> = {
  wattle: {
    name: 'Wattle',
    trick: 'Spark',
    speed: 3,
    weights: { walk: 5, trick: 3, sleep: 1 },
  },
  mossnap: {
    name: 'Mossnap',
    trick: 'Snack',
    speed: 1,
    weights: { walk: 1, trick: 2, sleep: 6 },
  },
  cursling: {
    name: 'Cursling',
    trick: 'Write code',
    speed: 2,
    weights: { walk: 3, trick: 3, sleep: 2 },
  },
};

const SECONDS: Record<Action, [min: number, max: number]> = {
  idle: [4, 9],
  walk: [2, 6],
  sleep: [15, 40],
  trick: [3, 3],
  hop: [0.6, 0.6],
  held: [Infinity, Infinity],
};

/** How long an action lasts, in milliseconds. */
export function duration(action: Action, random: () => number): number {
  const [min, max] = SECONDS[action];
  return min === max ? min * 1000 : (min + random() * (max - min)) * 1000;
}

/** Picks what to do next. Anything but idling is followed by a pause. */
export function nextAction(
  pet: PetId,
  current: Action,
  random: () => number,
  canWalk = true,
): Action {
  if (current !== 'idle') return 'idle';
  const { weights } = PERSONALITIES[pet];
  const choices: Choice[] = canWalk
    ? ['walk', 'trick', 'sleep']
    : ['trick', 'sleep'];
  const total = choices.reduce((sum, choice) => sum + weights[choice], 0);
  let roll = random() * total;
  for (const choice of choices) {
    roll -= weights[choice];
    if (roll < 0) return choice;
  }
  return 'idle';
}
