// All screens in order. Also checks that every tap target exists, so the prototype has no dead ends.
const list = [], add = (flow, row, id, name, html, next) => list.push({ flow, row, id, name, html, next });
require('./screens-a')(add); require('./screens-b')(add); require('./screens-c')(add, list);
const ids = new Set(list.map(s => s.id));
for (const s of list) { for (const m of s.html.matchAll(/data-go="([^"]*)"/g)) if (!ids.has(m[1])) throw Error(`${s.id}: no screen "${m[1]}"`); for (const n of s.next) if (!ids.has(n)) throw Error(`${s.id} next: ${n}`); if (/undefined|NaN/.test(s.html)) throw Error(s.id + ' has a hole: ' + s.html.match(/.{60}(undefined|NaN).{40}/)[0]); }
if (ids.size !== list.length) throw Error('duplicate id: ' + list.map(s => s.id).filter((x, i, a) => a.indexOf(x) !== i));
module.exports = list;
if (require.main === module) { const c = {}; list.forEach(s => c[s.flow] = (c[s.flow] || 0) + 1); console.log(list.length, c); }
