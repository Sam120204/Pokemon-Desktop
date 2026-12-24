import {
  ATLAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  type CodexPetStateName,
  type RosterEntry,
} from '@pokemon-desktop/core';

export interface TrimmedFrame {
  width: number;
  height: number;
  /** Tightly packed RGBA of opaque bbox */
  data: Uint8Array;
}

export interface SpriteTransformOpts {
  /** Destination horizontal offset in atlas pixels */
  dx?: number;
  /** Destination vertical offset in atlas pixels (negative = upward) */
  dy?: number;
  /** Horizontal scale multiplier relative to base integer scale */
  scaleX?: number;
  /** Vertical scale multiplier relative to base integer scale */
  scaleY?: number;
  /** Bottom-anchored horizontal shear in px at top of sprite (positive leans right) */
  shearTopPx?: number;
  /** Optional dim/desaturate tint (0..1) */
  dimFactor?: number;
  /** Draw a soft dark pixel shadow ellipse under the feet */
  shadowRadiusX?: number;
}

type Rgb = [number, number, number];

const TARGET_X = Math.floor(CELL_WIDTH / 2); // 96
const BASE_GROUND_Y = 200;
const INK: Rgb = [32, 22, 42];
const WHITE: Rgb = [252, 250, 245];

const FLOATING_IDS = new Set([
  'mew',
  'gengar',
  'charizard',
  'charizard-mega-x',
  'charizard-mega-y',
  'rowlet',
]);

const SLEEPY_BUBBLE_IDS = new Set(['snorlax', 'jigglypuff', 'rowlet', 'ditto', 'psyduck']);

function accentRgbForTypes(types: string[]): Rgb {
  const primary = (types[0] ?? 'normal').toLowerCase();
  switch (primary) {
    case 'fire':
      return [255, 132, 64];
    case 'electric':
      return [255, 218, 68];
    case 'water':
      return [88, 196, 255];
    case 'grass':
      return [92, 218, 134];
    case 'ghost':
      return [178, 128, 255];
    case 'psychic':
    case 'fairy':
      return [255, 148, 206];
    case 'fighting':
    case 'dragon':
      return [110, 198, 255];
    default:
      return [88, 214, 166]; // classic Codex mint-emerald
  }
}

/** Paint a single 4x4 logical pixel block (on 48x52 grid -> 192x208 cell) */
function putBlock(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  gx: number,
  gy: number,
  rgb: Rgb,
  alpha = 255,
  blockSize = 4,
): void {
  const originX = col * CELL_WIDTH;
  const originY = row * CELL_HEIGHT;
  const startX = Math.round(gx * blockSize);
  const startY = Math.round(gy * blockSize);

  for (let oy = 0; oy < blockSize; oy++) {
    const py = startY + oy;
    if (py < 0 || py >= CELL_HEIGHT) continue;
    for (let ox = 0; ox < blockSize; ox++) {
      const px = startX + ox;
      if (px < 0 || px >= CELL_WIDTH) continue;
      const idx = ((originY + py) * atlasWidth + (originX + px)) * 4;
      if (alpha >= 255 || atlas[idx + 3] === 0) {
        atlas[idx] = rgb[0];
        atlas[idx + 1] = rgb[1];
        atlas[idx + 2] = rgb[2];
        atlas[idx + 3] = alpha;
      } else {
        const a = alpha / 255;
        atlas[idx] = Math.round(rgb[0] * a + atlas[idx] * (1 - a));
        atlas[idx + 1] = Math.round(rgb[1] * a + atlas[idx + 1] * (1 - a));
        atlas[idx + 2] = Math.round(rgb[2] * a + atlas[idx + 2] * (1 - a));
        atlas[idx + 3] = Math.min(255, Math.round(alpha + atlas[idx + 3] * (1 - a)));
      }
    }
  }
}

