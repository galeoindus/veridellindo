#!/usr/bin/env python3
"""Veridellindo — draw the brand mark, `assets/img/brand/logo-vector.svg`.

The snowflake is built, not traced: eight identical arms at 45 degrees round a
ring, every coordinate computed from the handful of numbers below. That is what
keeps it exactly symmetric and its edges exact — no source bitmap, no texture
and no ragged outline at any size.

    python3 scripts/build-brand-vector.py

`scripts/brand-assets.mjs` then renders every raster (the 48–512 ladder, the
maskable icon, favicon.ico, both SVG wrappers, the social card) from this one
file.
"""
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'img' / 'brand' / 'logo-vector.svg'

SIZE = 1024
CX = CY = SIZE / 2
R_TIP = 470.0            # farthest point of an arm; the 50% circle clip is 512
ARM_STEP = 45.0          # eight arms
STEM_HALF = 17.0         # half width of the stem at its root
STEM_TIP_HALF = 15.0     # half width where the pointed tip begins
STEM_FROM = 62.0         # the stem starts inside the ring
TIP_LEN = 66.0           # length of the pointed tip
BRANCH_ANGLE = 40.0      # branch direction, degrees from the arm axis
BRANCHES = [             # (root distance along the arm, length, half width)
    (262.0, 132.0, 15.0),
    (368.0, 88.0, 13.0),
]
RING_OUTER = 88.0
RING_INNER = 42.0
FILL = '#2f2b69'         # --vd-accent, the site's indigo

DESC = ('An indigo snowflake: eight arms grown from one crystal. Every arm '
        'carries the same pattern — one question, answered from many sources.')


def rot(u, v, deg):
    """Local (u along the arm, v across it) to SVG x, y for the arm at `deg`."""
    a = math.radians(deg - 90.0)      # 0 deg points straight up
    return (CX + u * math.cos(a) - v * math.sin(a),
            CY + u * math.sin(a) + v * math.cos(a))


def clockwise(poly):
    """SVG y runs down, so a positive shoelace area is clockwise on screen."""
    area = sum(poly[i][0] * poly[(i + 1) % len(poly)][1]
               - poly[(i + 1) % len(poly)][0] * poly[i][1]
               for i in range(len(poly)))
    return poly if area > 0 else poly[::-1]


def arm(deg):
    """One arm: a tapered stem, a pointed tip and two pairs of branches."""
    polys = []
    tip_base = R_TIP - TIP_LEN
    polys.append(clockwise([
        rot(STEM_FROM, -STEM_HALF, deg), rot(STEM_FROM, STEM_HALF, deg),
        rot(tip_base, STEM_TIP_HALF, deg), rot(tip_base, -STEM_TIP_HALF, deg)]))
    polys.append(clockwise([
        rot(tip_base, -STEM_TIP_HALF, deg), rot(tip_base, STEM_TIP_HALF, deg),
        rot(R_TIP, 0.0, deg)]))
    t = math.radians(BRANCH_ANGLE)
    for root, length, half in BRANCHES:
        for side in (-1, 1):
            dx, dy = math.cos(t), side * math.sin(t)          # along the branch
            px, py = -side * math.sin(t), math.cos(t)          # across it
            polys.append(clockwise([
                rot(root + px * half, py * half, deg),
                rot(root - px * half, -py * half, deg),
                rot(root + dx * length - px * half, dy * length - py * half, deg),
                rot(root + dx * length + px * half, dy * length + py * half, deg)]))
    return polys


def ring(radius, clockwise_winding=True, steps=72):
    pts = [(CX + radius * math.cos(2 * math.pi * i / steps),
            CY + radius * math.sin(2 * math.pi * i / steps)) for i in range(steps)]
    pts = clockwise(pts)
    return pts if clockwise_winding else pts[::-1]


def build():
    """Every polygon of the mark, all wound the same way; the ring's hole is
    the one counter-wound subpath, so a plain nonzero fill cuts it out."""
    polys = []
    for k in range(8):
        polys.extend(arm(k * ARM_STEP))
    polys.append(ring(RING_OUTER))
    polys.append(ring(RING_INNER, clockwise_winding=False))
    return polys


def path_d(polys):
    return ''.join('M%.1f %.1f' % poly[0] + ''.join('L%.1f %.1f' % p for p in poly[1:]) + 'Z'
                   for poly in polys)


def main():
    d = path_d(build())
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" '
        'role="img" aria-labelledby="vd-title vd-desc">\n'
        '<title id="vd-title">Veridellindo</title>\n'
        f'<desc id="vd-desc">{DESC}</desc>\n'
        '<g id="mark">\n'
        f'    <path fill="{FILL}" d="{d}"/>\n'
        '</g>\n'
        '</svg>\n'
    )
    OUT.write_text(svg)
    print(f'wrote {OUT.relative_to(ROOT)} — {len(svg)} bytes, {len(build())} polygons')


if __name__ == '__main__':
    main()
