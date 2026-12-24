import { expression, portraits, wave } from './boardPoses.js';
import {
  ATLAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  CODEX_ANIMATION_ROWS,
  type CodexPetStateName,
  type RosterEntry,
} from '@pokemon-desktop/core';

export interface TrimmedFrame {
  width: number;
  height: number;
  data: Uint8Array;
}

const TARGET_X = Math.floor(CELL_WIDTH / 2); // 96
const BASE_GROUND_Y = 200;
const P = 4; // 4px logical pixel grid matching bobbin/draw.py & board chibi sprites

type RGBA = readonly [number, number, number, number];

const INK: RGBA = [26, 14, 41, 255];
const WHITE: RGBA = [255, 253, 247, 255];
const SHADOW_RGBA: RGBA = [20, 12, 34, 92];
const GOLD: RGBA = [255, 211, 92, 255];
const GOLD_D: RGBA = [201, 139, 36, 255];
const MINT: RGBA = [88, 224, 165, 255];
const SKY: RGBA = [110, 214, 255, 255];
const SKY_LIGHT: RGBA = [212, 246, 255, 255];
const TEAR: RGBA = [82, 200, 255, 255];
const TEAR_HI: RGBA = [191, 240, 255, 255];
const HEART_RED: RGBA = [242, 92, 132, 255];
const CLOUD: RGBA = [114, 126, 154, 255];
const CLOUD_D: RGBA = [74, 84, 112, 255];
const LAPTOP_BODY: RGBA = [142, 161, 184, 255];
const LAPTOP_DARK: RGBA = [78, 95, 117, 255];
const LAPTOP_LIGHT: RGBA = [212, 226, 240, 255];
const SCREEN_BG: RGBA = [24, 38, 54, 255];
const DUST_LIGHT: RGBA = [238, 242, 247, 255];
const DUST_MID: RGBA = [196, 204, 220, 255];

const TYPE_ACCENTS: Record<string, RGBA> = {
  electric: [255, 220, 74, 255],
  fire: [255, 132, 66, 255],
  water: [86, 198, 255, 255],
  grass: [106, 224, 126, 255],
  ghost: [194, 132, 255, 255],
  psychic: [255, 138, 206, 255],
  fairy: [255, 166, 214, 255],
  fighting: [244, 122, 92, 255],
  dragon: [108, 174, 255, 255],
  ice: [148, 238, 255, 255],
  dark: [164, 136, 214, 255],
  poison: [198, 116, 242, 255],
  normal: [142, 224, 194, 255],
};

const FLOATER_IDS = new Set([
  'gengar',
  'mew',
  'charizard',
  'charizard-mega-x',
  'charizard-mega-y',
  'rowlet',
]);

const SLEEPY_IDS = new Set([
  'snorlax',
  'jigglypuff',
  'rowlet',
  'ditto',
  'psyduck',
]);

function accentFor(entry: RosterEntry): RGBA {
  for (const t of entry.types) {
    if (TYPE_ACCENTS[t]) return TYPE_ACCENTS[t];
  }
  return MINT;
}

function sampleFrom<T>(arr: T[], count: number): T[] {
  if (arr.length === 0) throw new Error('Cannot sample from empty frame array');
  if (arr.length === 1) return Array(count).fill(arr[0]);
  return Array.from({ length: count }, (_, i) => {
    const idx = Math.floor((i * arr.length) / count) % arr.length;
    return arr[idx];
  });
}

function blendPixel(
  atlas: Uint8Array,
  atlasWidth: number,
  x: number,
  y: number,
  color: RGBA,
): void {
  const height = Math.floor(atlas.length / (atlasWidth * 4));
  if (x < 0 || x >= atlasWidth || y < 0 || y >= height) return;
  const idx = (y * atlasWidth + x) * 4;
  const sa = color[3] / 255;
  if (sa <= 0) return;

  if (sa >= 1 || atlas[idx + 3] === 0) {
    atlas[idx] = color[0];
    atlas[idx + 1] = color[1];
    atlas[idx + 2] = color[2];
    atlas[idx + 3] = color[3];
    return;
  }

  const da = atlas[idx + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  atlas[idx] = Math.round((color[0] * sa + atlas[idx] * da * (1 - sa)) / outA);
  atlas[idx + 1] = Math.round((color[1] * sa + atlas[idx + 1] * da * (1 - sa)) / outA);
  atlas[idx + 2] = Math.round((color[2] * sa + atlas[idx + 2] * da * (1 - sa)) / outA);
  atlas[idx + 3] = Math.round(outA * 255);
}

function drawBlock(
  atlas: Uint8Array,
  row: number,
  col: number,
  cx: number,
  cy: number,
  color: RGBA,
  blockSize: number = P,
): void {
  const cellX = col * CELL_WIDTH;
  const cellY = row * CELL_HEIGHT;
  for (let dy = 0; dy < blockSize; dy++) {
    const py = cy + dy;
    if (py < 0 || py >= CELL_HEIGHT) continue;
    for (let dx = 0; dx < blockSize; dx++) {
      const px = cx + dx;
      if (px < 0 || px >= CELL_WIDTH) continue;
      blendPixel(atlas, ATLAS_WIDTH, cellX + px, cellY + py, color);
    }
  }
}

function drawPattern(
  atlas: Uint8Array,
  row: number,
  col: number,
  originX: number,
  originY: number,
  pattern: readonly string[],
  palette: Record<string, RGBA>,
  blockSize: number = P,
): void {
  for (let r = 0; r < pattern.length; r++) {
    const line = pattern[r];
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      const color = palette[ch];
      if (!color) continue;
      drawBlock(atlas, row, col, originX + c * blockSize, originY + r * blockSize, color, blockSize);
    }
  }
}