/** Paint a small outlined ASCII pixel pattern on the 4px logical grid */
function drawPattern(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  pattern: string[],
  gx0: number,
  gy0: number,
  palette: Record<string, Rgb | [number, number, number, number]>,
  blockSize = 4,
): void {
  for (let y = 0; y < pattern.length; y++) {
    const line = pattern[y];
    for (let x = 0; x < line.length; x++) {
      const ch = line[x];
      if (ch === '.' || ch === ' ') continue;
      const colSpec = palette[ch];
      if (!colSpec) continue;
      const rgb: Rgb = [colSpec[0], colSpec[1], colSpec[2]];
      const alpha = colSpec.length === 4 ? colSpec[3] : 255;
      putBlock(atlas, atlasWidth, row, col, gx0 + x, gy0 + y, rgb, alpha, blockSize);
    }
  }
}

/** Draw a crisp grounded shadow ellipse on the 4px pixel grid */
function drawGroundShadow(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  radiusXpx: number,
  centerXpx = TARGET_X,
  groundYpx = BASE_GROUND_Y,
): void {
  if (radiusXpx <= 0) return;
  const originX = col * CELL_WIDTH;
  const originY = row * CELL_HEIGHT;
  const ry = Math.max(4, Math.round(radiusXpx * 0.22));

  for (let py = groundYpx - ry; py <= groundYpx + 2; py++) {
    if (py < 0 || py >= CELL_HEIGHT) continue;
    for (let px = centerXpx - radiusXpx; px <= centerXpx + radiusXpx; px++) {
      if (px < 0 || px >= CELL_WIDTH) continue;
      const nx = (px - centerXpx) / radiusXpx;
      const ny = (py - (groundYpx - 1)) / ry;
      if (nx * nx + ny * ny <= 1) {
        const idx = ((originY + py) * atlasWidth + (originX + px)) * 4;
        if (atlas[idx + 3] === 0) {
          atlas[idx] = 24;
          atlas[idx + 1] = 20;
          atlas[idx + 2] = 34;
          atlas[idx + 3] = 72;
        }
      }
    }
  }
}

/**
 * Nearest-neighbor sprite blitter supporting bottom-anchored squash/stretch,
 * horizontal lean shear (for natural waddles/glides), and optional dim tint.
 * Guarantees zero pixel clipping outside the 192x208 cell.
 */
