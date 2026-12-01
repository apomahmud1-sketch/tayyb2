#!/usr/bin/env python3
"""Tayyb 2 — green + gold icon & splash (own artwork, no Tayyb assets).

Icon: deep emerald rounded square, gold ornate ring, gold mic in the
centre, "T2" monogram below it, gold sparkle dots.
Splash: deep emerald gradient background, the same gold-ringed mic
emblem, "Tayyb 2" wordmark in gold, "Voice Chat Room" tagline.
"""
import math
from PIL import Image, ImageDraw, ImageFont

GREEN_DARK = (0, 107, 87)      # #006b57
GREEN = (0, 145, 121)          # #009179
GREEN_LIGHT = (161, 238, 136)  # #a1ee88
GOLD = (212, 175, 55)          # #d4af37
GOLD_LIGHT = (245, 222, 133)
WHITE = (255, 255, 255)
CREAM = (248, 246, 236)


def font(size, bold=True):
    for path in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


def rounded_square(size, radius, color):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=color)
    return img


def ring(draw, cx, cy, r, width, color):
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=width)


def draw_mic(draw, cx, cy, scale, gold=GOLD_LIGHT):
    """Gold mic: capsule body + arc + stand. Own simple vector art."""
    w = int(44 * scale)
    h = int(74 * scale)
    x0, y0 = cx - w // 2, cy - h // 2
    # capsule body
    draw.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=w // 2, fill=gold)
    # grille lines
    for i in range(3):
        yy = y0 + int(h * (0.28 + 0.14 * i))
        draw.line([x0 + 6, yy, x0 + w - 6, yy], fill=GREEN_DARK, width=max(2, int(4 * scale)))
    # arc under the mic
    draw.arc(
        [cx - int(52 * scale), cy - int(10 * scale), cx + int(52 * scale), cy + int(66 * scale)],
        start=15, end=165, fill=gold, width=max(3, int(7 * scale)),
    )
    # stand
    draw.line([cx, cy + int(62 * scale), cx, cy + int(84 * scale)], fill=gold, width=max(3, int(7 * scale)))
    draw.line(
        [cx - int(26 * scale), cy + int(84 * scale), cx + int(26 * scale), cy + int(84 * scale)],
        fill=gold, width=max(3, int(7 * scale)),
    )


def sparkles(draw, cx, cy, r, color):
    for ang in (35, 125, 215, 305):
        rad = math.radians(ang)
        x = cx + int(r * math.cos(rad))
        y = cy + int(r * math.sin(rad))
        draw.ellipse([x - 4, y - 4, x + 4, y + 4], fill=color)


def make_icon(path, size=1024):
    img = rounded_square(size, size // 5, GREEN_DARK + (255,))
    draw = ImageDraw.Draw(img)
    # subtle radial glow in the centre
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([size // 4, size // 4, 3 * size // 4, 3 * size // 4], fill=GREEN + (90,))
    img = Image.alpha_composite(img, glow)
    draw = ImageDraw.Draw(img)
    cx, cy = size // 2, int(size * 0.44)
    ring(draw, cx, cy, int(size * 0.30), 14, GOLD)
    ring(draw, cx, cy, int(size * 0.345), 5, GOLD_LIGHT)
    sparkles(draw, cx, cy, int(size * 0.345), GOLD_LIGHT)
    draw_mic(draw, cx, cy, size / 1024 * 2.2)
    # T2 monogram
    f = font(int(size * 0.13))
    draw.text((cx, int(size * 0.80)), "T2", font=f, fill=GOLD_LIGHT, anchor="mm")
    img.convert("RGB").save(path, "PNG")
    print("wrote", path)


def make_splash(path, w=1284, h=2778):
    # vertical emerald gradient
    img = Image.new("RGB", (w, h))
    draw = ImageDraw.Draw(img)
    for y in range(h):
        t = y / h
        r = int(GREEN_DARK[0] + (GREEN[0] - GREEN_DARK[0]) * t)
        g = int(GREEN_DARK[1] + (GREEN[1] - GREEN_DARK[1]) * t)
        b = int(GREEN_DARK[2] + (GREEN[2] - GREEN_DARK[2]) * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))
    draw = ImageDraw.Draw(img, "RGBA")
    cx, cy = w // 2, int(h * 0.38)
    ring(draw, cx, cy, 260, 10, GOLD)
    ring(draw, cx, cy, 300, 4, GOLD_LIGHT)
    sparkles(draw, cx, cy, 300, GOLD_LIGHT)
    draw_mic(draw, cx, cy, 3.4)
    f_big = font(120)
    draw.text((cx, int(h * 0.56)), "Tayyb 2", font=f_big, fill=GOLD_LIGHT, anchor="mm")
    f_small = font(46, bold=False)
    draw.text((cx, int(h * 0.60)), "Voice Chat Room", font=f_small, fill=CREAM, anchor="mm")
    # gold divider
    draw.line([(cx - 160, int(h * 0.635)), (cx + 160, int(h * 0.635))], fill=GOLD, width=4)
    img.save(path, "PNG")
    print("wrote", path)


if __name__ == "__main__":
    make_icon("/home/hatch/workspace/tayyb2-apk-project/assets/icon.png")
    make_splash("/home/hatch/workspace/tayyb2-apk-project/assets/splash.png")
