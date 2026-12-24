export const CELL_WIDTH = 192;
export const CELL_HEIGHT = 208;
export const ATLAS_COLUMNS = 8;
export const ATLAS_WIDTH = CELL_WIDTH * ATLAS_COLUMNS; // 1536

export const V1_ROWS = 9;
export const V2_ROWS = 11;
export const V1_ATLAS_HEIGHT = CELL_HEIGHT * V1_ROWS; // 1872
export const V2_ATLAS_HEIGHT = CELL_HEIGHT * V2_ROWS; // 2288

export type SpriteContractVersion = 1 | 2;

export type CodexPetStateName =
  | 'idle'
  | 'running-right'
  | 'running-left'
  | 'waving'
  | 'jumping'
  | 'failed'
  | 'waiting'
  | 'running'
  | 'review';

export interface AnimationRowSpec {
  readonly row: number;
  readonly state: CodexPetStateName;
  readonly frames: number;
  readonly timingsMs: readonly number[];
  readonly label: string;
  readonly description: string;
}

export const CODEX_ANIMATION_ROWS: readonly AnimationRowSpec[] = [
  {
    row: 0,
    state: 'idle',
    frames: 6,
    timingsMs: [280, 110, 110, 140, 140, 320],
    label: 'Idle',
    description: 'Calm breathing/blinking; col 0 is the reduced-motion frame.',
  },
  {
    row: 1,
    state: 'running-right',
    frames: 8,
    timingsMs: [120, 120, 120, 120, 120, 120, 120, 220],
    label: 'Running right',
    description: 'Locomotion moving right.',
  },
  {
    row: 2,
    state: 'running-left',
    frames: 8,
    timingsMs: [120, 120, 120, 120, 120, 120, 120, 220],
    label: 'Running left',
    description: 'Locomotion moving left.',
  },
  {
    row: 3,
    state: 'waving',
    frames: 4,
    timingsMs: [140, 140, 140, 280],
    label: 'Waving',
    description: 'Greeting / completion gesture.',
  },
  {
    row: 4,
    state: 'jumping',
    frames: 5,
    timingsMs: [140, 140, 140, 140, 280],
    label: 'Jumping',
    description: 'Anticipation, lift, peak, descent, settle.',
  },
  {
    row: 5,
    state: 'failed',
    frames: 8,
    timingsMs: [140, 140, 140, 140, 140, 140, 140, 240],
    label: 'Failed',
    description: 'Error / hurt / deflated reaction.',
  },
  {
    row: 6,
    state: 'waiting',
    frames: 6,
    timingsMs: [150, 150, 150, 150, 150, 260],
    label: 'Waiting',
    description: 'Patient resting / sleeping variant.',
  },
  {
    row: 7,
    state: 'running',
    frames: 6,
    timingsMs: [120, 120, 120, 120, 120, 220],
    label: 'Running',
    description: 'Active Codex task work loop (not locomotion).',
  },
  {
    row: 8,
    state: 'review',
    frames: 6,
    timingsMs: [150, 150, 150, 150, 150, 280],
    label: 'Review',
    description: 'Focused / inspecting / thinking.',
  },
] as const;

export interface LookPoseSpec {
  readonly index: number;
  readonly row: 9 | 10;
  readonly col: number;
  readonly angleDeg: number;
  readonly compass: string;
}

export const V2_LOOK_POSES: readonly LookPoseSpec[] = [
  { index: 0, row: 9, col: 0, angleDeg: 0, compass: 'N' },
  { index: 1, row: 9, col: 1, angleDeg: 22.5, compass: 'NNE' },
  { index: 2, row: 9, col: 2, angleDeg: 45, compass: 'NE' },
  { index: 3, row: 9, col: 3, angleDeg: 67.5, compass: 'ENE' },
  { index: 4, row: 9, col: 4, angleDeg: 90, compass: 'E' },
  { index: 5, row: 9, col: 5, angleDeg: 112.5, compass: 'ESE' },
  { index: 6, row: 9, col: 6, angleDeg: 135, compass: 'SE' },
  { index: 7, row: 9, col: 7, angleDeg: 157.5, compass: 'SSE' },
  { index: 8, row: 10, col: 0, angleDeg: 180, compass: 'S' },
  { index: 9, row: 10, col: 1, angleDeg: 202.5, compass: 'SSW' },
  { index: 10, row: 10, col: 2, angleDeg: 225, compass: 'SW' },
  { index: 11, row: 10, col: 3, angleDeg: 247.5, compass: 'WSW' },
  { index: 12, row: 10, col: 4, angleDeg: 270, compass: 'W' },
  { index: 13, row: 10, col: 5, angleDeg: 292.5, compass: 'WNW' },
  { index: 14, row: 10, col: 6, angleDeg: 315, compass: 'NW' },
  { index: 15, row: 10, col: 7, angleDeg: 337.5, compass: 'NNW' },
] as const;

export function expectedAtlasHeight(version: SpriteContractVersion): number {
  return version === 2 ? V2_ATLAS_HEIGHT : V1_ATLAS_HEIGHT;
}

export function expectedRowCount(version: SpriteContractVersion): number {
  return version === 2 ? V2_ROWS : V1_ROWS;
}

export function getRowSpec(state: CodexPetStateName): AnimationRowSpec {
  const found = CODEX_ANIMATION_ROWS.find((r) => r.state === state);
  if (!found) {
    throw new Error(`Unknown Codex Pet state: ${state}`);
  }
  return found;
}

/**
 * Convert a clockwise pointer angle in degrees where 0° = Up (12 o'clock)
 * to one of the 16 v2 look pose specs.
 */
export function angleToLookPose(angleDeg: number): LookPoseSpec {
  const normalized = ((angleDeg % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return V2_LOOK_POSES[idx];
}
