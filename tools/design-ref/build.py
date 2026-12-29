"""Cuts one reference picture per screen out of the owner's OpenPencil file.

Why it exists: "strictly follow the OpenPencil design" needs something to hold a
screen against. The pictures come from RepRush-v2.fig itself, not from the
prototype, so if the owner edits the file by hand, a rerun picks it up.
It only reads the .fig. Run from the repo root: python tools/design-ref/build.py
Writes tools/design-ref/out/<id>.png and index.json; ids come from docs/v3/SCREENS.md.
"""
import json, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
FIG = 'docs/brand-anime/round-3/RepRush-v2.fig'
OUT = Path('tools/design-ref/out'); OUT.mkdir(parents=True, exist_ok=True)
PAGES = ['Onboarding', 'Train', 'Home', 'Ranks', 'Friends', 'Profile', 'Edge cases', 'Admin', 'Light theme']
BOARDS = ['Foundations', 'Components', 'Mascot', 'Logo']

def cli(*a, stdin=None):
    r = subprocess.run('openpencil ' + ' '.join(f'"{x}"' for x in a), shell=True, input=stdin, capture_output=True, text=True, encoding='utf8')
    if r.returncode: sys.exit(r.stdout + r.stderr)
    return r.stdout

JS = """
const out = [];
for (const p of figma.root.children) { await figma.setCurrentPageAsync(p);
  out.push({ page: p.name, nodes: p.children.map(n => ({ name: n.name, type: n.type, x: n.x, y: n.y, w: n.width, h: n.height })) }); }
return JSON.stringify(out);
"""
raw = cli('eval', FIG, '--stdin', stdin=JS)
raw = re.sub(r'\x1b\[[0-9;]*m', '', raw)
found = json.loads(raw[raw.index('['):raw.rindex(']') + 1].replace('\\"', '"') if raw.lstrip().startswith('"') else raw[raw.index('['):raw.rindex(']') + 1])
nodes = {p['page']: p['nodes'] for p in found}

ids = {}
for t, i in re.findall(r'^### (.+?) `([^`]+)`$', Path('docs/v3/SCREENS.md').read_text(encoding='utf8'), re.M): ids.setdefault(t.strip().lower(), i)
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def page(name):
    print("page", name, flush=True)
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / 'p.png'
        cli('export', FIG, '--page', name, '-f', 'png', '-s', '1', '-o', f)
        img = Image.open(f).convert('RGB')
        if name in BOARDS:
            img.save(OUT / f'_{slug(name)}.png', optimize=True); return []
        ns = nodes[name]; x0 = min(n['x'] for n in ns); y0 = min(n['y'] for n in ns)
        # The picture may include a margin around the page; spread it evenly.
        dx = (img.width - (max(n['x'] + n['w'] for n in ns) - x0)) / 2; dy = (img.height - (max(n['y'] + n['h'] for n in ns) - y0)) / 2
        done = []
        for n in ns:
            if n['type'] not in ('FRAME', 'INSTANCE', 'COMPONENT') or not 380 <= n['w'] <= 400 or n['h'] < 500: continue
            i = ids.get(n['name'].strip().lower())
            key = (i or slug(n['name'])) + ('.light' if name == 'Light theme' else '')
            x, y = round(n['x'] - x0 + dx), round(n['y'] - y0 + dy)
            img.crop((x, y, x + round(n['w']), y + round(n['h']))).save(OUT / f'{key}.png', optimize=True)
            done.append({'file': f'{key}.png', 'title': n['name'], 'page': name, 'known': bool(i), 'w': n['w'], 'h': n['h']})
        return done

with ThreadPoolExecutor(3) as ex: got = [r for rs in ex.map(page, PAGES + BOARDS) for r in rs]
(OUT / 'index.json').write_text(json.dumps(got, indent=1), encoding='utf8')
have = {g['file'][:-4] for g in got}
print(len(got), 'screens;', 'no id for:', [g['title'] for g in got if not g['known']])
print('listed in SCREENS.md, not in the file:', sorted(set(ids.values()) - have))
