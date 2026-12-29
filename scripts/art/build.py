"""Готовые картинки приложения из исходников: кадр, перекраска, WebP.

python scripts/art/build.py <папка raw> <папка nasa>  →  src/assets/photo/*.webp
Исходники в git не лежат (по 1–2 МБ); что откуда — public/licenses/photos.txt.
Одна металлическая текстура красится здесь в шесть металлов — платных генераций это не требует.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

RAW, NASA = sys.argv[1], sys.argv[2]
ONLY = sys.argv[3:]  # начала имён — пересобрать только их
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'assets', 'photo')
Image.MAX_IMAGE_PIXELS = None


def raw(name):
    return Image.open(f'{RAW}/{name}.png')


def nasa(name):
    return Image.open(f'{NASA}/{name}.jpg').convert('RGB')


def save(im, name, size=None, q=66, aq=80):
    if size:
        im = im.resize(size, Image.LANCZOS)
    path = f'{OUT}/{name}.webp'
    if ONLY and not any(name.startswith(o) for o in ONLY):
        return
    im.save(path, 'WEBP', quality=q, alpha_quality=aq, method=6)
    print(f'{name:18} {im.size[0]}x{im.size[1]} {os.path.getsize(path) / 1024:6.1f} КБ')


def arr(im):
    return np.asarray(im.convert('RGB')).astype(np.float32) / 255


def img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


def lum(a):
    return a @ np.array([0.2126, 0.7152, 0.0722], np.float32)


def grade(im, gain=1.0, gamma=1.0, sat=1.0, tint=(1, 1, 1)):
    a = arr(im)
    g = lum(a)[..., None]
    return img(((g + (a - g) * sat) * np.array(tint, np.float32)).clip(0, 1) ** gamma * gain)


def ramp(im, stops, lo=0.0, hi=1.0):
    """Яркость → цвет по точкам (0…1, #rrggbb)."""
    g = ((lum(arr(im)) - lo) / (hi - lo)).clip(0, 1)
    xs = [s[0] for s in stops]
    cs = [[int(s[1][i : i + 2], 16) / 255 for i in (1, 3, 5)] for s in stops]
    return img(np.stack([np.interp(g, xs, [c[k] for c in cs]) for k in range(3)], -1))


def cut(name, pad=0):
    """Предмет на прозрачном фоне — квадратом по его границам."""
    im = raw(name).convert('RGBA')
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    s = max(x1 - x0, y1 - y0) + pad * 2
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    box = [round(cx - s / 2), round(cy - s / 2)]
    out = Image.new('RGBA', (s, s))
    out.paste(im, (-box[0], -box[1]))
    return out


def recolor(im, **kw):
    out = grade(im, **kw).convert('RGBA')
    out.putalpha(im.getchannel('A'))
    return out


# ---- Плитки «Прогресса»: поле 175–197 × 106, предмет в правой половине ----
T = (600, 324)
for name, box, kw in [
    ('coins', (40, 138, 1248, 790), dict(gain=1.15)),
    ('cup-nb3', (160, 150, 1248, 738), dict(gain=1.05)),
    ('match', (208, 100, 1248, 662), {}),
    ('match-off', (208, 100, 1248, 662), {}),
    ('road', (0, 120, 1248, 794), dict(gain=1.04)),
    ('gift', (170, 150, 1170, 690), dict(gain=0.95)),
]:
    save(grade(raw(name).convert('RGB').crop(box), **kw), 'tile-' + name.removesuffix('-nb3'), T, 74)

# ---- Знаки уровней: крупный (шапка, планшет) и мелкий (строки) ----
hexa = cut('hex')
signs = {
    'trail': recolor(hexa, gain=1.12, tint=(1.12, 0.94, 0.8)),
    'summit': recolor(hexa, sat=0.08, gain=1.42, gamma=0.92, tint=(0.97, 1.0, 1.05)),
    'moon': cut('moon'),
    'sun': cut('sun'),
    'stars': cut('gem'),
    'galaxy': cut('orb'),
}
for k, im in signs.items():
    save(im, 'sign-' + k, (480, 480), 74)
    if k == 'moon':  # в строке рейтинга число стоит прямо на кратерах — мелкая луна светлее и ровнее
        soft = im.filter(ImageFilter.GaussianBlur(5))
        soft.putalpha(im.getchannel('A'))
        im = recolor(Image.blend(im, soft, 0.6), gain=1.05, gamma=0.55, tint=(0.97, 1.0, 1.04))
    save(im, 'sign-' + k + '-s', (132, 132), 80)
# Жетоны наград (RewardBadge) — тот же шестиугольник, металл по редкости.
save(recolor(hexa, gain=1.35, gamma=0.95, tint=(1.12, 0.98, 0.66)), 'hex-gold-s', (132, 132), 80)
save(recolor(hexa, sat=0.05, gain=0.42, gamma=1.1, tint=(0.95, 1.0, 1.06)), 'hex-black-s', (132, 132), 80)

save(cut('coink'), 'coin', (420, 420), 74)
save(cut('coink'), 'coin-s', (96, 96), 80)

# ---- Металл: одна текстура, шесть красок ----
base = raw('steel').convert('RGB').crop((60, 150, 1188, 620))
METALS = {
    'gold': [(0, '#5e3d0c'), (0.45, '#b98a35'), (0.8, '#e6c47a'), (1, '#fff3cf')],
    'silver': [(0, '#6d757c'), (0.45, '#adb5bb'), (0.8, '#dbe0e4'), (1, '#ffffff')],
    'bronze': [(0, '#4a2510'), (0.45, '#96592f'), (0.8, '#cc946a'), (1, '#f6d9c0')],
    'steel': [(0, '#3f464a'), (0.45, '#798286'), (0.8, '#a9b1b4'), (1, '#dde2e4')],
    'blue': [(0, '#08142e'), (0.45, '#1b3a74'), (0.8, '#3c68b4'), (1, '#a9c4f0')],
    'black': [(0, '#08090a'), (0.45, '#1b1d20'), (0.8, '#35383d'), (1, '#83878d')],
}
# Зерно шлифовки — заметнее, иначе сжатие съедает его и металл читается пластиком.
g = lum(arr(base.resize((640, 267), Image.LANCZOS)))
soft = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255
base = img(np.repeat((soft + (g - soft) * 1.9)[..., None], 3, -1))
for k, stops in METALS.items():
    save(ramp(base, stops, 0.42, 0.97), 'metal-' + k, (560, 234), 70)

# ---- «Путь» и вход в ранг: фоны во весь экран ----
B = (780, 1040)
save(grade(raw('roofs').convert('RGB').filter(ImageFilter.GaussianBlur(0.8)), gain=1.0), 'sky-trail', B, 58)
save(raw('peaks').convert('RGB'), 'sky-summit', B, 62)
save(raw('cloudsea').convert('RGB'), 'sky-moon', B, 62)

stars = nasa('iss072e159833')
save(grade(stars.crop((560, 0, 1520, 1280)), sat=0.55, gain=0.95, tint=(0.9, 0.98, 1.12)), 'sky-stars', (600, 800), 44)
gal = nasa('m101c').resize((1800, 1800), Image.LANCZOS)
save(grade(gal, sat=0.38, gamma=1.18, tint=(1.06, 1.0, 1.02)).crop((330, 160, 1450, 1653)), 'sky-galaxy', B, 50)

# Диски: чёрный космос вокруг — в прозрачность.
def disc(im, cx, cy, r, soft=1.5):
    im = im.crop((cx - r, cy - r, cx + r, cy + r))
    n = im.size[0]
    y, x = np.mgrid[0:n, 0:n] - (n - 1) / 2
    a = ((r - 1 - np.hypot(x, y)) / soft).clip(0, 1)
    out = im.convert('RGBA')
    out.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
    return out


save(disc(grade(nasa('moon'), gain=1.28, gamma=0.96, tint=(1.02, 1.0, 0.96)), 700, 700, 696), 'moon', (540, 540), 66)

sun = nasa('sun')
SUN = [(0, '#1a0500'), (0.16, '#7a2a02'), (0.42, '#e08a18'), (0.75, '#ffd970'), (1, '#fffbe6')]
glow = ramp(sun.crop((0, 0, 1024, 930)), SUN, 0.02, 0.62)
a = lum(arr(sun.crop((0, 0, 1024, 930))))
y, x = np.mgrid[0:930, 0:1024]
body = ((396 - np.hypot(x - 512, y - 512)) / 3).clip(0, 1)  # сам диск непрозрачный, сияние — по яркости
al = Image.fromarray((np.maximum((a / 0.10).clip(0, 1) ** 1.2, body) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))
glow = glow.convert('RGBA')
glow.putalpha(al)
save(glow.crop((47, 0, 977, 930)), 'sun', (480, 480), 50)

cor = nasa('corona7')
c = arr(cor.crop((320, 0, 1600, 1280)))
g = lum(c)
cor = img(np.where(g[..., None] > 0, c / np.maximum(g, 1e-3)[..., None], 1).clip(0, 1) * 0.35 + 0.65).convert('RGBA')
cor.putalpha(Image.fromarray(((g - 0.015).clip(0, 1) / 0.9 * 255).clip(0, 255).astype(np.uint8)))
save(cor, 'corona', (640, 640), 60)

cl = raw('cloud').convert('RGB')
g = lum(arr(cl))
g = ((g - 0.1) / 0.66).clip(0, 1)
h, w = g.shape
y, x = np.mgrid[0:h, 0:w]
g *= (np.minimum(x, w - 1 - x) / 90).clip(0, 1) * (np.minimum(y - 140, 560 - y) / 90).clip(0, 1)
cloud = Image.new('RGBA', cl.size, (226, 232, 242, 255))
cloud.putalpha(Image.fromarray((g * 255).astype(np.uint8)))
save(cloud.crop((0, 140, w, 560)), 'cloud', (640, 200), 60, 60)

# ---- Обложки: 358×178, слева под текстом — яркость не выше 0,08 ----
C = (1076, 538)


def cover(im, name, box=None, dark=0.0, q=58, **kw):
    im = im.convert('RGB')
    if box:
        im = im.crop(box)
    w, h = im.size
    if w / h > 2:
        im = im.crop(((w - 2 * h), 0, w, h))
    else:
        t = (h - w // 2) // 2
        im = im.crop((0, t, w, t + w // 2))
    a = arr(grade(im, **kw)).copy()
    if dark:
        x = np.linspace(0, 1, a.shape[1])[None, :, None]
        a *= 1 - dark * (1 - ((x - 0.35) / 0.5).clip(0, 1) ** 1.3)
    im = img(a).resize(C, Image.LANCZOS)
    save(im, 'cover-' + name, None, q)
    l = lum(arr(im) ** 2.2)
    print(' ' * 18, 'яркость слева: 95 % ниже', round(float(np.percentile(l[:, : C[0] * 6 // 10], 95)), 3), 'справа', round(float(np.percentile(l[:, C[0] * 6 // 10 :], 95)), 3))


cover(raw('onyx'), 'onyx', gain=1.5)
cover(raw('titan'), 'titan', dark=0.35, gain=0.82)
cover(raw('blackgold'), 'blackgold', dark=0.25)
cover(raw('dawn'), 'dawn', gain=1.12)
cover(raw('aurora'), 'aurora', gain=1.45, gamma=0.95)
cover(raw('holo'), 'holo', gain=1.35, gamma=0.95)
cover(raw('lights'), 'lights', gain=1.35, gamma=0.92)
cover(raw('newyear'), 'newyear', gain=1.2)
cover(raw('leather'), 'leather', dark=0.15)
cover(raw('velvet'), 'velvet', gain=1.05)

m = nasa('moon')
cv = Image.new('RGB', (1076, 538), (9, 12, 18))
mm = disc(grade(m, gain=1.05, tint=(0.97, 1.0, 1.06)), 700, 700, 696).resize((760, 760), Image.LANCZOS)
cv.paste(mm, (610, -60), mm)
cover(cv, 'moon', q=62)
cv = Image.new('RGB', (1076, 538), (14, 6, 3))
ss = glow.crop((47, 0, 977, 930)).resize((900, 900), Image.LANCZOS)
cv.paste(ss, (520, -150), ss)
cover(cv, 'sun', q=50, gain=0.92)
cover(grade(stars.crop((330, 40, 1530, 640)), sat=0.55, tint=(0.88, 0.98, 1.14)), 'stars', dark=0.3)
cover(grade(gal, sat=0.38, gamma=1.18, tint=(1.06, 1.0, 1.02)).crop((0, 420, 1500, 1170)), 'galaxy', dark=0.72, gain=0.95, q=52)
cover(grade(nasa('iss073e0982696').crop((0, 60, 1240, 680)), sat=0.7, tint=(0.8, 0.95, 1.12)), 'midnight', dark=0.3, gain=0.72, gamma=1.15)

# ---- Магазин: полка, баночки, катушка ----
sh = raw('shelf').convert('RGBA').crop((0, 326, 1344, 430)).convert('RGB')
save(grade(sh, gain=0.62, sat=0.9), 'shelf', (900, 70), 62)
for k in ('none', 'sparks', 'confetti', 'stars', 'snow', 'coins'):
    im = raw('jar-' + k).convert('RGBA')
    box = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    im = im.crop(box)
    h = 408
    save(im.resize((round(im.size[0] * h / im.size[1]), h), Image.LANCZOS), 'jar-' + k, None, 70)

sp = raw('spool').convert('RGBA')
sp = sp.crop(sp.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
print('катушка', sp.size)
save(sp.resize((268, 400), Image.LANCZOS), 'spool', None, 74)

# ---- Вход в ранг: кошелёк, кот ----
for k, h in (('purse', 480), ('cat', 420)):
    im = raw(k).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    save(im.resize((round(im.size[0] * h / im.size[1]), h), Image.LANCZOS), k, None, 72)
