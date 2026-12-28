"""Colours the anatomy figures: reads body/jobs.json (written by make.js), writes ../sprites/body/<key>.png.

Why baked pictures: the colour has to follow the muscle shading, which OpenPencil cannot blend.
Artwork and masks: js-rich-body-highlighter 0.1.1 (MIT), untouched. It has 14 muscle groups, so the CUTS
below split some masks to reach the 21 in frontend/src/lib/muscles.ts.
Run: python body.py [--force]   (needs pillow, numpy, scipy, svgelements)
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from svgelements import Path, Move

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../sprites/body')
W, H, K = 1365, 2048, .264583
CX = {'m': 682, 'f': 687}
CROP = {'m': (182, 50, 1182, 2010), 'f': (252, 50, 1120, 2010)}
MASKS = json.load(open(os.path.join(HERE, 'body/masks.json')))

def raster(polys):
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for p in polys: d.polygon(p, fill=255)
    return np.asarray(im) > 0

def subpaths(x):
    for sp in Path(x['d']).as_subpaths():
        pts = [(s.point(t / 8).x / K + x['offset']['x'], s.point(t / 8).y / K + x['offset']['y']) for s in Path(sp) if not isinstance(s, Move) for t in range(9)]
        if len(pts) > 2: yield pts

def area(who, pts):
    """A region given for the left half, plus its mirror image."""
    c = CX[who]; return raster([pts, [(2 * c - x, y) for x, y in pts]])

# Left-half polygons. Each names the part to take OUT of a wider mask.
CUTS = {
 'm.front': {'upper': [(300, 300), (690, 300), (690, 462), (560, 455), (440, 500), (300, 500)], 'lower': [(300, 640), (300, 520), (480, 520), (570, 548), (690, 540), (690, 640)],
   'side': [(300, 370), (468, 370), (432, 470), (396, 580), (300, 600)], 'adduct': [(596, 880), (596, 1000), (618, 1110), (640, 1225), (626, 1330), (682, 1330), (682, 880)],
   'neck': [(619, 262), (640, 286), (682, 298), (682, 408), (668, 398), (636, 384), (624, 340)]},
 'f.front': {'upper': [(300, 300), (695, 300), (695, 515), (600, 508), (500, 545), (300, 545)], 'lower': [(300, 700), (300, 585), (560, 585), (610, 603), (695, 595), (695, 700)],
   'side': [(400, 430), (520, 430), (491, 520), (470, 615), (400, 615)], 'adduct': [(606, 880), (608, 1000), (628, 1110), (650, 1235), (636, 1330), (687, 1330), (687, 880)],
   'neck': [(637, 318), (655, 340), (687, 350), (687, 462), (672, 446), (646, 434), (636, 395)]},
 'm.back': {'side': [(300, 370), (446, 370), (415, 460), (386, 570), (300, 600)], 'neck': [(500, 100), (690, 100), (690, 312), (500, 312)]},
 'f.back': {'side': [(400, 430), (508, 430), (478, 510), (455, 600), (400, 610)], 'neck': [(500, 100), (690, 100), (690, 368), (500, 368)]}}

def muscles(key):
    who, view = key.split('.'); g = 'male' if who == 'm' else 'female'; c = {k: area(who, p) for k, p in CUTS[key].items()}
    src = {x['group']: list(subpaths(x)) for x in MASKS if x['gender'] == g and x['view'] == view}; m = {k: raster(v) for k, v in src.items()}
    out = {'forearms': m['forearms'], 'calves': m['calves'], 'side_delt': m['shoulders'] & c['side']}
    if view == 'front':
        ch = m['chest']; up, lo = ch & c['upper'], ch & c['lower']
        out |= {'upper_chest': up, 'lower_chest': lo, 'mid_chest': ch & ~up & ~lo, 'front_delt': m['shoulders'] & ~c['side'], 'traps': m['upper_back'], 'neck': c['neck'], 'abs': m['abs'], 'obliques': m['obliques'],
                'adductors': m['quads'] & c['adduct'], 'quads': m['quads'] & ~c['adduct']}
        # the man's biceps mask carries a strip of outer triceps
        inner = lambda p: abs(np.mean([x for x, _ in p]) - CX[who]) < (290 if who == 'm' else 999)
        out['biceps'] = raster([p for p in src['biceps'] if inner(p)]); tri = [p for p in src['biceps'] if not inner(p)]
        if tri: out['triceps'] = raster(tri)
    else:
        top = lambda p: np.mean([y for _, y in p]) < 545
        out |= {'traps': m['upper_back'] & ~c['neck'], 'neck': m['upper_back'] & c['neck'], 'upper_back': raster([p for p in src['lats'] if top(p)]), 'lats': raster([p for p in src['lats'] if not top(p)]),
                'rear_delt': m['shoulders'] & ~c['side'], 'triceps': m['triceps'], 'lower_back': m['lower_back'], 'glutes': m['glutes'], 'hamstrings': m['hamstrings']}
    assert all(v.sum() > 1500 for v in out.values()), {k: int(v.sum()) for k, v in out.items()}
    return out

rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
cache = {}
def load(key):
    if key not in cache:
        who, view = key.split('.'); a = np.asarray(Image.open(os.path.join(HERE, f"body/{'male' if who == 'm' else 'female'}-{view}-dark.webp")).convert('RGBA')).astype(float)
        cache[key] = a[..., :3].mean(-1) / 255, a[..., 3], muscles(key)
    return cache[key]

def bake(key, cols):
    L, alpha, ms = load(key)
    # resting body: cool slate, dark enough that Silver still reads as a colour
    t = np.clip(L / .68, 0, 1.15)[..., None]; img = rgb('#918C9F') * t ** 1.25
    for k, c in cols.items():
        if k not in ms: continue
        w = gaussian_filter(ms[k].astype(float), 1.6)[..., None]
        # colour rides on the shading, with a little highlight on the ridges
        lit = rgb(c) * np.clip(.18 + .98 * t ** 1.3, 0, 1.0) + 60 * np.clip(t - .93, 0, 1)
        img = img * (1 - w) + lit * w
    im = Image.fromarray(np.dstack([np.clip(img, 0, 255), alpha]).astype('uint8'), 'RGBA').crop(CROP[key[0]])
    return im.resize((round(im.width * 800 / im.height), 800), Image.LANCZOS)

if __name__ == '__main__':
    found = set()
    for key in CUTS: found |= set(load(key)[2])
    assert len(found) == 21, sorted(found)
    os.makedirs(OUT, exist_ok=True); jobs = json.load(open(os.path.join(HERE, 'body/jobs.json')))
    for name, j in jobs.items():
        p = os.path.join(OUT, name + '.png')
        if '--force' in sys.argv or not os.path.exists(p): bake(j['key'], j['cols']).save(p, optimize=True)
    for f in os.listdir(OUT):
        if f[:-4] not in jobs: os.remove(os.path.join(OUT, f))   # only this script writes here
    print(len(jobs), 'figures')
