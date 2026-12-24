"""Draws Bobbin, an original thread-spool pet, on a 48x52 grid and exports 4x frames.

Usage: python3 catalog/sprites/bobbin/draw.py   (needs Pillow)
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

OUT = Path(__file__).parent
W, H, SCALE = 48, 52, 4
INK, THREAD, THREAD_D, THREAD_L = '#2b1a35', '#d8466f', '#a92c5a', '#f27f94'
WOOD, WOOD_D, WOOD_L = '#e6ae6a', '#b87840', '#f8d59b'
STEEL, STEEL_L, WHITE, MINT, GOLD = '#8fa3b8', '#dfe9f2', '#fffaf0', '#58c9a5', '#ffd35c'


class Canvas:
    def __init__(self):
        self.img = Image.new('RGBA', (W, H))

    def part(self, paint, outline=True):
        """Paint one part on its own layer, ink its silhouette, then stack it."""
        layer = Image.new('RGBA', (W, H))
        paint(ImageDraw.Draw(layer))
        if outline:
            a = layer.getchannel('A')
            grown = a
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                shifted = Image.new('L', (W, H))
                shifted.paste(a, (dx, dy))
                grown = ImageChops.lighter(grown, shifted)
            ink = Image.new('RGBA', (W, H), INK)
            ink.putalpha(grown)
            self.img.alpha_composite(ink)
        self.img.alpha_composite(layer)


def curve(pts, steps=10):
    p = [pts[0], *pts, pts[-1]]
    out = []
    for i in range(1, len(p) - 2):
        for s in range(steps + 1):
            t = s / steps
            out.append(tuple(round(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                                          + (3 * b - a - 3 * c + d) * t ** 3))
                             for a, b, c, d in zip(p[i - 1], p[i], p[i + 1], p[i + 2])))
    return out


def strand(c, pts):
    c.part(lambda d: [d.rectangle((x, y, x + 1, y + 1), fill=THREAD_L) for x, y in curve(pts)])


def limb(c, a, b, hand=True):
    def paint(d):
        d.line((*a, *b), fill=WOOD_D, width=2)
        if hand:
            d.rectangle((b[0] - 1, b[1] - 1, b[0] + 1, b[1] + 1), fill=WOOD_L)
    c.part(paint)


def bobbin(dx=0, dy=0, face=0, eyes='open', mouth='smile', arms=((10, 34), (38, 34)),
           feet=((19, 0), (29, 0)), tail=((29, 5), (36, 5), (40, 11), (37, 17)), lean=4,
           squash=0, arms_front=False, after=None):
    c = Canvas()
    top = 15 + dy + squash
    base = 38 + dy
    P = lambda q: (q[0] + dx, q[1] + dy)

    for fx, lift in feet:
        x = fx + dx
        c.part(lambda d: (d.rectangle((x - 1, base + 4, x + 1, 47 + dy - lift), fill=WOOD_D),
                          d.rectangle((x - 2, 47 + dy - lift, x + 3, 49 + dy - lift), fill=WOOD)))
    # Needle antenna, then the loose thread running from its eye
    nx = 24 + dx
    c.part(lambda d: (d.line((nx, top, nx + lean, top - 11), fill=STEEL, width=2),
                      d.line((nx, top, nx + lean, top - 11), fill=STEEL_L)))
    strand(c, [(x + dx, y + dy + squash) for x, y in tail])

    if not arms_front:
        limb(c, (15 + dx, 31 + dy), P(arms[0]))
        limb(c, (33 + dx, 31 + dy), P(arms[1]))

    def spool(d):
        d.rectangle((16 + dx, top + 4, 32 + dx, base), fill=THREAD)
        d.rectangle((15 + dx, top + 7, 33 + dx, base - 3), fill=THREAD)
        for y in range(top + 6, base, 4):
            d.line((15 + dx, y + 1, 33 + dx, y - 1), fill=THREAD_D)
        d.rectangle((16 + dx, top + 7, 17 + dx, base - 5), fill=THREAD_L)
    c.part(spool)
    # Smooth face patch so the features read clearly over the thread
    c.part(lambda d: d.rounded_rectangle((17 + dx + face, top + 7, 31 + dx + face, base - 4), 3,
                                         fill='#ffc9b8'), outline=False)
    for y, x0, x1 in ((top, 14, 34), (base, 13, 35)):
        c.part(lambda d: (d.rounded_rectangle((x0 + dx, y, x1 + dx, y + 4), 1, fill=WOOD),
                          d.line((x0 + 1 + dx, y, x1 - 1 + dx, y), fill=WOOD_L),
                          d.line((x0 + 1 + dx, y + 4, x1 - 1 + dx, y + 4), fill=WOOD_D)))

    d = ImageDraw.Draw(c.img)
    ey = top + 10
    for ex in (20 + dx + face, 28 + dx + face):
        if eyes in ('open', 'up', 'left', 'right'):
            d.rectangle((ex - 1, ey, ex + 1, ey + 4), fill=INK)
            gx, gy = {'open': (-1, 0), 'up': (0, 0), 'left': (-1, 2), 'right': (1, 2)}[eyes]
            d.rectangle((ex + gx, ey + gy, ex + gx, ey + gy + 1), fill=WHITE)
        elif eyes == 'closed':
            d.line((ex - 1, ey + 3, ex + 1, ey + 3), fill=INK)
        elif eyes == 'happy':
            d.point([(ex - 2, ey + 3), (ex - 1, ey + 2), (ex, ey + 1), (ex + 1, ey + 2), (ex + 2, ey + 3)], fill=INK)
        elif eyes == 'cross':
            d.line((ex - 1, ey + 1, ex + 1, ey + 3), fill=INK)
            d.line((ex - 1, ey + 3, ex + 1, ey + 1), fill=INK)
    mx, my = 24 + dx + face, ey + 6
    if mouth == 'smile':
        d.point([(mx - 1, my), (mx, my + 1), (mx + 1, my)], fill=INK)
    elif mouth == 'open':
        d.rectangle((mx - 2, my - 1, mx + 2, my + 1), fill=INK)
        d.line((mx - 1, my + 1, mx + 1, my + 1), fill=THREAD)
    elif mouth == 'flat':
        d.line((mx - 1, my, mx + 1, my), fill=INK)
    elif mouth == 'sad':
        d.point([(mx - 2, my + 1), (mx - 1, my), (mx, my), (mx + 1, my), (mx + 2, my + 1)], fill=INK)

    if after:
        after(c)
    if arms_front:
        limb(c, (15 + dx, 32 + dy), P(arms[0]))
        limb(c, (33 + dx, 32 + dy), P(arms[1]))
    return c.img


def idle():
    for sway, eyes in ((0, 'open'), (1, 'open'), (2, 'open'), (2, 'closed'), (1, 'open'), (0, 'open')):
        yield bobbin(eyes=eyes, tail=((29, 5), (36, 5), (40 + sway, 11), (37 + sway, 17)))


def walk():
    stride = [(-4, 0, 4, 0), (-2, 0, 2, 2), (1, 0, -1, 3), (3, 0, -3, 1),
              (4, 0, -4, 0), (2, 2, -2, 0), (-1, 3, 1, 0), (-3, 1, 3, 0)]
    for i, (a, la, b, lb) in enumerate(stride):
        flow = (0, 1, 2, 1)[i % 4]
        yield bobbin(face=2, eyes='right', lean=2, feet=((22 + a, la), (26 + b, lb)),
                     arms=((11 - b // 2, 35), (37 - a // 2, 35)),
                     tail=((26, 5), (18, 3 + flow), (11, 7 - flow), (4, 5 + flow)))


def waving():
    for hand in ((41, 17), (44, 20), (41, 17), (38, 15)):
        yield bobbin(eyes='happy', mouth='open', arms=((10, 34), hand), lean=-4,
                     tail=((19, 5), (12, 4), (7, 9), (9, 16)))


def jumping():
    up = ((9, 21), (39, 21))
    yield bobbin(squash=3, eyes='closed', arms=((9, 37), (39, 37)))
    yield bobbin(dy=-3, eyes='open', mouth='open', arms=up, feet=((19, 0), (29, 0)),
                 tail=((29, 5), (34, 10), (39, 17), (40, 26)),)
    yield bobbin(dy=-4, squash=2, eyes='happy', mouth='open', arms=((7, 18), (41, 18)), feet=((16, 3), (32, 3)),
                 tail=((29, 5), (35, 7), (41, 12), (43, 24)))
    yield bobbin(dy=-2, eyes='open', mouth='open', arms=up, feet=((18, 1), (30, 1)),
                 tail=((29, 5), (35, 3), (40, 4), (43, 8)))
    yield bobbin(squash=2, eyes='happy', arms=((9, 36), (39, 36)))


def failed():
    # The thread comes loose and ends up in a tangle on the floor
    tangle = [(29, 7), (37, 9), (42, 18), (41, 28), (43, 38), (42, 45), (36, 46)]
    def pile(c):
        c.part(lambda d: d.ellipse((36, 42, 45, 49), fill=THREAD_L))
        c.part(lambda d: (d.arc((37, 43, 43, 48), 150, 330, fill=THREAD_D),
                          d.arc((39, 44, 45, 50), 160, 300, fill=THREAD_D)), outline=False)

    for i in range(8):
        n = min(len(tangle), 3 + i)
        late = i >= 3
        yield bobbin(squash=min(i, 2), eyes='cross' if late else 'open', mouth='sad', lean=4 if i < 2 else 7,
                     arms=((9, 38), (39, 38)) if late else ((14, 18), (34, 18)), tail=tangle[:n],
                     after=pile if i >= 4 else None)


def waiting():
    def zed(x, y, s):
        def paint(d):
            d.rectangle((x - 1, y - 1, x + s + 1, y + s + 1), fill=INK)
            d.line((x, y, x + s, y), fill=WHITE)
            d.line((x + s, y, x, y + s), fill=WHITE)
            d.line((x, y + s, x + s, y + s), fill=WHITE)
        return paint
    for i in range(6):
        def zs(c, i=i):
            if i >= 1:
                c.part(zed(38, 17, 3), outline=False)
            if i >= 3:
                c.part(zed(40, 7, 5), outline=False)
        # Sat down: legs out in front, thread curled up beside it
        yield bobbin(squash=3, eyes='closed', mouth='flat', lean=-5, arms=((15, 37), (33, 37)), arms_front=True,
                     feet=((14, 0), (32, 0)), tail=((18, 5), (10, 8), (6, 18), (7, 30), (5, 40), (8, 47)), after=zs)


def running():
    # Knitting: the needles cross back and forth and the swatch grows
    for i in range(6):
        k = i % 2
        def knit(c, i=i, k=k):
            c.part(lambda d: (d.rectangle((19, 38, 29, 40 + i), fill=MINT),
                              [d.line((19, y, 29, y), fill='#2f9478') for y in range(39, 41 + i, 2)]))
            c.part(lambda d: d.line((13, 32 - k * 2, 28, 38), fill=STEEL_L))
            c.part(lambda d: d.line((35, 30 + k * 2, 20, 38), fill=STEEL_L))
        yield bobbin(eyes='left' if k else 'right', mouth='flat', arms=((14, 35 - k), (34, 34 + k)),
                     arms_front=True, after=knit, tail=((29, 5), (38, 8), (42, 20), (40, 30), (35, 36)))


def review():
    # Peers through a big coat button used as a magnifying lens
    for x, look in ((13, 'left'), (13, 'left'), (17, 'left'), (30, 'right'), (34, 'right'), (30, 'right')):
        def lens(c, x=x):
            def paint(d):
                d.ellipse((x - 6, 21, x + 6, 33), fill=GOLD)
                d.ellipse((x - 4, 23, x + 4, 31), fill='#d8f3f4')
                d.rectangle((x - 1, 25, x + 1, 29), fill=INK)
                d.point((x - 1 if look == 'left' else x + 1, 26), fill=WHITE)
            c.part(paint)
        left = look == 'left'
        yield bobbin(eyes=look, mouth='flat', face=-1 if left else 1, after=lens, arms_front=True,
                     arms=((x, 36), (37, 37)) if left else ((11, 37), (x, 36)))


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.resize((W * SCALE, H * SCALE), Image.NEAREST).save(path, optimize=True)


STATES = {
    'idle': list(idle()), 'running-right': list(walk()),
    'running-left': [f.transpose(Image.FLIP_LEFT_RIGHT) for f in walk()],
    'waving': list(waving()), 'jumping': list(jumping()), 'failed': list(failed()),
    'waiting': list(waiting()), 'running': list(running()), 'review': list(review()),
}
if __name__ == '__main__':
    for state, frames in STATES.items():
        for i, frame in enumerate(frames, 1):
            save(frame, OUT / state / f'{i}.png')
    save(STATES['idle'][0], OUT.parent / 'bobbin.png')