export function blitTransformedSprite(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  frame: TrimmedFrame,
  baseScale: number,
  opts: SpriteTransformOpts = {},
): { topY: number; bottomY: number; leftX: number; rightX: number } {
  const dx = opts.dx ?? 0;
  const dy = opts.dy ?? 0;
  const scaleX = opts.scaleX ?? 1;
  const scaleY = opts.scaleY ?? 1;
  const shearTopPx = opts.shearTopPx ?? 0;
  const dimFactor = opts.dimFactor;

  const targetW = Math.max(4, Math.round(frame.width * baseScale * scaleX));
  const targetH = Math.max(4, Math.round(frame.height * baseScale * scaleY));

  // Clamp dimensions if stretch would exceed the 192x208 cell
  const fitRatio = Math.min(1, (CELL_WIDTH - 4) / targetW, (CELL_HEIGHT - 4) / targetH);
  const drawW = Math.max(4, Math.round(targetW * fitRatio));
  const drawH = Math.max(4, Math.round(targetH * fitRatio));

  let originX = Math.round(TARGET_X - drawW / 2) + dx;
  let originY = BASE_GROUND_Y - drawH + dy;

  // Account for shear extents so zero pixels clip off left/right edges
  const minShear = Math.min(0, shearTopPx);
  const maxShear = Math.max(0, shearTopPx);
  if (originX + minShear < 2) originX = 2 - minShear;
  if (originX + drawW + maxShear > CELL_WIDTH - 2) {
    originX = Math.max(2 - minShear, CELL_WIDTH - 2 - drawW - maxShear);
  }
  if (originY < 2) originY = 2;
  if (originY + drawH > CELL_HEIGHT - 2) originY = Math.max(2, CELL_HEIGHT - 2 - drawH);

  if (opts.shadowRadiusX && opts.shadowRadiusX > 0) {
    drawGroundShadow(atlas, atlasWidth, row, col, opts.shadowRadiusX, TARGET_X + Math.round(dx * 0.5));
  }

  const cellOriginX = col * CELL_WIDTH;
  const cellOriginY = row * CELL_HEIGHT;

  for (let py = 0; py < drawH; py++) {
    const sy = Math.min(frame.height - 1, Math.floor((py * frame.height) / drawH));
    // Bottom-anchored shear: 0 at feet (py = drawH - 1), full shearTopPx at head (py = 0)
    const tFromBottom = 1 - py / Math.max(1, drawH - 1);
    const rowShiftX = Math.round(shearTopPx * tFromBottom);
    const dstY = originY + py;
    if (dstY < 0 || dstY >= CELL_HEIGHT) continue;

    for (let px = 0; px < drawW; px++) {
      const sx = Math.min(frame.width - 1, Math.floor((px * frame.width) / drawW));
      const sIdx = (sy * frame.width + sx) * 4;
      const a = frame.data[sIdx + 3];
      if (a === 0) continue;

      const dstX = originX + px + rowShiftX;
      if (dstX < 0 || dstX >= CELL_WIDTH) continue;

      let r = frame.data[sIdx];
      let g = frame.data[sIdx + 1];
      let b = frame.data[sIdx + 2];

      if (dimFactor !== undefined) {
        const lum = 0.3 * r + 0.59 * g + 0.11 * b;
        r = Math.round((r * 0.62 + lum * 0.38) * dimFactor);
        g = Math.round((g * 0.62 + lum * 0.38) * dimFactor);
        b = Math.round((b * 0.72 + lum * 0.28) * Math.min(1, dimFactor + 0.06));
      }

      const dIdx = ((cellOriginY + dstY) * atlasWidth + (cellOriginX + dstX)) * 4;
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
  };
}

// --- Crisp 4px-grid Pixel-Art Props (matching bobbin/draw.py ink & palette craft) ---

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
  'OOO.QQO',
  '..OQQO.',
  '..OQQO.',
  '..OOOO.',
  '..OQQO.',
  '..OOOO.',
];

/**
 * Draws a crisp pixel-art mini Codex laptop in the bottom-front foreground
 * with animated typing green code lines on the screen.
 */
function drawMiniCodexLaptop(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  frameIdx: number,
  accent: Rgb,
): void {
  // 22x12 logical blocks on 4px grid (88x48 px), centered at bottom foreground
  const gx0 = 13;
  const gy0 = 39;

  const lid = [
    '.OOOOOOOOOOOOOOOOOOOO.',
    'OSSSSSSSSSSSSSSSSSSSSO',
    'OSDDDDDDDDDDDDDDDDDDSO',
    'OSD..................O',
    'OSD..................O',
    'OSD..................O',
    'OSD..................O',
    'OSDDDDDDDDDDDDDDDDDDSO',
    'OOOOOOOOOOOOOOOOOOOOOO',
    'OKKKKKKKKKKKKKKKKKKKKO',
    '.OOOOOOOOOOOOOOOOOOOO.',
  ];

  // Fill dark terminal screen first so code lines render cleanly inside
  for (let y = 3; y <= 6; y++) {
    for (let x = 3; x <= 20; x++) {
      putBlock(atlas, atlasWidth, row, col, gx0 + x, gy0 + y, [18, 28, 28], 255, 4);
    }
  }

  drawPattern(atlas, atlasWidth, row, col, lid, gx0, gy0, {
    O: INK,
    S: [152, 166, 184], // silver aluminum lid bezel
    D: [40, 50, 62], // inner bezel
    K: [98, 110, 126], // base deck
  });

  // Animated scrolling terminal code lines inside the screen
  const lineLengths = [
    [6, 10, 4, 8],
    [9, 6, 11, 5],
    [12, 8, 6, 10],
    [7, 13, 9, 4],
    [10, 5, 12, 8],
    [8, 11, 7, 12],
  ][frameIdx % 6];

  for (let ly = 0; ly < 4; ly++) {
    const len = lineLengths[ly];
    const lineColor: Rgb = ly === frameIdx % 4 ? accent : [82, 214, 152];
    for (let lx = 0; lx < len; lx++) {
      // Small gaps look like real code tokens
      if (lx === 4 || lx === 9) continue;
      putBlock(atlas, atlasWidth, row, col, gx0 + 4 + lx, gy0 + 3 + ly, lineColor, 255, 4);
    }
  }

  // Tiny blinking cursor pixel & keyboard typing glow
  const cursorX = gx0 + 4 + Math.min(13, lineLengths[frameIdx % 4] + 1);
  putBlock(atlas, atlasWidth, row, col, cursorX, gy0 + 3 + (frameIdx % 4), WHITE, 255, 4);
  putBlock(
    atlas,
    atlasWidth,
    row,
    col,
    gx0 + 9 + (frameIdx % 2) * 3,
    gy0 + 9,
    accent,
    255,
    4,
  );
}

