// node ptest.js: opens the prototype in Chrome, shows every screen and clicks one tap target on each.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const f = path.resolve('../_ptest.html'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-'));
const t = `<script>addEventListener("load",()=>{let out;try{const bad=[],imgs=new Set();let n=0;for(const id of Object.keys(SC)){v.innerHTML=SC[id];v.querySelectorAll("img").forEach(i=>imgs.add(i.getAttribute("src")));const c=v.querySelectorAll("[data-go]");c.forEach(e=>{if(!SC[e.dataset.go])bad.push(id+" dead "+e.dataset.go)});const e=[...c].reverse().find(e=>"#"+e.dataset.go!==location.hash);if(!e){if(!c.length)bad.push(id+" no exits");else n++;continue}e.click();n++;if(location.hash!=="#"+e.dataset.go)bad.push(id+">"+e.dataset.go)}out="clicked "+n+" bad "+JSON.stringify(bad)+" images "+[...imgs].join(" ")}catch(e){out="ERR "+e.message+" images "}document.title="QQ"+out})</script>`;
fs.writeFileSync(f, fs.readFileSync('../prototype.html', 'utf8').replace('</html>', () => t + '</html>'));
try {
  const m = execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--user-data-dir=' + dir, '--virtual-time-budget=8000', '--dump-dom', 'file:///' + f.replace(/\\/g, '/')], { timeout: 60000, maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }).toString().match(/<title>QQ([^<]*)/);
  if (!m) throw Error('no result'); const [a, i] = m[1].split(' images '); console.log(a, '| missing images:', i.split(' ').filter(x => x && !fs.existsSync('../' + x)).join(' ') || 'none');
} finally { fs.unlinkSync(f); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
