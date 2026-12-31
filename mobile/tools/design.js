/**
 * Turns the design source (docs/brand-anime/round-3/build, HTML from JS) into data the app draws
 * with native views: src/design/screens.json, src/design/images.ts and assets/design/*.
 *
 * Why: the design is 199 screens and already names the screen behind every button. Converting it keeps
 * the app identical to the design and gives the whole flow at once; screens then become real one by one.
 * Run: node tools/design.js <path to the design build folder>
 */
const fs = require('fs');
const path = require('path');

const B = path.resolve(process.argv[2] || path.join(__dirname, '../../docs/brand-anime/round-3/build'));
const APP = path.join(__dirname, '..');
const OUT = path.join(APP, 'src/design');
const ASSETS = path.join(APP, 'assets/design');

const k = require(path.join(B, 'kit.js'));
// Mark the sunburst so the app can turn it. Patched before the screens load their helpers.
const rays = k.rays;
k.rays = (...a) => rays(...a).replace('<div style="position:relative', '<div data-rays="1" style="position:relative');
const L = require(path.join(B, 'screens.js'));

const TABS = ['builder', 'home', 'ranks', 'feed', 'profile'];
const ids = new Set(L.map((s) => s.id));

// ---------- a parser for the little HTML the design writes
function parse(html) {
  const root = { tag: 'root', a: {}, kids: [] };
  const stack = [root];
  const re = /<svg[\s\S]*?<\/svg>|<\/?[a-zA-Z0-9]+(?:\s+[^\s=>/]+(?:="[^"]*")?)*\s*\/?>|[^<]+/g;
  for (const [tok] of html.matchAll(re)) {
    const top = stack[stack.length - 1];
    if (tok.startsWith('<svg')) top.kids.push({ tag: 'svg', a: attrs(tok.slice(0, tok.indexOf('>') + 1)), xml: tok, kids: [] });
    else if (tok.startsWith('</')) stack.pop();
    else if (tok.startsWith('<')) {
      const tag = /^<([a-zA-Z0-9]+)/.exec(tok)[1];
      const node = { tag, a: attrs(tok), kids: [] };
      top.kids.push(node);
      if (!['img', 'br'].includes(tag) && !tok.endsWith('/>')) stack.push(node);
    } else if (tok.trim()) top.kids.push({ tag: '#', text: tok.replace(/\s+/g, ' '), a: {}, kids: [] });
  }
  return root.kids[0];
}
const attrs = (tok) => Object.fromEntries([...tok.matchAll(/\s([a-z0-9-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

// ---------- the design's CSS, as React Native values
const color = (v) => {
  const m = /var\(--([a-z-]+)\)/.exec(v);
  return m ? '$' + m[1].replace(/-(\w)/g, (_, c) => c.toUpperCase()) : v.trim();
};
const num = (v) => (v.endsWith('%') || v === 'auto' ? v : parseFloat(v));
const sides = (name, v) => {
  const [t, r = t, b = t, l = r] = v.split(/\s+/).map(parseFloat);
  return { [name + 'Top']: t, [name + 'Right']: r, [name + 'Bottom']: b, [name + 'Left']: l };
};
const head = (s, lh = 1.12) => ({ font: 'head', size: s, lh });
const CLASS = {
  row: { flex: 'row' }, col: { flex: 'column' },
  ac: { box: { alignItems: 'center' } }, ae: { box: { alignItems: 'flex-end' } },
  jc: { box: { justifyContent: 'center' } }, sb: { box: { justifyContent: 'space-between' } },
  tc: { text: { align: 'center' } }, wrap: { box: { flexWrap: 'wrap' } },
  g4: { box: { gap: 4 } }, g6: { box: { gap: 6 } }, g8: { box: { gap: 8 } }, g12: { box: { gap: 12 } },
  g16: { box: { gap: 16 } }, g20: { box: { gap: 20 } }, g24: { box: { gap: 24 } },
  p: { box: { paddingLeft: 20, paddingRight: 20 } }, push: { box: { marginTop: 'auto' } },
  d0: { text: head(64, 1.1) }, d1: { text: head(32) }, d2: { text: head(24) }, d3: { text: head(18) }, d4: { text: head(15) },
  s: { text: { size: 14 } }, xs: { text: { size: 12 } }, m: { text: { color: '$mute' } },
  w7: { text: { weight: 700 } }, w9: { text: { weight: 900 } }, rt: { text: { color: '$rushText' } }, nw: { text: { nowrap: true } },
  card: { flex: 'column', box: { backgroundColor: '$surface', borderWidth: 2, borderColor: '$line', borderRadius: 18, padding: 16 } },
  btn: { flex: 'row', box: { height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 10, paddingLeft: 20, paddingRight: 20 }, text: { weight: 900, size: 17 } },
  'b-rush': { box: { backgroundColor: '$rush', borderBottomWidth: 5, borderBottomColor: '$rushEdge' }, text: { color: '$ink' } },
  'b-chalk': { box: { backgroundColor: '$chalk', borderBottomWidth: 5, borderBottomColor: '#B9AF9C' }, text: { color: '$ink' } },
  'b-line': { box: { backgroundColor: '$line' }, text: { color: '$text' } },
  'b-off': { box: { backgroundColor: '$raise' }, text: { color: '$mute' } },
  sm: { box: { height: 40, borderRadius: 12, paddingLeft: 14, paddingRight: 14 }, text: { size: 14 } },
  chip: { flex: 'row', box: { height: 36, borderRadius: 18, borderWidth: 2, borderColor: '$line', paddingLeft: 14, paddingRight: 14, alignItems: 'center', justifyContent: 'center', gap: 6 }, text: { weight: 700, size: 14, nowrap: true } },
  on: { box: { backgroundColor: '$text', borderColor: '$text' }, text: { color: '$bg' } },
  bar: { flex: 'row', box: { height: 12, borderRadius: 6, backgroundColor: '$raise', overflow: 'hidden' } },
  ico: { flex: 'row', box: { width: 44, height: 44, borderRadius: 14, backgroundColor: '$raise', alignItems: 'center', justifyContent: 'center' } },
  bub: { box: { backgroundColor: '$bub', borderRadius: 18, paddingTop: 12, paddingBottom: 12, paddingLeft: 16, paddingRight: 16 }, text: { color: '$bubText', weight: 700, size: 16, lh: 1.35 } },
  sep: { box: { height: 2, backgroundColor: '$line' } },
};

function inline(css = '') {
  const box = {}, text = {};
  let flex;
  for (const decl of css.split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const p = decl.slice(0, i).trim();
    const v = decl.slice(i + 1).trim();
    if (p === 'display') flex = flex || 'row';
    else if (p === 'flex-direction') flex = v.startsWith('col') ? 'column' : 'row';
    else if (p === 'background') box.backgroundColor = color(v);
    else if (p === 'color') text.color = color(v);
    else if (p === 'font-size') text.size = parseFloat(v);
    else if (p === 'font-weight') text.weight = Number(v);
    else if (p === 'letter-spacing') text.spacing = parseFloat(v);
    else if (p === 'text-align') text.align = v;
    else if (p === 'padding') Object.assign(box, sides('padding', v));
    else if (p === 'margin') Object.assign(box, sides('margin', v));
    else if (p === 'gap') { const [r, c = r] = v.split(/\s+/).map(parseFloat); box.rowGap = r; box.columnGap = c; }
    else if (p === 'border' || p === 'border-top') {
      const [w, , ...c] = v.split(' ');
      box[p === 'border' ? 'borderWidth' : 'borderTopWidth'] = parseFloat(w);
      box[p === 'border' ? 'borderColor' : 'borderTopColor'] = color(c.join(' '));
    } else if (p === 'border-color') box.borderColor = color(v);
    else if (p === 'object-fit') box.resizeMode = v;
    else {
      const key = p.replace(/-(\w)/g, (_, c) => c.toUpperCase());
      box[key] = ['position', 'overflow', 'alignItems', 'alignSelf', 'justifyContent'].includes(key) ? v : num(v);
    }
  }
  return { flex, box, text };
}

function styleOf(node) {
  const names = (node.a.class || '').split(/\s+/).filter(Boolean);
  let flex;
  const box = {}, text = {};
  for (const n of names) {
    const c = CLASS[n];
    if (!c) continue;
    flex = c.flex || flex;
    Object.assign(box, c.box);
    Object.assign(text, c.text);
  }
  if (names.includes('row')) flex = 'row';
  const own = inline(node.a.style);
  flex = own.flex || flex;
  Object.assign(box, own.box);
  Object.assign(text, own.text);
  return { names, flex, box, text };
}

// ---------- pictures
const images = new Map();
function image(src) {
  const file = path.resolve(B, src);
  const rel = src.replace(/^\.\.\//, '').replace(/[/]/g, '-');
  if (!images.has(rel)) {
    const buf = fs.readFileSync(file);
    let w, h;
    if (buf[0] === 0x89) { w = buf.readUInt32BE(16); h = buf.readUInt32BE(20); } else {
      for (let i = 2; i < buf.length;) {
        const marker = buf[i + 1], len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xc3) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; }
        i += 2 + len;
      }
    }
    fs.copyFileSync(file, path.join(ASSETS, rel));
    images.set(rel, w / h);
  }
  return rel;
}

// ---------- the tree
const isInline = (n) => n.tag === '#' || n.tag === 'br' || ((n.tag === 'span' || n.tag === 'p') && !n.a['data-go'] && !n.a.class?.match(/\b(row|col)\b/) && n.kids.every(isInline));
const merge = (parent, own) => ({ ...parent, ...own });

/** Runs of text inside one Text: plain strings, or [string, style] where a span differs. */
function runs(node, inherited) {
  const out = [];
  for (const kid of node.kids) {
    if (kid.tag === '#') out.push(kid.text);
    else if (kid.tag === 'br') out.push('\n');
    else out.push({ s: merge(inherited, styleOf(kid).text), t: runs(kid, merge(inherited, styleOf(kid).text)) });
  }
  return out;
}

const clean = (o) => (Object.keys(o).length ? o : undefined);

/** The words inside a node, and whether they are drawn muted. */
const said = (n) => (n.tag === '#' ? n.text : n.kids.map(said).join('')).trim();
const muted = (n) => /(^| )m( |$)/.test(n.a.class || '') || n.kids.some(muted);
const has = (n, cls) => cls.split(' ').every((c) => (n.a.class || '').split(' ').includes(c));

/** The drawn controls the app makes work. Keys name what was typed, so it stays put. */
function control(node, screen) {
  const css = node.a.style || '';
  const key = (label) => (label === 'Your name' ? 'name' : `${screen.id}:${label || screen.inputs++}`);
  if (has(node, 'row ac') && /height:5[26]px;border-radius:16px;background:var\(--surface\)/.test(css)) {
    const span = node.kids.find((k) => k.tag !== 'svg');
    const value = span ? said(span) : '';
    const hint = span && muted(span);
    const search = css.includes('height:52px');
    const input = { value: hint ? '' : value.replace(/•+/, '••••••••'), hint: hint ? value : undefined, secret: value.startsWith('•') ? 1 : undefined };
    return { input, search, key };
  }
  if (has(node, 'card') && node.kids.length === 1 && node.kids[0].tag === 'span' && muted(node.kids[0]) && (/height:1\d\dpx/.test(css) || has(node, 'f1'))) {
    const value = said(node.kids[0]);
    // What a note already says stays as its text; a question becomes the hint.
    const isHint = /\?|^Say something/.test(value);
    return { note: { value: isHint ? '' : value, hint: isHint ? value : undefined, lines: 1, bare: 1, key: key('note') } };
  }
  if (has(node, 'card f1 ac') && node.kids.length === 3 && node.kids[2].kids.filter((k) => has(k, 'ico')).length === 2) {
    const label = said(node.kids[0]);
    return { dial: { label, value: Number(said(node.kids[1].kids[0])), unit: node.kids[1].kids[1] ? said(node.kids[1].kids[1]) : '', key: key(label) } };
  }
  if (has(node, 'col ac g16') && node.kids.length === 3 && node.kids[2].kids.length === 29) {
    const units = node.kids[0].kids.map(said);
    return { ruler: { value: Number(said(node.kids[1].kids[0])), unit: said(node.kids[1].kids[1]), units, key: key(screen.id === 'height' ? 'height' : 'measure') } };
  }
  if (screen.id === 'age' && has(node, 'col ac g8') && node.kids.length === 5) return { wheel: { value: 24, key: 'age' } };
  if (screen.id === 'commit' && node.tag === 'svg' && node.a.width === '320') return { ring: 1 };
  return null;
}

function convert(node, inherited, parentFlex, screen) {
  if (node.tag === '#') return { t: [node.text.trim()], s: inherited };
  const st = styleOf(node);
  const text = merge(inherited, st.text);
  const box = st.box;
  const out = {};

  if (st.names.includes('f1')) { if (parentFlex === 'row') { box.flex = 1; box.minWidth = 0; } else box.flexGrow = 1; }
  if (st.names.includes('ns') || box.flexShrink === 0) box.flexShrink = 0;
  if (box.width === 390) box.width = '100%';
  const go = node.a['data-go'];
  if (go && ids.has(go)) out.go = go;

  const ctl = control(node, screen);
  if (ctl?.ring) return { ring: 1, v: { position: 'absolute', left: 5, top: 50 } };
  if (ctl?.dial) return { dial: ctl.dial, v: box };
  if (ctl?.ruler) return { ruler: ctl.ruler };
  if (ctl?.wheel) return { wheel: ctl.wheel };
  if (ctl?.note) return { v: { ...box, flexDirection: 'row' }, c: [{ input: ctl.note }] };
  if (ctl?.input) {
    const label = screen.label;
    ctl.input.key = ctl.key(label);
    screen.label = undefined;
    if (!ctl.search) return { input: ctl.input, v: box.flex ? { flex: box.flex } : undefined };
    // A search box keeps its drawn frame and icons; only the words become a box to type in.
    return { v: { ...box, flexDirection: 'row' }, c: node.kids.map((kid) => (kid.tag === 'svg' ? convert(kid, text, 'row', screen) : { input: { ...ctl.input, bare: 1 } })) };
  }
  if (node.tag === 'span' && /(^| )s w9( |$)/.test(node.a.class || '')) screen.label = said(node);

  if (node.tag === 'svg') {
    out.svg = node.xml.replace(/ style="[^"]*"/g, '').replace(/ (xmlns|ox|role|aria-label|alt|data-[a-z-]+)="[^"]*"/g, '');
    out.w = Number(node.a.width);
    out.h = Number(node.a.height);
    out.color = text.color;
    const own = inline(node.a.style).box;
    delete own.flexShrink;
    out.v = clean(own);
    return out;
  }
  if (node.tag === 'img') {
    out.img = image(node.a.src);
    delete box.flexShrink;
    if (box.width === 'auto') delete box.width;
    const ratio = images.get(out.img);
    if (box.width === undefined && typeof box.height === 'number') box.width = Math.round(box.height * ratio);
    if (box.height === undefined && typeof box.width === 'number') box.height = Math.round(box.width / ratio);
    out.v = box;
    return out;
  }

  // A block holding only words is one Text.
  if (!st.flex && node.kids.length && node.kids.every(isInline)) {
    out.t = runs(node, text);
    out.s = text;
    if (parentFlex === 'row' && box.flexShrink === undefined && box.width === undefined) box.flexShrink = 1;
    out.v = clean(box);
    return out;
  }

  // Containers. A block is a column that stretches, which is what React Native does by default.
  const dir = st.flex || 'column';
  if (dir === 'row') box.flexDirection = 'row';
  if (parentFlex === 'row' && box.flexShrink === undefined && box.width === undefined && !out.go && (node.a.class || '').includes('col')) box.flexShrink = 1;
  if (node.a['data-rays']) out.rays = 1;
  if (st.names.includes('bar') && node.kids[0]) {
    const fill = styleOf(node.kids[0]).box;
    if (typeof fill.width === 'string') {
      out.bar = { v: parseFloat(fill.width), color: fill.backgroundColor || '$rush' };
      out.v = box;
      return out;
    }
  }
  if (st.names.includes('tabbar')) return { tabs: /Active=(\w+)/.exec(node.a['data-op-variant'] || '')?.[1] };
  // A switch: the 52 by 32 track with its knob.
  if (box.width === 52 && box.height === 32 && box.borderRadius === 16) return { toggle: box.justifyContent === 'flex-end' };
  // The arrow and the cross in the top corner mean "back", wherever they say they lead.
  if (out.go && st.names.includes('ico') && /M15 5l-7 7 7 7|M6 6l12 12/.test(node.kids[0]?.xml || '')) out.back = 1;
  // Columns of a small chart grow up from the floor.
  if (box.borderRadius === 4 && typeof box.height === 'number' && box.flex === 1) out.grow = 1;
  if (st.names.includes('btn')) out.btn = box.borderBottomWidth === 5 ? 'drop' : 'flat';
  if (screen.id === 'commit' && st.names.includes('btn')) out.hold = 1;
  if (st.names.includes('chip')) out.chip = st.names.includes('on') ? 1 : 0;

  out.v = clean(box);
  out.c = node.kids.map((kid) => {
    const child = convert(kid, text, dir, screen);
    if (kid.tag === '#' && dir === 'row') child.v = { flexShrink: 1 };
    return child;
  });
  // What floats on a sunburst is centred in it, however tall the phone makes it.
  if (out.rays) out.c.forEach((n) => { if (n.v?.position === 'absolute' && n.v.height === box.height) n.v.height = '100%'; });
  return out;
}

/**
 * A tap that leads to the screen you are on is a choice, not a journey: the app marks it as chosen
 * instead. Sibling choices form one group.
 */
function choices(node, id, counter) {
  if (!node.c) return;
  const mine = node.c.filter((n) => n.go === id);
  if (mine.length) {
    const group = counter.n++;
    mine.forEach((n, i) => {
      delete n.go;
      n.pick = { g: group, i };
      const tick = n.c?.find((x) => x.v?.width === 28 && x.v?.height === 28);
      if (tick) n.c.splice(n.c.indexOf(tick), 1);
      const chosen = tick || (n.v?.borderColor === '$rush') || n.v?.borderWidth === 5;
      if (chosen) { n.pick.on = 1; counter.tick = counter.tick || tick; }
    });
    if (counter.tick && mine.some((n) => n.c?.some((x) => x.v?.flexGrow || x.v?.flex))) mine.forEach((n) => { n.pick.tick = counter.tick; });
    counter.tick = undefined;
  }
  node.c.forEach((n) => choices(n, id, counter));
}

fs.rmSync(ASSETS, { recursive: true, force: true });
fs.mkdirSync(ASSETS, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const out = {};
for (const s of L) {
  const root = parse(s.html);
  const st = styleOf(root);
  const text = merge({ color: '$text', weight: 500, size: 16, font: 'body' }, st.text);
  let kids = root.kids;
  // The design draws a fake status bar; the phone has a real one.
  if (kids[0]?.a.style?.startsWith('height:44px;padding:0 28px')) kids = kids.slice(1);
  const scr = { name: s.name, flow: s.flow, bg: st.box.backgroundColor || '$bg', head: [], body: [], foot: [] };
  Object.defineProperties(scr, { id: { value: s.id }, inputs: { value: 0, writable: true }, label: { value: undefined, writable: true } });
  const sheet = st.box.backgroundColor === '#0D0C11' && kids.some((n) => /border-top-left-radius:28px/.test(n.a.style || ''));
  if (sheet) scr.sheet = true;
  // Top rows stay put, the footer and tab bar stay at the bottom, and the middle scrolls.
  let a = 0;
  while (a < kids.length - 1) {
    const cls = (kids[a].a.class || '').split(' ');
    const h = inline(kids[a].a.style).box.height;
    if (cls.includes('ns') && cls.includes('p') && !cls.includes('push') && (h === undefined || h <= 64)) a++;
    else break;
  }
  let b = kids.length;
  while (b > a && /(^| )(push|tabbar)( |$)/.test(kids[b - 1].a.class || '')) b--;
  const conv = (list) => list.map((n) => convert(n, text, 'column', scr));
  scr.head = conv(kids.slice(0, a));
  scr.body = conv(kids.slice(a, b));
  scr.foot = conv(kids.slice(b));
  const counter = { n: 0 };
  choices({ c: [...scr.head, ...scr.body, ...scr.foot] }, s.id, counter);
  out[s.id] = scr;
}

fs.writeFileSync(path.join(OUT, 'screens.json'), JSON.stringify(out));
fs.writeFileSync(path.join(OUT, 'images.ts'), `// Made by tools/design.js. Metro needs each picture named outright.\nexport const images: Record<string, number> = {\n${[...images.keys()].sort().map((n) => `  '${n}': require('../../assets/design/${n}'),`).join('\n')}\n};\nexport const tabRoots = ${JSON.stringify(TABS)};\n`);
console.log(`${Object.keys(out).length} screens, ${images.size} pictures, ${Math.round(fs.statSync(path.join(OUT, 'screens.json')).size / 1024)} KB`);
