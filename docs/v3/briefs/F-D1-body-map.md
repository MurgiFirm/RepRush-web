# F-D1: the body map

**Needs nothing. Can run beside everything else.** Frontend only. Home, Ranks, Train and the welcome slides wait for it.

**Goal.** Put the new anatomy figure in the app as one component that colours any of 21 muscles, front and back, man and woman. It is already written and tested; you place it, build its pictures, credit it and show it on a page.

## Read first

- `docs/v3/contracts/strength.md`, section 4: the props. It wins over the "proposed" lines about a body map in `contracts/kit.md`.
- `docs/v3/contracts/code/build-body-map.py`, header: where the drawing comes from and why the pictures are partly see-through.
- `docs/v3/contracts/code/body-map.tsx`, whole file: the component. Its header explains the order of the layers. Don't rewrite it.
- `frontend/src/lib/muscles.ts` 12–54: the muscle ids. The map uses the same strings, so there is no translation table.
- `docs/brand-anime/round-3/preview/body-map.png`: how it must look.

## Build

1. Copy `docs/v3/contracts/code/build-body-map.py` to `scripts/build-body-map.py`. Run `python scripts/build-body-map.py` from the repo root. It takes about 10 seconds and ends with `21 muscles, 258 KB of pictures, 11 KB of outlines`. Python and its packages are installed. It writes, and you commit:
   - `frontend/public/body/{m,f}-{front,back}-{960,480}.webp` (8 files) and `frontend/public/body/LICENSE.txt`
   - `frontend/src/components/kit/body-map-data.ts`. Never edit it by hand.
2. Copy `docs/v3/contracts/code/body-map.tsx` to `frontend/src/components/kit/body-map.tsx`. Change nothing but this: if `frontend/src/lib/prefs.ts` exists, the default figure is `bodyFigure(prefs, user)` from `usePrefs()`. If it doesn't, leave the default that reads `user.sex` and report it under "Asks".
3. Add one export to the same file, for screens where the room differs from phone to phone:

   ```ts
   /** BodyMap at `height`, or as much smaller as the space it is given asks for. Never under 116. */
   export function BodyFit(props: BodyMapProps)
   ```

   A `block w-full min-w-0` box measured with a `ResizeObserver` in a layout effect. Per figure the width is `height * w / h` from `FIGURES[view]`, plus `height * 0.04` between two. Take the largest whole height that fits, at most `props.height`. Before the first measurement draw an empty box `props.height` high, so nothing jumps on a normal phone.
4. It is imported by its own path, `@/components/kit/body-map`. Don't add it to `kit/index.ts`: a page without a body should not load the outlines.
5. `frontend/src/app/kitchen-sink/body/page.tsx`, a demo page of its own (`kitchen-sink/page.tsx` is never edited). Plain divs with class `kit`, no other kit parts needed. Show, each under a one-line title:
   - Both sides through `BodyFit`, 296 px, man: nine muscles in the nine tiers, tappable. Tapping sets `picked` and prints the muscle's name.
   - The same for the woman.
   - Both sides, 230 px: chest `fire`, triceps and front delts `warm`.
   - Front only, 300 px: quads `main`, glutes `helper`, hamstrings `light`.
   - Three at 116 px in a row with `fills={{}}`: all grey.
   - A switch between a dark and a white background.
6. `ATTRIBUTIONS.md`: one row. Asset: `js-rich-body-highlighter` 0.1.1, the anatomy figures. Where: `frontend/public/body/`, `frontend/src/components/kit/body-map-data.ts`, built by `scripts/build-body-map.py`. Licence: MIT. Obligation: keep the notice, shipped as `/body/LICENSE.txt`. Check the name, version and licence against the header of the script; the script wins.

`components/art/bodygraph.tsx` stays until the last old screen is gone.

## Edge cases

- **49, 50** `unranked`, and a muscle left out of `fills`, are the same resting grey. Never a hole, never a missing picture.
- **91** the pictures are in `public/`, which the service worker stores, so the map draws offline.
- **95** two figures 296 px high are about 314 px wide for a man, too much for a 320 px phone. `BodyFit` shrinks them; the page never scrolls sideways.
- **98** right on a dark and on a white background.
- **100** with `onPick` every muscle on that side is a button with a name, in reading order. Without it the map is one picture with `label`.

## Prove it

```bash
python scripts/build-body-map.py            # the line above
git diff --stat frontend/public/body        # a second run changes nothing
bash tools/check.sh quick
node tools/stack.mjs up d
```

Open `http://localhost:4140/kitchen-sink/body` at 390 and 320 px, no login needed:

1. Compare with `preview/body-map.png`: the colours follow the shading, no white edges, no gaps.
2. Tap ten muscles: the right name each time, with an outline. Tab through them with the keyboard: names are read, Enter picks.
3. The network tab shows two pictures per pair of figures, the 480 ones for anything 240 px high or less on a normal screen.
4. Network off, reload in the built app (`up d --prod`): the figures still draw.

Then `node tools/stack.mjs down d` and `bash tools/check.sh`.

## Not in this piece

Any screen. Removing `body-muscles` or `bodygraph.tsx`. The setting that picks man or woman (squad A). The link to `/body/LICENSE.txt` on the About page (squad A).
