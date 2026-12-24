import type { TrimmedFrame } from './stateAnimator.js';

// Landmarks in the upright 192 × 208 cell, centre x=96, ground y=200.
// The board mixes profiles, three-quarter views and front views. Each eye
// mask has its own centre and radii, including the smaller far-side eye.
type Eye = [x: number, y: number, rx: number, ry: number];
type Paw = [baseX: number, baseY: number, tipX: number, tipY: number, radius: number, color: number];
type Mouth = [x: number, y: number, rx: number, ry: number];
type Portrait = [skin: number, eyes: Eye[], paw: Paw, mouth?: Mouth];

// prettier-ignore
export const portraits: Record<string, Portrait> = {
  snorlax: [0xffedc5, [[73, 66, 14, 6],[119, 66, 14, 6]], [142, 115, 159, 84, 17, 0x067a9b]],
  pikachu: [0xffda17, [[58, 86, 10, 10],[106, 86, 10, 10]], [31, 126, 22, 93, 10, 0xffda17], [81, 109, 13, 12]],
  bulbasaur: [0x4dc8ad, [[27, 113, 12, 19],[90, 112, 18, 19]], [88, 161, 126, 127, 12, 0x51c9af], [55, 145, 38, 8]],
  charmander: [0xff8125, [[34, 60, 6, 16],[85, 60, 11, 16]], [104, 126, 135, 93, 10, 0xff8023], [61, 94, 35, 14]],
  squirtle: [0x7cdafa, [[40, 70, 9, 15],[89, 72, 15, 10]], [111, 114, 135, 78, 13, 0x6bcff7], [65, 100, 31, 8]],
  eevee: [0xc7793f, [[57, 99, 9, 14],[98, 99, 10, 14]], [72, 157, 30, 123, 11, 0xbe713a]],
  jigglypuff: [0xffb8d4, [[56, 103, 22, 21],[131, 103, 22, 21]], [165, 141, 174, 104, 10, 0xffb6d3], [93, 128, 14, 13]],
  togepi: [0xffedb7, [[79, 68, 7, 11],[112, 68, 7, 11]], [155, 119, 170, 84, 11, 0xffe7a2], [96, 83, 11, 10]],
  meowth: [0xffe6aa, [[59, 88, 18, 16],[117, 88, 18, 16]], [139, 128, 154, 90, 10, 0xffe6aa]],
  mew: [0xffbfd4, [[41, 68, 10, 14],[89, 68, 11, 14]], [108, 112, 129, 80, 8, 0xffb7ce]],
  vulpix: [0xc56b38, [[31, 99, 7, 11],[74, 101, 12, 11]], [65, 153, 32, 126, 10, 0xbc562e]],
  gengar: [0x78459c, [[68, 96, 19, 18],[123, 96, 19, 18]], [166, 127, 172, 87, 12, 0x854daf]],
  lucario: [0x35405a, [[74, 86, 11, 12],[112, 86, 11, 12]], [49, 147, 26, 111, 12, 0x276e9b]],
  charizard: [0xf88224, [[87, 94, 6, 7]], [129, 150, 151, 119, 9, 0xff8c24], [79, 115, 22, 6]],
  lapras: [0x15ade1, [[67, 70, 13, 11]], [117, 168, 148, 146, 11, 0x23b8df]],
  pichu: [0xffe729, [[67, 103, 12, 12],[126, 103, 12, 12]], [137, 151, 157, 116, 9, 0xffde1f]],
  rowlet: [0xfffdf4, [[60, 81, 14, 21],[133, 81, 14, 21]], [158, 133, 172, 93, 13, 0xd68849]],
  piplup: [0xfafcff, [[59, 84, 11, 15],[130, 84, 12, 15]], [149, 125, 166, 86, 11, 0x67c9f6]],
  sprigatito: [0x8bd777, [[67, 100, 14, 18],[122, 100, 15, 18]], [81, 154, 48, 130, 10, 0x8bd66b]],
  fuecoco: [0xffefd2, [[80, 84, 7, 10],[111, 84, 7, 10]], [126, 148, 155, 119, 11, 0xf33315], [96, 131, 40, 15]],
  quaxly: [0xfffdf6, [[85, 94, 9, 12],[114, 94, 9, 12]], [141, 152, 154, 119, 9, 0xfafaff]],
  grookey: [0xfee788, [[69, 103, 11, 15],[124, 103, 11, 15]], [64, 161, 40, 130, 10, 0xa14f29]],
  scorbunny: [0xfffafd, [[73, 117, 9, 9],[120, 117, 9, 9]], [125, 162, 150, 130, 8, 0xfffaff]],
  sobble: [0x9cddfc, [[52, 121, 10, 14],[102, 121, 11, 14]], [66, 175, 39, 147, 8, 0x65c5f8]],
  chespin: [0xeaa46b, [[75, 106, 7, 11],[117, 106, 7, 11]], [131, 161, 151, 127, 9, 0x935124]],
  fennekin: [0xfff2d5, [[72, 124, 13, 15],[117, 124, 13, 15]], [83, 170, 48, 147, 9, 0xffdd65]],
  froakie: [0xffec93, [[63, 57, 9, 16],[129, 57, 9, 16]], [125, 166, 157, 130, 10, 0x54d8ed]],
  litten: [0x252f45, [[65, 113, 17, 15],[111, 113, 17, 15]], [74, 164, 46, 136, 10, 0x30374b]],
  popplio: [0x1854b6, [[64, 70, 9, 16],[129, 70, 9, 16]], [158, 82, 174, 52, 10, 0x1e59bf]],
  mudkip: [0x3bb8ec, [[69, 115, 7, 10],[111, 115, 7, 10]], [81, 167, 48, 143, 10, 0x36b5ec]],
};