/**
 * Draws a crisp golden pixel-art magnifying glass (echoing Bobbin's review prop)
 * sweeping smoothly across the front of the Pokémon.
 */
function drawMagnifyingGlass(
  atlas: Uint8Array,
  atlasWidth: number,
  row: number,
  col: number,
  gx0: number,
  gy0: number,
  handleRight: boolean,
): void {
  const glassRight = [
    '..OOOOO....',
    '.OGGGGGO...',
    'OGLLWLLGO..',
    'OGLWLLLGO..',
    'OGLLLLLGO..',
    'OGLLLLBGO..',
    '.OGGGGGO...',
    '..OOOOOH...',
    '......OHO..',
    '.......OHO.',
    '........OO.',
  ];

  const glassLeft = glassRight.map((line) => line.split('').reverse().join(''));
  const pattern = handleRight ? glassRight : glassLeft;

  drawPattern(atlas, atlasWidth, row, col, pattern, gx0, gy0, {
    O: INK,
    G: [255, 204, 78], // gold rim
    L: [196, 242, 248, 190], // translucent pale cyan lens
    B: [132, 216, 232, 200], // lower lens shade
    W: WHITE, // crisp glass highlight
    H: [176, 114, 58], // wood handle
  });
}

function sampleFrom<T>(arr: T[], count: number): T[] {
  if (arr.length === 0) throw new Error('Cannot sample from empty frame array');
  if (arr.length === 1) return Array(count).fill(arr[0]);
  return Array.from({ length: count }, (_, i) => {
    const idx = Math.floor((i * arr.length) / count) % arr.length;
    return arr[idx];
  });
}

export interface SynthesizeRowInput {
  atlas: Uint8Array;
  entry: RosterEntry;
  frontLeftFrames: TrimmedFrame[];
  frontRightFrames: TrimmedFrame[];
  scale: number;
}

/**
 * Synthesizes expressive, pixel-crisp animations for a specific Codex Pet state row (0..8).
 * Only called for states that do NOT have a hand-drawn catalog/sprites/<id>/<state>/*.png folder.
 */