function drawGroundShadow(
  atlas: Uint8Array,
  row: number,
  col: number,
  centerX: number,
  groundY: number,
  radiusX: number,
  radiusY: number = 6,
): void {
  const cellX = col * CELL_WIDTH;
  const cellY = row * CELL_HEIGHT;
  const rx = Math.max(8, Math.round(radiusX));
  const ry = Math.max(3, Math.round(radiusY));

  for (let dy = -ry; dy <= ry; dy++) {
    const py = groundY + dy;
    if (py < 0 || py >= CELL_HEIGHT) continue;
    for (let dx = -rx; dx <= rx; dx++) {
      const px = centerX + dx;
      if (px < 0 || px >= CELL_WIDTH) continue;
      const dist = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
      if (dist <= 1) {
        const inner = dist < 0.55;
        const alpha = inner ? SHADOW_RGBA[3] : Math.round(SHADOW_RGBA[3] * 0.52);
        blendPixel(atlas, ATLAS_WIDTH, cellX + px, cellY + py, [
          SHADOW_RGBA[0],
          SHADOW_RGBA[1],
          SHADOW_RGBA[2],
          alpha,
        ]);
      }
    }
  }
}

interface ArticulatedBlitOptions {
  atlas: Uint8Array;
  frame: TrimmedFrame;
  row: number;
  col: number;
  scale: number;
  dx?: number;
  dy?: number;
  scaleX?: number;
  scaleY?: number;
  /** Whole-body bottom-anchored horizontal lean in px at top of sprite */
  shearTopPx?: number;
  /** Independent head horizontal/vertical offset (top ~45% of sprite) */
  headDx?: number;
  headDy?: number;
  /** Independent left/right side-arm vertical & horizontal offset (mid-torso outer ~24%) */
  leftArmDx?: number;
  leftArmDy?: number;
  rightArmDx?: number;
  rightArmDy?: number;
  /** Independent left/right leg stride offsets (bottom ~27% of sprite) */
  leftLegDx?: number;
  leftLegDy?: number;
  rightLegDx?: number;
  rightLegDy?: number;
  /** Optional cool gloomy dim factor for failed state (0..1) */
  dimFactor?: number;
  groundY?: number;
}

interface SpriteBounds {
  topY: number;
  bottomY: number;
  leftX: number;
  rightX: number;
  centerX: number;
  height: number;
  width: number;
}

/**
 * Gap-free inverse-mapped 3-zone articulated pixel sampler (nearest-neighbor only, zero blur, zero comb gaps).
 * Because every destination pixel pulls from a continuous inverse-warped source coordinate,
 * sprites remain 100% solid and watertight with crisp dark outlines across all states.
 */
