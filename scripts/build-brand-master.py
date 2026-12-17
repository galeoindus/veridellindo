#!/usr/bin/env python3
"""Build the Veridellindo brand master from the supplied knot mark.

The supplied artwork is the interlocking blue-and-amber knot drawn on a solid
black field. Two problems have to be solved before it can sit on the site:

1. **The black field.** A plain black-removal leaves the antialiased edge
   pixels, which are a blend of ink and black — the dark fringe that makes a
   logo look cut out of a screenshot. Here the alpha comes from how far each
   pixel is from black, and the colour is then *unmixed* from that black, so no
   sampled black survives in the edge.

2. **It has to read on a white page and on a near-black one.** The blue band is
   already dark enough for both; the amber band is far too bright for white
   (about 2:1). Rather than ship two files and swap them by theme — which
   cannot follow the site's own theme toggle, only the operating system's — the
   palette is mapped into a band that clears both: every colour keeps its hue
   and its relative lightness, and its luminance is compressed into 0.15–0.29.
   The amber end then clears 3:1 against white and the blue end clears 3:1
   against the dark page, from one file.

  python3 scripts/build-brand-master.py                      # uses the checked-in artwork
  python3 scripts/build-brand-master.py path/to/artwork.jpg   # or another source
"""
from PIL import Image, ImageFilter
import numpy as np
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE = ROOT / 'assets/img/brand/logo-source.jpg'
OUT = ROOT / 'assets/img/brand/logo-master.png'
SIZE = 1024

# Relative luminance band the mark is compressed into, and the two surfaces it
# has to work on. 0.15 clears 3:1 on #070d1a; 0.29 clears 3:1 on #ffffff.
BAND_LOW, BAND_HIGH = 0.15, 0.29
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


def keep_large_islands(a, min_share=0.02, min_extent=0.08):
    """Zero every island of ink that cannot be part of the mark.

    An island stays only if it holds at least `min_share` of the total ink *and*
    is at least `min_extent` of the canvas across. The supplied artwork's
    corner sparkle is roughly 5% of the canvas and 0.3% of the ink: it passes a
    bare area test, and it is exactly the sort of thing that must not end up in
    a 48px favicon.

    Row runs are labelled and merged with the runs they overlap in the row
    above: a connected-component pass in two sweeps, without SciPy.
    """
    solid = a > 0.02
    total = int(solid.sum())
    if total == 0:
        return a

    parent = []

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    def union(i, j):
        ri, rj = find(i), find(j)
        if ri != rj:
            parent[rj] = ri

    runs_by_row = []   # [(start, end), ...] per row
    ids_by_row = []    # label id per run, same shape

    for y in range(solid.shape[0]):
        row = solid[y].astype(np.int8)
        if not row.any():
            runs_by_row.append([])
            ids_by_row.append([])
            continue
        edges = np.flatnonzero(np.diff(np.concatenate(([0], row, [0]))))
        runs = [(int(edges[i]), int(edges[i + 1])) for i in range(0, len(edges), 2)]
        ids = []
        for _ in runs:
            parent.append(len(parent))
            ids.append(len(parent) - 1)
        if y and ids_by_row[y - 1]:
            for k, (start, end) in enumerate(runs):
                for pk, (pstart, pend) in enumerate(runs_by_row[y - 1]):
                    if pstart < end and start < pend:
                        union(ids[k], ids_by_row[y - 1][pk])
        runs_by_row.append(runs)
        ids_by_row.append(ids)

    area = {}
    extent = {}
    for y, runs in enumerate(runs_by_row):
        for k, (start, end) in enumerate(runs):
            root = find(ids_by_row[y][k])
            area[root] = area.get(root, 0) + (end - start)
            lo_x, hi_x, lo_y, hi_y = extent.get(root, (start, end, y, y))
            extent[root] = (min(lo_x, start), max(hi_x, end), min(lo_y, y), max(hi_y, y))

    floor_extent = a.shape[1] * min_extent
    keep = {
        root for root, size in area.items()
        if size >= total * min_share
        and max(extent[root][1] - extent[root][0], extent[root][3] - extent[root][2]) >= floor_extent
    }
    out = np.zeros_like(a)
    for y, runs in enumerate(runs_by_row):
        for k, (start, end) in enumerate(runs):
            if find(ids_by_row[y][k]) in keep:
                out[y, start:end] = a[y, start:end]
    return out


