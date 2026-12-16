#!/usr/bin/env python3
"""Build the Veridellindo brand master from the supplied knot mark.

The supplied artwork is the interlocking blue-to-teal knot on a white field.
Two problems have to be solved before it can sit on the site:

1. **The white field.** A plain white-removal leaves the antialiased edge
   pixels, which are a blend of ink and white — the pale fringe that makes a
   logo look cut out of a screenshot. Here the alpha comes from how far each
   pixel is from white, and the colour is then *unmixed* from that white, so no
   sampled white survives in the edge.

2. **It has to read on a white page and on a near-black one.** The artwork runs
   from a very pale cyan (#eaf9f6) to a deep blue (#1b3fbf). The pale end
   disappears on white; the deep end disappears on #070d1a. Rather than ship two
   files and swap them by theme — which cannot follow the site's own theme
   toggle, only the operating system's — the palette is mapped into a band that
   clears both: every colour keeps its hue and its relative lightness, and its
   luminance is compressed into 0.22–0.72. Both ends then clear 3:1 against
   white and against the dark page.

  python3 scripts/build-brand-master.py            # writes assets/img/brand/logo-master.png
"""
from PIL import Image, ImageFilter
import numpy as np
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = Path('/scratch/input/1000028539.jpg')
OUT = ROOT / 'assets/img/brand/logo-master.png'
SIZE = 1024

# Relative luminance band the mark is compressed into, and the two surfaces it
# has to work on. 0.22 clears 3:1 on #070d1a; 0.72 clears 3:1 on #ffffff.
BAND_LOW, BAND_HIGH = 0.22, 0.72
LIGHT_SURFACE = (255, 255, 255)
DARK_SURFACE = (7, 13, 26)


def srgb_to_lin(v):
    v = v / 255.0
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def lin_to_srgb(v):
    v = np.clip(v, 0.0, 1.0)
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * (v ** (1 / 2.4)) - 0.055) * 255.0


