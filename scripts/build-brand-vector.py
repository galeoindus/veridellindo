#!/usr/bin/env python3
"""Veridellindo — draw the brand mark, `assets/img/brand/logo-vector.svg`.

The mark is the two figures clasping one another: one figure in blue, the
other in amber, each reaching round the other so that the clasp between them
is the point — two sources meeting in one answer. It is the site's original
symbol, restored on 31 December 2026.

It is drawn in code: one outline and one head are defined once and the second
figure is that same geometry rotated 180 degrees about the centre, so the two
halves can never drift apart. The page draws the same geometry inline (see
`scripts/unify-chrome.mjs`, which lifts the path out of this file into an SVG
sprite) and colours it with the theme tokens `--vd-mark-1` / `--vd-mark-2`, so
the mark stays legible on the light page and on the dark one.

    python3 scripts/build-brand-vector.py

`scripts/brand-assets.mjs` then renders every raster (the 48-512 ladder, the
maskable icon, favicon.ico, both SVG wrappers, the social card) from this one
file.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'img' / 'brand' / 'logo-vector.svg'

SIZE = 1024
CX = CY = SIZE / 2
TURN = 180.0             # the second figure is the first one, turned half round

BLUE = '#1E3BB0'         # the leading figure, the site's blue
AMBER = '#F59E11'        # the answering figure

# The head: an ellipse, tilted with the body it belongs to.
HEAD = dict(cx=319.2, cy=321.5, rx=56.4, ry=67.5, rotate=40.2)

# The body: one closed outline — shoulder, arm reaching to the centre, the
# open bowl of the back and the tail that curls under. 104 cubic segments.
BODY = (
    'M430.9 80.6C424.4 80.7 418.2 81.4 407.6 83.9C397.0 86.4 380.6 91.2 367.4 95.8C354.2 100.4 340.3 106.'
    '2 328.5 111.6C316.7 117.0 307.8 121.7 296.6 128.2C285.4 134.7 271.8 143.3 261.2 150.7C250.5 158.1 24'
    '2.5 164.2 232.6 172.6C222.7 181.0 210.8 191.8 201.6 200.9C192.4 210.1 185.1 218.3 177.3 227.5C169.6 '
    '236.7 162.8 245.3 155.4 256.0C147.9 266.6 141.6 274.6 132.8 291.4C123.9 308.1 109.5 339.0 102.3 356.'
    '5C95.1 374.0 93.0 384.0 89.6 396.5C86.1 409.0 83.8 419.8 81.7 431.6C79.5 443.4 77.9 454.3 76.7 467.2'
    'C75.5 480.1 74.5 495.2 74.5 509.1C74.4 523.1 75.2 538.1 76.3 551.1C77.4 564.0 78.9 574.9 80.9 586.7C'
    '82.9 598.6 85.1 609.4 88.4 621.9C91.7 634.5 93.7 644.5 100.7 662.1C107.8 679.7 121.8 710.7 130.5 727'
    '.5C139.1 744.4 145.4 752.4 152.7 763.1C160.0 773.8 166.8 782.6 174.4 791.8C182.0 801.1 189.3 809.4 1'
    '98.4 818.6C207.5 827.9 219.3 838.8 229.1 847.3C238.9 855.7 246.8 862.0 257.4 869.5C268.0 877.0 281.4'
    ' 885.7 292.6 892.4C303.8 899.0 312.6 903.7 324.4 909.3C336.1 914.8 349.9 920.7 363.1 925.5C376.2 930'
    '.3 391.6 935.1 403.2 937.9C414.7 940.7 424.7 942.2 432.3 942.4C439.8 942.6 443.7 941.3 448.3 939.1C4'
    '52.8 937.0 457.3 933.3 459.8 929.3C462.3 925.3 463.7 919.7 463.3 915.0C463.0 910.3 461.6 905.5 457.7'
    ' 901.0C453.8 896.5 450.3 893.0 439.9 888.0C429.5 883.0 408.0 876.6 395.2 871.2C382.3 865.8 373.2 861'
    '.5 362.8 855.7C352.3 849.9 341.4 842.8 332.4 836.4C323.5 830.1 317.8 825.9 309.0 817.7C300.2 809.6 2'
    '88.2 797.6 279.8 787.7C271.5 777.8 264.6 767.8 259.1 758.4C253.5 749.0 249.0 739.7 246.6 731.5C244.2'
    ' 723.3 244.2 714.6 244.4 709.2C244.6 703.8 246.1 702.2 247.8 699.2C249.4 696.3 251.7 693.5 254.3 691'
    '.5C256.8 689.4 259.1 687.7 263.2 687.0C267.3 686.3 272.9 685.5 278.8 687.3C284.8 689.1 282.7 685.1 2'
    '99.0 697.9C315.2 710.7 354.8 748.1 376.4 764.1C397.9 780.0 413.1 786.3 428.4 793.7C443.6 801.0 455.3'
    ' 804.4 467.7 808.1C480.1 811.7 493.2 814.4 502.8 815.4C512.5 816.5 519.5 815.8 525.6 814.4C531.7 812'
    '.9 536.2 809.5 539.5 806.8C542.8 804.2 544.1 801.6 545.4 798.6C546.7 795.5 547.5 792.0 547.5 788.7C5'
    '47.6 785.5 547.5 782.5 545.6 778.9C543.6 775.2 540.0 770.0 535.8 766.7C531.7 763.3 530.9 762.7 520.8'
    ' 758.8C510.8 754.9 487.6 748.3 475.7 743.4C463.8 738.5 458.4 735.4 449.3 729.4C440.1 723.5 429.6 715'
    '.7 420.8 707.7C412.0 699.6 403.4 689.8 396.7 681.2C389.9 672.6 385.2 664.8 380.5 656.0C375.8 647.3 3'
    '71.7 638.1 368.5 628.7C365.3 619.3 362.8 609.5 361.2 599.8C359.6 590.0 358.8 579.9 359.0 570.0C359.1'
    ' 560.1 360.2 550.1 362.2 540.4C364.2 530.7 367.1 521.0 370.9 511.9C374.7 502.8 379.4 493.8 384.8 485'
    '.5C390.2 477.2 396.4 469.3 403.1 462.0C409.9 454.7 416.4 448.4 425.2 441.9C433.9 435.4 446.9 427.7 4'
    '55.6 423.1C464.4 418.4 467.3 417.2 477.8 414.0C488.2 410.8 508.9 406.7 518.2 403.9C527.5 401.1 529.9'
    ' 399.6 533.8 397.4C537.8 395.1 539.7 393.0 541.8 390.4C543.9 387.7 545.8 385.3 546.5 381.4C547.2 377'
    '.4 547.6 371.0 546.1 366.4C544.5 361.9 542.0 357.5 537.1 354.1C532.2 350.8 524.0 347.7 516.7 346.4C5'
    '09.4 345.2 503.0 345.5 493.1 346.6C483.3 347.7 472.1 348.8 457.8 353.0C443.5 357.2 430.5 360.1 407.4'
    ' 371.8C384.3 383.4 337.8 413.1 319.3 422.8C300.9 432.5 303.4 428.4 296.7 429.9C290.1 431.3 286.8 432'
    '.3 279.2 431.4C271.7 430.4 259.0 427.8 251.3 424.3C243.7 420.7 238.7 416.6 233.4 409.9C228.1 403.3 2'
    '22.6 393.5 219.6 384.4C216.6 375.3 215.3 365.9 215.5 355.2C215.8 344.5 217.9 331.5 221.1 320.1C224.3'
    ' 308.7 228.6 298.3 234.7 286.9C240.7 275.6 248.9 262.8 257.4 251.7C265.8 240.7 276.1 229.6 285.3 220'
    '.5C294.4 211.3 302.1 204.8 312.4 196.9C322.7 189.1 335.2 180.5 347.2 173.5C359.2 166.4 369.1 161.2 3'
    '84.7 154.6C400.2 148.0 428.5 139.7 440.7 134.1C453.0 128.5 454.4 125.5 458.2 121.0C462.0 116.4 463.1'
    ' 111.5 463.3 106.8C463.4 102.1 461.8 96.6 459.1 92.7C456.4 88.8 451.8 85.4 447.1 83.4C442.4 81.3 437'
    '.5 80.5 430.9 80.6Z'
)

DESC = ('Two figures, one blue and one amber, each reaching around the other: '
        'the clasp between them is the point — two sources meeting in one answer.')


def figure(colour, turn=False):
    """One figure: its body outline and its head, optionally turned 180°."""
    head = ('    <ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" '
            'transform="rotate({rotate} {cx} {cy})"/>').format(**HEAD)
    transform = ' transform="rotate({0} {1} {1})"'.format(int(TURN), int(CX)) if turn else ''
    name = 'vd-figure-b' if turn else 'vd-figure-a'
    return '\n'.join([
        '  <g id="{0}" fill="{1}"{2}>'.format(name, colour, transform),
        '    <path d="' + BODY + '"/>',
        head,
        '  </g>',
    ])


def build():
    return '\n'.join([
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {0} {0}" width="{0}" height="{0}" '
        'role="img" aria-labelledby="vd-title vd-desc">'.format(SIZE),
        '<title id="vd-title">Veridellindo</title>',
        '<desc id="vd-desc">{0}</desc>'.format(DESC),
        figure(BLUE),
        figure(AMBER, turn=True),
        '</svg>',
        '',
    ])


if __name__ == '__main__':
    OUT.write_text(build(), encoding='utf-8')
    print('wrote', OUT.relative_to(ROOT), '(%d bytes)' % OUT.stat().st_size)
