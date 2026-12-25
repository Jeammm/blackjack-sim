"""Bakes the 3D page's textures into web/public/tex/.

Cardboard and box printing come from the photos of the real machine in
firmware/info/images: the camera is solved from the box's front face, so its front
and top can be straightened to scale. The room and desk are CC0 from polyhaven.com
(newman_cafeteria, oak_veneer_01). Needs numpy, scipy and Pillow.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PHOTOS = os.path.join(ROOT, 'firmware/info/images/')
CC0 = os.path.join(ROOT, 'vendor/polyhaven/')
OUT = os.path.join(ROOT, 'web/public/tex/')
rng = np.random.default_rng(7)

# The real box, in cm. The proportions come out of the camera solve; the scale
# comes from the coin acceptor, a standard 64 x 125 mm part.
W, H, D = 36.4, 27.6, 24.5


def load(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(float)


def save(a, name, quality=86):
    Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(OUT + name, quality=quality, method=6)


# ------------------------------------------------------------------ geometry
def homography(src, dst):
    A, b = [], []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        b += [u, v]
    return np.append(np.linalg.solve(np.array(A, float), np.array(b, float)), 1).reshape(3, 3)


def warp(im, quad, w, h):
    m = homography(quad, [(0, 0), (w, 0), (w, h), (0, h)])
    y, x = np.mgrid[0:h, 0:w] + 0.5
    d = m[2, 0] * x + m[2, 1] * y + 1
    u = (m[0, 0] * x + m[0, 1] * y + m[0, 2]) / d
    v = (m[1, 0] * x + m[1, 1] * y + m[1, 2]) / d
    return np.stack([map_coordinates(im[..., c], [v - 0.5, u - 0.5], order=3, mode='nearest')
                     for c in range(3)], -1).clip(0, 255)


FRONT_QUAD = [(118, 858), (1141, 748), (1106, 1412), (160, 1550)]


def solve_camera():
    """Returns P(x, y, z): photo position of a point in cm from the front's top-left
    corner, x right, y down, z into the box."""
    c = np.array([600, 800.0])
    m = homography([(x - c[0], y - c[1]) for x, y in FRONT_QUAD], [(0, 0), (W, 0), (W, H), (0, H)])
    h1, h2, h3 = m.T
    f = np.sqrt(abs((h1[0] * h2[0] + h1[1] * h2[1]) / (h1[2] * h2[2])))
    k = np.diag([1 / f, 1 / f, 1])
    s = np.linalg.norm(k @ h1)
    r1, t = k @ h1 / s, k @ h3 / s
    r2 = k @ h2 / np.linalg.norm(k @ h2)
    r3 = np.cross(r1, r2)

    def project(x, y, z):
        v = r1 * x + r2 * y + r3 * z + t
        return f * v[0] / v[2] + c[0], f * v[1] / v[2] + c[1]
    return project


# ---------------------------------------------------------------- cardboard
def make_kraft(size=1024):
    """A seamless tile of the machine's own cardboard, quilted from close-ups."""
    p1, p3 = load(PHOTOS + 'player_1.png'), load(PHOTOS + 'player_3.png')
    clean = [p1[112:232, 125:770], p1[245:285, 125:500], p3[92:128, 330:690]]
    flat = []
    for s in clean:  # remove the lighting, keep the fibres
        low = np.stack([gaussian_filter(s[..., c], 30, mode='nearest') for c in range(3)], -1)
        flat.append(s - low)
    patch, over = 72, 24
    step = patch - over
    n = int(np.ceil(size / step))
    size = n * step
    out, weight = np.zeros((size, size, 3)), np.zeros((size, size, 1))
    ramp = np.minimum(1, (np.minimum(np.arange(patch), np.arange(patch)[::-1]) + 0.5) / over)
    mask = np.outer(ramp, ramp)[..., None]
    pieces = [s for s in flat if min(s.shape[:2]) >= patch]
    for j in range(n):
        for i in range(n):
            s = pieces[rng.integers(len(pieces))]
            y, x = rng.integers(s.shape[0] - patch + 1), rng.integers(s.shape[1] - patch + 1)
            q = s[y:y + patch, x:x + patch]
            if rng.random() < 0.5: q = q[:, ::-1]
            if rng.random() < 0.5: q = q[::-1]
            yy = (np.arange(patch) + j * step) % size
            xx = (np.arange(patch) + i * step) % size
            out[np.ix_(yy, xx)] += q * mask
            weight[np.ix_(yy, xx)] += mask ** 2
    out = out / np.sqrt(weight)  # keeps the contrast in the blends
    return out  # zero-mean fibre detail


