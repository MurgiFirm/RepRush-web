/**
 * Copies the look from the design source into the app: icons, rank plates, medals, logo and art.
 *
 * Why it exists: the OpenPencil file is generated from docs/brand-anime/round-3/build, so taking
 * the shapes from there keeps the app identical without redrawing anything by hand.
 * Run from mobile/: node tools/pull-design.js [path to round-3]. Rerun when the design changes.
 */
const fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../docs/brand-anime/round-3'));
const build = path.join(root, 'build'), out = path.join(__dirname, '..');
const k = require(path.join(build, 'kit.js'));
const screens = require(path.join(build, 'screens.js'));
const glyph = require(path.join(build, 'art-data.js')).glyph;

const xml = (s) => s.replace(/ style="[^"]*"/g, '');
const plates = {};
for (const t of Object.keys(k.TIER)) for (const d of [1, 2, 3]) plates[t + d] = xml(k.plate(t, d, 100));
plates.off = xml(k.plate('Bronze', 0, 100, true));
const json = { icons: k.P, flamePath: k.FL, glyph, plates, flame: xml(k.flame(100)), spark: xml(k.spark(100)), mark: xml(k.logo(100, '#F7F3EA', '#FF3B5C')), markLight: xml(k.logo(100, '#17151C', '#FF3B5C')) };
fs.mkdirSync(path.join(out, 'src'), { recursive: true });
fs.writeFileSync(path.join(out, 'src/design.json'), JSON.stringify(json));

const art = path.join(out, 'assets/art');
fs.mkdirSync(art, { recursive: true });
const copy = (from, to) => fs.copyFileSync(path.join(root, from), path.join(art, to));
for (const n of ['av-dev', 'av-leo', 'av-mara', 'av-nia', 'av-omar', 'av-yuki', 'point', 'clipboard', 'face-smirk', 'face-shock', 'face-wink', 'drink', 'lift-3', 'lift-6', 'wave', 'flex', 'sad', 'trophy', 'cheer']) copy(`sprites/${n}.png`, `${n}.png`);
copy('mood/barbell.jpg', 'barbell.jpg');

// Body pictures are named by a hash of their colours, so take each from the screen that draws it.
const want = { home: ['tiredFront', 'tiredBack'], builder: ['quads', 'glutes', 'hams'], bodymap: ['rankFront', 'rankBack'], profile: ['weekFront', 'weekBack'], feed: ['niaBody', 'omarBody'] };
for (const [id, names] of Object.entries(want)) {
  const found = [...screens.find((s) => s.id === id).html.matchAll(/sprites\/body\/([\w-]+)\.png/g)].map((m) => m[1]);
  names.forEach((n, i) => copy(`sprites/body/${found[i]}.png`, `body-${n}.png`));
}
console.log('pulled', Object.keys(plates).length, 'plates and', fs.readdirSync(art).length, 'pictures');
