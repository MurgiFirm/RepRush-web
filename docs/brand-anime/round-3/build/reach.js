// node reach.js: lists screens no tap leads to, and screens you can't leave. States the app shows by itself are expected here.
const L = require('./screens'), M = Object.fromEntries(L.map(s => [s.id, [...s.html.matchAll(/data-go="([^"]+)"/g)].map(m => m[1])])), seen = new Set(['welcome']), q = ['welcome'];
while (q.length) for (const n of M[q.pop()]) if (!seen.has(n)) { seen.add(n); q.push(n); }
console.log('not reachable by tapping:', L.filter(s => !seen.has(s.id)).map(s => s.id).join(' ')); console.log('no way out:', L.filter(s => !M[s.id].length).map(s => s.id).join(' ') || 'none');
