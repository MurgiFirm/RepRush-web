// node make.js: writes sheet-<flow>.html (contact sheets for checking) and ../prototype.html (clickable).
const fs = require('fs'), k = require('./kit'), L = require('./screens');
const FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@500;700;900&display=swap">';
// Windows refuses to truncate a file another program has mapped, so write beside it and swap.
const swap = (p, s) => { fs.writeFileSync(p + '.new', s); fs.renameSync(p + '.new', p); };
const flows = [...new Set(L.map(s => s.flow))], slug = f => f.toLowerCase().replace(/ /g, '-');
fs.mkdirSync('tmp', { recursive: true });
const up = h => h.replace(/\.\.\/(sprites|mood)\//g, '../../$1/');
let n = 0;
for (const f of flows) { const a = L.filter(s => s.flow === f); for (let i = 0; i < a.length; i += 8, n++) fs.writeFileSync(`tmp/s${n}.html`, `<!doctype html><meta charset=utf-8>${FONT}<style>${k.css} body{background:#777;padding:20px;display:flex;gap:20px;align-items:flex-start}</style>${a.slice(i, i + 8).map(s => `<div><p style="color:#fff;height:24px">${s.id}</p>${up(s.html)}</div>`).join('')}`); }
const css2 = `
body{background:#0D0C11;min-height:100vh;display:flex;justify-content:center;gap:48px;align-items:flex-start;padding:32px}
#phone{width:390px;height:844px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 10px #2F2B38;position:relative;flex-shrink:0;background:var(--bg)}
#view{height:844px;overflow-y:auto;scrollbar-width:none}#view::-webkit-scrollbar{display:none}
#view .tabbar{position:sticky;bottom:0;z-index:5}[data-go]:active{transform:scale(.97)}[data-go]{transition:transform .12s}
#view>.scr{animation:in .22s ease-out}@keyframes in{from{opacity:0;transform:translateY(10px)}}@media(prefers-reduced-motion:reduce){#view>.scr{animation:none}}
#side{width:320px;color:#F7F3EA;max-height:844px;overflow-y:auto}#side button{all:unset;cursor:pointer;display:block;padding:5px 10px;border-radius:8px;font-size:14px;color:#B5AEBC}#side button.cur{background:#FF3B5C;color:#17151C;font-weight:900}#side button:focus-visible{outline:2px solid #F7F3EA}
#side h2{font:400 15px 'Dela Gothic One';margin:16px 0 4px 10px}#mode{all:unset;cursor:pointer;border:2px solid #3D3848;border-radius:12px;padding:8px 14px;font-weight:700;margin:14px 0 0 10px}
@media(max-width:860px){body{padding:0;gap:0}#side{display:none}#phone{border-radius:0;box-shadow:none;width:100vw;max-width:390px;height:100dvh}#view{height:100dvh}}`;
swap('../prototype.html', `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=390"><title>RepRush prototype</title>${FONT}<style>${k.css}${css2}</style>
<div id="phone"><div id="view"></div></div><nav id="side">${k.word(24, '#F7F3EA')}<button id="mode">Switch to light</button>${flows.map(f => `<h2>${f}</h2>${L.filter(s => s.flow === f).map(s => `<button data-id="${s.id}">${s.name}</button>`).join('')}`).join('')}</nav>
<script>const SC=${JSON.stringify(Object.fromEntries(L.map(s => [s.id, s.html.replace(/\.\.\/(sprites|mood)\//g, '$1/')]))).replace(/</g, '\\u003c')};
const v=document.getElementById('view');function show(){const id=location.hash.slice(1)||'welcome';v.innerHTML=SC[id]||SC.welcome;v.scrollTop=0;document.querySelectorAll('#side [data-id]').forEach(b=>{const c=b.dataset.id===id;b.classList.toggle('cur',c);if(c)b.scrollIntoView({block:'nearest'})})}
v.onclick=e=>{const t=e.target.closest('[data-go]');if(t)location.hash=t.dataset.go};document.getElementById('side').onclick=e=>{const b=e.target.closest('[data-id]');if(b)location.hash=b.dataset.id};
document.getElementById('mode').onclick=e=>{e.target.textContent=document.documentElement.classList.toggle('light')?'Switch to dark':'Switch to light'};onhashchange=show;show()</script></html>`);
console.log(n, 'sheets');
const bo = require('./boards').all, light = ['home', 'session', 'ranks', 'feed', 'profile', 'recap'].map(i => L.find(s => s.id === i));
bo.forEach(b => fs.writeFileSync(`tmp/b-${b.id}.html`, `<!doctype html><meta charset=utf-8>${FONT}<style>${k.css}</style>${up(b.html)}`));
fs.writeFileSync('tmp/b-light.html', `<!doctype html><meta charset=utf-8>${FONT}<style>${k.css} body{display:flex;gap:20px;align-items:flex-start;background:#999}</style>${light.map(s => up(s.html).replace('class="scr"', 'class="scr light"')).join('')}`);
// canvas.html: every board and screen as one root each, in the order assemble.js expects.
const order = [...bo.map(b => ({ page: b.name, name: b.name, html: b.html })), ...L.map(s => ({ page: s.flow, name: s.name, html: s.html, id: s.id, row: s.row, next: s.next })), ...light.map(s => ({ page: 'Light theme', name: s.name + ' (light)', html: s.html.replace('class="scr"', 'class="scr light"') }))];
// the importer has no use for prototype links
fs.writeFileSync('tmp/canvas.html', `<!doctype html><html><head><meta charset=utf-8>${FONT}<style>${k.css}</style></head><body>${up(order.map(o => o.html).join('\n')).replace(/ data-go="[^"]*"/g, '')}</body></html>`);
fs.writeFileSync('tmp/order.json', JSON.stringify(order.map(({ html, ...o }) => o)));
console.log(order.length, 'canvas roots');
fs.writeFileSync('body/jobs.json', JSON.stringify(k.bodyJobs, null, 1));