export function renderSynthesizedStateRow(
  state: CodexPetStateName,
  input: SynthesizeRowInput,
): void {
  const { atlas, entry, frontLeftFrames, frontRightFrames, scale } = input;
  const accent = accentRgbForTypes(entry.types);
  const isFloater = FLOATING_IDS.has(entry.id);
  const isSleepy = SLEEPY_BUBBLE_IDS.has(entry.id);
  const isMultiFrame = frontLeftFrames.length > 1;
  const rest = frontLeftFrames[0];

  if (state === 'idle') {
    // Row 0 (6f): Planted & calm (zero vertical bobbing!).
    // Native animated sprites play their own loop; still sprites do a subtle bottom-anchored breath.
    const frames = sampleFrom(frontLeftFrames, 6);
    frames.forEach((f, col) => {
      const breath = !isMultiFrame && (col === 2 || col === 3);
      blitTransformedSprite(atlas, ATLAS_WIDTH, 0, col, f, scale, {
        scaleX: breath ? 1.025 : 1,
        scaleY: breath ? 0.985 : 1,
        shadowRadiusX: 46,
      });

      // Subtle species/type ambient detail (never distracting)
      if (isSleepy && col >= 2 && col <= 4) {
        drawPattern(
          atlas,
          ATLAS_WIDTH,
          0,
          col,
          col === 3 ? SLEEP_BUBBLE_LG : SLEEP_BUBBLE_SM,
          36,
          col === 3 ? 11 : 13,
          { O: INK, B: [158, 224, 255, 220], W: WHITE },
        );
      } else if (col === 3) {
        drawPattern(atlas, ATLAS_WIDTH, 0, col, SPARK_SMALL, 39, 6, {
          O: INK,
          Y: accent,
          W: WHITE,
        });
      }
    });
    return;
  }

  if (state === 'running-right' || state === 'running-left') {
    const row = state === 'running-right' ? 1 : 2;
    const right = state === 'running-right';
    const frames = sampleFrom(right ? frontRightFrames : frontLeftFrames, 8);
    const dirSign = right ? 1 : -1;

    // Lively 8-frame waddle/stride (or smooth forward glide for flying/ghost Pokémon)
    const leanPattern = isFloater
      ? [4, 5, 6, 5, 4, 5, 6, 5]
      : [-4, 0, 4, 6, 4, 0, -4, -6];
    const liftPattern = isFloater
      ? [-4, -7, -10, -7, -4, -6, -9, -6]
      : [0, -4, -8, -3, 0, -4, -8, -3];

    frames.forEach((f, col) => {
      const lift = liftPattern[col];
      blitTransformedSprite(atlas, ATLAS_WIDTH, row, col, f, scale, {
        dx: dirSign * (col % 2 === 0 ? 2 : -1),
        dy: lift,
        shearTopPx: dirSign * leanPattern[col],
        scaleY: lift <= -7 ? 1.02 : 0.99,
        shadowRadiusX: Math.max(28, 44 + lift),
      });

      // Trailing dust puff (for walkers) or crisp horizontal wind streaks (for floaters)
      const dustX = right ? 2 : 39;
      if (isFloater) {
        const streakX = right ? 2 : 37;
        const offset = (col % 2) * 2;
        for (let i = 0; i < 6; i++) {
          putBlock(atlas, ATLAS_WIDTH, row, col, streakX + i, 20 + offset, WHITE, 220, 4);
          putBlock(atlas, ATLAS_WIDTH, row, col, streakX + i + (right ? 1 : -1), 28 - offset, accent, 200, 4);
        }
      } else if (col === 1 || col === 5) {
        drawPattern(atlas, ATLAS_WIDTH, row, col, DUST_SMALL, dustX + (right ? 3 : 0), 45, {
          O: INK,
          W: [242, 236, 224],
        });
      } else if (col === 2 || col === 6) {
        drawPattern(atlas, ATLAS_WIDTH, row, col, DUST_BIG, dustX, 43, {
          O: INK,
          W: [244, 240, 232],
          D: [204, 198, 188],
        });
      }
    });
    return;
  }

  if (state === 'waving') {
    // Row 3 (4f): Joyful greeting / task-complete celebration
    const frames = sampleFrom(frontLeftFrames, 4);
    const waveSpecs: SpriteTransformOpts[] = [
      { scaleX: 1.04, scaleY: 0.95, dy: 0, shearTopPx: -2, shadowRadiusX: 48 },
      { scaleX: 0.98, scaleY: 1.03, dy: -8, shearTopPx: 5, shadowRadiusX: 40 },
      { scaleX: 0.97, scaleY: 1.04, dy: -12, shearTopPx: -5, shadowRadiusX: 36 },
      { scaleX: 1.02, scaleY: 0.98, dy: 0, shearTopPx: 2, shadowRadiusX: 46 },
    ];
    frames.forEach((f, col) => {
      blitTransformedSprite(atlas, ATLAS_WIDTH, 3, col, f, scale, waveSpecs[col]);
      if (col === 1) {
        drawPattern(atlas, ATLAS_WIDTH, 3, col, HEART_PROP, 38, 4, {
          O: INK,
          R: [255, 102, 146],
          W: WHITE,
        });
        drawPattern(atlas, ATLAS_WIDTH, 3, col, SPARK_SMALL, 4, 10, {
          O: INK,
          Y: [255, 224, 92],
          W: WHITE,
        });
      } else if (col === 2) {
        drawPattern(atlas, ATLAS_WIDTH, 3, col, SPARK_BIG, 38, 2, {
          O: INK,
          Y: [255, 224, 92],
          W: WHITE,
        });
        drawPattern(atlas, ATLAS_WIDTH, 3, col, NOTE_PROP, 3, 5, {
          O: INK,
          N: accent,
          W: WHITE,
        });
      } else if (col === 3) {
        drawPattern(atlas, ATLAS_WIDTH, 3, col, SPARK_SMALL, 39, 6, {
          O: INK,
          Y: [255, 224, 92],
          W: WHITE,
        });
      }
    });
    return;
  }

  if (state === 'jumping') {
    // Row 4 (5f): Full anticipation -> launch -> peak -> descend -> soft landing arc
    const frames = sampleFrom(frontLeftFrames, 5);
    const jumpSpecs: SpriteTransformOpts[] = [
      { scaleX: 1.07, scaleY: 0.87, dy: 0, shadowRadiusX: 52 },
      { scaleX: 0.95, scaleY: 1.06, dy: -14, shadowRadiusX: 38 },
      { scaleX: 0.98, scaleY: 1.02, dy: -26, shadowRadiusX: 26 },
      { scaleX: 0.96, scaleY: 1.04, dy: -12, shadowRadiusX: 38 },
      { scaleX: 1.06, scaleY: 0.91, dy: 0, shadowRadiusX: 50 },
    ];
    frames.forEach((f, col) => {
      blitTransformedSprite(atlas, ATLAS_WIDTH, 4, col, f, scale, jumpSpecs[col]);
      if (col === 2) {
        // Peak hangtime lift marks
        for (let i = 0; i < 4; i++) {
          putBlock(atlas, ATLAS_WIDTH, 4, col, 3, 28 + i * 2, WHITE, 210, 4);
          putBlock(atlas, ATLAS_WIDTH, 4, col, 44, 28 + i * 2, WHITE, 210, 4);
        }
      } else if (col === 4) {
        // Landing dust puffs on both sides
        drawPattern(atlas, ATLAS_WIDTH, 4, col, DUST_SMALL, 3, 46, { O: INK, W: [240, 236, 226] });
        drawPattern(atlas, ATLAS_WIDTH, 4, col, DUST_SMALL, 41, 46, { O: INK, W: [240, 236, 226] });
      }
    });
    return;
  }

  if (state === 'failed') {
    // Row 5 (8f): Shock recoil -> deflated dizzy slump with orbiting stars + storm cloud
    const frames = sampleFrom(frontLeftFrames, 8);
    frames.forEach((f, col) => {
      if (col === 0 || col === 1) {
        blitTransformedSprite(atlas, ATLAS_WIDTH, 5, col, f, scale, {
          dx: col === 0 ? -8 : 8,
          shearTopPx: col === 0 ? -6 : 6,
          scaleY: 0.96,
          shadowRadiusX: 46,
        });
        drawPattern(atlas, ATLAS_WIDTH, 5, col, BANG_MARK, col === 0 ? 40 : 4, 3, {
          O: INK,
          R: [255, 86, 86],
        });
      } else {
        const wobble = col % 2 === 0 ? -2 : 2;
        blitTransformedSprite(atlas, ATLAS_WIDTH, 5, col, f, scale, {
          dx: wobble,
          scaleX: 1.05,
          scaleY: 0.88,
          dimFactor: 0.72,
          shadowRadiusX: 50,
        });

        // Storm cloud + falling raindrops overhead
        drawPattern(atlas, ATLAS_WIDTH, 5, col, STORM_CLOUD, 33, 1, {
          O: INK,
          C: [122, 134, 152],
          D: [84, 96, 114],
        });
        const dropY = 6 + ((col - 2) % 3) * 3;
        drawPattern(atlas, ATLAS_WIDTH, 5, col, RAIN_DROP, 37, dropY, {
          O: INK,
          B: [96, 198, 255],
        });

        // Orbiting golden dizzy star sweeping left <-> right above head
        const starPositions = [8, 15, 23, 29, 23, 15];
        const sx = starPositions[(col - 2) % starPositions.length];
        const sy = col % 2 === 0 ? 2 : 4;
        drawPattern(atlas, ATLAS_WIDTH, 5, col, SPARK_SMALL, sx, sy, {
          O: INK,
          Y: [255, 224, 92],
          W: WHITE,
        });
      }
    });
    return;
  }

  if (state === 'waiting') {
    // Row 6 (6f): Cozy settled nap + rising pixel Zzz (+ expanding sleep bubble for sleepy species)
    for (let col = 0; col < 6; col++) {
      const slowBreath = col >= 2 && col <= 4;
      blitTransformedSprite(atlas, ATLAS_WIDTH, 6, col, rest, scale, {
        scaleX: slowBreath ? 1.05 : 1.03,
        scaleY: slowBreath ? 0.90 : 0.92,
        dimFactor: 0.94,
        shadowRadiusX: 50,
      });

      const rise = col;
      drawPattern(atlas, ATLAS_WIDTH, 6, col, Z_SMALL, 34, Math.max(2, 14 - rise), {
        O: INK,
        Z: [164, 226, 255],
      });
      if (col >= 2) {
        drawPattern(atlas, ATLAS_WIDTH, 6, col, Z_BIG, 39, Math.max(1, 8 - Math.floor(rise * 0.7)), {
          O: INK,
          Z: WHITE,
        });
      }
      if (isSleepy) {
        const bigBubble = col >= 2 && col <= 4;
        drawPattern(
          atlas,
          ATLAS_WIDTH,
          6,
          col,
          bigBubble ? SLEEP_BUBBLE_LG : SLEEP_BUBBLE_SM,
          bigBubble ? 24 : 26,
          bigBubble ? 21 : 23,
          { O: INK, B: [162, 226, 255, 225], W: WHITE },
        );
      }
    }
    return;
  }

  if (state === 'running') {
    // Row 7 (6f): Focused active work behind an animated mini pixel Codex laptop!
    const frames = sampleFrom(frontLeftFrames, 6);
    frames.forEach((f, col) => {
      const lean = col % 2 === 0 ? -2 : 2;
      blitTransformedSprite(atlas, ATLAS_WIDTH, 7, col, f, scale, {
        dy: -4,
        shearTopPx: lean,
        scaleX: 0.98,
        scaleY: 0.97,
        shadowRadiusX: 48,
      });
      drawMiniCodexLaptop(atlas, ATLAS_WIDTH, 7, col, col, accent);

      // Typing energy sparks popping up above the laptop
      if (col % 2 === 0) {
        drawPattern(atlas, ATLAS_WIDTH, 7, col, SPARK_SMALL, 39, 7, {
          O: INK,
          Y: accent,
          W: WHITE,
        });
      } else {
        drawPattern(atlas, ATLAS_WIDTH, 7, col, SPARK_SMALL, 4, 9, {
          O: INK,
          Y: [255, 224, 92],
          W: WHITE,
        });
      }
    });
    return;
  }

  if (state === 'review') {
    // Row 8 (6f): Inspecting with a sweeping golden pixel magnifying glass (left -> right)
    const sweepSpecs: Array<{
      right: boolean;
      shear: number;
      gx: number;
      gy: number;
    }> = [
      { right: false, shear: -4, gx: 6, gy: 17 },
      { right: false, shear: -4, gx: 9, gy: 15 },
      { right: false, shear: -2, gx: 14, gy: 16 },
      { right: true, shear: 2, gx: 25, gy: 16 },
      { right: true, shear: 4, gx: 30, gy: 15 },
      { right: true, shear: 4, gx: 28, gy: 17 },
    ];
    sweepSpecs.forEach((sp, col) => {
      const f = (sp.right ? frontRightFrames : frontLeftFrames)[0];
      blitTransformedSprite(atlas, ATLAS_WIDTH, 8, col, f, scale, {
        shearTopPx: sp.shear,
        shadowRadiusX: 46,
      });
      drawMagnifyingGlass(atlas, ATLAS_WIDTH, 8, col, sp.gx, sp.gy, sp.right);
      if (col === 1 || col === 4) {
        drawPattern(atlas, ATLAS_WIDTH, 8, col, QUESTION_PROP, sp.right ? 4 : 38, 3, {
          O: INK,
          Q: [255, 224, 92],
        });
      }
    });
  }
}

