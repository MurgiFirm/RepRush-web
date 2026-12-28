# RepRush design system, round 3

- `RepRush-v2.fig`: the current design file, with the new body map. Open it in OpenPencil.
- `RepRush.fig`: the version before the new body map.
- `prototype.html`: the same 199 screens, clickable. Needs `sprites/` and `mood/` beside it.
- `sprites/`: Rep's poses, faces and lift frames, plus six player avatars.

## Rebuild

`RepRush-v2.fig` is generated, so a rebuild overwrites edits made by hand in OpenPencil. From `build/`:

1. `node make.js` writes the prototype and `tmp/canvas.html`. Then `python body.py` paints any new body pictures (needs `pillow numpy scipy svgelements`). `node ptest.js` clicks through the prototype, and `node reach.js` lists screens no tap leads to.
2. In `tmp/`: `openpencil import canvas.html -o raw.fig --pageName RepRush --components --no-icon-names --modes='[{"name":"Ink"},{"name":"Chalk","rootAttributes":{"class":"light"}}]'`
3. `node assemble.js > tmp/eval.js`, then in `tmp/`: `openpencil eval raw.fig --stdin -o ../../RepRush-v2.fig < eval.js`

## Credits

- Body map: figures and muscle masks from js-rich-body-highlighter 0.1.1, MIT. Its licence is in `build/body/LICENSE.txt` and must ship with the app.
- Medal icons: game-icons.net, CC BY 3.0. The app must credit them if it ships them.
- Fonts: Dela Gothic One and Zen Kaku Gothic New, SIL Open Font License.
- Rep, the avatars and the mood board pictures were generated with Codex.

## Logo (`logo/`)

A dumbbell with a lightning-bolt grip, chosen 28 December 2026. `marks.js` is the only drawing: `node logo-export.js` writes the SVGs in `logo/` from it, and every screen uses it. Red is the main app icon. The PNGs are screenshots of the SVGs, so redo them if the drawing changes. The other two options are in `logo/options/`. Lettering is Kanit Black Italic (OFL, licence in `logo/options/build/`), exported as outlines.
