/**
 * Checks the parts of the kit's look that a type check cannot see.
 * `node tools/stack.mjs up a && node tools/checks/kit-look.mjs [web url]`
 *
 * Why it exists: all three faults a review found in P1-A1 type-checked and built:
 * the tier colours other pieces import were not where they import them from, the
 * old app's focus ring replaced a button's hard edge, and a long label touched
 * the edges of its button. The first part needs no server; the second drives one
 * headless Chrome against `/kitchen-sink`, cut off from the network.
 */
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const web = process.argv[2] ?? 'http://localhost:4110';
const ts = createRequire(join(root, 'frontend/package.json'))('typescript');

/* Tier colours: the design's, except unranked. */
const source = readFileSync(join(root, 'frontend/src/components/kit/game/tiers.ts'), 'utf8');
const mod = { exports: {} };
new Function('module', 'exports', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(mod, mod.exports);
const { TIER_HEX, toneColor } = mod.exports;
const design = readFileSync(join(root, 'docs/brand-anime/round-3/build/kit.js'), 'utf8').match(/const TIER = \{(.*)\};/)[1];
const want = { unranked: '#8D8698' };
for (const [, name, hex] of design.matchAll(/(\w+): '(#\w+)'/g)) want[name.toLowerCase()] = hex;
assert.deepEqual(TIER_HEX, want, 'TIER_HEX');
for (const tier of Object.keys(want)) assert.equal(toneColor(tier), want[tier], `toneColor ${tier}`);
for (const own of ['rush', 'done', 'fire', 'mute']) assert.equal(toneColor(own), `rgb(var(--k-${own}))`, `toneColor ${own}`);
assert.match(readFileSync(join(root, 'frontend/src/components/kit/game/index.ts'), 'utf8'), /from '\.\/tiers'/, 'game/index exports tiers');
console.log('tiers ok');

/* Buttons, in a real browser. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 500);
const profile = join(tmpdir(), `rr-kit-look-${process.pid}`);
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost', 'about:blank',
], { stdio: 'ignore' });
let ws;
try {
  let page;
  for (let i = 0; i < 50 && !page; i++) {
    await sleep(200);
    try { page = (await (await fetch(`http://localhost:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
  }
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const wait = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); };
  const send = (method, params = {}) => new Promise((ok, no) => {
    wait.set(++id, (m) => (m.error ? no(new Error(m.error.message)) : ok(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const run = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: `${web}/kitchen-sink?only=base` });
  const button = (label) => `[...document.querySelectorAll('#demo-buttons button')].find((b) => b.textContent.trim() === ${JSON.stringify(label)})`;
  // Hydrated, not only drawn: the self-check line is written by an effect.
  for (let i = 0; i < 300 && !(await run(`document.body?.innerText.includes('avatar ok')`)); i++) await sleep(200);
  assert.ok(await run(`!!(${button('Main action')})`), 'the kit page shows the buttons');

  /* Height, and room around the label, at normal and at 200% text. */
  const measure = (label) => run(`(() => { const b = ${button(label)}; const r = document.createRange(); r.selectNodeContents(b);
    const t = r.getBoundingClientRect(), o = b.getBoundingClientRect(); return { h: o.height, top: t.top - o.top, bottom: o.bottom - t.bottom }; })()`);
  for (const [label, height] of [['Main action', 56], ['Chalk action', 56], ['Small', 40], ['Small chalk', 40], ['Small line', 40]])
    assert.equal((await measure(label)).h, height, `${label} is ${height} px`);
  const long = 'Add a warm-up set before the first working set';
  for (const size of ['', '200%']) {
    await run(`document.documentElement.style.fontSize = '${size}'`);
    for (const label of [long, 'Main action', 'Small chalk']) {
      const m = await measure(label);
      assert.ok(m.top >= 5 && m.bottom >= 5, `"${label}" at ${size || '100%'} has room: ${JSON.stringify(m)}`);
    }
    assert.equal(await run(`document.documentElement.scrollWidth`), 390, `no sideways scroll at ${size || '100%'}`);
  }
  await run(`document.documentElement.style.fontSize = ''`);
  console.log('button sizes ok');

  /* Keyboard focus adds an outline and keeps the hard edge; a press shortens it. */
  const tab = async () => {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  };
  const style = (label) => run(`(() => { const s = getComputedStyle(${button(label)}); return { shadow: s.boxShadow, outline: s.outlineStyle + ' ' + s.outlineWidth }; })()`);
  for (const label of ['Main action', 'Chalk action', 'Small', 'Small chalk']) {
    for (let i = 0; i < 40 && !(await run(`document.activeElement === ${button(label)}`)); i++) await tab();
    const s = await style(label);
    assert.match(s.shadow, /0px -5px 0px 0px inset/, `${label} keeps its edge when focused: ${s.shadow}`);
    assert.equal(s.outline, 'solid 3px', `${label} has the focus outline`);
  }
  // A real press, so :active is the browser's own. The focus stays on it.
  await run(`${button('Main action')}.scrollIntoView({ block: 'center' })`);
  const at = await run(`(() => { const r = ${button('Main action')}.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...at });
  await sleep(200);
  assert.match((await style('Main action')).shadow, /0px -2px 0px 0px inset/, 'a pressed button shows a 2 px edge');
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...at });
  console.log('focus and press ok\nKIT LOOK PASSES');
} finally {
  ws?.close();
  chrome.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome still holds it */ }
}
