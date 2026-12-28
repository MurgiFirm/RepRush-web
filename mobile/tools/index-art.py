"""Writes src/art.ts: every picture in assets/art with its width/height ratio.

Why: the phone can ask a picture for its size, a browser cannot, and a ratio known
up front means nothing jumps when a picture loads. Run after tools/pull-design.js.
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).parent.parent
rows = []
for f in sorted((root / 'assets/art').iterdir()):
    w, h = Image.open(f).size
    rows.append(f"  '{f.stem}': {{ src: require('../assets/art/{f.name}'), ratio: {w / h:.4f} }},")
(root / 'src/art.ts').write_text('/** Every picture the app draws, by name. Made by tools/index-art.py. */\nexport const art = {\n' + '\n'.join(rows) + '\n};\n', encoding='utf8', newline='\n')
print(len(rows), 'pictures')
