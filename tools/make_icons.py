#!/usr/bin/env python3
"""Generate StorySlip app icons (PNG + ICO) from the receipt mark.

Run from the repo root:  python3 tools/make_icons.py
Only needed when the icon design changes; outputs are committed.
"""
from PIL import Image, ImageDraw
import os

INK = (28, 26, 22, 255)
PAPER = (255, 253, 246, 255)
ACCENT = (212, 56, 13, 255)
BG = (28, 26, 22, 255)

SS = 4  # supersampling factor for smooth edges


def draw_icon(size, pad_ratio=0.16, rounded=True):
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # background
    radius = int(s * 0.22) if rounded else 0
    d.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=BG)

    # receipt body with zigzag bottom edge
    pad = int(s * pad_ratio)
    rx0, ry0 = pad + int(s * 0.06), pad
    rx1, ry1 = s - pad - int(s * 0.06), s - pad
    zig_h = int(s * 0.045)
    teeth = 7
    tooth_w = (rx1 - rx0) / teeth
    pts = [(rx0, ry0), (rx1, ry0)]
    x = rx1
    up = False
    for i in range(teeth):
        x -= tooth_w
        y = ry1 - zig_h if up else ry1
        pts.append((x + tooth_w / 2, y))
        pts.append((x, ry1 - zig_h if not up else ry1))
    # simpler zigzag: rebuild bottom edge cleanly
    pts = [(rx0, ry0), (rx1, ry0), (rx1, ry1 - zig_h)]
    for i in range(teeth):
        x_a = rx1 - tooth_w * (i + 0.5)
        x_b = rx1 - tooth_w * (i + 1)
        pts.append((x_a, ry1))
        pts.append((x_b, ry1 - zig_h))
    d.polygon(pts, fill=PAPER)

    # text lines
    line_w = int(s * 0.055)
    lx0 = rx0 + int(s * 0.10)
    lx1 = rx1 - int(s * 0.10)
    span = ry1 - ry0
    rows = [
        (ry0 + span * 0.22, lx1, INK),
        (ry0 + span * 0.42, lx1, ACCENT),
        (ry0 + span * 0.62, lx0 + (lx1 - lx0) * 0.55, INK),
    ]
    for (ly, lx_end, color) in rows:
        d.rounded_rectangle([lx0, ly - line_w / 2, lx_end, ly + line_w / 2],
                            radius=line_w // 2, fill=color)

    return img.resize((size, size), Image.LANCZOS)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(root, "icons")
    os.makedirs(icons_dir, exist_ok=True)

    draw_icon(192).save(os.path.join(icons_dir, "icon-192.png"))
    draw_icon(512).save(os.path.join(icons_dir, "icon-512.png"))
    # maskable: extra safe-zone padding, square background
    draw_icon(512, pad_ratio=0.24, rounded=False).save(os.path.join(icons_dir, "maskable-512.png"))
    draw_icon(180).save(os.path.join(icons_dir, "apple-touch-icon.png"))

    ico_base = draw_icon(48)
    ico_base.save(os.path.join(root, "favicon.ico"),
                  sizes=[(16, 16), (32, 32), (48, 48)])
    print("Icons written to", icons_dir, "and favicon.ico")


if __name__ == "__main__":
    main()
