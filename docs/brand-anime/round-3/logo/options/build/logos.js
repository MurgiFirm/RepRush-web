// Draws the three round-4 logo directions once, writes every SVG in ../ and the comparison board.
// Run `python letters.py` first if the lettering changes (it turns Kanit Black Italic, OFL, into outlines).
const fs = require('fs'), p = require('path'), W = JSON.parse(fs.readFileSync(p.join(__dirname, 'letters.json')));
const INK = '#17151C', CHALK = '#F7F3EA', RUSH = '#FF3B5C';
// Lettering is 100 tall and leans 12 degrees; plates share that lean, anchored at the baseline.
const lean = (x, b) => `<g transform="translate(${x} 100) skewX(-12) translate(0 -100)">${b}</g>`;
const r = (x, y, w, h, q) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}"/>`;
// One loaded end, 46 wide, growing away from x=0. d=-1 is the left end, 1 the right.
const end = (d) => { const f = (a, y, w, h, q) => r(d < 0 ? -a - w : a, y, w, h, q); return f(0, 4, 15, 92, 3.5) + f(20, 24, 12, 52, 3.5) + f(25, 42, 20, 16, 3); };
const endSmall = r(-19, 4, 19, 92, 3) + r(-37, 24, 13, 52, 3); // no sleeve: it turns to mush under 24px
const A = (c, a, small) => ({ box: small ? [-44, -3, 158, 106] : [-50, -3, 164, 106], b: `<g fill="${a}">${lean(-8, small ? endSmall : end(-1))}</g><path fill="${c}" d="${W.R.d}"/>` });
const Aword = (c, a) => ({ box: [-50, -3, W.REPRUSH.w + 118, 106], b: `<g fill="${a}">${lean(-8, end(-1))}${lean(W.REPRUSH.w - 10, end(1))}</g><path fill="${c}" d="${W.REPRUSH.d}"/>` });
const B = (c, a) => ({ box: [-3, -3, 106, 106], b: `<g transform="translate(50 50) rotate(-38) scale(.93) translate(-50 -50)"><g fill="${c}">${r(-8, 32, 12, 36, 4)}${r(7, 13, 21, 74, 6)}${r(72, 13, 21, 74, 6)}${r(96, 32, 12, 36, 4)}</g><path fill="${a}" d="M32 31H64L55 45H68V69H36L45 55H32Z"/></g>` });
const C = (c, a) => c === a ? ({ box: [0, 0, 100, 100], b: `<mask id="r"><path fill="#fff" d="M0 0H100V100H0Z"/><path transform="translate(25.500 40) scale(.47)" d="${W.R.d}"/></mask><g mask="url(#r)">${C(c, "none").b}</g>` }) : ({ box: [0, 0, 100, 100], b: `<path fill="${c}" fill-rule="evenodd" d="M34 3H66Q80 3 78 16L75.500 31Q92 42 92 63Q92 82 78 95Q76 97 73 97H27Q24 97 22 95Q8 82 8 63Q8 42 24.500 31L22 16Q20 3 34 3ZM38 16Q34.500 16 35 19.500L36.200 25.500Q50 21 63.800 25.500L65 19.500Q65.500 16 62 16Z"/><path fill="${a}" transform="translate(25.500 40) scale(.47)" d="${W.R.d}"/>` });
const side = (m) => (c, a) => { const g = m(c, a); return { box: [-4, -16, W.REPRUSH.w + 172, 132], b: `<g transform="translate(0 -12) scale(1.24)">${g.b}</g><path transform="translate(148 0)" fill="${c}" d="${W.REPRUSH.d}"/>` }; };
const svg = (g, h) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${g.box.map(n => +n.toFixed(2)).join(' ')}"${h ? ` height="${h}"` : ''}>${g.b}</svg>`;
// App icon: 512 square, artwork centred at `k` of the width.
const icon = (g, bg, k = .66, rx = 0) => { const [x, y, w, h] = g.box, s = 512 * k / Math.max(w, h); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rx}" fill="${bg}"/><g transform="translate(${(256 - s * (x + w / 2)).toFixed(2)} ${(256 - s * (y + h / 2)).toFixed(2)}) scale(${s.toFixed(4)})">${g.b}</g></svg>`; };
const SET = [['a', 'A. The Loaded Name', 'The name is the bar. Plates on both ends; the icon is just the first end.', A, Aword, .72], ['b', 'B. Power Dumbbell', 'A straight-up dumbbell with a lightning-bolt grip.', B, side(B), .68], ['c', 'C. Kettlebell R', 'A kettlebell with the R stamped on it.', C, side(C), .66]];
const out = p.join(__dirname, '..'), put = (n, s) => fs.writeFileSync(p.join(out, n), s);
for (const [k, , , m, w, z] of SET) {
  put(`${k}-mark.svg`, svg(m(INK, RUSH))); put(`${k}-mark-on-dark.svg`, svg(m(CHALK, RUSH))); put(`${k}-mark-one-colour.svg`, svg(m(INK, INK)));
  put(`${k}-wordmark.svg`, svg(w(INK, RUSH))); put(`${k}-wordmark-on-dark.svg`, svg(w(CHALK, RUSH)));
  put(`${k}-app-icon.svg`, icon(m(CHALK, RUSH), INK, z)); put(`${k}-app-icon-red.svg`, icon(m('#fff', INK), RUSH, z));
  put(`${k}-favicon.svg`, icon(m(CHALK, RUSH, true), INK, .88, 96));
}
const row = ([k, t, d, m, w, z]) => { const h = k === 'a' ? 92 : 104, ic = (s, bg, c, a) => `<div style="width:${s}px;height:${s}px;border-radius:${s * .23}px;overflow:hidden;flex:none">${icon(m(c, a, s < 24), bg, s < 24 ? .88 : z)}</div>`;
  return `<section><header><h2>${t}</h2><p>${d}</p></header><div class="g"><div class="p l">${svg(w(INK, RUSH), h)}</div><div class="p k">${svg(w(CHALK, RUSH), h * .72)}</div></div><div class="g2"><div class="p l big">${svg(m(INK, RUSH), 190)}</div><div class="p s">${ic(150, INK, CHALK, RUSH)}${ic(150, RUSH, '#fff', INK)}${ic(150, CHALK, INK, RUSH)}</div><div class="p l t">${[64, 32, 16].map(s => `<div>${ic(s, INK, CHALK, RUSH)}<i>${s}px</i></div>`).join('')}<div>${svg(m(INK, INK), 60)}<i>one colour</i></div></div></div></section>`; };
fs.writeFileSync(p.join(__dirname, 'board.html'), `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:K;src:url(Kanit-BlackItalic.ttf)}*{box-sizing:border-box;margin:0}body{width:1600px;padding:48px;background:#E9E3D6;color:${INK};font:22px 'Segoe UI',sans-serif;display:grid;gap:52px}header{display:flex;gap:28px;align-items:baseline;margin-bottom:18px}h2{font:36px K}.g{display:grid;grid-template-columns:1.15fr 1fr;gap:16px}.g2{display:grid;grid-template-columns:400px 1fr 470px;gap:16px;margin-top:16px}.p{border-radius:24px;display:flex;align-items:center;justify-content:center;gap:28px;height:270px}.l{background:${CHALK}}.k{background:${INK}}.s{background:#D6CEBE}.t{gap:26px}.t div:not(div div){text-align:center}.t>div{display:grid;justify-items:center;gap:12px}i{font:15px 'Segoe UI'}svg{display:block}</style>${SET.map(row).join('')}`);