function blitArticulatedFrame(opts: ArticulatedBlitOptions): SpriteBounds {
  const {
    atlas,
    frame,
    row,
    col,
    scale,
    dx = 0,
    dy = 0,
    scaleX = 1,
    scaleY = 1,
    shearTopPx = 0,
    headDx = 0,
    headDy = 0,
    leftArmDx = 0,
    leftArmDy = 0,
    rightArmDx = 0,
    rightArmDy = 0,
    leftLegDx = 0,
    leftLegDy = 0,
    rightLegDx = 0,
    rightLegDy = 0,
    dimFactor,
    groundY = BASE_GROUND_Y,
  } = opts;

  const baseW = frame.width * scale;
  const baseH = frame.height * scale;

  const maxW = CELL_WIDTH - 12;
  const maxH = CELL_HEIGHT - 12;
  const fitRatio = Math.min(1, maxW / (baseW * scaleX), maxH / (baseH * scaleY));

  const drawW = Math.max(1, Math.round(baseW * scaleX * fitRatio));
  const drawH = Math.max(1, Math.round(baseH * scaleY * fitRatio));

  const minShear = Math.min(0, shearTopPx);
  const maxShear = Math.max(0, shearTopPx);

  let originX = TARGET_X - Math.floor(drawW / 2) + dx;
  originX = Math.max(4 - minShear, Math.min(CELL_WIDTH - 4 - drawW - maxShear, originX));

  let originY = groundY - drawH + dy;
  originY = Math.max(4, Math.min(CELL_HEIGHT - 4 - drawH, originY));

  const cellOriginX = col * CELL_WIDTH;
  const cellOriginY = row * CELL_HEIGHT;

  // Compute safe destination bounding box to pull-sample over
  const padL = Math.max(0, -minShear, -headDx, -leftArmDx, -leftLegDx, -rightLegDx) + 2;
  const padR = Math.max(0, maxShear, headDx, rightArmDx, leftLegDx, rightLegDx) + 2;
  const padT = Math.max(0, -headDy, -leftArmDy, -rightArmDy, -leftLegDy, -rightLegDy) + 2;
  const padB = Math.max(0, headDy, leftArmDy, rightArmDy, leftLegDy, rightLegDy) + 2;

  const dstX0 = Math.max(2, originX - padL);
  const dstX1 = Math.min(CELL_WIDTH - 3, originX + drawW + padR);
  const dstY0 = Math.max(2, originY - padT);
  const dstY1 = Math.min(CELL_HEIGHT - 3, originY + drawH + padB);

  const smoothstep = (edge0: number, edge1: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  for (let dstY = dstY0; dstY <= dstY1; dstY++) {
    const ly = dstY - originY;
    const ny = ly / Math.max(1, drawH - 1); // 0 at top, 1 at bottom
    const tFromBottom = Math.max(0, Math.min(1, 1 - ny));
    const rowShiftX = shearTopPx * tFromBottom;

    // Smooth vertical zone weights (zero hard discontinuities -> zero tear lines!)
    const headW = 1 - smoothstep(0.18, 0.48, ny);
    const armVertW = smoothstep(0.30, 0.44, ny) * (1 - smoothstep(0.55, 0.68, ny));
    const legW = smoothstep(0.68, 0.86, ny);

    for (let dstX = dstX0; dstX <= dstX1; dstX++) {
      const lx = dstX - originX - rowShiftX;
      const nx = lx / Math.max(1, drawW - 1); // 0 at left, 1 at right

      let offX = headDx * headW;
      let offY = headDy * headW;

      if (armVertW > 0) {
        const leftW = (1 - smoothstep(0.08, 0.34, nx)) * armVertW;
        const rightW = smoothstep(0.66, 0.92, nx) * armVertW;
        offX += leftArmDx * leftW + rightArmDx * rightW;
        offY += leftArmDy * leftW + rightArmDy * rightW;
      }

      if (legW > 0) {
        const isLeft = 1 - smoothstep(0.42, 0.58, nx);
        const isRight = smoothstep(0.42, 0.58, nx);
        offX += (leftLegDx * isLeft + rightLegDx * isRight) * legW;
        offY += (leftLegDy * isLeft + rightLegDy * isRight) * legW;
      }

      // Inverse sample: pull from (lx - offX, ly - offY)
      const srcLx = lx - offX;
      const srcLy = ly - offY;
      if (srcLx < 0 || srcLx >= drawW || srcLy < 0 || srcLy >= drawH) continue;

      const sx = Math.min(frame.width - 1, Math.max(0, Math.floor((srcLx * frame.width) / drawW)));
      const sy = Math.min(frame.height - 1, Math.max(0, Math.floor((srcLy * frame.height) / drawH)));
      const sIdx = (sy * frame.width + sx) * 4;
      const a = frame.data[sIdx + 3];
      if (a === 0) continue;

      let r = frame.data[sIdx];
      let g = frame.data[sIdx + 1];
      let b = frame.data[sIdx + 2];

      if (dimFactor !== undefined) {
        const lum = 0.3 * r + 0.59 * g + 0.11 * b;
        r = Math.round((r * 0.58 + lum * 0.42) * dimFactor);
        g = Math.round((g * 0.58 + lum * 0.42) * dimFactor);
        b = Math.round((b * 0.72 + lum * 0.28) * Math.min(1, dimFactor + 0.08));
      }

      const dIdx = ((cellOriginY + dstY) * ATLAS_WIDTH + (cellOriginX + dstX)) * 4;
      atlas[dIdx] = r;
      atlas[dIdx + 1] = g;
      atlas[dIdx + 2] = b;
      atlas[dIdx + 3] = a;
    }
  }

  return {
    topY: originY,
    bottomY: originY + drawH,
    leftX: originX + minShear,
    rightX: originX + drawW + maxShear,
    centerX: originX + Math.floor(drawW / 2),
    height: drawH,
    width: drawW,
  };
}

// --- Crisp 4px-grid Pixel-Art Props & Facial Overlays ---

const DUST_SMALL = [
  '.OO.',
  'OWWO',
  '.OO.',
];

const DUST_BIG = [
  '..OOO..',
  '.OWWWO.',
  'OWDDWWO',
  '.OOOOO.',
];

const SPARK_BIG = [
  '...O...',
  '..OYO..',
  '.OYWYO.',
  'OYWWWYO',
  '.OYWYO.',
  '..OYO..',
  '...O...',
];

const SPARK_SMALL = [
  '..O..',
  '.OYO.',
  'OYWYO',
  '.OYO.',
  '..O..',
];

const HEART_PROP = [
  '.OO.OO.',
  'ORRORRO',
  'ORWRRRO',
  '.ORRRO.',
  '..ORO..',
  '...O...',
];

const NOTE_PROP = [
  '...OOOO',
  '...ONNO',
  '...ON.O',
  '.OOON..',
  'ONWNO..',
  '.OOO...',
];

const Z_SMALL = [
  'OOOOO',
  'OZZZO',
  'OOZOO',
  'OZZZO',
  'OOOOO',
];

const Z_BIG = [
  'OOOOOOO',
  'OZZZZZO',
  'OOOZZOO',
  'OOZZOOO',
  'OZZZZZO',
  'OOOOOOO',
];

const SLEEP_BUBBLE_SM = [
  '.OOO.',
  'OBWBO',
  'OBBBO',
  '.OOO.',
];

const SLEEP_BUBBLE_LG = [
  '..OOOO..',
  '.OBWWBO.',
  'OBWBBBBO',
  'OBBBBBBO',
  '.OBBBBO.',
  '..OOOO..',
];

const STORM_CLOUD = [
  '...OOOOO...',
  '..OCCCCCO..',
  '.OCCCDCCCO.',
  'OCCDDDDCCCO',
  '.OOOOOOOOO.',
];

const RAIN_DROP = [
  '.O.',
  'OBO',
  'OBO',
  '.O.',
];

const BANG_MARK = [
  '.OO.',
  'ORRO',
  'ORRO',
  '.OO.',
  '....',
  '.OO.',
  'ORRO',
  '.OO.',
];

const QUESTION_PROP = [
  '.OOOOO.',
  'OQQQQQO',
  'OQO.OQQ',
  '.OO.OQQ',
  '..OQQO.',
  '..O..O.',
  '..OQQO.',
  '...OO..',
];

const TEAR_STREAM_A = [
  '.O.',
  'OHO',
  'OBO',
  'OBO',
  '.O.',
];

const TEAR_STREAM_B = [
  '.O.',
  'OBO',
  'OHO',
  'OBO',
  'OBO',
  '.O.',
];

/** Big golden magnifying glass with a peering magnified eye inside (matching Bobbin's review) */
function drawMagnifierWithEye(
  atlas: Uint8Array,
  row: number,
  col: number,
  cx: number,
  cy: number,
  look: 'left' | 'right',
): void {
  const pattern =
    look === 'left'
      ? [
          '...OOOOOO...',
          '..OGGGGGGO..',
          '.OGWLLLLGGO.',
          'OGWLOOLLLLGO',
          'OGLLWOOLLLGO',
          'OGLLLOOPLLGO',
          '.OGLLLLLGGO.',
          '..OGGGGGGO..',
          '...OOOOOGDO.',
          '........OGDO',
          '.........OGO',
        ]
      : [
          '...OOOOOO...',
          '..OGGGGGGO..',
          '.OGWLLLLGGO.',
          'OGLLLLOOLGGO',
          'OGLLLOOWLLGO',
          'OGLLLOOLLLGO',
          '.OGLLLLLGGO.',
          '..OGGGGGGO..',
          '.ODGOOOOO...',
          'ODGO........',
          'OGO.........',
        ];

  drawPattern(
    atlas,
    row,
    col,
    Math.max(4, Math.min(CELL_WIDTH - 64, cx - 30)),
    Math.max(4, Math.min(CELL_HEIGHT - 59, cy - 23)),
    pattern,
    {
      O: INK,
      G: GOLD,
      D: GOLD_D,
      L: SKY_LIGHT,
      W: WHITE,
      P: SKY,
    },
    5,
  );
}

/** Crisp pixel mini Codex workstation laptop with animated scrolling code lines */
function drawCodexLaptop(
  atlas: Uint8Array,
  row: number,
  col: number,
  centerX: number,
  bottomY: number,
  frameIndex: number,
  accent: RGBA,
  pixel: number,
): void {
  const ox = centerX - 10 * pixel;
  const oy = bottomY - 13 * pixel + 3;

  const laptop = [
    '..OOOOOOOOOOOOOOOO..',
    '.OBBBBBBBBBBBBBBBBO.',
    '.OBSSSSSSSSSSSSSSBO.',
    '.OBS11111111SSSSSBO.',
    '.OBSSSSSSSSSSSSSSBO.',
    '.OBS222222SSSSSSSBO.',
    '.OBSSSSSSSSSSSSSSBO.',
    '.OBS333333333SSSSBO.',
    '.OBBBBBBBBBBBBBBBBO.',
    'OLLLLLLLLLLLLLLLLLLO',
    'OLKLKLKLKLKLKLKLKLLO',
    'ODDDDDDDDDDDDDDDDDDO',
    '.OOOOOOOOOOOOOOOOOO.',
  ];

  const c1 = frameIndex % 2 === 0 ? accent : MINT;
  const c2 = frameIndex % 3 === 0 ? GOLD : WHITE;
  const c3 = frameIndex % 2 === 1 ? accent : SKY;

  const animatedRows = laptop.map((line, r) => {
    if (r === 3) {
      const len = 5 + ((frameIndex * 2) % 6);
      return `.OBS${'1'.repeat(len)}${'S'.repeat(13 - len)}BO.`;
    }
    if (r === 5) {
      const len = 4 + (((frameIndex + 2) * 3) % 7);
      return `.OBS${'2'.repeat(len)}${'S'.repeat(13 - len)}BO.`;
    }
    if (r === 7) {
      const len = 3 + (((frameIndex + 1) * 2) % 8);
      return `.OBS${'3'.repeat(len)}${'S'.repeat(13 - len)}BO.`;
    }
    return line;
  });

  drawPattern(atlas, row, col, ox, oy, animatedRows, {
    O: INK,
    B: LAPTOP_BODY,
    S: SCREEN_BG,
    L: LAPTOP_LIGHT,
    K: LAPTOP_DARK,
    D: LAPTOP_DARK,
    '1': c1,
    '2': c2,
    '3': c3,
  }, pixel);
}

export interface StateRenderContext {
  atlas: Uint8Array;
  entry: RosterEntry;
  frontLeftFrames: TrimmedFrame[];
  frontRightFrames: TrimmedFrame[];
  scale: number;
}

/**
 * Renders a complete Codex animation row with genuine 3-zone articulated posture,
 * leg striding, arm waving, sitting/sleeping, laptop typing, magnifying-glass review,
 * and collapsed teary failed poses — ensuring every state reads unmistakably.
 */
export function renderSynthesizedStateRow(
  state: CodexPetStateName,
  ctx: StateRenderContext,
): void {
  const spec = CODEX_ANIMATION_ROWS.find((r) => r.state === state);
  if (!spec) throw new Error(`Unknown Codex state: ${state}`);

  const { atlas, entry, frontLeftFrames, frontRightFrames, scale } = ctx;
  const accent = accentFor(entry);
  const portrait = entry.source === 'board' && scale === 1 ? portraits[entry.id] : undefined;
  const isFloater = FLOATER_IDS.has(entry.id);
  const isSleepy = SLEEPY_IDS.has(entry.id);

  switch (state) {
    case 'idle': {
      // Planted firmly on the ground (zero vertical jump), subtle breathing & calm head fidget
      const frames = sampleFrom(frontLeftFrames, spec.frames);
      const scaleYSeq = [1.0, 1.015, 1.025, 1.015, 0.995, 1.0];
      const scaleXSeq = [1.0, 0.995, 0.99, 0.995, 1.005, 1.0];
      const headDxSeq = [0, 0, 2, 2, 0, 0];
      const headDySeq = [0, 0, 1, 2, 0, 0];

      frames.forEach((frame, col) => {
        const shadowRx = Math.min(58, Math.max(28, Math.round(frame.width * scale * 0.34)));
        drawGroundShadow(atlas, spec.row, col, TARGET_X, BASE_GROUND_Y, shadowRx, 5);
        const bounds = blitArticulatedFrame({
          atlas,
          frame: portrait && col === 3 ? expression(frame, portrait, 'sleep') : frame,
          row: spec.row,
          col,
          scale,
          scaleX: scaleXSeq[col],
          scaleY: scaleYSeq[col],
          headDx: headDxSeq[col],
          headDy: headDySeq[col],
        });

        if (isSleepy && (col === 2 || col === 3)) {
          drawPattern(
            atlas,
            spec.row,
            col,
            Math.min(CELL_WIDTH - 24, bounds.rightX - 18),
            Math.max(8, bounds.topY + 12),
            SLEEP_BUBBLE_SM,
            { O: INK, B: SKY, W: WHITE },
          );
        } else if (!isSleepy && col === 3) {
          drawPattern(
            atlas,
            spec.row,
            col,
            Math.min(CELL_WIDTH - 24, bounds.rightX - 12),
            Math.max(6, bounds.topY + 4),
            SPARK_SMALL,
            { O: INK, Y: accent, W: WHITE },
          );
        }
      });
      break;
    }

    case 'running-right':
    case 'running-left': {
      // Genuine horizontal stride cycle: alternating split left/right legs + forward lean (NOT jumping!)
      const dir = state === 'running-right' ? 1 : -1;
      const baseFrames = dir === 1 ? frontRightFrames : frontLeftFrames;
      const frames = sampleFrom(baseFrames, spec.frames);

      // Alternating foot stride: front foot pushes forward, back foot lifts & swings through
      const leftLegDx = [-10, -4, 4, 10, 10, 4, -4, -10];
      const leftLegDy = [0, -6, -8, -2, 0, 0, 0, 0];
      const rightLegDx = [10, 4, -4, -10, -10, -4, 4, 10];
      const rightLegDy = [0, 0, 0, 0, 0, -6, -8, -2];
      const torsoBob = isFloater ? [-2, -8, -14, -8, -2, -8, -14, -8] : [0, -5, -9, -4, 0, -5, -9, -4];
      const armSwingL = [-6, -2, 4, 6, 4, 0, -4, -6];
      const armSwingR = [6, 2, -4, -6, -4, 0, 4, 6];

      frames.forEach((frame, col) => {
        const shadowRx = Math.min(54, Math.max(26, Math.round(frame.width * scale * 0.31)));
        drawGroundShadow(atlas, spec.row, col, TARGET_X + dir * 2, BASE_GROUND_Y, shadowRx, 5);

        const bounds = blitArticulatedFrame({
          atlas,
          frame,
          row: spec.row,
          col,
          scale,
          dx: dir * 3,
          dy: torsoBob[col],
          scaleX: 1.02,
          scaleY: 0.96,
          shearTopPx: dir * (isFloater ? 14 : 11),
          headDx: dir * 3,
          leftArmDx: dir * armSwingL[col],
          leftArmDy: -Math.abs(armSwingL[col]) * 0.5,
          rightArmDx: dir * armSwingR[col],
          rightArmDy: -Math.abs(armSwingR[col]) * 0.5,
          leftLegDx: isFloater ? -dir * 4 : dir * leftLegDx[col],
          leftLegDy: isFloater ? 0 : leftLegDy[col],
          rightLegDx: isFloater ? -dir * 4 : dir * rightLegDx[col],
          rightLegDy: isFloater ? 0 : rightLegDy[col],
        });

        // A short wake on the trailing side makes direction readable even for symmetric faces.
        if (portrait) {
          for (let i = 0; i < 3; i++) {
            const len = [6, 9, 5, 3][(col+i)%4];
            for (let j = 0; j < len; j++) {
              const x = 4 + (j + (i === 1 ? 0 : 2)) * P;
              drawBlock(atlas, spec.row, col, dir > 0 ? x : CELL_WIDTH-P-x,
                116+i*12+torsoBob[col], j === len-1 ? WHITE : accent);
            }
          }
        }

        // Trailing footstep dust puffs or speed wind streaks behind the runner
        if (isFloater && !portrait) {
          const wx = dir === 1 ? Math.max(4, bounds.leftX - 18) : Math.min(CELL_WIDTH - 22, bounds.rightX + 2);
          const wy = bounds.topY + Math.floor(bounds.height * 0.42) + (col % 2) * 8;
          for (let i = 0; i < 4; i++) {
            drawBlock(atlas, spec.row, col, wx + i * P, wy, SKY_LIGHT);
            drawBlock(atlas, spec.row, col, wx + (i + 1) * P, wy + 12, WHITE);
          }
        } else if (!isFloater && (col === 0 || col === 3 || col === 4 || col === 7)) {
          const dustX = dir === 1 ? Math.max(6, bounds.leftX - 12) : Math.min(CELL_WIDTH - 34, bounds.rightX - 10);
          const dustY = BASE_GROUND_Y - (col % 4 === 0 ? 16 : 12);
          drawPattern(
            atlas,
            spec.row,
            col,
            dustX,
            dustY,
            col % 4 === 0 ? DUST_BIG : DUST_SMALL,
            { O: INK, W: DUST_LIGHT, D: DUST_MID },
          );
        }
      });
      break;
    }

    case 'waving': {
      // Planted feet (ZERO jumping!) + raised waving side-arm oscillating + cheerful head sway + heart/note/sparkles
      const frames = sampleFrom(frontLeftFrames, spec.frames);
      const swayShear = [-6, 6, -5, 5];
      const headDxSeq = [-3, 3, -3, 3];
      const waveArmDy = [-20, -28, -20, -14];
      const waveArmDx = [4, 10, 6, -2];

      frames.forEach((frame, col) => {
        const shadowRx = Math.min(58, Math.max(28, Math.round(frame.width * scale * 0.34)));
        drawGroundShadow(atlas, spec.row, col, TARGET_X, BASE_GROUND_Y, shadowRx, 5);

        const bounds = blitArticulatedFrame({
          atlas,
          frame: portrait && col !== 0 ? expression(frame, portrait, 'wink') : frame,
          row: spec.row,
          col,
          scale,
          scaleX: col % 2 === 1 ? 0.98 : 1.02,
          scaleY: col % 2 === 1 ? 1.03 : 0.98,
          shearTopPx: swayShear[col],
          headDx: headDxSeq[col],
          headDy: col % 2 === 1 ? -2 : 0,
          rightArmDx: portrait ? 0 : waveArmDx[col],
          rightArmDy: portrait ? 0 : waveArmDy[col],
          leftArmDy: 2,
        });

        if (portrait) {
          wave((x, y, rgb) => {
            if (x < 2 || y < 2 || x >= CELL_WIDTH - 2 || y >= CELL_HEIGHT - 2) return;
            const offset = ((spec.row * CELL_HEIGHT + y) * ATLAS_WIDTH + col * CELL_WIDTH + x) * 4;
            atlas[offset] = rgb >> 16;
            atlas[offset + 1] = rgb >> 8;
            atlas[offset + 2] = rgb;
            atlas[offset + 3] = 255;
          }, portrait, col, entry.id);
        }

        // Cheerful pixel heart / music note / golden sparkles above waving side
        const propX = Math.min(CELL_WIDTH - 32, bounds.rightX - 14);
        const propY = Math.max(4, bounds.topY - 6 + (col % 2 === 0 ? 0 : -4));
        if (col === 0 || col === 2) {
          drawPattern(atlas, spec.row, col, propX, propY, HEART_PROP, {
            O: INK,
            R: HEART_RED,
            W: WHITE,
          });
        } else {
          drawPattern(atlas, spec.row, col, propX, propY, NOTE_PROP, {
            O: INK,
            N: accent,
            W: WHITE,
          });
        }
        drawPattern(
          atlas,
          spec.row,
          col,
          Math.max(6, bounds.leftX - 6),
          Math.max(8, bounds.topY + 4 + (col % 2) * 6),
          col % 2 === 0 ? SPARK_BIG : SPARK_SMALL,
          { O: INK, Y: GOLD, W: WHITE },
        );
      });
      break;
    }

    case 'jumping': {
      // True 5-stage jump arc (the ONLY state that jumps high!): crouch -> launch -> tucked peak -> descend -> land
      const frames = sampleFrom(frontLeftFrames, spec.frames);
      const dySeq = [0, -20, -38, -18, 0];
      const sxSeq = [1.04, 0.98, 0.97, 0.98, 1.04];
      const sySeq = [0.87, 0.96, 0.86, 0.96, 0.89];
      const armUpSeq = [4, -7, -10, -6, 4];
      const legTuckSeq = [0, 4, -10, -2, 0];
      const shadowScale = [1.15, 0.78, 0.52, 0.78, 1.12];

      frames.forEach((frame, col) => {
        const baseShadow = Math.min(58, Math.max(28, Math.round(frame.width * scale * 0.34)));
        drawGroundShadow(
          atlas,
          spec.row,
          col,
          TARGET_X,
          BASE_GROUND_Y,
          Math.round(baseShadow * shadowScale[col]),
          col === 2 ? 3 : 5,
        );

        const bounds = blitArticulatedFrame({
          atlas,
          frame: portrait && col === 2 ? expression(frame, portrait, 'delighted') : frame,
          row: spec.row,
          col,
          scale,
          dy: dySeq[col],
          scaleX: sxSeq[col],
          scaleY: sySeq[col],
          leftArmDx: col === 2 ? -6 : 0,
          leftArmDy: armUpSeq[col],
          rightArmDx: col === 2 ? 6 : 0,
          rightArmDy: armUpSeq[col],
          leftLegDy: legTuckSeq[col],
          rightLegDy: legTuckSeq[col],
        });

        // Upward air-burst lines at peak
        if (col === 1 || col === 2) {
          for (let i = 0; i < 3; i++) {
            drawBlock(atlas, spec.row, col, Math.max(8, bounds.leftX - 8), bounds.bottomY - 6 + i * P, WHITE);
            drawBlock(atlas, spec.row, col, Math.min(CELL_WIDTH - 12, bounds.rightX + 4), bounds.bottomY - 6 + i * P, WHITE);
          }
          if (col === 2) {
            drawPattern(
              atlas,
              spec.row,
              col,
              Math.min(CELL_WIDTH - 28, bounds.rightX - 10),
              Math.max(4, bounds.topY - 4),
              SPARK_SMALL,
              { O: INK, Y: GOLD, W: WHITE },
            );
          }
        }
        // Twin landing dust puffs on impact
        if (col === 4) {
          drawPattern(atlas, spec.row, col, Math.max(4, bounds.leftX - 10), BASE_GROUND_Y - 14, DUST_SMALL, {
            O: INK,
            W: DUST_LIGHT,
          });
          drawPattern(atlas, spec.row, col, Math.min(CELL_WIDTH - 24, bounds.rightX - 6), BASE_GROUND_Y - 14, DUST_SMALL, {
            O: INK,
            W: DUST_LIGHT,
          });
        }
      });
      break;
    }

    case 'failed': {
      // Recoil, slump, then hold the dizzy expression through the rain.
      const frames = sampleFrom(frontLeftFrames, spec.frames);
      const dxSeq = [-8, 7, -3, 2, 0, 0, 0, 0];
      const sxSeq = [0.97, 1, 1.02, 1.04, 1.05, 1.05, 1.05, 1.04];
      const sySeq = [1.02, 0.98, 0.93, 0.87, 0.82, 0.81, 0.82, 0.84];
      const shearSeq = [-10, 9, -6, -4, -3, -2, -3, -2];
      const headDropSeq = [-2, 2, 8, 12, 14, 15, 14, 15];
      const dimSeq = [1.0, 0.99, 0.97, 0.94, 0.91, 0.90, 0.91, 0.94];

      frames.forEach((frame, col) => {
        const shadowRx = Math.min(64, Math.max(30, Math.round(frame.width * scale * (col >= 3 ? 0.42 : 0.34))));
        drawGroundShadow(atlas, spec.row, col, TARGET_X + dxSeq[col], BASE_GROUND_Y, shadowRx, 5);

        const bounds = blitArticulatedFrame({
          atlas,
          frame: portrait && col >= 2 ? expression(frame, portrait, 'dizzy', col) : frame,
          row: spec.row,
          col,
          scale,
          dx: dxSeq[col],
          scaleX: sxSeq[col],
          scaleY: sySeq[col],
          shearTopPx: shearSeq[col],
          headDy: headDropSeq[col],
          leftArmDy: col >= 2 ? 12 : -4,
          rightArmDy: col >= 2 ? 12 : -4,
          dimFactor: dimSeq[col] < 1 ? dimSeq[col] : undefined,
        });

        if (col <= 1) {
          drawPattern(
            atlas,
            spec.row,
            col,
            Math.min(CELL_WIDTH - 22, bounds.rightX - 10),
            Math.max(4, bounds.topY - 6),
            BANG_MARK,
            { O: INK, R: HEART_RED },
          );
        } else {
          if (!portrait) {
            // Generic sprites lack eye coordinates.
            const eyeY = bounds.topY + Math.floor(bounds.height * 0.38);
            const tearOffset = Math.max(18, Math.floor(bounds.width * 0.21));
            const tearPat = col % 2 === 0 ? TEAR_STREAM_A : TEAR_STREAM_B;
            drawPattern(atlas, spec.row, col, bounds.centerX - tearOffset, eyeY, tearPat, {
              O: INK,
              B: TEAR,
              H: TEAR_HI,
            });
            drawPattern(atlas, spec.row, col, bounds.centerX + tearOffset - 12, eyeY, tearPat, {
              O: INK,
              B: TEAR,
              H: TEAR_HI,
            });
          }

          // Storm cloud + falling raindrop & orbiting dizzy star overhead
          const cloudX = Math.min(CELL_WIDTH - 48, bounds.centerX + 4);
          const cloudY = Math.max(6, bounds.topY - 26);
          drawPattern(atlas, spec.row, col, cloudX, cloudY, STORM_CLOUD, {
            O: INK,
            C: CLOUD,
            D: CLOUD_D,
          });
          drawPattern(
            atlas,
            spec.row,
            col,
            cloudX + 16,
            cloudY + 22 + ((col % 2) * 8),
            RAIN_DROP,
            { O: INK, B: SKY },
          );
          const starX = Math.max(8, bounds.centerX - 38 + ((col % 3) * 8));
          const starY = Math.max(6, bounds.topY - 18 + (col % 2) * 6);
          drawPattern(atlas, spec.row, col, starX, starY, SPARK_SMALL, {
            O: INK,
            Y: GOLD,
            W: WHITE,
          });
        }
      });
      break;
    }

    case 'waiting': {
      // Cozy settled sitting/sleeping posture: squished low, nodding head, slow breathing + rising Zzz & sleep bubble
      const frames = sampleFrom(frontLeftFrames, spec.frames);
      const sySeq = [0.90, 0.89, 0.87, 0.87, 0.89, 0.90];
      const sxSeq = [1, 1.01, 1.02, 1.02, 1.01, 1];
      const headNod = [6, 8, 10, 10, 8, 6];

      frames.forEach((frame, col) => {
        const shadowRx = Math.min(62, Math.max(30, Math.round(frame.width * scale * 0.39)));
        drawGroundShadow(atlas, spec.row, col, TARGET_X, BASE_GROUND_Y, shadowRx, 5);

        const bounds = blitArticulatedFrame({
          atlas,
          frame: portrait ? expression(frame, portrait, 'sleep') : frame,
          row: spec.row,
          col,
          scale,
          scaleX: sxSeq[col],
          scaleY: sySeq[col],
          headDy: headNod[col],
          leftArmDy: 8,
          rightArmDy: 8,
        });

        // Rising z -> Z sleep bubbles
        if (col >= 1) {
          drawPattern(
            atlas,
            spec.row,
            col,
            Math.min(CELL_WIDTH - 28, bounds.rightX - 18),
            Math.max(10, bounds.topY - 8 - col * 3),
            Z_SMALL,
            { O: INK, Z: WHITE },
          );
        }
        if (col >= 3) {
          drawPattern(
            atlas,
            spec.row,
            col,
            Math.min(CELL_WIDTH - 34, bounds.rightX - 6),
            Math.max(4, bounds.topY - 26 - (col - 3) * 3),
            Z_BIG,
            { O: INK, Z: SKY_LIGHT },
          );
        }
        if (isSleepy && col >= 2 && col <= 4) {
          const big = col === 3;
          drawPattern(
            atlas,
            spec.row,
            col,
            Math.min(154, bounds.centerX + 30),
            Math.max(10, bounds.topY + Math.floor(bounds.height * 0.45)),
            big ? SLEEP_BUBBLE_LG : SLEEP_BUBBLE_SM,
            { O: INK, B: SKY, W: WHITE },
          );
        }
      });
      break;
    }

    case 'running': {
      // Actively coding/working hunched over a pixel Codex laptop with alternating typing arms & sparks!
      const frames = sampleFrom(frontLeftFrames, spec.frames);
      const typingL = [-6, 4, -6, 4, -6, 4];
      const typingR = [4, -6, 4, -6, 4, -6];

      frames.forEach((frame, col) => {
        const shadowRx = Math.min(58, Math.max(28, Math.round(frame.width * scale * 0.35)));
        drawGroundShadow(atlas, spec.row, col, TARGET_X, BASE_GROUND_Y, shadowRx, 5);

        const bounds = blitArticulatedFrame({
          atlas,
          frame,
          row: spec.row,
          col,
          scale,
          dy: -2,
          scaleX: 1.02,
          scaleY: 0.93,
          headDx: col % 2 === 0 ? -2 : 2,
          headDy: 5,
          leftArmDx: 4,
          leftArmDy: typingL[col],
          rightArmDx: -4,
          rightArmDy: typingR[col],
        });

        // Keep low-set eyes and beaks visible behind the screen.
        const compact = portrait?.[1].some(([, y, , ry]) => y + ry >= 116);
        drawCodexLaptop(atlas, spec.row, col, TARGET_X, BASE_GROUND_Y, col, accent, compact ? 4 : 5);

        if (col % 2 === 0) {
          drawPattern(
            atlas,
            spec.row,
            col,
            col === 2 ? Math.max(6, bounds.leftX - 6) : Math.min(CELL_WIDTH - 24, bounds.rightX - 10),
            Math.max(6, bounds.topY - 2),
            SPARK_SMALL,
            { O: INK, Y: accent, W: WHITE },
          );
        }
      });
      break;
    }

    case 'review': {
      // Leaning curiously left then right, holding a BIG golden magnifying glass right in front of the face!
      const frames = sampleFrom(frontLeftFrames, spec.frames);
      const lookSeq: Array<'left' | 'right'> = ['left', 'left', 'left', 'right', 'right', 'right'];
      const lensOffsetX = [-26, -24, -14, 14, 26, 20];
      const headLeanX = [-6, -5, -3, 3, 6, 4];

      frames.forEach((frame, col) => {
        const look = lookSeq[col];
        const shadowRx = Math.min(58, Math.max(28, Math.round(frame.width * scale * 0.34)));
        drawGroundShadow(atlas, spec.row, col, TARGET_X, BASE_GROUND_Y, shadowRx, 5);

        const bounds = blitArticulatedFrame({
          atlas,
          frame,
          row: spec.row,
          col,
          scale,
          shearTopPx: headLeanX[col],
          headDx: headLeanX[col],
          headDy: 2,
          leftArmDy: look === 'left' ? -14 : 2,
          rightArmDy: look === 'right' ? -14 : 2,
        });

        // Centre the lens over each eye, or scan one eye in profile.
        const eyes = portrait?.[1];
        const eye = eyes?.[look === 'left' ? 0 : eyes.length-1];
        const lensCx = eye
          ? eye[0] + headLeanX[col] + [-3, 1, 5, -4, 2, 5][col]
          : TARGET_X + lensOffsetX[col];
        const lensCy = eye
          ? eye[1] + [3, 0, -3, 0, 4, 6][col]
          : bounds.topY + Math.floor(bounds.height * 0.36);
        drawMagnifierWithEye(atlas, spec.row, col, lensCx, lensCy, look);

        if (col === 0 || col === 3 || col === 4) {
          drawPattern(
            atlas,
            spec.row,
            col,
            look === 'left'
              ? Math.min(CELL_WIDTH - 34, bounds.rightX - 8)
              : Math.max(6, bounds.leftX - 8),
            Math.max(4, bounds.topY - 8),
            QUESTION_PROP,
            { O: INK, Q: GOLD },
          );
        }
      });
      break;
    }
  }
}

/**
 * Renders v2 rows 9–10 (16 clockwise pointer look poses starting at 0° = Up / 12 o'clock).
 */
export function renderSynthesizedLookRows(
  atlas: Uint8Array,
  frontLeftFrames: TrimmedFrame[],
  frontRightFrames: TrimmedFrame[],
  backFrames: TrimmedFrame[],
  backFlippedFrames: TrimmedFrame[],
  scale: number,
): void {
  const hasDistinctBack = backFrames !== frontLeftFrames;

  for (let i = 0; i < 16; i++) {
    const row = i < 8 ? 9 : 10;
    const col = i % 8;
    const angleDeg = i * 22.5;
    const rad = (angleDeg * Math.PI) / 180;
    const sinA = Math.sin(rad); // +1 East, -1 West
    const cosA = Math.cos(rad); // +1 North, -1 South

    let pool: TrimmedFrame[];
    if (hasDistinctBack && (angleDeg <= 67.5 || angleDeg >= 292.5)) {
      pool = sinA >= 0 ? backFlippedFrames : backFrames;
    } else if (sinA > 0.15) {
      pool = frontRightFrames;
    } else {
      pool = frontLeftFrames;
    }

    const frame = pool[i % pool.length];
    const shadowRx = Math.min(56, Math.max(26, Math.round(frame.width * scale * 0.33)));
    drawGroundShadow(atlas, row, col, TARGET_X, BASE_GROUND_Y, shadowRx, 5);

    blitArticulatedFrame({
      atlas,
      frame,
      row,
      col,
      scale,
      dx: Math.round(sinA * 5),
      scaleY: 1 + cosA * 0.03,
      scaleX: 1 - cosA * 0.02,
      shearTopPx: Math.round(sinA * 8),
      headDx: Math.round(sinA * 5),
      headDy: Math.round(-cosA * 4),
    });
  }
}