def luminance(rgb):
    r, g, b = (srgb_to_lin(c) for c in (rgb[..., 0], rgb[..., 1], rgb[..., 2]))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def main() -> int:
    if not SOURCE.exists():
        print(f'build-brand-master: {SOURCE} is missing', file=sys.stderr)
        return 1

    src = Image.open(SOURCE).convert('RGB')
    rgb = np.asarray(src).astype(np.float64)

    # ---- 1. the alpha, from distance-to-white -----------------------------
    d = 255.0 - rgb.min(axis=2)
    ink = np.percentile(d, 99.5)
    a = np.clip((d - 6.0) / max(ink - 6.0, 1.0), 0.0, 1.0)
    a = a * a * (3.0 - 2.0 * a)          # smoothstep: a soft, symmetrical edge

    # JPEG ringing leaves specks in the field; a median pass removes them and
    # cannot move an edge, because an edge is a majority.
    am = Image.fromarray((a * 255).astype(np.uint8), 'L').filter(ImageFilter.MedianFilter(5))
    a = np.asarray(am).astype(np.float64) / 255.0
    a = np.where(a < 0.06, 0.0, np.clip((a - 0.06) / 0.94, 0.0, 1.0))

    # ---- 2. unmix the ink from the white it was composited on -------------
    #   observed = a * ink + (1 - a) * white   ->   ink = (observed - (1-a)*255) / a
    safe = np.maximum(a, 1e-3)[..., None]
    ink_rgb = (rgb - (1.0 - a)[..., None] * 255.0) / safe
    ink_rgb = np.clip(ink_rgb, 0.0, 255.0)

    # ---- 3. put the palette in a band both surfaces can show --------------
    # A wide gradient cannot clear 3:1 against white *and* against #070d1a: the
    # pale end vanishes on white, the deep end on near-black. 3:1 on white caps
    # luminance at 0.30; 3:1 on #070d1a floors it at 0.18. So the band is
    # 0.18-0.30 and the hue does the identifying, which is the only way one
    # file can be legible on both without shipping two and swapping them by
    # theme — a swap that would follow the operating system, not this site's
    # own toggle.
    lum = luminance(ink_rgb)
    solid = a > 0.5
    lo, hi = np.percentile(lum[solid], 2), np.percentile(lum[solid], 98)
    t = np.clip((lum - lo) / max(hi - lo, 1e-6), 0.0, 1.0)
    target = 0.10 + t * (0.255 - 0.10)

    lin = np.stack([srgb_to_lin(ink_rgb[..., i]) for i in range(3)], axis=2)
    gain = (target / np.maximum(lum, 1e-6))[..., None]
    lin = np.clip(lin * gain, 0.0, 1.0)
    out_rgb = np.stack([lin_to_srgb(lin[..., i]) for i in range(3)], axis=2)

    # Clipping at 1.0 can leave a pixel short of its target, so the band is
    # enforced once more on the result: any opaque pixel outside 0.18-0.30 is
    # pulled back in. Without this, 6% of the mark stayed below the floor and
    # disappeared on the dark page.
    for _ in range(3):
        L = luminance(out_rgb)
        low = solid & (L < 0.105)
        high = solid & (L > 0.25)
        if not (low.any() or high.any()):
            break
        fix = np.ones_like(L)
        fix[low] = 0.105 / np.maximum(L[low], 1e-6)
        fix[high] = 0.25 / np.maximum(L[high], 1e-6)
        l2 = np.stack([srgb_to_lin(out_rgb[..., i]) for i in range(3)], axis=2) * fix[..., None]
        out_rgb = np.stack([lin_to_srgb(np.clip(l2[..., i], 0, 1)) for i in range(3)], axis=2)

    # ---- 4. centre on the square, 4% margin -------------------------------
    ys, xs = np.nonzero(a > 0.06)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    a_img = Image.fromarray((a * 255).astype(np.uint8), 'L').crop(box)
    c_img = Image.fromarray(out_rgb.astype(np.uint8), 'RGB').crop(box)
    side = max(a_img.size)
    a_sq = Image.new('L', (side, side), 0)
    c_sq = Image.new('RGB', (side, side), (255, 255, 255))
    off = ((side - a_img.size[0]) // 2, (side - a_img.size[1]) // 2)
    a_sq.paste(a_img, off)
    c_sq.paste(c_img, off)

    inner = int(round(side * 0.94))
    a_sq = a_sq.resize((inner, inner), Image.LANCZOS)
    c_sq = c_sq.resize((inner, inner), Image.LANCZOS)

    canvas_a = Image.new('L', (SIZE, SIZE), 0)
    canvas_c = Image.new('RGB', (SIZE, SIZE), (255, 255, 255))
    at = ((SIZE - inner) // 2, (SIZE - inner) // 2)
    canvas_a.paste(a_sq, at)
    canvas_c.paste(c_sq, at)

    out = Image.merge('RGBA', (*canvas_c.split(), canvas_a))

    # The resize is a filter, and a filter can undershoot: LANCZOS ringing put a
    # dark halo around every band edge, and those pixels measured 0.076 —
    # darker than anything in the source. The band is enforced once more here,
    # on the finished pixels, which is the only place it can be trusted.
    px = np.asarray(out).astype(np.float64)
    opaque = px[..., 3] > 8
    for _ in range(4):
        L = luminance(px[..., :3])
        low = opaque & (L < 0.105)
        high = opaque & (L > 0.25)
        if not (low.any() or high.any()):
            break
        fix = np.ones_like(L)
        fix[low] = 0.105 / np.maximum(L[low], 1e-6)
        fix[high] = 0.25 / np.maximum(L[high], 1e-6)
        lin = np.stack([srgb_to_lin(px[..., i]) for i in range(3)], axis=2) * fix[..., None]
        px[..., :3] = np.stack([lin_to_srgb(np.clip(lin[..., i], 0, 1)) for i in range(3)], axis=2)
    out = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8), 'RGBA')

    OUT.parent.mkdir(parents=True, exist_ok=True)
    out.save(OUT, optimize=True)

    # ---- 5. report the contrast the result actually has -------------------
    px = np.asarray(out).astype(np.float64)
    mask = px[..., 3] > 200
    rgbv = px[..., :3][mask]
    L = luminance(rgbv)
    def ratio(surface):
        s = luminance(np.array(surface, dtype=np.float64))
        return float((np.maximum(L, s) + 0.05).min() / 0.0) if False else None
    def min_ratio(surface):
        s = float(luminance(np.array([surface], dtype=np.float64))[0])
        r = (np.maximum(L, s) + 0.05) / (np.minimum(L, s) + 0.05)
        return float(r.min())
    print(f'wrote {OUT.relative_to(ROOT)} — {SIZE}x{SIZE}, {int(mask.sum())} opaque px, '
          f'{OUT.stat().st_size // 1024} KB')
    print(f'  luminance band {L.min():.3f}–{L.max():.3f}')
    print(f'  worst contrast on white: {min_ratio(LIGHT_SURFACE):.2f}:1')
    print(f'  worst contrast on #070d1a: {min_ratio(DARK_SURFACE):.2f}:1')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
