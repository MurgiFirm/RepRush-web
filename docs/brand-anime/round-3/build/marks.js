// The RepRush logo as plain functions returning SVG, so every screen, board and export uses the same drawing.
// Lettering is Kanit Black Italic turned into outlines by logo/options/build/letters.py.
const W = require('./logo-letters.json').REPRUSH;
const n = v => +v.toFixed(2), r = (x, y, w, h, q) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}"/>`;
const BOLT = 'M32 31H64L55 45H68V69H36L45 55H32Z';
// Full drawing, in a 100 box.
const art = (c, a) => `<g transform="translate(50 50) rotate(-38) scale(.93) translate(-50 -50)"><g fill="${c}">${r(-8, 32, 12, 36, 4)}${r(7, 13, 21, 74, 6)}${r(72, 13, 21, 74, 6)}${r(96, 32, 12, 36, 4)}</g><path fill="${a}" d="${BOLT}"/></g>`;
// Under 24px the gaps and the notch in the bolt blur together, so this one is solid: fat plates, stubby ends, plain grip.
const artSmall = (c, a) => `<g transform="rotate(-45 50 50)"><g fill="${c}">${r(3, 38, 14, 24, 3)}${r(12, 20, 22, 60, 5)}${r(66, 20, 22, 60, 5)}${r(83, 38, 14, 24, 3)}</g><path fill="${a}" d="M34 37H66V63H34Z"/></g>`;
const svg = (vb, w, h, b) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="${vb}" role="img" aria-label="RepRush">${b}</svg>`;
const mark = (s, c, a) => svg('-3 -3 106 106', s, s, (s < 24 ? artSmall : art)(c, a));
// Mark and name together. `cap` is the height of the letters in px; the whole thing is about 8.8 times as wide.
const VB = [-4, -16, W.w + 172, 132];
const wordmark = (cap, c, a) => svg(VB.map(n).join(' '), VB[2] * cap / 100, VB[3] * cap / 100, `<g transform="translate(0 -12) scale(1.24)">${art(c, a)}</g><path transform="translate(148 0)" fill="${c}" d="${W.d}"/>`);
module.exports = { mark, wordmark, art, artSmall };