def main() -> int:
    source = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not source.exists():
        print(f'build-brand-master: {source} is missing', file=sys.stderr)
        print('  pass the supplied artwork as the first argument', file=sys.stderr)
        return 1

    src = Image.open(source).convert('RGB')
    rgb = np.asarray(src).astype(np.float64)

    # ---- 1. the alpha, from distance-to-black -----------------------------
    d = rgb.max(axis=2)
    ink = np.percentile(d, 99.5)
    a = np.clip((d - 6.0) / max(ink - 6.0, 1.0), 0.0, 1.0)
    a = a * a * (3.0 - 2.0 * a)          # smoothstep: a soft, symmetrical edge

    # JPEG ringing leaves specks in the field; a median pass removes them and
    # cannot move an edge, because an edge is a majority.
    am = Image.fromarray((a * 255).astype(np.uint8), 'L').filter(ImageFilter.MedianFilter(5))
    a = np.asarray(am).astype(np.float64) / 255.0
    a = np.where(a < 0.06, 0.0, np.clip((a - 0.06) / 0.94, 0.0, 1.0))

    # The supplied artwork carries a small four-point sparkle in its bottom-right
    # corner, the mark of the tool that drew it. It is a separate island of ink,
    # so it survives the median pass and would otherwise be cropped into the
    # master as part of the logo. Keep only the islands that are large enough to
    # be the mark itself: a run-length connected-component pass, no SciPy here.
    a = keep_large_islands(a, min_share=0.002)

    # ---- 2. unmix the ink from the black it was composited on -------------
    #   observed = a * ink + (1 - a) * black   ->   ink = observed / a
    safe = np.maximum(a, 1e-3)[..., None]
    ink_rgb = np.clip(rgb / safe, 0.0, 255.0)

    # ---- 3. put the palette in a band both surfaces can show --------------
    # A wide gradient cannot clear 3:1 against white *and* against #070d1a: the
    # bright end vanishes on white, the deep end on near-black. So the band is
    # BAND_LOW-BAND_HIGH and the hue does the identifying, which is the only way
    # one file can be legible on both without shipping two and swapping them by
    # theme — a swap that would follow the operating system, not this site's
    # own toggle.
    lum = luminance(ink_rgb)
    solid = a > 0.5
    lo, hi = np.percentile(lum[solid], 2), np.percentile(lum[solid], 98)
    t = np.clip((lum - lo) / max(hi - lo, 1e-6), 0.0, 1.0)
    target = BAND_LOW + t * (BAND_HIGH - BAND_LOW)

    lin = np.stack([srgb_to_lin(ink_rgb[..., i]) for i in range(3)], axis=2)
    gain = (target / np.maximum(lum, 1e-6))[..., None]
    lin = np.clip(lin * gain, 0.0, 1.0)
    out_rgb = np.stack([lin_to_srgb(lin[..., i]) for i in range(3)], axis=2)

    # Clipping at 1.0 can leave a pixel short of its target, so the band is
    # enforced once more on the result: any opaque pixel outside the band is
    # pulled back in. Without this, part of the mark stayed below the floor and
    # disappeared on the dark page.
    for _ in range(3):
        L = luminance(out_rgb)
        low = solid & (L < BAND_LOW - 0.01)
        high = solid & (L > BAND_HIGH + 0.01)
        if not (low.any() or high.any()):
            break
        fix = np.ones_like(L)
        fix[low] = (BAND_LOW - 0.01) / np.maximum(L[low], 1e-6)
        fix[high] = (BAND_HIGH + 0.01) / np.maximum(L[high], 1e-6)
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
    # dark halo around every band edge, and those pixels measured darker than
    # anything in the source. The band is enforced once more here, on the
    # finished pixels, which is the only place it can be trusted.
    px = np.asarray(out).astype(np.float64)
    opaque = px[..., 3] > 8
    for _ in range(4):
        L = luminance(px[..., :3])
        low = opaque & (L < BAND_LOW - 0.01)
        high = opaque & (L > BAND_HIGH + 0.01)
        if not (low.any() or high.any()):
            break
        fix = np.ones_like(L)
        fix[low] = (BAND_LOW - 0.01) / np.maximum(L[low], 1e-6)
        fix[high] = (BAND_HIGH + 0.01) / np.maximum(L[high], 1e-6)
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

    def min_ratio(surface):
        s = float(luminance(np.array([surface], dtype=np.float64))[0])
        r = (np.maximum(L, s) + 0.05) / (np.minimum(L, s) + 0.05)
        return float(r.min())

    print(f'wrote {OUT.relative_to(ROOT)} from {source} — {SIZE}x{SIZE}, '
          f'{int(mask.sum())} opaque px, {OUT.stat().st_size // 1024} KB')
    print(f'  luminance band {L.min():.3f}–{L.max():.3f}')
    print(f'  worst contrast on white: {min_ratio(LIGHT_SURFACE):.2f}:1')
    print(f'  worst contrast on #070d1a: {min_ratio(DARK_SURFACE):.2f}:1')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
