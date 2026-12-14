#!/usr/bin/env python3
"""Build the Veridellindo brand master from the supplied lotus mark.

The supplied files are 1600x1600 JPEGs: the mark in ten colourways on a white
field. Two things have to happen here.

1. The white field has to go, and the edge it leaves behind has to be clean.
   Naive white removal leaves a pale fringe — the JPEG's antialiased pixels are
   a blend of ink and white, so keeping their colour keeps the white. This
   builds the alpha from "how far from white is this pixel", then *replaces*
   the colour entirely with a generated gradient, so no sampled white can
   survive: the shape comes from the mask, the colour comes from the gradient.

2. The colourway is chosen rather than inherited. The ten supplied marks are
   red, orange-pink, gold, two teals, a muted navy, and the violet/blue family.
   The site's palette is indigo-blue-cyan-teal, so the master takes a blend of
   the three that belong to it and leaves the warm ones out.

   python3 scripts/build-brand-master.py            # write assets/img/brand/logo-master.png
"""
from PIL import Image, ImageFilter
import numpy as np
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = Path('/scratch/input/1000028153.jpg')   # the black-and-white colourway:
# highest separation between ink and field, so the silhouette is unambiguous.
OUT = ROOT / 'assets/img/brand/logo-master.png'
SIZE = 1024

# The gradient: violet -> the site's accent blue -> cyan -> teal. The three
# families the site already uses, in the order light travels through them.
STOPS = [
    (0.00, (124, 58, 237)),    # #7C3AED violet
    (0.34, (49, 94, 216)),     # #315ED8 the site accent
    (0.66, (34, 184, 230)),    # #22B8E6 cyan
    (1.00, (20, 184, 166)),    # #14B8A6 teal
]


def alpha_from_white(rgb: np.ndarray) -> np.ndarray:
    """How much ink is in this pixel, 0 (white field) to 1 (solid ink).

    `min(RGB)` is the channel that moves first as a coloured ink blends toward
    white, so 255 - min(RGB) is a distance from the field that does not care
    which hue the ink is. It is then normalised by the ink's own strongest
    value, so a pale colourway and a black one give the same silhouette.
    """
    d = 255.0 - rgb.min(axis=2)
    ink = np.percentile(d, 99.5)
    a = np.clip((d - 10.0) / max(ink - 10.0, 1.0), 0.0, 1.0)
    # Smoothstep: keeps the interior solid and the transition symmetrical, so
    # the edge does not read as a hard cut when it is scaled down.
    return a * a * (3.0 - 2.0 * a)


def gradient(size: int) -> np.ndarray:
    """The brand gradient across the square, as an (H, W, 3) float array."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float64) / (size - 1)
    t = np.clip((x * 0.62 + y * 0.38), 0.0, 1.0)   # top-left to bottom-right
    out = np.zeros((size, size, 3), dtype=np.float64)
    for i in range(len(STOPS) - 1):
        p0, c0 = STOPS[i]
        p1, c1 = STOPS[i + 1]
        span = (t >= p0) & (t <= p1)
        local = np.zeros_like(t)
        local[span] = (t[span] - p0) / (p1 - p0)
        for ch in range(3):
            out[..., ch] = np.where(span, c0[ch] + (c1[ch] - c0[ch]) * local, out[..., ch])
    return out


def main() -> int:
    if not SOURCE.exists():
        print(f'build-brand-master: {SOURCE} is not there', file=sys.stderr)
        return 1

    src = Image.open(SOURCE).convert('RGB')
    rgb = np.asarray(src).astype(np.float64)

    a = alpha_from_white(rgb)
    # A median pass removes the isolated specks JPEG ringing leaves in the
    # field; it cannot move an edge, because an edge is a majority.
    am = Image.fromarray((a * 255).astype(np.uint8), 'L').filter(ImageFilter.MedianFilter(5))
    a = np.asarray(am).astype(np.float64) / 255.0
    # Anything under 8% is field noise, not ink. Clamping it to zero keeps the
    # transparent area truly transparent instead of a 2% haze.
    a = np.where(a < 0.08, 0.0, a)
    a = np.clip((a - 0.08) / 0.92, 0.0, 1.0)

    # Downsample the mask with a good filter: 1600 -> 1024 averages the edge
    # across ~1.5 source pixels, which is what makes a curve look smooth rather
    # than stepped at 48px.
    am = Image.fromarray((a * 255).astype(np.uint8), 'L').resize((SIZE, SIZE), Image.LANCZOS)
    a = np.asarray(am).astype(np.float64) / 255.0

    # Centre the mark exactly: crop to its own ink, then place it on the square
    # with one margin on all four sides. The source sits 3px off centre, which
    # nobody sees at 512 and everybody sees in a 16px tab icon.
    ys, xs = np.nonzero(a > 0.08)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    a_img = Image.fromarray((a * 255).astype(np.uint8), 'L').crop(box)
    side = max(a_img.size)
    canvas = Image.new('L', (side, side), 0)
    canvas.paste(a_img, ((side - a_img.size[0]) // 2, (side - a_img.size[1]) // 2))
    # 4% of the square on every side: enough that the ring does not touch the
    # edge of a favicon, small enough that the mark still fills the tile.
    inner = int(round(side * 0.92))
    canvas = canvas.resize((inner, inner), Image.LANCZOS)
    framed = Image.new('L', (SIZE, SIZE), 0)
    framed.paste(canvas, ((SIZE - inner) // 2, (SIZE - inner) // 2))
    a = np.asarray(framed).astype(np.float64) / 255.0

    g = gradient(SIZE)
    rgba = np.dstack([g, a * 255.0]).clip(0, 255).astype(np.uint8)
    # The colour is stored straight (not premultiplied) because PNG is straight;
    # with the gradient behind a 0-alpha pixel it cannot bleed, so there is no
    # white halo at any size.
    out = Image.fromarray(rgba, 'RGBA')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    out.save(OUT, optimize=True)

    opaque = int((a > 0.5).sum())
    print(f'wrote {OUT.relative_to(ROOT)} — {SIZE}x{SIZE}, {opaque} opaque px, '
          f'{OUT.stat().st_size // 1024} KB')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