/**
 * Renders Codex v2's 16 clockwise pointer look poses (rows 9–10, 0° = Up/12 o'clock)
 * with grounded shadows and subtle pixel-snapped directional lean so every pointer angle responds.
 */
export function renderSynthesizedLookRows(
  atlas: Uint8Array,
  frontLeftFrames: TrimmedFrame[],
  frontRightFrames: TrimmedFrame[],
  backFrames: TrimmedFrame[],
  backFlippedFrames: TrimmedFrame[],
  scale: number,
): void {
  const fL = frontLeftFrames[0];
  const fR = frontRightFrames[0];
  const bL = backFrames[0];
  const bR = backFlippedFrames[0];

  const specs: Array<{ frame: TrimmedFrame; opts: SpriteTransformOpts }> = [
    // Row 9: 0° N, 22.5° NNE, 45° NE, 67.5° ENE, 90° E, 112.5° ESE, 135° SE, 157.5° SSE
    { frame: bL, opts: { scaleY: 1.03, dy: -2, shearTopPx: 0, shadowRadiusX: 44 } },
    { frame: bR, opts: { scaleY: 1.02, dy: -2, shearTopPx: 3, shadowRadiusX: 44 } },
    { frame: bR, opts: { scaleY: 1.01, dy: -1, shearTopPx: 5, shadowRadiusX: 44 } },
    { frame: fR, opts: { dx: 3, shearTopPx: 5, shadowRadiusX: 46 } },
    { frame: fR, opts: { dx: 4, shearTopPx: 4, shadowRadiusX: 46 } },
    { frame: fR, opts: { dx: 3, shearTopPx: 3, scaleY: 0.99, shadowRadiusX: 46 } },
    { frame: fR, opts: { dx: 2, shearTopPx: 2, scaleY: 0.97, shadowRadiusX: 46 } },
    { frame: fR, opts: { dx: 1, shearTopPx: 1, scaleY: 0.96, shadowRadiusX: 46 } },
    // Row 10: 180° S, 202.5° SSW, 225° SW, 247.5° WSW, 270° W, 292.5° WNW, 315° NW, 337.5° NNW
    { frame: fL, opts: { dx: 0, shearTopPx: 0, scaleY: 0.96, shadowRadiusX: 46 } },
    { frame: fL, opts: { dx: -1, shearTopPx: -1, scaleY: 0.96, shadowRadiusX: 46 } },
    { frame: fL, opts: { dx: -2, shearTopPx: -2, scaleY: 0.97, shadowRadiusX: 46 } },
    { frame: fL, opts: { dx: -3, shearTopPx: -3, scaleY: 0.99, shadowRadiusX: 46 } },
    { frame: fL, opts: { dx: -4, shearTopPx: -4, shadowRadiusX: 46 } },
    { frame: fL, opts: { dx: -3, shearTopPx: -5, shadowRadiusX: 46 } },
    { frame: bL, opts: { scaleY: 1.01, dy: -1, shearTopPx: -5, shadowRadiusX: 44 } },
    { frame: bL, opts: { scaleY: 1.02, dy: -2, shearTopPx: -3, shadowRadiusX: 44 } },
  ];

  specs.forEach((sp, idx) => {
    const row = idx < 8 ? 9 : 10;
    const col = idx % 8;
    blitTransformedSprite(atlas, ATLAS_WIDTH, row, col, sp.frame, scale, sp.opts);
  });
}
