"""Builds the body map's pictures and outlines from the design's artwork. Run once; the output is committed.

    python scripts/build-body-map.py        (Python 3 with pillow, numpy, scipy and opencv-python)

Why it exists: the design bakes one picture per colouring. The app has 21 muscles in any
of 13 colours, so it needs the colour live. Each picture here is the finished shaded body with
"windows" over the muscles: there it is see-through black and white carrying only the light and
shade. The app draws flat coloured outlines underneath. That is plain layering: no
canvas, filter, mask or blend mode, so forty in a feed cost what forty photos cost.

Masks, cuts and shading come from the design's own body.py, so the two cannot drift apart.

Writes  frontend/public/body/{m,f}-{front,back}-{960,480}.webp and LICENSE.txt (MIT, must ship)
        frontend/src/components/kit/body-map-data.ts
"""
import os, re, shutil, sys, types

sys.dont_write_bytecode = True  # importing body.py must not leave a cache folder in docs
import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SRC = os.path.join(ROOT, 'docs/brand-anime/round-3/build')
OUT = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(ROOT, 'frontend')
PICS, DATA = os.path.join(OUT, 'public/body'), os.path.join(OUT, 'src/components/kit/body-map-data.ts')

# body.py wants svgelements for one job, reading path strings. This does that job, so there is one package less to install.
TOKEN = re.compile(r'[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?')


def outline(d):
    """An SVG path as lists of points. Handles m l h v c s z, which is all the masks use, and stops on anything else."""
    t = TOKEN.findall(d); i = 0; x = y = sx = sy = 0.0; cmd = ''; last = None; out = []; cur = []

    def num():
        nonlocal i
        i += 1
        return float(t[i - 1])

    while i < len(t):
        if t[i].isalpha(): cmd = t[i]; i += 1
        c = cmd.lower(); bx, by = (x, y) if cmd.islower() else (0, 0); handle = None
        if c == 'm':
            if len(cur) > 2: out.append(cur)
            x, y = bx + num(), by + num(); sx, sy = x, y; cur = [(x, y)]; cmd = 'l' if cmd == 'm' else 'L'
        elif c == 'l': x, y = bx + num(), by + num(); cur.append((x, y))
        elif c == 'h': x = bx + num(); cur.append((x, y))
        elif c == 'v': y = by + num(); cur.append((x, y))
        elif c in ('c', 's'):
            if c == 'c': x1, y1 = bx + num(), by + num()
            else: x1, y1 = (2 * x - last[0], 2 * y - last[1]) if last else (x, y)
            x2, y2 = bx + num(), by + num(); x3, y3 = bx + num(), by + num()
            for k in range(1, 9):
                u = k / 8; v = 1 - u
                cur.append((v**3 * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u**3 * x3,
                            v**3 * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u**3 * y3))
            handle = (x2, y2); x, y = x3, y3
        elif c == 'z':
            x, y = sx, sy
            if len(cur) > 2: out.append(cur)
            cur = [(x, y)]
        else: raise SystemExit(f'path command {cmd!r} is not handled')
        last = handle
    if len(cur) > 2: out.append(cur)
    return out


sys.modules['svgelements'] = types.SimpleNamespace(Path=None, Move=None)
sys.path.insert(0, SRC)
import body  # noqa: E402

body.subpaths = lambda x: ([(a / body.K + x['offset']['x'], b / body.K + x['offset']['y']) for a, b in p] for p in outline(x['d']))


def windowed(key):
    """The shaded body, see-through over the muscles. Solves `picture over flat colour = body.py's result` for the picture."""
    light, alpha, muscles = body.load(key)
    t = np.clip(light / .68, 0, 1.15)
    rest = body.rgb('#918C9F') * t[..., None] ** 1.25
    union = np.zeros_like(t)
    for m in muscles.values(): union = np.maximum(union, m)
    w = gaussian_filter(union, 1.6)
    shade = np.clip(.18 + .98 * t ** 1.3, 0, 1); shine = 60 * np.clip(t - .93, 0, 1)
    a = np.maximum(1 - w * shade, w * shine / 255 + 1e-3)
    ink = (rest * (1 - w)[..., None] + (w * shine)[..., None]) / a[..., None]
    return Image.fromarray(np.dstack([np.clip(ink, 0, 255), a * alpha]).astype('uint8'), 'RGBA'), muscles


def path(mask, x0, y0):
    """A mask as an SVG path at half the source size, whole numbers, each point relative to the last."""
    s = ''
    for c in cv2.findContours(mask.astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        if cv2.contourArea(c) <= 200: continue
        pts = np.round((cv2.approxPolyDP(c, 2.0, True)[:, 0] - [x0, y0]) * .5).astype(int)
        s += f'M{pts[0][0]} {pts[0][1]}l' + ' '.join(f'{b[0] - a[0]} {b[1] - a[1]}' for a, b in zip(pts, pts[1:])) + 'z'
    return s.replace(' -', '-')


os.makedirs(PICS, exist_ok=True); os.makedirs(os.path.dirname(DATA), exist_ok=True)
lines = []; found = set()
for key in body.CUTS:
    im, muscles = windowed(key); x0, y0, x1, y1 = body.CROP[key[0]]; found |= set(muscles)
    im = im.crop((x0, y0, x1, y1))
    for h in (960, 480):
        im.resize((round(im.width * h / im.height), h), Image.LANCZOS).save(
            os.path.join(PICS, f"{key.replace('.', '-')}-{h}.webp"), quality=70, alpha_quality=50, method=6)
    lines += [f"  '{key.replace('.', '-')}': {{", f'    width: {(x1 - x0) // 2},', f'    height: {(y1 - y0) // 2},', '    paths: {']
    lines += [f"      {m}: '{path(mask, x0, y0)}'," for m, mask in muscles.items()] + ['    },', '  },']
assert len(found) == 21, sorted(found)
shutil.copy(os.path.join(SRC, 'body/LICENSE.txt'), PICS)
with open(DATA, 'w', encoding='utf-8', newline='\n') as f:
    f.write('''/**
 * Made by `scripts/build-body-map.py`. Do not edit by hand: run it again.
 *
 * Outlines of all 21 muscles on the four figures. Artwork: js-rich-body-highlighter 0.1.1,
 * MIT. Its licence ships in `public/body/LICENSE.txt`.
 */
import type { MuscleId } from '@/lib/muscles';

export type FigureView = 'm-front' | 'm-back' | 'f-front' | 'f-back';

export const FIGURES: Record<FigureView, { width: number; height: number; paths: Partial<Record<MuscleId, string>> }> = {
''' + '\n'.join(lines) + '\n};\n')
print(len(found), 'muscles,', sum(os.path.getsize(os.path.join(PICS, f)) for f in os.listdir(PICS)) // 1024, 'KB of pictures,', os.path.getsize(DATA) // 1024, 'KB of outlines')
