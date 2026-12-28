// node logo-export.js: writes the finished logo files into ../logo.
const fs = require('fs'), { mark, wordmark, art, artSmall } = require('./marks');
const INK = '#17151C', CHALK = '#F7F3EA', RUSH = '#FF3B5C', put = (f, s) => fs.writeFileSync('../logo/' + f, s);
const icon = (bg, b, k, rx = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rx}" fill="${bg}"/><g transform="translate(${256 - 256 * k} ${256 - 256 * k}) scale(${5.12 * k})">${b}</g></svg>`;
for (const [n, c, a] of [['', INK, RUSH], ['-on-dark', CHALK, RUSH], ['-on-red', '#FFFFFF', INK], ['-ink', INK, INK], ['-white', '#FFFFFF', '#FFFFFF']]) { put(`mark${n}.svg`, mark(512, c, a)); put(`logo${n}.svg`, wordmark(100, c, a)); }
put('app-icon.svg', icon(RUSH, art('#FFFFFF', INK), .68)); put('app-icon-dark.svg', icon(INK, art(CHALK, RUSH), .68)); put('app-icon-maskable.svg', icon(RUSH, art('#FFFFFF', INK), .56));
put('favicon.svg', icon(INK, artSmall(CHALK, RUSH), .9, 96));