const ink = 0x221832;
type Paint = (x: number, y: number, color: number) => void;

// Edits are applied to a copy before articulation so the eyelids, mouth
// and tears travel with the head, even when it nods or recoils.
export function expression(
  frame: TrimmedFrame,
  portrait: Portrait,
  mood: 'sleep' | 'wink' | 'dizzy' | 'delighted',
  tick = 0,
): TrimmedFrame {
  const [skin, eyes, , mouth] = portrait;
  const { width, height } = frame;
  const data = new Uint8Array(frame.data);
  const paint: Paint = (x, y, color) => {
    x -= 96 - Math.floor(width / 2);
    y -= 200 - height;
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const i = (y * width + x) * 4;
    if (!data[i + 3]) return;
    data[i] = color >> 16;
    data[i + 1] = color >> 8;
    data[i + 2] = color;
  };
  function block(x: number, y: number, color: number) {
    for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) paint(x + i, y + j, color);
  }
  function cover([x, y, rx, ry]: Eye) {
    for (let i = -rx; i <= rx; i++)
      for (let j = -ry; j <= ry; j++) {
        if ((i / rx) ** 2 + (j / ry) ** 2 <= 1.14) paint(x + i, y + j, skin);
      }
  }
  const dizzy = mood === 'dizzy';
  if (mouth && (mood === 'sleep' || dizzy)) {
    cover(mouth);
    const [x, y] = mouth;
    for (let i = -2; i <= 2; i++)
      block(x + i * 4, y + (Math.abs(i) === 2 ? (dizzy ? 3 : -3) : 0), ink);
  }
  for (const eye of mood === 'wink' ? eyes.slice(-1) : eyes) {
    cover(eye);
    const [x, y, rx] = eye;
    const size = rx >= 14 ? 3 : rx < 8 ? 1 : 2;
    if (dizzy) {
      for (let k = -2; k <= 2; k++) {
        block(x + k * 3, y + k * 3, ink);
        block(x + k * 3, y - k * 3, ink);
      }
      const length = 3 + (tick % 3);
      for (let dy = 0; dy < length; dy++) {
        block(x, y + 11 + dy * 4, 0x27aeed);
        block(x + 3, y + 11 + dy * 4, dy === 1 ? 0xd1f9ff : 0x7ae1ff);
      }
    } else {
      const bend = mood === 'sleep' ? -1 : 1;
      for (let k = -size; k <= size; k++) {
        block(x + k * 4, y + (Math.abs(k) === size ? bend * 3 : 0), ink);
      }
    }
  }
  return { width, height, data };
}

// A planted shoulder, an elbow and a paw following an outward arc.
// Draw the connected silhouette first, then its shaded interior.
export function wave(paint: Paint, portrait: Portrait, tick: number, id: string) {
  const [x, y, tx, ty, r, color] = portrait[2];
  const side = tx > x ? 1 : -1;
  const endX = Math.max(r + 6, Math.min(186 - r, tx + side * [0, -6, 9, -8][tick]));
  const endY = ty + [13, -9, 5, -6][tick];
  const elbowX = Math.round((x + endX) / 2) + side * 5;
  const elbowY = Math.round((y + endY) / 2) + 5;
  const dark = (color >> 2) & 0x3f3f3f;
  function stroke(ax: number, ay: number, bx: number, by: number, border: number) {
    const radius = r + border - 2;
    for (let k = 0; k <= 12; k++) {
      const cx = Math.round((ax + ((bx - ax) * k) / 12) / 2) * 2;
      const cy = Math.round((ay + ((by - ay) * k) / 12) / 2) * 2;
      for (let i = -radius; i <= radius; i += 2)
        for (let j = -radius; j <= radius; j += 2) {
          if (i * i + j * j > radius * radius) continue;
          const fill = border ? ink : i * side + j > r * 0.68 ? color - dark : color;
          for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) paint(cx + i + a, cy + j + b, fill);
        }
    }
  }
  for (const border of [4, 0]) {
    stroke(x, y, elbowX, elbowY, border);
    stroke(elbowX, elbowY, endX, endY, border);
  }

  // A flipper, a padded paw and a three-clawed hand have different tips.
  const claws = ['snorlax', 'charizard', 'charmander', 'gengar', 'bulbasaur', 'meowth'].includes(id);
  const pads = ['eevee', 'vulpix', 'sprigatito', 'litten', 'fennekin', 'mew', 'lucario'].includes(id);
  const highlight = color + (((0xffffff - color) >> 2) & 0x3f3f3f);
  function dot(dx: number, dy: number, size: number, fill: number) {
    for (let i = -size; i <= size; i++)
      for (let j = -size; j <= size; j++) {
        if (i * i + j * j <= size * size + 1) paint(endX + i + dx, endY + j + dy, fill);
      }
  }
  dot(0, 0, r + 3, ink);
  dot(0, 0, r, color);
  dot(-3, -3, r - 4, highlight);
  if (pads) dot(0, 3, 4, 0xd37879);
  if (claws || pads) {
    for (const finger of [-1, 0, 1]) {
      const dx = finger * Math.round(r * 0.58);
      const dy = (claws ? -r : -4) + Math.abs(finger) * 2;
      if (claws) dot(dx, dy, 4, ink);
      dot(dx, dy, 2, claws ? 0xfff6e1 : 0xd37879);
    }
  }
}