def tiled(tile, h, w, scale=1.0):
    y, x = np.mgrid[0:h, 0:w] / scale
    n = tile.shape[0]
    return np.stack([map_coordinates(tile[..., c], [y % n, x % n], order=1, mode='grid-wrap')
                     for c in range(3)], -1)


def blotches(h, w, sigma, amount):
    a = gaussian_filter(rng.standard_normal((h // 4 + 1, w // 4 + 1)), sigma / 4)
    a = np.asarray(Image.fromarray(a / a.std()).resize((w, h), Image.BICUBIC))
    return (a * amount)[..., None]


def normal_map(height, strength, wrap=True):
    mode = 'wrap' if wrap else 'edge'
    p = np.pad(height, 1, mode=mode)
    dx = (p[1:-1, 2:] - p[1:-1, :-2]) * strength
    dy = (p[2:, 1:-1] - p[:-2, 1:-1]) * strength
    n = np.stack([-dx, dy, np.ones_like(dx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 127.5 + 127.5


KRAFT = np.array([192, 165, 130.0])  # the controllers' colour in daylight photos


def match(a, base, amount):
    """Pulls a face's colour towards the common cardboard colour."""
    return a * (1 - amount + amount * KRAFT / base)


def soft(mask, sigma):
    return gaussian_filter(mask.astype(float), sigma)[..., None]


def box_mask(h, w, x0, y0, x1, y1):
    m = np.zeros((h, w))
    m[int(max(y0, 0)):int(y1), int(max(x0, 0)):int(x1)] = 1
    return m


# ------------------------------------------------------------------- faces
def front_face(photo, fibre):
    w, h = 1950, 1480
    a = warp(photo, FRONT_QUAD, w, h) * 1.16
    sx, sy = w / 1950, h / 1320  # positions below were measured at 1950 x 1320
    # Behind the coin acceptors and the return openings: continue the cardboard,
    # with its tape bands, from the clean strip at the left edge.
    clean = np.median(a[:, int(6 * sx):int(42 * sx)], axis=1)
    clean = gaussian_filter(clean, (5, 0))
    fill = clean[:, None, :] + tiled(fibre, h, w, 0.75)
    for x0, y0, x1, y1 in [(246, 150, 604, 812), (1396, 165, 1750, 812),
                           (205, 1092, 605, 1320), (1412, 1086, 1812, 1320)]:
        m = soft(box_mask(h, w, x0 * sx, y0 * sy, x1 * sx, y1 * sy), 4)
        a = a * (1 - m) + fill * m
    save(match(a, np.median(a[1000:1060, 60:400].reshape(-1, 3), axis=0), 0.85), 'front.webp', 84)


def top_face(photo, project, fibre):
    w, h = 1950, 1312
    deep = D
    a = warp(photo, [project(0, 0, deep), project(W, 0, deep), project(W, 0, 0), project(0, 0, 0)], w, h) * 1.12
    base = np.median(a[int(h * .955):int(h * .985), int(w * .1):int(w * .9)].reshape(-1, 3), axis=0)
    fill = base + tiled(fibre, h, w, 0.75) + blotches(h, w, 90, 3)

    def cm(x0, z0, x1, z1):  # z measured from the front edge
        return box_mask(h, w, x0 / W * w, h - z1 / D * h, x1 / W * w, h - z0 / D * h)
    # The photo cuts off the last handling mark. It is symmetrical, so mirror its left half.
    a[1030:1200, 1809:1893] = a[1030:1200, 1725:1809][:, ::-1]
    # Keep only cardboard that is in plain view: the front strip and the left margin.
    keep = np.maximum(cm(0, 0, 35.5, 4.6), cm(0, 4.6, 4.0, 9.8))
    m = soft(keep, 7)
    save(match(a * m + fill * (1 - m), base, 0.9), 'top.webp', 84)


def font(size, name='DejaVuSans-Bold.ttf'):
    try:
        return ImageFont.truetype(name, size)
    except OSError:
        return ImageFont.truetype(os.path.expanduser('~/.local/share/fonts/' + name), size)


def ink(a, layer, colour, strength=0.86):
    """Prints a mask onto cardboard: ink soaks in, so the fibres still show."""
    worn = np.clip(1 + gaussian_filter(rng.standard_normal(layer.shape), 1.2) * 0.35, 0.6, 1.1)
    m = (gaussian_filter(layer, 0.9) * strength * worn)[..., None]
    return a * (1 - m) + (np.array(colour) + (a - a.mean((0, 1))) * 0.6) * m


def print_layer(h, w, draw_fn):
    im = Image.new('L', (w, h), 0)
    draw_fn(ImageDraw.Draw(im))
    return np.asarray(im).astype(float) / 255


BLUE, PINK = (42, 44, 104), (196, 62, 112)


def side_face(fibre):
    """The sides are barely visible in the photos, so this follows the front's style."""
    w, h = 1312, 1480
    a = KRAFT * 0.98 + tiled(fibre, h, w, 0.75) + blotches(h, w, 120, 3.5)
    layer = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(layer)
    d.rectangle([330, 120, 980, 400], outline=255, width=9)
    d.line([330, 290, 980, 290], fill=255, width=7)
    d.text((655, 205), '1315033617', font=font(92), fill=255, anchor='mm')
    d.text((655, 345), 'Net Content 1800 ml x 6 Pouches', font=font(32), fill=255, anchor='mm')
    a = ink(a, np.asarray(layer.rotate(180)).astype(float) / 255, BLUE)
    swoosh = print_layer(h, w, lambda d: (d.pieslice([-900, 170, 1900, 1500], 200, 330, fill=255),
                                         d.pieslice([-900, 215, 1950, 1560], 190, 340, fill=0)))
    a = ink(a, swoosh, PINK, 0.8)
    band = soft(box_mask(h, w, 0, 690, w, 1130), 1.5)  # packing tape darkens the board
    a = a * (1 - band * 0.13)
    a -= soft(box_mask(h, w, 0, 742, w, 747), 1.2) * 60  # the flap seam
    save(a, 'side.webp', 82)


def back_face(fibre):
    w, h = 1200, 910
    a = KRAFT * 0.97 + tiled(fibre, h, w, 0.5) + blotches(h, w, 120, 3.5)
    band = soft(box_mask(h, w, 0, 400, w, 640), 1.2)
    save(a * (1 - band * 0.12), 'back.webp', 80)


def panel_face(fibre):
    w, h = 1500, 680
    a = KRAFT * 1.0 + tiled(fibre, h, w, 0.6) + blotches(h, w, 140, 4)
    for y, depth in [(250, 16), (262, -10), (392, 12), (402, -8)]:  # old fold lines
        wobble = (np.sin(np.arange(w) / 190) * 5 + y).astype(int)
        m = np.zeros((h, w))
        for t in range(-2, 3): m[np.clip(wobble + t, 0, h - 1), np.arange(w)] = 1
        a -= soft(m, 3) * depth
    save(a, 'panel.webp', 82)


def controller_top(fibre):
    """14 x 10 cm. Glue stains and the pencil line are where the photos show them."""
    w, h = 1120, 800
    a = KRAFT * 1.03 + tiled(fibre, h, w, 1.0) + blotches(h, w, 90, 3)
    stains = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w]
    for x, y, r in [(880, 268, 40), (985, 365, 42), (960, 330, 34), (820, 262, 22), (268, 330, 34), (300, 345, 24),
                    (870, 500, 26), (455, 230, 20)]:
        edge = blotches(h, w, 9, 0.22)[..., 0]
        stains = np.maximum(stains, np.hypot(xx - x, (yy - y) * 1.15) < r * (1 + edge))
    a *= 1 - soft(stains, 3) * np.array([0.30, 0.36, 0.42])
    pencil = box_mask(h, w, 25, 187, w - 25, 189) * (rng.random((h, w)) > 0.3)
    a -= soft(pencil, 0.8) * 55
    save(a, 'controller.webp', 84)


def corrugation():
    """A cut edge of single-wall board, 8 flutes wide: two liners and the wave."""
    w, h = 1024, 128
    y, x = np.mgrid[0:h, 0:w].astype(float)
    a = np.ones((h, w, 3)) * [58, 42, 27]
    noise = gaussian_filter(rng.standard_normal((h, w)), 2, mode='wrap') * 30
    wave = h / 2 + np.sin(x / w * 2 * np.pi * 8) * (h * 0.36)
    slope = np.sqrt(1 + (h * 0.36 * 2 * np.pi * 8 / w * np.cos(x / w * 2 * np.pi * 8)) ** 2)
    paper = np.clip(1.5 - np.abs(y - wave) / slope / 6, 0, 1)
    paper = np.maximum(paper, np.clip(1.5 - np.minimum(y, h - 1 - y) / 11, 0, 1))
    a = a * (1 - paper[..., None]) + (np.array([206, 178, 138]) + noise[..., None]) * paper[..., None]
    save(a, 'edge.webp', 84)


# --------------------------------------------------------------- electronics
def pcb(name, size, colour, draw_fn, ss=3):
    w, h = size
    im = Image.new('RGB', (w * ss, h * ss), colour)
    draw_fn(ImageDraw.Draw(im), ss)
    im = im.resize((w, h), Image.LANCZOS)
    a = np.asarray(im).astype(float)
    save(a + rng.standard_normal((h, w, 1)) * 2, name, 90)


def hole(d, s, x, y, rx, ry, plate=(196, 186, 150)):
    d.rounded_rectangle([(x - rx - 7) * s, (y - ry - 7) * s, (x + rx + 7) * s, (y + ry + 7) * s], 14 * s, fill=plate)
    d.rounded_rectangle([(x - rx) * s, (y - ry) * s, (x + rx) * s, (y + ry) * s], 9 * s, fill=(70, 54, 36))


def oled_pcb(d, s):  # 27 x 27.5 mm at 16 px/mm
    white = (222, 228, 238)
    for x in (44, 388):
        for y in (34, 406): hole(d, s, x, y, 19, 14)
    d.rectangle([128 * s, 12 * s, 304 * s, 52 * s], outline=white, width=3 * s)
    for i, label in enumerate(['VCC', 'GND', 'SCL', 'SDA']):
        x = 152 + i * 43
        d.ellipse([(x - 13) * s, 19 * s, (x + 13) * s, 45 * s], fill=(176, 178, 172))
        d.ellipse([(x - 6) * s, 23 * s, (x + 2) * s, 31 * s], fill=(246, 246, 240))
        d.text((x * s, 63 * s), label, font=font(15 * s), fill=white, anchor='mm')


def encoder_pcb(d, s):  # 19 x 27 mm at 14 px/mm
    white = (226, 226, 222)
    for y in (100, 300): hole(d, s, 226, y, 12, 12, (18, 18, 20)); d.ellipse([205 * s, (y - 21) * s, 247 * s, (y + 21) * s], outline=white, width=3 * s)
    for i, label in enumerate(['CLK', 'DT', 'SW', '+', 'GND']):
        t = Image.new('L', (60 * s, 22 * s), 0)
        ImageDraw.Draw(t).text((30 * s, 11 * s), label, font=font(17 * s), fill=255, anchor='mm')
        t = t.rotate(90, expand=True)
        d._image.paste(white, (int((34 + i * 38 - 11) * s), 34 * s), t)
        d.ellipse([(26 + i * 38) * s, 8 * s, (42 + i * 38) * s, 24 * s], fill=(190, 190, 184))
    d.rectangle([6 * s, 6 * s, 210 * s, 30 * s], outline=white, width=2 * s)


def button_pcb(d, s):  # 23 x 24 mm at 14 px/mm
    white = (228, 228, 224)
    for x in (34, 288):
        for y in (32,): hole(d, s, x, y, 13, 13, (150, 146, 132))
    d.rectangle([92 * s, 24 * s, 230 * s, 92 * s], outline=white, width=3 * s)
    for i, label in enumerate('SVG'):
        d.text(((116 + i * 45) * s, 74 * s), label, font=font(24 * s), fill=white, anchor='mm')
    d.rectangle([84 * s, 128 * s, 262 * s, 306 * s], outline=white, width=3 * s)
    d.line([(270 * s, 110 * s), (292 * s, 60 * s), (300 * s, 130 * s)], fill=white, width=13 * s, joint='curve')  # the paint mark
    d.line([(276 * s, 98 * s), (300 * s, 96 * s)], fill=white, width=10 * s)


def esp_pcb(d, s):  # 28 x 55 mm at 8 px/mm
    white = (220, 220, 215)
    for x in (10, 214):
        for i in range(19): d.ellipse([(x - 5) * s, (30 + i * 21) * s, (x + 5) * s, (40 + i * 21) * s], fill=(200, 176, 96))
    d.rectangle([40 * s, 40 * s, 184 * s, 190 * s], fill=(168, 170, 172))
    d.rectangle([46 * s, 46 * s, 178 * s, 184 * s], outline=(120, 122, 124), width=2 * s)
    d.text((112 * s, 80 * s), 'ESP32-S', font=font(20 * s), fill=(70, 72, 74), anchor='mm')
    d.text((112 * s, 112 * s), 'ISM 2.4GHz  802.11 b/g/n', font=font(8 * s), fill=(80, 82, 84), anchor='mm')
    for i in range(6): d.line([(46 + i * 24) * s, 8 * s, (46 + i * 24) * s, 32 * s], fill=(196, 160, 70), width=4 * s)
    d.line([46 * s, 8 * s, 178 * s, 8 * s], fill=(196, 160, 70), width=4 * s)
    d.rectangle([92 * s, 236 * s, 132 * s, 276 * s], fill=(16, 16, 18))
    d.rectangle([84 * s, 404 * s, 140 * s, 438 * s], fill=(180, 182, 184))
    d.text((112 * s, 330 * s), 'NodeMCU-32S', font=font(14 * s), fill=white, anchor='mm')


def acceptor_label():
    """The flat two-line sticker on the acceptor."""
    w, h = 1024, 300
    im = Image.new('RGB', (w, h), (30, 78, 190))
    d = ImageDraw.Draw(im)
    white = (226, 234, 250)
    def line(s, x, y, size):
        d.text((x, y), s, font=font(size), fill=white, anchor='mm')
    line('PLEASE INSERT COIN', w / 2, 78, 70)
    line('COIN REJECT BAR', w / 2 + 50, 226, 66)
    d.polygon([(82, 200), (148, 200), (115, 258)], fill=white)
    d.rectangle([0, 146, w, 153], fill=white)
    a = np.asarray(im).astype(float)
    a *= 1 + blotches(h, w, 40, 0.03)
    save(a, 'label.webp', 90)


def sparkle():
    """The acceptor's cast, sparkly metal face."""
    n = gaussian_filter(rng.standard_normal((512, 512)), 1.6, mode='wrap')
    n2 = gaussian_filter(rng.standard_normal((512, 512)), 3.2, mode='wrap')
    save(normal_map(n / n.std() + 0.5 * n2 / n2.std(), 0.26), 'sparkle.webp', 88)


# --------------------------------------------------------------------- coin
def coin():
    """A two-metal 10 baht coin: brass centre, steel ring, a temple spire and value."""
    n = 768
    yy, xx = np.mgrid[0:n, 0:n]
    r = np.hypot(xx - n / 2 + .5, yy - n / 2 + .5) / (n / 2)
    relief = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(relief)
    c = n // 2
    # The prang of Wat Arun, much simplified: stacked, tapering tiers.
    for i, (half, y0, y1) in enumerate([(118, 520, 545), (100, 494, 520), (84, 466, 494), (66, 432, 466), (50, 392, 432),
                                        (38, 344, 392), (28, 290, 344), (18, 246, 290)]):
        d.polygon([(c - half, y1), (c - half * 0.84, y0), (c + half * 0.84, y0), (c + half, y1)], fill=150 + (i % 2) * 60)
    d.polygon([(c - 10, 248), (c, 196), (c + 10, 248)], fill=230)
    for side in (-1, 1):
        for half, y0, y1 in [(24, 500, 545), (16, 462, 500), (8, 426, 462)]:
            x = c + side * 150
            d.polygon([(x - half, y1), (x - half * .7, y0), (x + half * .7, y0), (x + half, y1)], fill=185)
    thai = 'NotoSansThaiLooped-Bold.ttf'
    def text(angle, s, f, size):
        t = Image.new('L', (n, n), 0)
        ImageDraw.Draw(t).text((c, 66), s, font=font(size, f), fill=235, anchor='mm')
        relief.paste(255, (0, 0), t.rotate(angle, resample=Image.BICUBIC))
    text(0, '10', 'DejaVuSans-Bold.ttf', 66)
    text(180, '10', 'DejaVuSans-Bold.ttf', 66)
    text(90, 'บาท', thai, 54)
    text(-90, 'บาท', thai, 54)
    height = gaussian_filter(np.asarray(relief).astype(float) / 255, 1.6) * 5
    height += np.clip((r - 0.93) / 0.03, 0, 1) * 5            # raised rim
    beads = np.cos(np.arctan2(yy - c, xx - c) * 90) * np.exp(-((r - 0.905) / 0.013) ** 2)
    height += np.clip(beads, 0, 1) * 2.5
    height -= np.exp(-((r - 0.635) / 0.009) ** 2) * 4          # joint of the two metals
    scratches = np.zeros((n, n))
    im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im)
    for _ in range(170):
        x, y, a, l = rng.integers(n), rng.integers(n), rng.random() * np.pi, rng.integers(12, 80)
        d.line([x, y, x + np.cos(a) * l, y + np.sin(a) * l], fill=int(rng.integers(60, 200)), width=1)
    scratches = np.asarray(im).astype(float) / 255
    height -= gaussian_filter(scratches, 0.6) * 1.1
    save(normal_map(height, 0.55, wrap=False), 'coin_normal.webp', 90)

    brass, steel = np.array([206, 164, 92.0]), np.array([204, 204, 200.0])
    m = np.clip((0.635 - r) / 0.006, 0, 1)[..., None]
    a = brass * m + steel * (1 - m)
    grime = gaussian_filter(height, 5) - height
    a *= 1 - np.clip(grime, 0, 3)[..., None] * 0.13
    a *= 1 + blotches(n, n, 60, 0.035)
    save(a, 'coin.webp', 88)


# ------------------------------------------------------------ room and desk
def read_hdr(path):
    with open(path, 'rb') as f:
        while f.readline().strip(): pass
        _, h, _, w = f.readline().split()
        h, w = int(h), int(w)
        data = np.frombuffer(f.read(), np.uint8)
    out, p = np.zeros((h, w, 4), np.uint8), 0
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(data[p]); p += 1
                if n > 128:
                    out[y, x:x + n - 128, c] = data[p]; p += 1; x += n - 128
                else:
                    out[y, x:x + n, c] = data[p:p + n]; p += n; x += n
    e = out[..., 3:4].astype(float)
    return np.where(e > 0, out[..., :3] * 2.0 ** (e - 136), 0)


def room():
    """The HDR room, stored as an ordinary image with a log curve: value =
    (4096 ** v - 1) / 4095 * 24. Decoded in app/room.js. About 20 times smaller than the .hdr."""
    a = read_hdr(CC0 + 'room.hdr')
    a = a / a.mean((0, 1)) * a.mean()                # white balance, so chrome looks silver
    a = np.clip(a * 0.7 + a.mean(-1, keepdims=True) * 0.3, 0, 24) / 24
    save(np.log1p(a * 4095) / np.log(4096) * 255, 'room.webp', 88)


def desk():
    a = load(CC0 + 'oak_diff.jpg')
    grey = a.mean(-1, keepdims=True)
    # Tinted to the pale laminate of the desk in the photo.
    beech = np.array([205, 172, 122.0])
    save(((a * 0.2 + grey * 0.8) / a.mean() * 0.4 + 0.6) * beech, 'desk.webp', 82)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    photo = load(PHOTOS + 'full_machine.png')
    project = solve_camera()
    fibre = make_kraft()
    lum = fibre.mean(-1)
    save(KRAFT + tiled(fibre, 1024, 1024, 1024 / fibre.shape[0]), 'kraft.webp', 84)
    small = np.asarray(Image.fromarray(gaussian_filter(lum, 0.8, mode='wrap')).resize((768, 768), Image.BICUBIC))
    save(normal_map(small, 0.035), 'kraft_normal.webp', 84)
    front_face(photo, fibre)
    top_face(photo, project, fibre)
    side_face(fibre)
    back_face(fibre)
    panel_face(fibre)
    controller_top(fibre)
    corrugation()
    pcb('oled.webp', (432, 440), (22, 52, 122), oled_pcb)
    pcb('encoder.webp', (266, 378), (20, 20, 22), encoder_pcb)
    pcb('button.webp', (322, 336), (18, 18, 20), button_pcb)
    pcb('esp.webp', (224, 440), (18, 18, 20), esp_pcb)
    acceptor_label()
    sparkle()
    coin()
    room()
    desk()
    for f in sorted(os.listdir(OUT)):
        print(f'{f:22} {os.path.getsize(OUT + f) // 1024:5} KB')
