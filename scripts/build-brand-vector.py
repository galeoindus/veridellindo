#!/usr/bin/env python3
"""Trace the supplied artwork into a vector master for the Veridellindo mark.

A raster master is the reason the mark looked soft: it came out of a JPEG, so
every edge carried a two-pixel blend of ink and background, and every size below
it was a resample of those soft edges. A logo has to survive a zoom, so the
artwork is traced once into two filled paths and every raster the site ships is
rendered from that vector.

  python3 scripts/build-brand-vector.py                       # uses the checked-in artwork
  python3 scripts/build-brand-vector.py path/to/artwork.jpg    # or another source

Writes:
  assets/img/brand/logo-vector.svg   the traced mark, two paths, no background
"""
import re
import sys
from pathlib import Path

import numpy as np
import vtracer
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE = ROOT / 'assets/img/brand/logo-source.jpg'
OUT = ROOT / 'assets/img/brand/logo-vector.svg'

# The two brand colours. Both clear 3:1 against the white page and against the
# dark one, and both stay saturated: the amber the drawing tool used (#f69e11)
# measures 2.1:1 on white and the blue it used (#1e3bb0) 2.1:1 on the dark page,
# which is why the previous pipeline flattened the pair into a muted band.
BLUE = (0x3b, 0x52, 0xd8)
AMBER = (0xd0, 0x7f, 0x00)


def keep_large_islands(a, min_share=0.02, min_extent=0.08):
    """Zero every island of ink that cannot be part of the mark.

    An island stays only if it holds at least `min_share` of the total ink and
    is at least `min_extent` of the canvas across — the rule that drops the
    corner sparkle the drawing tool left in the supplied artwork.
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

    runs_by_row = []
    ids_by_row = []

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
        print(f'build-brand-vector: {source} is missing', file=sys.stderr)
        return 1

    rgb = np.asarray(Image.open(source).convert('RGB')).astype(np.float64)

    # ---- the field: the artwork is drawn on solid black -------------------
    d = rgb.max(axis=2)
    ink = np.percentile(d, 99.5)
    a = np.clip((d - 6.0) / max(ink - 6.0, 1.0), 0.0, 1.0)
    a = a * a * (3.0 - 2.0 * a)
    am = Image.fromarray((a * 255).astype(np.uint8), 'L').filter(ImageFilter.MedianFilter(5))
    a = np.asarray(am).astype(np.float64) / 255.0
    a = np.where(a < 0.06, 0.0, np.clip((a - 0.06) / 0.94, 0.0, 1.0))
    a = keep_large_islands(a)

    # ---- two masks, one per figure ---------------------------------------
    # Each colour is traced on its own as a binary shape. Tracing the colour
    # image in one pass produced 1,523 sliver paths — every antialiased pixel
    # became its own region — while one mask per figure gives one closed path
    # each, which is what a logo should be.
    solid = a > 0.5
    is_blue = rgb[..., 2] > rgb[..., 0]
    masks = {'blue': solid & is_blue, 'amber': solid & ~is_blue}

    layers = []
    for name, mask in masks.items():
        # Ink black on a white field: the tracer follows the dark region, and
        # the complement would fill the whole canvas instead of the figure.
        grey = Image.fromarray(np.where(mask, 0, 255).astype(np.uint8), 'L')
        grey = grey.resize((grey.width * 2, grey.height * 2), Image.LANCZOS)
        # A blur and a re-threshold at the same boundary removes the pixel
        # staircase the JPEG left behind, so the tracer follows a curve rather
        # than 2,048 one-pixel steps.
        grey = grey.filter(ImageFilter.GaussianBlur(6)).point(lambda v: 0 if v < 128 else 255)
        png = ROOT / f'assets/img/brand/.mask-{name}.png'
        grey.save(png)
        config = vtracer.Config(
            clustering='binary',
            mode='spline',
            filter_speckle=20,
            corner_threshold=60,
            length_threshold=8.0,
            max_iterations=20,
            splice_threshold=60,
            path_precision=1,
        )
        svg_path = ROOT / f'assets/img/brand/.mask-{name}.svg'
        vtracer.convert_file(str(png), str(svg_path), config)
        traced = svg_path.read_text()
        png.unlink()
        svg_path.unlink()
        paths = re.findall(r'<path[^>]*\bd="([^"]+)"', traced)
        layers.append((name, paths))

    fills = {'blue': '#3B52D8', 'amber': '#D07F00'}
    body = []
    for name, paths in layers:
        for path in paths:
            body.append(f'<path fill="{fills[name]}" d="{path}"/>')

    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 2048" '
        'width="1024" height="1024" role="img" aria-labelledby="vd-title vd-desc">\n'
        '<title id="vd-title">Veridellindo</title>\n'
        '<desc id="vd-desc">Two figures in blue and amber, each reaching around the other: '
        'the clasp between them is the point — two sources meeting in one answer.</desc>\n'
        + '\n'.join(body) + '\n</svg>\n'
    )
    OUT.write_text(svg)

    count = sum(len(paths) for _, paths in layers)
    print(f'wrote {OUT.relative_to(ROOT)} — {count} paths, {OUT.stat().st_size // 1024} KB')
    for name, paths in layers:
        print(f'  {name}: {len(paths)} path(s)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
