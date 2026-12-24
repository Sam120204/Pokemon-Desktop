"""Draws chibi sticker-style Pokémon with full 9-state animations on a 48x52 grid (4x -> 192x208).

Species generated:
  - ditto
  - psyduck
  - greninja
  - charizard-mega-x
  - charizard-mega-y

Usage:
  python3 catalog/sprites/draw_chibi_classics.py
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

OUT = Path(__file__).parent
W, H, SCALE = 48, 52, 4
INK = '#1a0e29'
WHITE = '#fffdf7'
TEAR = '#52c8ff'
TEAR_HI = '#bff0ff'
GOLD = '#ffd35c'
GOLD_D = '#c98b24'
LENS = '#d8f4f8'
SCREEN_BG = '#1a2736'
CODE_GREEN = '#58e0a5'
LAPTOP = '#8ea1b8'
LAPTOP_D = '#4e5f75'
LAPTOP_L = '#d4e2f0'


class Canvas:
    def __init__(self):
        self.img = Image.new('RGBA', (W, H))

    def part(self, paint, outline=True, ink=INK):
        """Paint a body part onto a layer, stroke a 1px dark outline, and composite."""
        layer = Image.new('RGBA', (W, H))
        paint(ImageDraw.Draw(layer))
        if outline:
            a = layer.getchannel('A')
            grown = a
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                shifted = Image.new('L', (W, H))
                shifted.paste(a, (dx, dy))
                grown = ImageChops.lighter(grown, shifted)
            stroke = Image.new('RGBA', (W, H), ink)
            stroke.putalpha(grown)
            self.img.alpha_composite(stroke)
        self.img.alpha_composite(layer)

    def draw(self):
        return ImageDraw.Draw(self.img)


def draw_zed(c: Canvas, x: int, y: int, big: bool = False):
    s = 4 if big else 3

    def paint(d: ImageDraw.ImageDraw):
        d.rectangle((x - 1, y - 1, x + s + 1, y + s + 1), fill=INK)
        d.line((x, y, x + s, y), fill=WHITE)
        d.line((x + s, y, x, y + s), fill=WHITE)
        d.line((x, y + s, x + s, y + s), fill=WHITE)

    c.part(paint, outline=False)


def draw_laptop(c: Canvas, x: int, y: int, tick: int, accent: str = CODE_GREEN):
    def paint(d: ImageDraw.ImageDraw):
        # Lid / screen back
        d.rounded_rectangle((x, y, x + 18, y + 10), 1, fill=LAPTOP)
        d.rectangle((x + 1, y + 1, x + 17, y + 9), fill=SCREEN_BG)
        # Scrolling code lines
        l1 = 5 + (tick % 4) * 2
        l2 = 4 + ((tick + 2) % 4) * 2
        l3 = 3 + ((tick + 1) % 3) * 3
        d.line((x + 3, y + 3, x + 3 + l1, y + 3), fill=accent)
        d.line((x + 3, y + 5, x + 3 + l2, y + 5), fill=WHITE)
        d.line((x + 3, y + 7, x + 3 + l3, y + 7), fill=GOLD)
        # Base / keyboard
        d.polygon([(x - 2, y + 10), (x + 20, y + 10), (x + 22, y + 13), (x - 4, y + 13)], fill=LAPTOP_L)
        d.line((x - 3, y + 13, x + 21, y + 13), fill=LAPTOP_D)
        # Keys
        for kx in range(x, x + 19, 3):
            d.point((kx, y + 11), fill=LAPTOP_D)

    c.part(paint)


def draw_magnifier(c: Canvas, cx: int, cy: int, look: str = 'left'):
    def paint(d: ImageDraw.ImageDraw):
        # Handle
        hx = cx + 5 if look == 'left' else cx - 5
        d.line((cx + (3 if look == 'left' else -3), cy + 4, hx + (2 if look == 'left' else -2), cy + 10),
               fill=GOLD_D, width=2)
        # Gold rim + cyan glass
        d.ellipse((cx - 6, cy - 6, cx + 6, cy + 6), fill=GOLD)
        d.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=LENS)
        # Glass shine
        d.point([(cx - 3, cy - 2), (cx - 2, cy - 3)], fill=WHITE)
        # Magnified peering eye inside lens
        px = cx - 1 if look == 'left' else cx + 1
        d.rectangle((px - 1, cy - 2, px + 1, cy + 2), fill=INK)
        d.point((px - 1 if look == 'left' else px + 1, cy - 1), fill=WHITE)

    c.part(paint)


def draw_tears(d: ImageDraw.ImageDraw, lx: int, rx: int, ey: int, frame: int):
    drop = frame % 2
    for ex in (lx, rx):
        d.line((ex, ey + 2, ex, ey + 5 + drop), fill=TEAR)
        d.point((ex, ey + 3), fill=TEAR_HI)
        if frame >= 4:
            d.point((ex + (1 if ex == rx else -1), ey + 6 + drop), fill=TEAR)


def draw_dust(c: Canvas, x: int, y: int, big: bool = False):
    def paint(d: ImageDraw.ImageDraw):
        if big:
            d.ellipse((x - 3, y - 2, x + 3, y + 2), fill='#eef2f7')
        else:
            d.ellipse((x - 2, y - 1, x + 2, y + 1), fill='#eef2f7')

    c.part(paint)


def draw_shadow(d: ImageDraw.ImageDraw, cx: int = 24, rx: int = 12, y: int = 49):
    d.ellipse((cx - rx, y - 1, cx + rx, y + 1), fill=(20, 12, 34, 95))


def draw_standard_eyes(d: ImageDraw.ImageDraw, lx: int, rx: int, ey: int, style: str,
                       iris: str = INK, size: str = 'md'):
    for ex in (lx, rx):
        if style in ('open', 'left', 'right', 'up', 'focused'):
            if size == 'sm':
                d.rectangle((ex - 1, ey, ex + 1, ey + 2), fill=iris)
                gx = -1 if style == 'left' else (1 if style == 'right' else 0)
                d.point((ex + gx, ey), fill=WHITE)
            else:
                d.rectangle((ex - 1, ey, ex + 1, ey + 3), fill=INK)
                if iris != INK:
                    d.rectangle((ex - 1, ey + 1, ex + 1, ey + 3), fill=iris)
                    d.point((ex, ey + 1), fill=INK)
                gx = -1 if style == 'left' else (1 if style == 'right' else -1)
                gy = 0 if style != 'focused' else 1
                d.point((ex + gx, ey + gy), fill=WHITE)
            if style == 'focused':
                d.line((ex - 2, ey, ex + 2, ey), fill=INK)
        elif style == 'closed':
            d.line((ex - 2, ey + 2, ex + 2, ey + 2), fill=INK)
        elif style == 'happy':
            d.point([(ex - 2, ey + 2), (ex - 1, ey + 1), (ex, ey), (ex + 1, ey + 1), (ex + 2, ey + 2)], fill=INK)
        elif style == 'cross':
            d.line((ex - 1, ey, ex + 1, ey + 2), fill=INK)
            d.line((ex - 1, ey + 2, ex + 1, ey), fill=INK)
        elif style == 'teary':
            d.line((ex - 2, ey + 1, ex + 2, ey + 1), fill=INK)
            d.rectangle((ex - 1, ey + 1, ex + 1, ey + 2), fill=INK)
            d.point((ex - 1, ey + 1), fill=WHITE)


# =============================================================================
# 1. DITTO — squishy chibi pink-lavender blob that truly morphs per state
# =============================================================================
def draw_ditto_frame(dx=0, dy=0, sx=0, sy=0, face_x=0, eyes='open', mouth='smile',
                     wave_arm=None, stride=0, melt=False, laptop=None, magnifier=None,
                     tears=None, zs=0, shadow_rx=14):
    BODY = '#d98be6'
    LIGHT = '#f2befa'
    SHADOW = '#a95cb8'
    CHEEK = '#f46ca6'

    c = Canvas()
    draw_shadow(c.draw(), 24 + dx, shadow_rx, 49)

    def blob(d: ImageDraw.ImageDraw):
        if melt:
            # Melted/puddled Ditto for waiting/failed
            d.rounded_rectangle((7 + dx, 33 + dy, 41 + dx, 48 + dy), 7, fill=BODY)
            d.ellipse((11 + dx, 27 + dy, 37 + dx, 44 + dy), fill=BODY)
            d.ellipse((6 + dx, 39 + dy, 16 + dx, 48 + dy), fill=BODY)
            d.ellipse((32 + dx, 39 + dy, 42 + dx, 48 + dy), fill=BODY)
            # Highlight & belly shadow
            d.ellipse((15 + dx, 30 + dy, 25 + dx, 35 + dy), fill=LIGHT)
            d.rounded_rectangle((9 + dx, 43 + dy, 39 + dx, 47 + dy), 2, fill=SHADOW)
            return

        top = 15 + dy + sy
        bot = 46 + dy
        left = 10 + dx - sx
        right = 38 + dx + sx
        # Main squishy body
        d.ellipse((left + 2, top + 4, right - 2, bot), fill=BODY)
        # Crown nubs (Ditto's iconic wavy top)
        d.ellipse((left + 4, top, left + 13, top + 10), fill=BODY)
        d.ellipse((left + 10, top - 1, right - 10, top + 9), fill=BODY)
        d.ellipse((right - 13, top + 1, right - 4, top + 11), fill=BODY)
        # Side nubs / arms
        if wave_arm is None:
            d.ellipse((left - 3, top + 12, left + 7, top + 22), fill=BODY)
            d.ellipse((right - 7, top + 12, right + 3, top + 22), fill=BODY)
        else:
            # Left arm relaxed, right arm raised high waving!
            d.ellipse((left - 3, top + 14, left + 7, top + 23), fill=BODY)
            wx, wy = wave_arm
            d.line((right - 5, top + 14, wx + dx, wy + dy), fill=BODY, width=5)
            d.ellipse((wx + dx - 3, wy + dy - 3, wx + dx + 3, wy + dy + 3), fill=BODY)
        # Striding bottom nubs (feet!)
        lf_x = left + 2 + stride
        rf_x = right - 11 - stride
        lf_y = bot - 5 - (2 if stride > 0 else 0)
        rf_y = bot - 5 - (2 if stride < 0 else 0)
        d.ellipse((lf_x, lf_y, lf_x + 9, lf_y + 7), fill=BODY)
        d.ellipse((rf_x, rf_y, rf_x + 9, rf_y + 7), fill=BODY)
        # Shading: soft shadow at bottom + glossy highlight at top-left
        d.arc((left + 3, bot - 10, right - 3, bot - 1), 10, 170, fill=SHADOW, width=3)
        d.ellipse((left + 6, top + 3, left + 12, top + 7), fill=LIGHT)
        d.point([(left + 8, top + 4), (left + 9, top + 4)], fill=WHITE)

    c.part(blob)

    d = c.draw()
    ey = (34 if melt else 26 + sy) + dy
    lx, rx = 18 + dx + face_x, 30 + dx + face_x
    # Rosy chibi cheeks
    d.rectangle((lx - 4, ey + 3, lx - 2, ey + 4), fill=CHEEK)
    d.rectangle((rx + 2, ey + 3, rx + 4, ey + 4), fill=CHEEK)
    # Eyes (classic Ditto cute dot/beady eyes with expressions!)
    for ex in (lx, rx):
        if eyes in ('open', 'left', 'right', 'up', 'focused'):
            d.rectangle((ex - 1, ey, ex + 1, ey + 2), fill=INK)
            gx = -1 if eyes == 'left' else (1 if eyes == 'right' else -1)
            d.point((ex + gx, ey), fill=WHITE)
        elif eyes == 'closed':
            d.line((ex - 2, ey + 1, ex + 2, ey + 1), fill=INK)
        elif eyes == 'happy':
            d.point([(ex - 2, ey + 2), (ex - 1, ey + 1), (ex, ey), (ex + 1, ey + 1), (ex + 2, ey + 2)], fill=INK)
        elif eyes == 'cross':
            d.line((ex - 1, ey, ex + 1, ey + 2), fill=INK)
            d.line((ex - 1, ey + 2, ex + 1, ey), fill=INK)
        elif eyes == 'teary':
            d.rectangle((ex - 1, ey, ex + 1, ey + 2), fill=INK)
            d.point((ex - 1, ey), fill=WHITE)
    if tears is not None:
        draw_tears(d, lx, rx, ey, tears)

    # Signature wide Ditto mouth
    mx, my = 24 + dx + face_x, ey + 5
    if mouth == 'smile':
        d.line((mx - 5, my, mx + 5, my), fill=INK)
        d.point([(mx - 6, my - 1), (mx + 6, my - 1)], fill=INK)
    elif mouth == 'open':
        d.rounded_rectangle((mx - 4, my - 1, mx + 4, my + 3), 2, fill='#8f2857')
        d.line((mx - 3, my + 2, mx + 3, my + 2), fill='#f279a5')
        d.line((mx - 4, my - 1, mx + 4, my - 1), fill=INK)
    elif mouth == 'flat':
        d.line((mx - 4, my, mx + 4, my), fill=INK)
    elif mouth == 'sad':
        d.line((mx - 4, my + 1, mx + 4, my + 1), fill=INK)
        d.point([(mx - 5, my + 2), (mx + 5, my + 2)], fill=INK)

    if laptop is not None:
        draw_laptop(c, 15, 36, laptop, accent='#ff8cf0')
    if magnifier is not None:
        draw_magnifier(c, *magnifier)
    if zs >= 1:
        draw_zed(c, 36, 22, big=False)
    if zs >= 2:
        draw_zed(c, 40, 12, big=True)
    return c.img


def build_ditto():
    idle = [
        draw_ditto_frame(sy=0),
        draw_ditto_frame(sy=1, sx=1),
        draw_ditto_frame(sy=1, sx=1),
        draw_ditto_frame(sy=0, eyes='closed'),
        draw_ditto_frame(sy=-1),
        draw_ditto_frame(sy=0),
    ]
    run_r = []
    for i, (st, sy, sx, dy) in enumerate([
        (-4, 1, 1, 0), (-2, -1, 0, -2), (2, -2, -1, -3), (4, 0, 1, -1),
        (4, 1, 1, 0), (2, -1, 0, -2), (-2, -2, -1, -3), (-4, 0, 1, -1),
    ]):
        img = draw_ditto_frame(dx=1, dy=dy, sx=sx, sy=sy, face_x=3, eyes='right',
                               mouth='open' if i % 4 == 2 else 'smile', stride=st)
        if i in (0, 4):
            c = Canvas()
            c.img = img
            draw_dust(c, 7, 46, big=(i == 4))
            img = c.img
        run_r.append(img)
    run_l = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in run_r]
    waving = [
        draw_ditto_frame(eyes='happy', mouth='open', wave_arm=(41, 16)),
        draw_ditto_frame(eyes='happy', mouth='open', wave_arm=(44, 20), sx=1),
        draw_ditto_frame(eyes='happy', mouth='open', wave_arm=(41, 15)),
        draw_ditto_frame(eyes='happy', mouth='open', wave_arm=(38, 13), sx=-1),
    ]
    jumping = [
        draw_ditto_frame(sy=4, sx=3, eyes='closed', mouth='flat', shadow_rx=16),
        draw_ditto_frame(dy=-5, sy=-2, sx=-2, eyes='open', mouth='open', wave_arm=(40, 17), shadow_rx=11),
        draw_ditto_frame(dy=-10, sy=-1, sx=0, eyes='happy', mouth='open', wave_arm=(42, 13), shadow_rx=8),
        draw_ditto_frame(dy=-4, sy=-1, sx=-1, eyes='open', mouth='open', wave_arm=(40, 18), shadow_rx=11),
        draw_ditto_frame(sy=3, sx=2, eyes='happy', mouth='smile', shadow_rx=15),
    ]
    failed = [
        draw_ditto_frame(dx=-2, sy=2, eyes='open', mouth='sad'),
        draw_ditto_frame(dx=2, sy=3, eyes='cross', mouth='sad'),
        draw_ditto_frame(melt=True, dy=-2, eyes='teary', mouth='sad', tears=0),
        draw_ditto_frame(melt=True, dy=0, eyes='teary', mouth='sad', tears=1),
        draw_ditto_frame(melt=True, dy=0, eyes='cross', mouth='sad', tears=4),
        draw_ditto_frame(melt=True, dy=1, eyes='teary', mouth='sad', tears=5),
        draw_ditto_frame(melt=True, dy=0, eyes='cross', mouth='sad', tears=4),
        draw_ditto_frame(melt=True, dy=1, eyes='teary', mouth='sad', tears=5),
    ]
    waiting = [
        draw_ditto_frame(melt=True, dy=0, eyes='closed', mouth='flat', zs=0),
        draw_ditto_frame(melt=True, dy=1, eyes='closed', mouth='flat', zs=1),
        draw_ditto_frame(melt=True, dy=1, eyes='closed', mouth='flat', zs=1),
        draw_ditto_frame(melt=True, dy=0, eyes='closed', mouth='flat', zs=2),
        draw_ditto_frame(melt=True, dy=0, eyes='closed', mouth='flat', zs=2),
        draw_ditto_frame(melt=True, dy=1, eyes='closed', mouth='flat', zs=1),
    ]
    running = [
        draw_ditto_frame(dy=-1, sy=1, face_x=-1 if i % 2 else 1, eyes='focused',
                         mouth='flat', laptop=i)
        for i in range(6)
    ]
    review = [
        draw_ditto_frame(face_x=-2 if x < 24 else 2, eyes='left' if x < 24 else 'right',
                         mouth='flat', magnifier=(x, 28, 'left' if x < 24 else 'right'))
        for x in (14, 14, 18, 30, 34, 30)
    ]
    return {
        'idle': idle, 'running-right': run_r, 'running-left': run_l,
        'waving': waving, 'jumping': jumping, 'failed': failed,
        'waiting': waiting, 'running': running, 'review': review,
    }


# =============================================================================
# 2. PSYDUCK — chunky golden chibi duck with comical wide eyes, beak & 3 hairs
# =============================================================================
def draw_psyduck_frame(dx=0, dy=0, squash=0, face_x=0, eyes='open', mouth='flat',
                       arms='head', feet=(0, 0), sit=False, laptop=None,
                       magnifier=None, tears=None, zs=0, shadow_rx=13, psychic=False):
    YEL = '#ffd447'
    YEL_L = '#fff099'
    YEL_D = '#db9c1d'
    BEAK = '#f7e5be'
    BEAK_D = '#cfb482'

    c = Canvas()
    draw_shadow(c.draw(), 24 + dx, shadow_rx, 49)

    top = 11 + dy + squash
    if sit:
        top += 4

    # Tail tuft in back
    c.part(lambda d: d.polygon([(34 + dx, 37 + dy), (41 + dx, 35 + dy), (37 + dx, 42 + dy)], fill=YEL_D))

    # Webbed feet
    lf_dx, rf_dx = feet
    if sit:
        c.part(lambda d: d.ellipse((11 + dx, 43 + dy, 20 + dx, 49 + dy), fill=BEAK))
        c.part(lambda d: d.ellipse((28 + dx, 43 + dy, 37 + dx, 49 + dy), fill=BEAK))
    else:
        lf_lift = 2 if lf_dx > 0 else 0
        rf_lift = 2 if rf_dx > 0 else 0
        c.part(lambda d: d.ellipse((14 + dx + lf_dx, 44 + dy - lf_lift, 23 + dx + lf_dx, 49 + dy - lf_lift), fill=BEAK))
        c.part(lambda d: d.ellipse((25 + dx + rf_dx, 44 + dy - rf_lift, 34 + dx + rf_dx, 49 + dy - rf_lift), fill=BEAK))

    # Plump round duck torso
    def body(d: ImageDraw.ImageDraw):
        by0 = top + 14
        by1 = 46 + dy
        d.ellipse((11 + dx, by0, 37 + dx, by1), fill=YEL)
        d.arc((13 + dx, by1 - 9, 35 + dx, by1 - 1), 15, 165, fill=YEL_D, width=3)
        d.ellipse((15 + dx, by0 + 2, 23 + dx, by0 + 8), fill=YEL_L)

    c.part(body)

    # Big cute chibi duck head + 3 iconic black hairs
    def head(d: ImageDraw.ImageDraw):
        d.ellipse((12 + dx, top, 36 + dx, top + 20), fill=YEL)
        d.ellipse((15 + dx, top + 2, 23 + dx, top + 7), fill=YEL_L)
        # 3 black top hairs
        hx = 24 + dx
        d.line((hx - 2, top, hx - 5, top - 5), fill=INK, width=2)
        d.line((hx, top, hx, top - 6), fill=INK, width=2)
        d.line((hx + 2, top, hx + 5, top - 5), fill=INK, width=2)

    c.part(head)

    # Arms / flippers
    if arms == 'head':
        # Iconic Psyduck holding its head!
        c.part(lambda d: d.ellipse((7 + dx, top + 8, 16 + dx, top + 17), fill=YEL))
        c.part(lambda d: d.ellipse((32 + dx, top + 8, 41 + dx, top + 17), fill=YEL))
    elif arms == 'wave_hi':
        c.part(lambda d: d.ellipse((8 + dx, top + 18, 15 + dx, top + 27), fill=YEL))
        c.part(lambda d: d.ellipse((34 + dx, top + 3, 43 + dx, top + 14), fill=YEL))
    elif arms == 'wave_mid':
        c.part(lambda d: d.ellipse((8 + dx, top + 18, 15 + dx, top + 27), fill=YEL))
        c.part(lambda d: d.ellipse((36 + dx, top + 6, 45 + dx, top + 16), fill=YEL))
    elif arms == 'up':
        c.part(lambda d: d.ellipse((6 + dx, top + 4, 15 + dx, top + 14), fill=YEL))
        c.part(lambda d: d.ellipse((33 + dx, top + 4, 42 + dx, top + 14), fill=YEL))
    elif arms == 'run':
        c.part(lambda d: d.ellipse((6 + dx, top + 17, 15 + dx, top + 25), fill=YEL))
        c.part(lambda d: d.ellipse((34 + dx, top + 15, 43 + dx, top + 23), fill=YEL))
    elif arms == 'down':
        c.part(lambda d: d.ellipse((8 + dx, top + 20, 15 + dx, top + 30), fill=YEL))
        c.part(lambda d: d.ellipse((33 + dx, top + 20, 40 + dx, top + 30), fill=YEL))
    elif arms == 'front':
        c.part(lambda d: d.ellipse((12 + dx, top + 21, 19 + dx, top + 28), fill=YEL))
        c.part(lambda d: d.ellipse((29 + dx, top + 21, 36 + dx, top + 28), fill=YEL))

    # Big wide cream bill
    bx = 24 + dx + face_x
    by = top + 12

    def bill(d: ImageDraw.ImageDraw):
        d.ellipse((bx - 7, by, bx + 7, by + 7), fill=BEAK)
        d.arc((bx - 6, by + 2, bx + 6, by + 6), 15, 165, fill=BEAK_D, width=1)
        # Nostrils
        d.point([(bx - 2, by + 2), (bx + 2, by + 2)], fill=INK)
        if mouth == 'open':
            d.ellipse((bx - 3, by + 4, bx + 3, by + 7), fill='#c4495c')

    c.part(bill)

    # Big expressive white Psyduck eyes with tiny puzzled pupils!
    d = c.draw()
    ey = top + 6
    lx, rx = 19 + dx + face_x, 29 + dx + face_x
    for ex in (lx, rx):
        if eyes in ('open', 'left', 'right', 'focused'):
            d.ellipse((ex - 3, ey - 1, ex + 3, ey + 5), fill=WHITE, outline=INK)
            px = ex + (-1 if eyes == 'left' else (1 if eyes == 'right' else 0))
            d.rectangle((px, ey + 1, px + 1, ey + 2), fill=INK)
            if eyes == 'focused':
                d.line((ex - 3, ey, ex + 3, ey), fill=INK)
        elif eyes == 'closed':
            d.ellipse((ex - 3, ey - 1, ex + 3, ey + 5), fill=YEL, outline=INK)
            d.line((ex - 2, ey + 2, ex + 2, ey + 2), fill=INK)
        elif eyes == 'happy':
            d.point([(ex - 2, ey + 3), (ex - 1, ey + 2), (ex, ey + 1), (ex + 1, ey + 2), (ex + 2, ey + 3)], fill=INK)
        elif eyes == 'cross':
            d.ellipse((ex - 3, ey - 1, ex + 3, ey + 5), fill=WHITE, outline=INK)
            d.line((ex - 1, ey + 1, ex + 1, ey + 3), fill=INK)
            d.line((ex - 1, ey + 3, ex + 1, ey + 1), fill=INK)
        elif eyes == 'teary':
            d.ellipse((ex - 3, ey - 1, ex + 3, ey + 5), fill=WHITE, outline=INK)
            d.line((ex - 2, ey + 1, ex + 2, ey + 1), fill=INK)
            d.point((ex, ey + 2), fill=INK)

    if tears is not None:
        draw_tears(d, lx, rx, ey + 3, tears)
    if psychic:
        # Psyduck headache aura rings!
        d.arc((5 + dx, top - 4, 15 + dx, top + 6), 120, 240, fill='#73e4ff', width=1)
        d.arc((33 + dx, top - 4, 43 + dx, top + 6), 300, 60, fill='#73e4ff', width=1)
    if laptop is not None:
        draw_laptop(c, 15, 36, laptop, accent='#56d9ff')
    if magnifier is not None:
        draw_magnifier(c, *magnifier)
    if zs >= 1:
        draw_zed(c, 37, 17, big=False)
    if zs >= 2:
        draw_zed(c, 40, 7, big=True)
    return c.img


def build_psyduck():
    idle = [
        draw_psyduck_frame(arms='head', squash=0),
        draw_psyduck_frame(arms='head', squash=1),
        draw_psyduck_frame(arms='head', squash=1),
        draw_psyduck_frame(arms='head', squash=0, eyes='closed'),
        draw_psyduck_frame(arms='head', squash=0, face_x=1),
        draw_psyduck_frame(arms='head', squash=0),
    ]
    run_r = []
    stride = [(-3, 3), (-1, 2), (2, -1), (3, -3), (2, -2), (0, 1), (-2, 3), (-3, 2)]
    for i, (lf, rf) in enumerate(stride):
        img = draw_psyduck_frame(dx=1, dy=-1 if i % 4 in (1, 2) else 0, face_x=2, eyes='right',
                                 mouth='open' if i % 4 == 2 else 'flat', arms='run', feet=(lf, rf))
        if i in (0, 4):
            c = Canvas()
            c.img = img
            draw_dust(c, 7, 46, big=(i == 4))
            img = c.img
        run_r.append(img)
    run_l = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in run_r]
    waving = [
        draw_psyduck_frame(eyes='happy', mouth='open', arms='wave_hi'),
        draw_psyduck_frame(eyes='happy', mouth='open', arms='wave_mid', squash=1),
        draw_psyduck_frame(eyes='happy', mouth='open', arms='wave_hi'),
        draw_psyduck_frame(eyes='open', mouth='open', arms='wave_mid'),
    ]
    jumping = [
        draw_psyduck_frame(squash=3, eyes='closed', arms='down', shadow_rx=15),
        draw_psyduck_frame(dy=-5, eyes='open', mouth='open', arms='up', shadow_rx=11),
        draw_psyduck_frame(dy=-9, eyes='happy', mouth='open', arms='up', feet=(-2, 2), shadow_rx=8),
        draw_psyduck_frame(dy=-4, eyes='open', mouth='open', arms='up', shadow_rx=11),
        draw_psyduck_frame(squash=2, eyes='happy', arms='head', shadow_rx=14),
    ]
    failed = [
        draw_psyduck_frame(dx=-2, arms='head', eyes='open', psychic=True),
        draw_psyduck_frame(dx=2, arms='head', eyes='cross', psychic=True),
        draw_psyduck_frame(sit=True, arms='head', eyes='teary', tears=0, psychic=True),
        draw_psyduck_frame(sit=True, arms='head', eyes='cross', tears=1, psychic=True),
        draw_psyduck_frame(sit=True, squash=1, arms='down', eyes='teary', tears=4),
        draw_psyduck_frame(sit=True, squash=1, arms='down', eyes='cross', tears=5),
        draw_psyduck_frame(sit=True, squash=1, arms='down', eyes='teary', tears=4),
        draw_psyduck_frame(sit=True, squash=1, arms='down', eyes='cross', tears=5),
    ]
    waiting = [
        draw_psyduck_frame(sit=True, eyes='closed', arms='front', zs=0),
        draw_psyduck_frame(sit=True, squash=1, eyes='closed', arms='front', zs=1),
        draw_psyduck_frame(sit=True, squash=1, eyes='closed', arms='front', zs=1),
        draw_psyduck_frame(sit=True, eyes='closed', arms='front', zs=2),
        draw_psyduck_frame(sit=True, eyes='closed', arms='front', zs=2),
        draw_psyduck_frame(sit=True, squash=1, eyes='closed', arms='front', zs=1),
    ]
    running = [
        draw_psyduck_frame(squash=1, face_x=-1 if i % 2 else 1, eyes='focused',
                           arms='front', laptop=i)
        for i in range(6)
    ]
    review = [
        draw_psyduck_frame(face_x=-2 if x < 24 else 2, eyes='left' if x < 24 else 'right',
                           arms='down', magnifier=(x, 22, 'left' if x < 24 else 'right'))
        for x in (14, 14, 18, 30, 34, 30)
    ]
    return {
        'idle': idle, 'running-right': run_r, 'running-left': run_l,
        'waving': waving, 'jumping': jumping, 'failed': failed,
        'waiting': waiting, 'running': running, 'review': review,
    }


# =============================================================================
# 3. GRENINJA — chunky chibi ninja frog (matches board Lucario & Froakie!)
# =============================================================================
def draw_greninja_frame(dx=0, dy=0, squash=0, face_x=0, eyes='open', arms='ninja',
                        feet=(0, 0), sit=False, scarf_trail=0, shuriken=False,
                        laptop=None, magnifier=None, tears=None, zs=0, shadow_rx=13):
    NAVY = '#2e5da8'
    NAVY_L = '#588fe0'
    NAVY_D = '#1d3c73'
    CREAM = '#f7df99'
    SCARF = '#f07fa2'
    SCARF_D = '#bf4c75'
    SCARF_L = '#ffb5cc'
    RED = '#e83d4d'

    c = Canvas()
    draw_shadow(c.draw(), 24 + dx, shadow_rx, 49)

    top = 10 + dy + squash
    if sit:
        top += 5

    # Trailing ninja tongue-scarf tail behind body
    def scarf_back(d: ImageDraw.ImageDraw):
        tx = 34 + dx - scarf_trail * 3
        ty = top + 19
        d.polygon([(tx, ty), (tx + 9 - scarf_trail * 5, ty - 2 + abs(scarf_trail)),
                   (tx + 7 - scarf_trail * 5, ty + 4 + abs(scarf_trail)), (tx, ty + 4)], fill=SCARF)

    c.part(scarf_back)

    # Frog ninja legs
    lf_dx, rf_dx = feet
    if sit:
        c.part(lambda d: d.ellipse((11 + dx, 43 + dy, 22 + dx, 49 + dy), fill=NAVY_D))
        c.part(lambda d: d.ellipse((26 + dx, 43 + dy, 37 + dx, 49 + dy), fill=NAVY_D))
        c.part(lambda d: (d.rectangle((10 + dx, 46 + dy, 15 + dx, 49 + dy), fill=CREAM),
                          d.rectangle((33 + dx, 46 + dy, 38 + dx, 49 + dy), fill=CREAM)))
    else:
        lf_lift = 3 if lf_dx > 0 else 0
        rf_lift = 3 if rf_dx > 0 else 0
        c.part(lambda d: (d.rectangle((16 + dx + lf_dx, 39 + dy - lf_lift, 21 + dx + lf_dx, 47 + dy - lf_lift), fill=NAVY_D),
                          d.ellipse((13 + dx + lf_dx, 45 + dy - lf_lift, 22 + dx + lf_dx, 49 + dy - lf_lift), fill=CREAM)))
        c.part(lambda d: (d.rectangle((27 + dx + rf_dx, 39 + dy - rf_lift, 32 + dx + rf_dx, 47 + dy - rf_lift), fill=NAVY_D),
                          d.ellipse((26 + dx + rf_dx, 45 + dy - rf_lift, 35 + dx + rf_dx, 49 + dy - rf_lift), fill=CREAM)))

    # Torso
    def torso(d: ImageDraw.ImageDraw):
        d.rounded_rectangle((15 + dx, top + 19, 33 + dx, 42 + dy), 4, fill=NAVY)
        d.polygon([(20 + dx, top + 21), (28 + dx, top + 21), (24 + dx, 39 + dy)], fill=CREAM)
        d.point([(19 + dx, top + 28), (29 + dx, top + 28)], fill=NAVY_L)

    c.part(torso)

    # Arms
    if arms == 'ninja':
        c.part(lambda d: (d.line((15 + dx, top + 23, 9 + dx, top + 28), fill=NAVY, width=3),
                          d.ellipse((7 + dx, top + 26, 11 + dx, top + 30), fill=CREAM)))
        c.part(lambda d: (d.line((33 + dx, top + 23, 39 + dx, top + 28), fill=NAVY, width=3),
                          d.ellipse((37 + dx, top + 26, 41 + dx, top + 30), fill=CREAM)))
    elif arms == 'wave_hi':
        c.part(lambda d: (d.line((15 + dx, top + 23, 10 + dx, top + 29), fill=NAVY, width=3),
                          d.ellipse((8 + dx, top + 27, 12 + dx, top + 31), fill=CREAM)))
        c.part(lambda d: (d.line((33 + dx, top + 22, 40 + dx, top + 9), fill=NAVY, width=3),
                          d.ellipse((38 + dx, top + 6, 43 + dx, top + 11), fill=CREAM)))
    elif arms == 'wave_mid':
        c.part(lambda d: (d.line((15 + dx, top + 23, 10 + dx, top + 29), fill=NAVY, width=3),
                          d.ellipse((8 + dx, top + 27, 12 + dx, top + 31), fill=CREAM)))
        c.part(lambda d: (d.line((33 + dx, top + 22, 42 + dx, top + 13), fill=NAVY, width=3),
                          d.ellipse((40 + dx, top + 10, 45 + dx, top + 15), fill=CREAM)))
    elif arms == 'up':
        c.part(lambda d: (d.line((15 + dx, top + 22, 8 + dx, top + 10), fill=NAVY, width=3),
                          d.ellipse((6 + dx, top + 8, 10 + dx, top + 12), fill=CREAM)))
        c.part(lambda d: (d.line((33 + dx, top + 22, 40 + dx, top + 10), fill=NAVY, width=3),
                          d.ellipse((38 + dx, top + 8, 42 + dx, top + 12), fill=CREAM)))
    elif arms == 'run':
        # Naruto/ninja arms swept back!
        c.part(lambda d: (d.line((15 + dx, top + 23, 6 + dx, top + 22), fill=NAVY, width=3),
                          d.ellipse((4 + dx, top + 20, 8 + dx, top + 24), fill=CREAM)))
        c.part(lambda d: (d.line((33 + dx, top + 24, 38 + dx, top + 28), fill=NAVY, width=3),
                          d.ellipse((36 + dx, top + 26, 40 + dx, top + 30), fill=CREAM)))
    elif arms == 'down':
        c.part(lambda d: (d.line((15 + dx, top + 24, 11 + dx, top + 34), fill=NAVY, width=3),
                          d.ellipse((9 + dx, top + 32, 13 + dx, top + 36), fill=CREAM)))
        c.part(lambda d: (d.line((33 + dx, top + 24, 37 + dx, top + 34), fill=NAVY, width=3),
                          d.ellipse((35 + dx, top + 32, 39 + dx, top + 36), fill=CREAM)))

    # Chibi Greninja head: navy dome + iconic side ear-fins + center fin!
    def head(d: ImageDraw.ImageDraw):
        # Side swept fins
        d.polygon([(14 + dx, top + 7), (4 + dx, top + 2), (8 + dx, top + 14), (15 + dx, top + 14)], fill=NAVY)
        d.polygon([(34 + dx, top + 7), (44 + dx, top + 2), (40 + dx, top + 14), (33 + dx, top + 14)], fill=NAVY)
        # Cream ear-fin stripes
        d.line((12 + dx, top + 9, 7 + dx, top + 6), fill=CREAM, width=2)
        d.line((36 + dx, top + 9, 41 + dx, top + 6), fill=CREAM, width=2)
        # Center crest fin
        d.polygon([(21 + dx, top + 4), (24 + dx, top - 5), (27 + dx, top + 4)], fill=NAVY_L)
        # Main chibi head
        d.ellipse((11 + dx, top + 2, 37 + dx, top + 22), fill=NAVY)
        # Cream lower face mask
        d.ellipse((13 + dx, top + 11, 35 + dx, top + 21), fill=CREAM)
        d.ellipse((16 + dx, top + 4, 24 + dx, top + 8), fill=NAVY_L)

    c.part(head)

    # Signature pink tongue scarf wrapped high around neck/chin!
    def scarf(d: ImageDraw.ImageDraw):
        d.rounded_rectangle((11 + dx, top + 16, 37 + dx, top + 24), 3, fill=SCARF)
        d.line((14 + dx, top + 18, 34 + dx, top + 18), fill=SCARF_L)
        d.line((14 + dx, top + 22, 34 + dx, top + 22), fill=SCARF_D)
        # Scarf center knot fold
        d.rectangle((22 + dx, top + 17, 26 + dx, top + 23), fill=SCARF_D)

    c.part(scarf)

    # Expressive red/white ninja eyes
    d = c.draw()
    ey = top + 9
    lx, rx = 18 + dx + face_x, 30 + dx + face_x
    for ex, side in ((lx, -1), (rx, 1)):
        if eyes in ('open', 'left', 'right', 'focused'):
            d.ellipse((ex - 3, ey, ex + 3, ey + 5), fill=WHITE, outline=INK)
            px = ex + (-1 if eyes == 'left' else (1 if eyes == 'right' else 0))
            d.rectangle((px - 1, ey + 1, px + 1, ey + 4), fill=RED)
            d.point((px, ey + 2), fill=INK)
            d.point((px - 1, ey + 1), fill=WHITE)
            # Cool ninja brow angle
            d.line((ex - 3, ey + (0 if side == -1 else 1), ex + 3, ey + (1 if side == -1 else 0)), fill=INK)
        elif eyes == 'closed':
            d.line((ex - 2, ey + 3, ex + 2, ey + 3), fill=INK)
        elif eyes == 'happy':
            d.point([(ex - 2, ey + 3), (ex - 1, ey + 2), (ex, ey + 1), (ex + 1, ey + 2), (ex + 2, ey + 3)], fill=INK)
        elif eyes == 'cross':
            d.line((ex - 1, ey + 1, ex + 1, ey + 3), fill=INK)
            d.line((ex - 1, ey + 3, ex + 1, ey + 1), fill=INK)
        elif eyes == 'teary':
            d.rectangle((ex - 2, ey + 1, ex + 2, ey + 4), fill=WHITE, outline=INK)
            d.point((ex, ey + 2), fill=RED)

    if tears is not None:
        draw_tears(d, lx, rx, ey + 3, tears)
    if shuriken:
        # Spinning Water Shuriken prop!
        def star(sd: ImageDraw.ImageDraw):
            sx, sy = 39 + dx, top + 16
            sd.polygon([(sx, sy - 5), (sx + 2, sy - 2), (sx + 5, sy), (sx + 2, sy + 2),
                        (sx, sy + 5), (sx - 2, sy + 2), (sx - 5, sy), (sx - 2, sy - 2)], fill='#73e4ff')
            sd.ellipse((sx - 1, sy - 1, sx + 1, sy + 1), fill=WHITE)

        c.part(star)
    if laptop is not None:
        draw_laptop(c, 15, 36, laptop, accent='#5ce0ff')
    if magnifier is not None:
        draw_magnifier(c, *magnifier)
    if zs >= 1:
        draw_zed(c, 37, 15, big=False)
    if zs >= 2:
        draw_zed(c, 40, 5, big=True)
    return c.img


def build_greninja():
    idle = [
        draw_greninja_frame(squash=0, scarf_trail=0),
        draw_greninja_frame(squash=1, scarf_trail=1),
        draw_greninja_frame(squash=1, scarf_trail=1),
        draw_greninja_frame(squash=0, eyes='closed', scarf_trail=0),
        draw_greninja_frame(squash=0, scarf_trail=1),
        draw_greninja_frame(squash=0, scarf_trail=0),
    ]
    run_r = []
    stride = [(-4, 4), (-2, 2), (2, -2), (4, -4), (2, -2), (-1, 1), (-3, 3), (-4, 3)]
    for i, (lf, rf) in enumerate(stride):
        img = draw_greninja_frame(dx=2, dy=-1 if i % 4 in (1, 2) else 0, squash=1, face_x=2,
                                  eyes='right', arms='run', feet=(lf, rf), scarf_trail=2 + (i % 2))
        if i in (0, 4):
            c = Canvas()
            c.img = img
            draw_dust(c, 6, 46, big=(i == 4))
            img = c.img
        run_r.append(img)
    run_l = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in run_r]
    waving = [
        draw_greninja_frame(eyes='happy', arms='wave_hi', scarf_trail=1),
        draw_greninja_frame(eyes='happy', arms='wave_mid', squash=1, scarf_trail=0),
        draw_greninja_frame(eyes='happy', arms='wave_hi', scarf_trail=1),
        draw_greninja_frame(eyes='open', arms='wave_mid', scarf_trail=0),
    ]
    jumping = [
        draw_greninja_frame(squash=3, eyes='closed', arms='down', shadow_rx=15),
        draw_greninja_frame(dy=-5, eyes='open', arms='up', shuriken=True, shadow_rx=11),
        draw_greninja_frame(dy=-10, eyes='happy', arms='up', feet=(-3, 3), shuriken=True, shadow_rx=8),
        draw_greninja_frame(dy=-4, eyes='open', arms='up', shadow_rx=11),
        draw_greninja_frame(squash=2, eyes='happy', arms='ninja', shadow_rx=14),
    ]
    failed = [
        draw_greninja_frame(dx=-2, arms='ninja', eyes='open'),
        draw_greninja_frame(dx=2, arms='down', eyes='cross'),
        draw_greninja_frame(sit=True, arms='down', eyes='teary', tears=0),
        draw_greninja_frame(sit=True, arms='down', eyes='cross', tears=1),
        draw_greninja_frame(sit=True, squash=1, arms='down', eyes='teary', tears=4),
        draw_greninja_frame(sit=True, squash=1, arms='down', eyes='cross', tears=5),
        draw_greninja_frame(sit=True, squash=1, arms='down', eyes='teary', tears=4),
        draw_greninja_frame(sit=True, squash=1, arms='down', eyes='cross', tears=5),
    ]
    waiting = [
        draw_greninja_frame(sit=True, eyes='closed', arms='down', zs=0),
        draw_greninja_frame(sit=True, squash=1, eyes='closed', arms='down', zs=1),
        draw_greninja_frame(sit=True, squash=1, eyes='closed', arms='down', zs=1),
        draw_greninja_frame(sit=True, eyes='closed', arms='down', zs=2),
        draw_greninja_frame(sit=True, eyes='closed', arms='down', zs=2),
        draw_greninja_frame(sit=True, squash=1, eyes='closed', arms='down', zs=1),
    ]
    running = [
        draw_greninja_frame(squash=1, face_x=-1 if i % 2 else 1, eyes='focused',
                            arms='ninja', laptop=i)
        for i in range(6)
    ]
    review = [
        draw_greninja_frame(face_x=-2 if x < 24 else 2, eyes='left' if x < 24 else 'right',
                            arms='down', magnifier=(x, 22, 'left' if x < 24 else 'right'))
        for x in (14, 14, 18, 30, 34, 30)
    ]
    return {
        'idle': idle, 'running-right': run_r, 'running-left': run_l,
        'waving': waving, 'jumping': jumping, 'failed': failed,
        'waiting': waiting, 'running': running, 'review': review,
    }


# =============================================================================
# 4 & 5. MEGA CHARIZARD X & MEGA CHARIZARD Y — matches board Charizard chibi style!
# =============================================================================
def draw_mega_charizard_frame(variant: str, dx=0, dy=0, squash=0, face_x=0, eyes='open',
                              arms='idle', feet=(0, 0), wing_flap=0, sit=False,
                              flame_phase=0, laptop=None, magnifier=None, tears=None,
                              zs=0, shadow_rx=14):
    is_x = variant == 'x'
    if is_x:
        BODY = '#394354'
        BODY_L = '#5b6982'
        BODY_D = '#222836'
        BELLY = '#6ce2ff'
        BELLY_D = '#35a6cc'
        WING_IN = '#29b8e6'
        WING_IN_D = '#1a7ca8'
        FLAME_OUT = '#22a6ff'
        FLAME_IN = '#d1fbff'
        EYE_C = '#ff384c'
        LINE_EYE = '#d9f2ff'
    else:
        BODY = '#f57c20'
        BODY_L = '#ffa947'
        BODY_D = '#c74d12'
        BELLY = '#ffe89c'
        BELLY_D = '#e8ba61'
        WING_IN = '#1d9999'
        WING_IN_D = '#116970'
        FLAME_OUT = '#ff4b1f'
        FLAME_IN = '#fff066'
        EYE_C = '#25a8c4'
        LINE_EYE = INK

    c = Canvas()
    draw_shadow(c.draw(), 24 + dx, shadow_rx, 49)

    top = 11 + dy + squash
    if sit:
        top += 5

    # Bat/Dragon wings behind torso (large & expressive like board Charizard, flapping with wing_flap!)
    def wings(d: ImageDraw.ImageDraw):
        wy = top + 9 + wing_flap * 3
        # Left wing
        d.polygon([(16 + dx, top + 19), (3 + dx, wy - 6), (1 + dx, wy + 10),
                   (9 + dx, wy + 12), (16 + dx, top + 28)], fill=BODY)
        d.polygon([(15 + dx, top + 20), (5 + dx, wy - 2), (3 + dx, wy + 9),
                   (10 + dx, wy + 10), (15 + dx, top + 26)], fill=WING_IN)
        # Right wing
        d.polygon([(32 + dx, top + 19), (45 + dx, wy - 6), (47 + dx, wy + 10),
                   (39 + dx, wy + 12), (32 + dx, top + 28)], fill=BODY)
        d.polygon([(33 + dx, top + 20), (43 + dx, wy - 2), (45 + dx, wy + 9),
                   (38 + dx, wy + 10), (33 + dx, top + 26)], fill=WING_IN)
        if is_x:
            # Signature Mega X blue wing spikes
            d.rectangle((2 + dx, wy - 7, 4 + dx, wy - 5), fill=BELLY)
            d.rectangle((44 + dx, wy - 7, 46 + dx, wy - 5), fill=BELLY)
        else:
            # Signature Mega Y jagged wing tips
            d.polygon([(5 + dx, wy + 10), (8 + dx, wy + 15), (11 + dx, wy + 10)], fill=WING_IN_D)
            d.polygon([(43 + dx, wy + 10), (40 + dx, wy + 15), (37 + dx, wy + 10)], fill=WING_IN_D)

    c.part(wings)

    # Tail + flickering flame!
    def tail(d: ImageDraw.ImageDraw):
        d.polygon([(31 + dx, 39 + dy), (40 + dx, 38 + dy), (42 + dx, 34 + dy), (39 + dx, 42 + dy)], fill=BODY)
        fh = 5 + (flame_phase % 2) * 2
        fx = 41 + dx
        fy = 34 + dy
        d.polygon([(fx - 3, fy), (fx, fy - fh - 2), (fx + 3, fy), (fx, fy + 2)], fill=FLAME_OUT)
        d.polygon([(fx - 1, fy), (fx, fy - fh + 1), (fx + 1, fy)], fill=FLAME_IN)

    c.part(tail)

    # Dragon legs/feet with white claws
    lf_dx, rf_dx = feet
    if sit:
        c.part(lambda d: (d.ellipse((11 + dx, 42 + dy, 21 + dx, 49 + dy), fill=BODY),
                          d.point([(13 + dx, 48 + dy), (16 + dx, 48 + dy)], fill=WHITE)))
        c.part(lambda d: (d.ellipse((27 + dx, 42 + dy, 37 + dx, 49 + dy), fill=BODY),
                          d.point([(31 + dx, 48 + dy), (34 + dx, 48 + dy)], fill=WHITE)))
    else:
        lf_lift = 3 if lf_dx > 0 else 0
        rf_lift = 3 if rf_dx > 0 else 0
        c.part(lambda d: (d.ellipse((14 + dx + lf_dx, 41 + dy - lf_lift, 22 + dx + lf_dx, 49 + dy - lf_lift), fill=BODY),
                          d.point([(15 + dx + lf_dx, 48 + dy - lf_lift), (18 + dx + lf_dx, 48 + dy - lf_lift)], fill=WHITE)))
        c.part(lambda d: (d.ellipse((26 + dx + rf_dx, 41 + dy - rf_lift, 34 + dx + rf_dx, 49 + dy - rf_lift), fill=BODY),
                          d.point([(29 + dx + rf_dx, 48 + dy - rf_lift), (32 + dx + rf_dx, 48 + dy - rf_lift)], fill=WHITE)))

    # Chunky chibi dragon belly/torso
    def torso(d: ImageDraw.ImageDraw):
        d.ellipse((14 + dx, top + 18, 34 + dx, 45 + dy), fill=BODY)
        d.ellipse((17 + dx, top + 21, 31 + dx, 43 + dy), fill=BELLY)
        d.arc((18 + dx, 36 + dy, 30 + dx, 43 + dy), 15, 165, fill=BELLY_D, width=2)
        if is_x:
            # Mega X signature shoulder spikes
            d.polygon([(14 + dx, top + 20), (10 + dx, top + 15), (16 + dx, top + 18)], fill=BODY_L)
            d.polygon([(34 + dx, top + 20), (38 + dx, top + 15), (32 + dx, top + 18)], fill=BODY_L)

    c.part(torso)

    # Clawed arms
    if arms == 'idle':
        c.part(lambda d: (d.line((15 + dx, top + 23, 10 + dx, top + 28), fill=BODY, width=3),
                          d.point((9 + dx, top + 29), fill=WHITE)))
        c.part(lambda d: (d.line((33 + dx, top + 23, 38 + dx, top + 28), fill=BODY, width=3),
                          d.point((39 + dx, top + 29), fill=WHITE)))
    elif arms == 'wave_hi':
        c.part(lambda d: d.line((15 + dx, top + 23, 10 + dx, top + 28), fill=BODY, width=3))
        c.part(lambda d: (d.line((33 + dx, top + 22, 40 + dx, top + 10), fill=BODY, width=3),
                          d.point([(39 + dx, top + 8), (41 + dx, top + 9)], fill=WHITE)))
    elif arms == 'wave_mid':
        c.part(lambda d: d.line((15 + dx, top + 23, 10 + dx, top + 28), fill=BODY, width=3))
        c.part(lambda d: (d.line((33 + dx, top + 22, 42 + dx, top + 14), fill=BODY, width=3),
                          d.point([(42 + dx, top + 12), (43 + dx, top + 14)], fill=WHITE)))
    elif arms == 'up':
        c.part(lambda d: d.line((15 + dx, top + 22, 9 + dx, top + 11), fill=BODY, width=3))
        c.part(lambda d: d.line((33 + dx, top + 22, 39 + dx, top + 11), fill=BODY, width=3))
    elif arms == 'down':
        c.part(lambda d: d.line((15 + dx, top + 24, 12 + dx, top + 33), fill=BODY, width=3))
        c.part(lambda d: d.line((33 + dx, top + 24, 36 + dx, top + 33), fill=BODY, width=3))

    # Cute chibi dragon head + Mega horns!
    def head(d: ImageDraw.ImageDraw):
        # Twin dragon horns
        d.polygon([(17 + dx, top + 5), (13 + dx, top - 4), (20 + dx, top + 2)], fill=BODY)
        d.polygon([(31 + dx, top + 5), (35 + dx, top - 4), (28 + dx, top + 2)], fill=BODY)
        if is_x:
            # Bright blue horn tips
            d.rectangle((12 + dx, top - 4, 14 + dx, top - 2), fill=BELLY)
            d.rectangle((34 + dx, top - 4, 36 + dx, top - 2), fill=BELLY)
        else:
            # Mega Y center 3rd swept horn!
            d.polygon([(22 + dx, top + 3), (24 + dx, top - 6), (26 + dx, top + 3)], fill=BODY_L)
        # Main chibi head & snout
        d.ellipse((13 + dx, top + 2, 35 + dx, top + 21), fill=BODY)
        d.ellipse((15 + dx, top + 10, 33 + dx, top + 21), fill=BODY)
        d.ellipse((17 + dx, top + 4, 24 + dx, top + 8), fill=BODY_L)

    c.part(head)

    # Mega X signature bright blue flames curling from mouth corners!
    if is_x and eyes not in ('closed', 'teary', 'cross'):
        def mouth_flames(d: ImageDraw.ImageDraw):
            f = flame_phase % 2
            d.polygon([(15 + dx, top + 15), (7 + dx, top + 11 - f), (10 + dx, top + 18)], fill=FLAME_OUT)
            d.polygon([(33 + dx, top + 15), (41 + dx, top + 11 - f), (38 + dx, top + 18)], fill=FLAME_OUT)
            d.line((13 + dx, top + 15, 9 + dx, top + 13 - f), fill=FLAME_IN)
            d.line((35 + dx, top + 15, 39 + dx, top + 13 - f), fill=FLAME_IN)

        c.part(mouth_flames, outline=False)

    # Dragon eyes & cute nostrils/mouth
    d = c.draw()
    ey = top + 8
    lx, rx = 18 + dx + face_x, 30 + dx + face_x
    for ex in (lx, rx):
        if eyes in ('open', 'left', 'right', 'focused'):
            d.ellipse((ex - 2, ey, ex + 2, ey + 4), fill=WHITE, outline=INK)
            px = ex + (-1 if eyes == 'left' else (1 if eyes == 'right' else 0))
            d.rectangle((px - 1, ey + 1, px + 1, ey + 3), fill=EYE_C)
            d.point((px, ey + 1), fill=WHITE)
        elif eyes == 'closed':
            d.line((ex - 2, ey + 2, ex + 2, ey + 2), fill=LINE_EYE)
        elif eyes == 'happy':
            d.point([(ex - 2, ey + 3), (ex - 1, ey + 2), (ex, ey + 1), (ex + 1, ey + 2), (ex + 2, ey + 3)], fill=LINE_EYE)
        elif eyes == 'cross':
            d.line((ex - 1, ey + 1, ex + 1, ey + 3), fill=LINE_EYE)
            d.line((ex - 1, ey + 3, ex + 1, ey + 1), fill=LINE_EYE)
        elif eyes == 'teary':
            d.rectangle((ex - 2, ey + 1, ex + 2, ey + 3), fill=WHITE, outline=INK)
            d.point((ex, ey + 2), fill=EYE_C)

    # Snout nostrils & mouth
    mx = 24 + dx + face_x
    d.point([(mx - 2, top + 14), (mx + 2, top + 14)], fill=LINE_EYE if is_x else INK)
    if eyes in ('happy',):
        d.rectangle((mx - 3, top + 16, mx + 3, top + 18), fill='#d94661')
        d.line((mx - 3, top + 16, mx + 3, top + 16), fill=INK)
    elif eyes in ('cross', 'teary'):
        d.line((mx - 2, top + 17, mx + 2, top + 17), fill=LINE_EYE)
        d.point([(mx - 3, top + 18), (mx + 3, top + 18)], fill=LINE_EYE)
    else:
        d.line((mx - 3, top + 17, mx + 3, top + 17), fill=LINE_EYE if is_x else INK)

    if tears is not None:
        draw_tears(d, lx, rx, ey + 3, tears)
    if laptop is not None:
        draw_laptop(c, 15, 36, laptop, accent=BELLY if is_x else '#ffb347')
    if magnifier is not None:
        draw_magnifier(c, *magnifier)
    if zs >= 1:
        draw_zed(c, 37, 15, big=False)
    if zs >= 2:
        draw_zed(c, 40, 5, big=True)
    return c.img


def build_mega_charizard(variant: str):
    idle = [
        draw_mega_charizard_frame(variant, squash=0, wing_flap=0, flame_phase=0),
        draw_mega_charizard_frame(variant, squash=1, wing_flap=0, flame_phase=1),
        draw_mega_charizard_frame(variant, squash=1, wing_flap=-1, flame_phase=0),
        draw_mega_charizard_frame(variant, squash=0, eyes='closed', wing_flap=0, flame_phase=1),
        draw_mega_charizard_frame(variant, squash=0, wing_flap=0, flame_phase=0),
        draw_mega_charizard_frame(variant, squash=0, wing_flap=0, flame_phase=1),
    ]
    run_r = []
    stride = [(-3, 3), (-1, 1), (2, -2), (3, -3), (2, -2), (0, 0), (-2, 2), (-3, 3)]
    for i, (lf, rf) in enumerate(stride):
        flap = -1 if i % 4 in (1, 2) else 1
        img = draw_mega_charizard_frame(variant, dx=1, dy=-2 if flap == -1 else 0, face_x=2,
                                        eyes='right', arms='idle', feet=(lf, rf),
                                        wing_flap=flap, flame_phase=i)
        if i in (0, 4):
            c = Canvas()
            c.img = img
            draw_dust(c, 6, 46, big=(i == 4))
            img = c.img
        run_r.append(img)
    run_l = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in run_r]
    waving = [
        draw_mega_charizard_frame(variant, eyes='happy', arms='wave_hi', wing_flap=-1, flame_phase=0),
        draw_mega_charizard_frame(variant, eyes='happy', arms='wave_mid', squash=1, wing_flap=0, flame_phase=1),
        draw_mega_charizard_frame(variant, eyes='happy', arms='wave_hi', wing_flap=-1, flame_phase=0),
        draw_mega_charizard_frame(variant, eyes='open', arms='wave_mid', wing_flap=0, flame_phase=1),
    ]
    jumping = [
        draw_mega_charizard_frame(variant, squash=3, eyes='closed', arms='down', wing_flap=1, shadow_rx=16),
        draw_mega_charizard_frame(variant, dy=-5, eyes='open', arms='up', wing_flap=-2, flame_phase=1, shadow_rx=11),
        draw_mega_charizard_frame(variant, dy=-10, eyes='happy', arms='up', feet=(-2, 2), wing_flap=-2, flame_phase=0, shadow_rx=8),
        draw_mega_charizard_frame(variant, dy=-4, eyes='open', arms='up', wing_flap=-1, flame_phase=1, shadow_rx=11),
        draw_mega_charizard_frame(variant, squash=2, eyes='happy', arms='idle', wing_flap=0, shadow_rx=15),
    ]
    failed = [
        draw_mega_charizard_frame(variant, dx=-2, arms='idle', eyes='open', wing_flap=1),
        draw_mega_charizard_frame(variant, dx=2, arms='down', eyes='cross', wing_flap=1),
        draw_mega_charizard_frame(variant, sit=True, arms='down', eyes='teary', wing_flap=2, tears=0),
        draw_mega_charizard_frame(variant, sit=True, arms='down', eyes='cross', wing_flap=2, tears=1),
        draw_mega_charizard_frame(variant, sit=True, squash=1, arms='down', eyes='teary', wing_flap=2, tears=4),
        draw_mega_charizard_frame(variant, sit=True, squash=1, arms='down', eyes='cross', wing_flap=2, tears=5),
        draw_mega_charizard_frame(variant, sit=True, squash=1, arms='down', eyes='teary', wing_flap=2, tears=4),
        draw_mega_charizard_frame(variant, sit=True, squash=1, arms='down', eyes='cross', wing_flap=2, tears=5),
    ]
    waiting = [
        draw_mega_charizard_frame(variant, sit=True, eyes='closed', arms='down', wing_flap=2, zs=0),
        draw_mega_charizard_frame(variant, sit=True, squash=1, eyes='closed', arms='down', wing_flap=2, zs=1),
        draw_mega_charizard_frame(variant, sit=True, squash=1, eyes='closed', arms='down', wing_flap=2, zs=1),
        draw_mega_charizard_frame(variant, sit=True, eyes='closed', arms='down', wing_flap=2, zs=2),
        draw_mega_charizard_frame(variant, sit=True, eyes='closed', arms='down', wing_flap=2, zs=2),
        draw_mega_charizard_frame(variant, sit=True, squash=1, eyes='closed', arms='down', wing_flap=2, zs=1),
    ]
    running = [
        draw_mega_charizard_frame(variant, squash=1, face_x=-1 if i % 2 else 1, eyes='focused',
                                  arms='idle', wing_flap=0 if i % 2 else -1, flame_phase=i, laptop=i)
        for i in range(6)
    ]
    review = [
        draw_mega_charizard_frame(variant, face_x=-2 if x < 24 else 2,
                                  eyes='left' if x < 24 else 'right', arms='down',
                                  magnifier=(x, 22, 'left' if x < 24 else 'right'), flame_phase=idx)
        for idx, x in enumerate((14, 14, 18, 30, 34, 30))
    ]
    return {
        'idle': idle, 'running-right': run_r, 'running-left': run_l,
        'waving': waving, 'jumping': jumping, 'failed': failed,
        'waiting': waiting, 'running': running, 'review': review,
    }


def save_frame(img: Image.Image, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.resize((W * SCALE, H * SCALE), Image.NEAREST).save(path, optimize=True)


def export_species(slug: str, states: dict[str, list[Image.Image]]):
    for state, frames in states.items():
        for i, frame in enumerate(frames, 1):
            save_frame(frame, OUT / slug / state / f'{i}.png')
    save_frame(states['idle'][0], OUT / f'{slug}.png')
    print(f'✓ Generated 9-state chibi sprites for {slug} ({sum(len(v) for v in states.values())} frames)')


if __name__ == '__main__':
    export_species('ditto', build_ditto())
    export_species('psyduck', build_psyduck())
    export_species('greninja', build_greninja())
    export_species('charizard-mega-x', build_mega_charizard('x'))
    export_species('charizard-mega-y', build_mega_charizard('y'))
