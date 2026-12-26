/* Tomestead · The Reading Room (prototype)
   A small 3D room with three stations: the bookcase (your real books, if this
   device has them), the desk, and a magic tome for recommendations.
   Built with three.js; see ../README.md for how it's built and kept fast. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildShell, spineTex } from './shell.js';
import { buildDisplay } from './display.js';
import { buildFamilyRoom } from './family.js';
import { buildPortraits } from './portraits.js';
import { buildPaper } from './paper.js';
import { buildForestYard } from './forestyard.js';
import { buildSky } from './sky.js';
import { KEEP3D, madePiece, onPlinth, nookPiece, NOOK_SIZE, setNookLight, garland, pumpkin, sillPiece, frostTex, drift, windowWinter, christmasTree, doorWreath, stocking, yearMedallions, champagne, confetti, fireworks } from './keeps.js';

// When the room runs inside the Tomestead app, the app hands over its books and its screens
// through window.TomesteadRoomHost; on its own (the lab page) it reads the browser's saved library.
const HOST = window.TomesteadRoomHost || null;
const $ = (id) => document.getElementById('rm-' + id);
const params = new URLSearchParams(location.search);
const T0 = performance.now();
const BASE = new URL('./', import.meta.url);          // the room/ folder, wherever the page lives
const asset = (path) => new URL(path, BASE).href;
const TEX = asset('../tex/');
// every build gets its own tag, so browsers fetch fresh files instead of reusing an older copy


// ---------------------------------------------------------------- your library
const PALETTE = [
  ['#6E1F24', '#F3E3C3'], ['#1F3350', '#F0DDB0'], ['#4F6B3A', '#F4E7C8'], ['#C2902F', '#2B1C0E'],
  ['#5B2F4A', '#F1DDBF'], ['#2E5E5E', '#F1E3C2'], ['#9A4A25', '#F7E6C6'], ['#3A3A3F', '#E9CF8F'],
  ['#A57A4E', '#24170C'], ['#D9CBA8', '#3A2614'], ['#2F4A33', '#E8C766'], ['#8B3A3A', '#F5E2C0'],
];
const WOODS = {
  walnut: ['#8d6440', '#7a5232', '#5a3a22', '#3b2415', '#2a190e', '#2c1a0f'],
  oak: ['#c99d66', '#b48654', '#95693d', '#6e4b2a', '#4f3520', '#3a2a1a'],
  cherry: ['#ad5b3e', '#8f4530', '#6f3222', '#4c2116', '#331610', '#2c130d'],
  ebony: ['#57504b', '#3a3532', '#2a2624', '#1b1817', '#121010', '#141110'],
  sage: ['#9cad92', '#7f9277', '#67795f', '#4d5c47', '#38432f', '#2b3328'],
  white: ['#eee6d6', '#d4c8b2', '#b9ab93', '#968872', '#7a6d59', '#4a4236'],
};
// which Poly Haven veneer each wood uses, and its tint (the rest are tinted from their colour above)
const WOOD_SET = { oak: 'oak_veneer_01', walnut: 'walnut_veneer', cherry: 'oak_veneer_01', ebony: 'walnut_veneer', sage: 'oak_veneer_01', white: 'oak_veneer_01' };
const WOOD_TINT = { oak: '#f0c890', walnut: '#ffffff', cherry: '#d27a52', ebony: '#6a5f57', sage: '#b2c9a2', white: '#fbf4e8' };
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function readJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function loadLibrary() {
  let uid = null;
  try { uid = localStorage.getItem('tomestead.uid'); } catch {}
  const suffix = uid ? ':' + uid : '';
  let books = readJSON('tomestead.books.v1' + suffix);
  if (!Array.isArray(books) || !books.length) {
    books = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('tomestead.books.v1')) continue;
        const a = readJSON(k);
        if (Array.isArray(a) && a.length > books.length) books = a;
      }
    } catch {}
  }
  books = (books || []).filter((b) => b && b.id && b.title);
  const prefs = readJSON('tomestead.prefs.v1' + suffix) || readJSON('tomestead.prefs.v1') || {};
  return { books, theme: prefs.theme || {}, trophies: prefs.trophies || {}, sample: false };
}
const SAMPLE = [
  ['The Hobbit', 'J.R.R. Tolkien', 310, 5, 'read'], ['Jane Eyre', 'Charlotte Brontë', 532, 4, 'read'],
  ['Dune', 'Frank Herbert', 688, 5, 'read'], ['Little Women', 'Louisa May Alcott', 449, 4, 'read'],
  ['Persuasion', 'Jane Austen', 249, 5, 'read'], ['The Name of the Wind', 'Patrick Rothfuss', 662, 4, 'reading'],
  ['Middlemarch', 'George Eliot', 880, 0, 'want'], ['Piranesi', 'Susanna Clarke', 272, 0, 'want'],
  ['Rebecca', 'Daphne du Maurier', 410, 4, 'read'], ['East of Eden', 'John Steinbeck', 601, 5, 'read'],
  ['Emma', 'Jane Austen', 474, 3, 'read'], ['The Secret Garden', 'Frances Hodgson Burnett', 331, 4, 'read'],
  ['Circe', 'Madeline Miller', 393, 5, 'read'], ['A Wizard of Earthsea', 'Ursula K. Le Guin', 183, 4, 'read'],
  ['Les Misérables', 'Victor Hugo', 1232, 0, 'want'], ['The Count of Monte Cristo', 'Alexandre Dumas', 1276, 5, 'read'],
  ['Anne of Green Gables', 'L.M. Montgomery', 320, 4, 'read'], ['Frankenstein', 'Mary Shelley', 280, 3, 'read'],
  ['The Night Circus', 'Erin Morgenstern', 387, 4, 'read'], ['Wuthering Heights', 'Emily Brontë', 416, 3, 'read'],
  ['North and South', 'Elizabeth Gaskell', 521, 0, 'want'], ['Watership Down', 'Richard Adams', 476, 4, 'read'],
  ['The Hound of the Baskervilles', 'Arthur Conan Doyle', 256, 4, 'read'], ['Mansfield Park', 'Jane Austen', 507, 3, 'read'],
  ['Great Expectations', 'Charles Dickens', 544, 4, 'read'], ['Treasure Island', 'Robert Louis Stevenson', 292, 4, 'read'],
  ['The Remains of the Day', 'Kazuo Ishiguro', 258, 5, 'read'], ['Howl’s Moving Castle', 'Diana Wynne Jones', 329, 5, 'reading'],
  ['Moby-Dick', 'Herman Melville', 720, 0, 'want'], ['The Wind in the Willows', 'Kenneth Grahame', 224, 4, 'read'],
  ['Pride and Prejudice', 'Jane Austen', 432, 5, 'read'], ['Kindred', 'Octavia E. Butler', 287, 5, 'read'],
  ['The Princess Bride', 'William Goldman', 456, 4, 'read'], ['Stardust', 'Neil Gaiman', 248, 4, 'read'],
];
function sampleLibrary() {
  const books = SAMPLE.map(([title, author, pages, rating, status], i) => ({
    id: 's' + i, title, author, pages, rating, status, addedAt: 1e12 - i * 1e7,
    progress: status === 'reading' ? Math.round(pages * (i % 2 ? 0.62 : 0.31)) : undefined,
    finished: status === 'read' ? `2026-${String(1 + (i % 10)).padStart(2, '0')}-1${i % 9}` : undefined,
  }));
  // (the test page can fill the shelves: ?many=400 adds that many finished books, fiction and not)
  const many = Number(params.get('many')) || 0;
  if (many) {
    const first = ['Ada', 'Ben', 'Clara', 'Dev', 'Elena', 'Finn', 'Grace', 'Hugo', 'Iris', 'Jon', 'Kemi', 'Leo', 'Mara', 'Noah', 'Olive', 'Priya'];
    const last = ['Abbott', 'Baxter', 'Chen', 'Dalton', 'Ellis', 'Ferris', 'Garcia', 'Hale', 'Ibsen', 'Jarvis', 'Kaur', 'Lowe', 'Moreau', 'Nakamura', 'Okafor', 'Price', 'Quinn', 'Reyes', 'Sato', 'Turner', 'Ueda', 'Vance', 'Wilde', 'Young', 'Zhou'];
    const words = ['Winter', 'Garden', 'River', 'Lantern', 'House', 'Orchard', 'Letters', 'Harbour', 'Silence', 'Tide', 'Ember', 'Atlas', 'Hollow', 'Clockwork', 'Meadow'];
    const ddc = ['', '', '', '', '', '', '152.4', '200.9', '330.1', '420', '523.1', '641.5', '780.9', '811.54', '909.07', '940.53', '973.7', '005.1', '158.1'];
    const R = rng(many);
    for (let i = 0; i < many; i++) {
      const d = ddc[Math.floor(R() * ddc.length)];
      books.push({ id: 'm' + i, title: `The ${words[Math.floor(R() * words.length)]} of ${words[Math.floor(R() * words.length)]}`, author: `${first[Math.floor(R() * first.length)]} ${last[Math.floor(R() * last.length)]}`,
        pages: 150 + Math.floor(R() * 450), rating: Math.floor(R() * 6), status: 'read', ddc: d || undefined, addedAt: 1e11 - i * 1e6 });
    }
  }
  return { books, theme: {}, sample: true };
}
function fromHost() {
  const d = HOST.data();
  return { books: (d.books || []).filter((b) => b && b.id && b.title), theme: d.theme || {}, trophies: d.trophies || {}, earned: d.earned || {}, keeps: d.keeps || {}, showcase: Array.isArray(d.showcase) ? d.showcase : null, showcaseChosen: !!d.showcaseChosen, sample: false };
}
let lib = HOST ? fromHost() : (() => { const l = loadLibrary(); return l.books.length && params.get('sample') !== '1' ? l : Object.assign(sampleLibrary(), { theme: l.theme }); })();
// (the test page works out its own keepsakes; ?keeps=all shows every one, ?season=winter|spring|summer|autumn|halloween|holiday a season)
if (!HOST) {
  const KS = window.TomesteadKeepsakes;
  if (params.get('keeps') === 'all' && KS) lib.keeps = Object.fromEntries([...KS.LIST.filter((k) => !k.december).map((k) => k.key), 'ornament-2026'].map((k) => [k, { at: '2026-11-28', line: 'for the test page' }]));
  else if (KS) lib.keeps = Object.fromEntries(Object.entries(KS.earnedBy(lib.books, {})).map(([k, line]) => [k, { at: '2026-11-28', line }]));
  else lib.keeps = {};
  for (const k of ['walls', 'wallColor', 'panels', 'panelColor', 'floor', 'rug', 'chair', 'throw', 'curtains', 'seasons', 'bookmark']) if (params.get(k)) lib.theme[k] = params.get(k);
  if (params.get('ereader')) lib.theme.ereader = { show: 'always', case: params.get('ereader'), stickers: params.get('stickers') || 'stars', charm: params.get('charm') || 'moon' };
}
const wood = WOODS[lib.theme.wood] || WOODS.oak;
const pagesOf = (b) => (b.format === 'audio' && b.hours ? b.hours * 30 : Number(b.pages) || 0);
const colorOf = (b) => PALETTE[(((Number.isInteger(b.color) ? b.color : hash(b.id + b.title) % 12) % 12) + 12) % 12];

function lightNow(m) {
  if (m === 'day' || m === 'night') return m;
  if (m === 'clock') {
    const d = new Date(), h = d.getHours() + d.getMinutes() / 60, mo = d.getMonth();
    const [rise, set] = mo >= 3 && mo <= 8 ? [6.5, 20.25] : mo === 2 || mo === 9 ? [7.25, 19.25] : [7.25, 17.75];
    return h >= rise && h < set ? 'day' : 'night';
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
}
let mode = params.get('t') === 'night' || params.get('t') === 'day' ? params.get('t') : lightNow(lib.theme.light || 'system');

// ---------------------------------------------------------------- renderer
const canvas = $('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  console.error('WebGL renderer failed:', err && err.message);
  if (HOST) HOST.unavailable(); else { $('nogl').hidden = false; $('veil').remove(); }
  throw new Error('WebGL unavailable');
}
const isPhone = matchMedia('(pointer: coarse)').matches;
let dpr = Math.min(window.devicePixelRatio || 1, isPhone ? 2 : 1.75);
renderer.setPixelRatio(dpr);
// The room's grade: the usual filmic curve, then cooler, deeper shadows and creamier highlights,
// a touch less orange and a little more contrast, so the wood, the plaster and the fire stop
// melting into one honey tone. Done inside every material's own shader (no extra pass).
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    color = ACESFilmicToneMapping( color );
    float lum = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    float sh = 1.0 - smoothstep( 0.0, 0.32, lum );
    float hi = smoothstep( 0.35, 0.95, lum );
    color = mix( color, color * vec3( 0.86, 0.96, 1.14 ), sh * 0.42 );
    color = mix( color, color * vec3( 1.03, 1.0, 0.9 ), hi * 0.35 );
    color = mix( vec3( lum ), color, 0.92 );
    color = 0.18 * pow( max( color, vec3( 0.0 ) ) / 0.18, vec3( 1.07 ) );
    return clamp( color, 0.0, 1.0 );
  }`);
renderer.toneMapping = THREE.CustomToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;     // the room doesn't move: shadows are drawn once ("baked")
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.background = new THREE.Color('#140d08');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 30);

// iOS can take the 3D view away under memory pressure (often after the app has been in the background).
// Pause while it's gone; when it comes back, redo the two things three.js can't rebuild by itself (the
// reflections and the once-drawn shadows). If it doesn't come back, the app shows the classic shelf.
let glLost = false, glLostTimer = 0;
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); glLost = true;
  clearTimeout(glLostTimer);
  glLostTimer = setTimeout(() => { if (glLost && HOST && HOST.unavailable) HOST.unavailable(); }, 5000);
});
canvas.addEventListener('webglcontextrestored', () => {
  glLost = false; clearTimeout(glLostTimer);
  try {
    const pm = new THREE.PMREMGenerator(renderer);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    scene.environment = env;
    if (world && world.K) world.K.envMap = env;
    if (world && world.fam) world.fam.scene.environment = env;
  } catch (err) { console.warn('Tomestead: room reflections not rebuilt', err && err.message); }
  renderer.shadowMap.needsUpdate = true;
  kick(1500);
});

// ---------------------------------------------------------------- what's still loading
// The title screen is the loading screen: it stays up until nothing is still on its way (models,
// textures, pictures, portraits), so nothing arrives, gets prepared and stalls the opening glide.
const loads = { n: 0, last: performance.now() };
const loadEnd = () => { loads.n = Math.max(0, loads.n - 1); loads.last = performance.now(); };
const track = (p) => { loads.n++; loads.last = performance.now(); Promise.resolve(p).then(loadEnd, loadEnd); return p; };
{ // every texture and model three.js fetches goes through its default loading manager
  const LM = THREE.DefaultLoadingManager, is = LM.itemStart, ie = LM.itemEnd;
  LM.itemStart = function (u) { loads.n++; loads.last = performance.now(); return is.call(this, u); };
  LM.itemEnd = function (u) { loadEnd(); return ie.call(this, u); };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
// resolves once nothing has been loading for a moment (or at the cap, on a slow connection)
async function loadsQuiet(cap) {
  const t0 = performance.now();
  while (performance.now() - t0 < cap) {
    if (!loads.n && performance.now() - loads.last > 350) return;
    await sleep(80);
  }
}

// ---------------------------------------------------------------- textures
const loadImg = (src) => track(new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
function canvasTex(c, { repeat = true, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
// the app's textures are grey detail maps: tint them with a color (the same way the app does in CSS)
function tinted(img, color, alpha = 0.85) {
  const [c, x] = mkCanvas(img ? img.width : 64, img ? img.height : 64);
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  if (img) { x.globalCompositeOperation = 'overlay'; x.globalAlpha = alpha; x.drawImage(img, 0, 0); }
  return c;
}
// world-space UVs in meters, so a texture keeps the same scale on every piece
function worldUV(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ax >= ay && ax >= az) uv.setXY(i, p.getZ(i) * Math.sign(n.getX(i) || 1) * -1, p.getY(i));
    else if (ay >= az) uv.setXY(i, p.getX(i), p.getZ(i));
    else uv.setXY(i, p.getX(i) * Math.sign(n.getZ(i) || 1), p.getY(i));
  }
  uv.needsUpdate = true;
  return g;
}
function tile(tex, w, h) { const t = tex.clone(); t.repeat.set(1 / w, 1 / h); t.needsUpdate = true; return t; }

// ---------------------------------------------------------------- free assets (Poly Haven, CC0; see CREDITS.md)
const extra = {};
const texLoader = new THREE.TextureLoader();

// ---------------------------------------------------------------- paintings
// Two frames (Poly Haven's Fancy Picture Frame 01): over the fireplace and in the reading corner.
// Each can hold any of these (room/tex/paintings/), a picture of your own (kept on that device), or a
// family painting ('fam:<id>': shared only between family accounts, from HOST.familyPainting).
const PAINTINGS = ['golden_hills', 'mountain_path', 'misty_pines', 'winter_wood', 'lake_dawn', 'evening_water', 'forest_cliffs', 'pastoral'];
const PAINT_DEFAULT = { mantel: 'golden_hills', nook: 'pastoral', door: 'misty_pines', parlour: 'pastoral' };
const canvasMats = {};
const paintChoice = (slot) => {
  const q = params.get(slot === 'mantel' ? 'paint' : slot === 'door' ? 'doorpaint' : 'nookpaint');   // test page: ?paint=winter_wood&nookpaint=lake_dawn
  if (q && PAINTINGS.includes(q)) return q;
  const p = (lib.theme && lib.theme.paintings) || {};
  const fam = typeof p[slot] === 'string' && p[slot].startsWith('fam:') && HOST && HOST.familyPainting && HOST.familyPainting(p[slot].slice(4));
  return p[slot] === 'mine' || fam || PAINTINGS.includes(p[slot]) ? p[slot] : PAINT_DEFAULT[slot]; };
const paintSig = () => JSON.stringify((lib.theme && lib.theme.paintings) || {}) + (HOST && HOST.paintSig ? HOST.paintSig() : '');
async function hangPainting(slot) {
  const mat = canvasMats[slot]; if (!mat) return;
  let id = paintChoice(slot);
  const famUrl = id.startsWith('fam:') && HOST && HOST.familyPainting ? HOST.familyPainting(id.slice(4)) : null;
  const key = id === 'mine' ? `mine:${(lib.theme.paintings || {})[slot + 'At'] || ''}` : id.startsWith('fam:') ? `${id}|${famUrl || ''}` : id;
  if (mat.userData.key === key) return;
  mat.userData.key = key;
  let url = null;
  if (id === 'mine') url = HOST && HOST.paintingPhoto ? await HOST.paintingPhoto(slot).catch(() => null) : null;
  else if (id.startsWith('fam:')) url = famUrl;
  // (only a picture of your own or the family's that isn't there falls back to the usual one. This used to
  // run for every built-in painting too, so whatever you picked, the frame kept its default: TJ, Dec 19)
  if (!url) { if (!PAINTINGS.includes(id)) id = PAINT_DEFAULT[slot]; url = asset(`tex/paintings/${id}.webp`); }
  try {
    // a family painting that can't be fetched (offline, no longer shared) leaves the usual one up
    const tex = await texLoader.loadAsync(url).catch((e) => (/^(https?:)?\/\//.test(url) && !url.startsWith(location.origin) ? texLoader.loadAsync(asset(`tex/paintings/${PAINT_DEFAULT[slot]}.webp`)) : Promise.reject(e)));
    if (mat.userData.key !== key) { tex.dispose(); return; }   // changed again while it loaded
    tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = maxAniso;
    // the frame's canvas uses part of its texture: map the whole picture onto that part
    const [u0, u1, v0, v1] = [0.032, 0.969, 0.125, 0.82];
    tex.repeat.set(1 / (u1 - u0), 1 / (v1 - v0)); tex.offset.set(-u0 / (u1 - u0), -v0 / (v1 - v0));
    const old = mat.map; mat.map = tex; mat.color.set('#ffffff'); mat.needsUpdate = true;
    if (old && old.userData && old.userData.painting) old.dispose();
    tex.userData.painting = true;
    kick();
  } catch (e) { console.warn('painting failed', slot, e && e.message); }
}
const hangPaintings = () => { track(hangPainting('mantel')); track(hangPainting('nook')); track(hangPainting('door')); };
function loadTex(n, srgb) {
  return new Promise((res) => texLoader.load(asset('tex/' + n + '.webp'), (t) => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; res(t);
  }, undefined, () => res(null)));
}
async function loadSet(id) {
  const [map, normal, arm] = await Promise.all([loadTex(id + '_diff', true), loadTex(id + '_nor'), loadTex(id + '_arm')]);
  return map ? { map, normal, arm } : null;
}
// a material from a texture set, tiled in meters (the room's geometry has world-scale UVs)
function pbrMat(set, w, h, { color = '#ffffff', rot = false, normalScale = 1, roughness = 1 } = {}) {
  const t = (tex) => { if (!tex) return null; const c = tex.clone(); c.repeat.set(1 / w, 1 / h); if (rot) { c.rotation = Math.PI / 2; } c.needsUpdate = true; return c; };
  const arm = t(set.arm);
  return std({ map: t(set.map), normalMap: t(set.normal), normalScale: new THREE.Vector2(normalScale, normalScale), roughnessMap: arm, aoMap: arm, aoMapIntensity: 0.7, roughness, color });
}
const MODELS = ['deskchair', 'armchair', 'ottoman', 'sidetable', 'oillamp', 'chandelier', 'plant', 'teacup', 'painting', 'grandfather', 'clock', 'candlestick', 'vase', 'elephant', 'lectern', 'cart'];
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function loadModel(n) {
  return gltfLoader.loadAsync(asset('models/' + n + '.glb')).then((g) => g.scene).catch((e) => { console.warn('model failed', n, e && e.message); return null; });
}
// the shelf trinkets picked in Customize (Poly Haven models in models/trinkets/), at their real size.
// h: height to scale to (m; otherwise as modelled); ry: turns the model to face the room; turn: how far a
// person would angle it (a horse in three-quarter view, a photo toward you); centre: a natural centrepiece;
// small: can sit on the stack of books. Nothing with a lit flame: they live on bookshelves.
const TRINKET3D = {
  pottedplant: { h: 0.30 }, aloe: { h: 0.18, small: true }, bookstack: {}, camera: { small: true, turn: 0.25 },
  compass: { small: true, turn: 0.3 }, binoculars: { small: true, turn: 0.3 }, horse: { turn: 0.45 }, bust: { h: 0.25, centre: true, turn: 0.2 },
  lion: { h: 0.24, centre: true, turn: 0.15 }, photo: { h: 0.20, ry: -Math.PI / 2, turn: 0.35 }, stonecat: { h: 0.20, turn: 0.3 },
  oillantern: { h: 0.26 }, seashell: { small: true, turn: 0.3 }, brassvase: { turn: 0.1 }, chinavase: { h: 0.24, centre: true, turn: 0.1 },
  frog: { small: true, turn: 0.35 },   // glazed purple ceramic, sculpted for Tomestead (tools/frog.py)
};
const OLD_TRINKETS = { plant: 'pottedplant', succulent: 'aloe', stack: 'bookstack', cat: 'stonecat', globe: 'compass', teacup: 'chinavase', candle: 'brassvase', lantern: 'oillantern', frame: 'photo', hourglass: 'binoculars', crystal: 'seashell', clock: 'lion' };
const TRINKET_DEFAULT = ['pottedplant', 'bookstack', 'compass', 'bust', 'chinavase', 'stonecat'];
function trinketPicks() {
  const t = lib.theme && Array.isArray(lib.theme.trinkets) ? lib.theme.trinkets : TRINKET_DEFAULT;
  return [...new Set(t.map((k) => (TRINKET3D[k] ? k : OLD_TRINKETS[k])).filter((k) => k && TRINKET3D[k]))];
}
// small pieces (shelf trinkets, desk things): scaled to spec.h, laid flat if spec.lie, turned by spec.ry,
// standing on y = 0 and centred; resolves to the piece and its size
const pieceCache = new Map();
function loadPiece(path, spec = {}) {
  const key = path + '|' + (spec.h || '') + '|' + (spec.ry || '') + '|' + (spec.lie ? 1 : '');
  if (!pieceCache.has(key)) pieceCache.set(key, gltfLoader.loadAsync(spec.url || asset(`models/${path}.glb`)).then((g) => {
    const m = g.scene;
    if (spec.parts) {   // (cup and saucer sit apart in the source file: stack them)
      m.updateMatrixWorld(true);
      for (const o of [...m.children]) { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); o.position.x -= c.x; o.position.z -= c.z; }
    }
    if (spec.lie) m.rotation.x = -Math.PI / 2;
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.userData.dyn = true;
      // see-through glass (reading glasses, magnifier, lantern, camera lens): three.js draws the whole
      // room a second time for every frame it's in view. A faint clear glass looks the same at this size.
      for (const mat of [].concat(o.material || [])) {
        if (mat && mat.transmission > 0) { mat.transmission = 0; mat.transparent = true; mat.opacity = Math.min(mat.opacity ?? 1, 0.22); mat.depthWrite = false; mat.needsUpdate = true; }
      }
    });
    const turnG = new THREE.Group(); turnG.add(m); turnG.rotation.y = spec.ry || 0;
    const inner = new THREE.Group(); inner.add(turnG);
    let b = new THREE.Box3().setFromObject(inner);
    if (spec.h) inner.scale.setScalar(spec.h / (b.max.y - b.min.y));
    b = new THREE.Box3().setFromObject(inner);
    const c = b.getCenter(new THREE.Vector3());
    inner.position.set(-c.x, -b.min.y, -c.z);
    const obj = new THREE.Group(); obj.add(inner); obj.userData.dyn = true;
    const sz = b.getSize(new THREE.Vector3());
    return { obj, w: sz.x, h: sz.y, d: sz.z };
  }));
  return pieceCache.get(key);
}
const trinketModel = (k) => loadPiece(`trinkets/${k}`, TRINKET3D[k]);
// the keepsakes your reading has earned (keepsakes.js): out on the shelves with the trinkets, newest
// first, unless you've put one away (Customize → Trinkets). Book nooks stand among the books instead.
const KS = () => window.TomesteadKeepsakes || null;
// a keepsake's 3D spec: the built-in ones (KEEP3D), or a month's Patron keepsake (keepsakes.js MONTHLY:
// a model in room/models/, or at a web address, at a given height)
const specOf = (k) => {
  const K = KS(); if (!K) return null;
  const m = K.modelOf(k); if (KEEP3D[m]) return KEEP3D[m];
  const it = K.item(k);
  return it && it.model ? { file: it.model, url: it.url || null, h: it.h || 0.16, turn: it.turn || 0.25, centre: !!it.centre } : null;
};
const keepsOff = () => new Set(Array.isArray(lib.theme.keepsOff) ? lib.theme.keepsOff : []);
function keepPicks() {
  const K = KS(); if (!K) return [];
  const off = keepsOff();
  return Object.entries(lib.keeps || {}).filter(([k]) => K.kindOf(k) === 'keep' && !off.has(k) && specOf(k))
    .sort((a, b) => String((b[1] && b[1].at) || '').localeCompare(String((a[1] && a[1].at) || '')) || a[0].localeCompare(b[0])).map(([k]) => k);
}
function nookPicks() {
  const K = KS(); if (!K) return [];
  const off = keepsOff();
  return K.LIST.filter((x) => x.kind === 'nook' && lib.keeps && lib.keeps[x.key] && !off.has(x.key)).map((x) => x.key);
}
const keepSpec = (k) => specOf(k);
async function keepModel(k) {
  const m = KS().modelOf(k), spec = specOf(k);
  if (spec.made) return madePiece(m, m === 'ornament' ? k.slice(9) : undefined);
  const p = await loadPiece(spec.file, spec);
  return spec.plinth ? (p.plinthed || (p.plinthed = onPlinth(p))) : p;
}
// the things on the desk, picked in Customize → Reading table (the same Poly Haven pieces as the
// Classic reading table). slots: where a person would keep it, in order of preference (see buildDesk)
const DESK3D = {
  lamp: { file: 'desk/desklamp', slots: ['backR', 'backL'], light: true },
  candle: { file: 'candlestick', slots: ['backL', 'backR'] },
  tea: { file: 'teacup', parts: true, h: 0.06, slots: ['frontR', 'frontL', 'backM'] },
  teapot: { file: 'desk/teapot', slots: ['backL', 'backM', 'backR'] },
  glasses: { file: 'desk/glasses', slots: ['frontL', 'frontR', 'backM'] },
  magnifier: { file: 'desk/magnifier', lie: true, slots: ['frontL', 'frontR', 'backM'] },
  plant: { file: 'trinkets/aloe', h: 0.16, slots: ['backL', 'backM', 'backR'] },
  books: { file: 'trinkets/bookstack', slots: ['backM', 'backL', 'backR'] },
  watch: { file: 'desk/watch', lie: true, slots: ['frontL', 'frontR', 'backM'] },
  journal: { file: 'desk/journal', slots: ['frontL', 'frontR'] },
  apple: { file: 'desk/apple', slots: ['frontR', 'backM', 'frontL'] },
  frog: { file: 'trinkets/frog', slots: ['backL', 'frontL', 'backM'] },
};
const OLD_DESK = { mug: 'teapot', inkwell: 'magnifier' };
function deskPicks() {
  const t = lib.theme && Array.isArray(lib.theme.tableItems) ? lib.theme.tableItems : ['lamp', 'tea', 'glasses'];
  return [...new Set(t.map((k) => (DESK3D[k] ? k : OLD_DESK[k])).filter((k) => k && DESK3D[k]))].slice(0, 5);
}
function placeModel(obj, x, y, z, ry = 0, s2 = 1, { cast = true } = {}) {
  if (!obj) return null;
  obj.position.set(x, y, z); obj.rotation.y = ry; obj.scale.setScalar(s2);
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = true; o.userData.model = true; } });
  scene.add(obj);
  return obj;
}
function placeFurniture(MOD, M) {
  const lights = [];
  // the reading corner: armchair, ottoman with a tea tray, a tall side table with an oil lamp, a painting above
  placeModel(MOD.armchair, 1.75, 0, -2.0, -0.5, 1);
  placeModel(MOD.ottoman, 1.2, 0, -1.2, -0.4, 0.8);
  // the side table stands right beside the chair's arm, level with whoever is sitting there. (It used to be
  // in the corner behind the chair's shoulder, out of reach: TJ, Dec 19)
  const TB = { x: 2.36, z: -1.6, h: 0.655 };
  let steam = null;
  if (MOD.teacup) {
    // the cup and its saucer sit apart in the source file: stack them
    MOD.teacup.updateMatrixWorld(true);
    for (const o of [...MOD.teacup.children]) { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); o.position.x -= c.x; o.position.z -= c.z; }
    placeModel(MOD.teacup, TB.x - 0.115, TB.h + 0.001, TB.z + 0.05, 2.2, 1);   // (on the chair's side of the lamp, where a hand falls)
    steam = buildSteam(); steam.position.set(TB.x - 0.115, TB.h + 0.069, TB.z + 0.05); scene.add(steam);
  }
  // (widened a little, so the lamp and a cup and saucer both sit well on its top, and cut down to just
  // above the height of the chair's arm)
  if (placeModel(MOD.sidetable, TB.x, 0, TB.z, 0, 1)) MOD.sidetable.scale.set(1.45, TB.h / 0.761, 1.45);
  if (placeModel(MOD.painting, 1.85, 1.78, -2.69, 0, 1.6, { cast: false })) {
    // its canvas gets its own material, so a different painting can hang here
    MOD.painting.traverse((o) => { if (o.isMesh && /canvas/.test(o.material.name)) { o.material = o.material.clone(); canvasMats.nook = o.material; o.material.userData.key = 'pastoral'; } });
  }
  let oilGlow = null, flameMats = [], shadeMat = null;
  if (MOD.oillamp) {
    placeModel(MOD.oillamp, TB.x + 0.1, TB.h, TB.z - 0.05, 0.4, 0.9);
    MOD.oillamp.traverse((o) => { if (!o.isMesh) return; if (/flame/.test(o.material.name)) flameMats.push(o.material); if (/glass/.test(o.material.name)) o.visible = false; });
    oilGlow = new THREE.PointLight('#ffae55', 0, 3.4, 2); oilGlow.position.set(TB.x + 0.08, TB.h + 0.44, TB.z - 0.02); scene.add(oilGlow);
    // a pleated linen shade over the chimney
    shadeMat = std({ map: canvasTex(shadeTex(), { repeat: false }), roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffb86b', emissiveIntensity: 0 });
    const shade = mesh(new THREE.CylinderGeometry(0.075, 0.165, 0.17, 40, 1, true), shadeMat, scene, { cast: true, recv: false });
    shade.position.set(TB.x + 0.1, TB.h + 0.72 * 0.62, TB.z - 0.05);
    for (const [y, r] of [[0.085, 0.075], [-0.085, 0.165]]) { const rim = mesh(new THREE.TorusGeometry(r, 0.004, 6, 40).rotateX(Math.PI / 2), M.brass, scene, { cast: false }); rim.position.copy(shade.position).add(new THREE.Vector3(0, y, 0)); }
  }
  // the grandfather clock and the big plant in the back-left corner
  if (placeModel(MOD.grandfather, -1.6, 0, -2.5, 0, 0.95)) {
    MOD.grandfather.traverse((o) => { if (o.isMesh && /glass/.test(o.material.name)) { o.material.transparent = true; o.material.opacity = 0.18; o.material.depthWrite = false; o.castShadow = false; } });
  }
  placeModel(MOD.plant, -2.5, 0, -2.25, 0.6, 1.3);
  // a brass chandelier over the rug
  let chand = null, chandGlow = null, bulbs = [];
  if (MOD.chandelier) {
    placeModel(MOD.chandelier, 0, 2.97 - 0.908 * 0.85, 0.05, 0, 0.85, { cast: false });
    MOD.chandelier.traverse((o) => { if (o.isMesh && /bulb/.test(o.material.name)) bulbs.push(o.material); });
    chand = new THREE.PointLight('#ffc27a', 0, 7, 2); chand.position.set(0, 2.35, 0.05); scene.add(chand);
    // after dark its light casts soft shadows (the shadow maps are drawn once, like the sun's)
    chand.shadow.mapSize.set(isPhone ? 512 : 1024, isPhone ? 512 : 1024); chand.shadow.bias = -0.002; chand.shadow.normalBias = 0.03; chand.shadow.radius = 6; chand.shadow.camera.near = 0.2;
    const gm = new THREE.SpriteMaterial({ map: canvasTex(glowTex(), { repeat: false }), color: '#ffcf8a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    chandGlow = new THREE.Sprite(gm); chandGlow.scale.set(1.1, 1.1, 1); chandGlow.position.set(0, 2.42, 0.05); scene.add(chandGlow);
  }
  const hearth = buildFireplace(MOD);
  return {
    hearth, steam, nookPainting: MOD.painting || null, ottoman: MOD.ottoman || null, teacup: MOD.teacup || null,
    tick(t) { if (steam) steam.material.uniforms.uTime.value = t; hearth.tick(t); },
    setLight(L) {
      hearth.setLight(L);
      if (oilGlow) oilGlow.intensity = L.oil;
      if (shadeMat) shadeMat.emissiveIntensity = L.oil ? 0.55 : 0;
      if (steam) steam.material.uniforms.uA.value = mode === 'night' ? 0.7 : 0.65;
      flameMats.forEach((m) => { m.emissive && m.emissive.set('#ffb35c'); m.emissiveIntensity = L.oil ? 3 : 0.4; });
      if (chand) { chand.intensity = L.chand; chand.castShadow = L.chand > 0; }
      if (hearth.light) hearth.light.castShadow = mode === 'night';
      if (chandGlow) chandGlow.visible = L.chand > 0;
      bulbs.forEach((m) => { m.emissive && m.emissive.set('#ffd9a0'); m.emissiveIntensity = L.chand ? 2.5 : 0.1; });
    },
  };
}

// ---------------------------------------------------------------- helpers
const statics = [];
function mesh(geo, mat, parent = scene, { cast = true, recv = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  parent.add(m);
  return m;
}
// a box placed at (x, y, z) with world-scale texture coordinates
function box(w, h, d, mat, x, y, z, parent = scene, opts) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); worldUV(g);
  return mesh(g, mat, parent, opts);
}
function lathe(pts, seg = 28) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); }
const std = (o) => new THREE.MeshStandardMaterial(o);

// ---------------------------------------------------------------- build
async function build() {
  const fontReady = Promise.race([
    document.fonts ? document.fonts.load('40px "IM Fell English"').catch(() => {}) : Promise.resolve(),
    new Promise((r) => setTimeout(r, 1800)),
  ]);
  const woodSet = WOOD_SET[lib.theme.wood || 'oak'] || WOOD_SET.oak;
  const SETS = ['herringbone_parquet', 'plastered_wall', 'wooden_panels', 'dark_wooden_planks', woodSet, 'bark_willow_02', 'marble_01', 'castle_brick_07', 'slate_floor_03'];
  const [imgs, sets, MOD] = await Promise.all([
    Promise.all(['floor', 'wood-v', 'wood-h', 'plaster', 'cloth', 'leather'].map((n) => loadImg(TEX + n + '.webp'))),
    Promise.all(SETS.map(loadSet)).then((a) => Object.fromEntries(SETS.map((k, i) => [k, a[i]]))),
    Promise.all(MODELS.map(loadModel)).then((a) => Object.fromEntries(MODELS.map((k, i) => [k, a[i]]))),
    Promise.all([loadTex('wool_boucle_nor'), loadTex('brown_leather_nor'), loadTex('rug_claret', true)]).then(([w, l, r]) => { extra.wool = w; extra.leather = l; extra.rug = r; }),
  ]);
  const [floorImg, woodV, woodH, plaster, cloth, leather] = imgs;
  $('veil-sub').textContent = 'Shelving the books…';

  // ----- materials
  const woodVT = canvasTex(tinted(woodV, wood[1], 0.55));
  const woodHT = canvasTex(tinted(woodH, wood[1], 0.55));
  const woodDarkV = canvasTex(tinted(woodV, wood[3], 0.6));
  const woodDarkH = canvasTex(tinted(woodH, wood[3], 0.6));
  const M = {
    caseSide: std({ map: tile(woodVT, 0.5, 2.0), roughness: 0.55 }),
    caseShelf: std({ map: tile(woodHT, 1.6, 0.3), roughness: 0.55 }),
    caseDark: std({ map: tile(woodDarkV, 0.5, 2.0), roughness: 0.6 }),
    recess: std({ color: wood[5], roughness: 0.9 }),
    trim: std({ map: tile(woodDarkH, 1.6, 0.3), roughness: 0.5 }),
    beam: std({ map: tile(woodDarkH, 2.4, 0.45), roughness: 0.75 }),
    brass: std({ color: '#c9a15b', metalness: 1, roughness: 0.32 }),
    gold: std({ color: '#e0b860', metalness: 1, roughness: 0.22 }),
    ceramic: std({ color: '#f1ead9', roughness: 0.25 }),
    paper: std({ color: '#efe3c8', roughness: 0.9 }),
    candle: std({ color: '#efe6cf', roughness: 0.6, emissive: '#ffb35c', emissiveIntensity: 0 }),
    velvet: std({ color: '#2f4a33', roughness: 0.92, side: THREE.DoubleSide }),
    terracotta: std({ color: '#a4593a', roughness: 0.85 }),
    leaf: std({ color: '#3f6b35', roughness: 0.7, side: THREE.DoubleSide }),
    stone: std({ map: tile(canvasTex(tinted(plaster, '#7b8092', 0.9)), 0.6, 0.6), roughness: 0.75 }),
    tomeLeather: std({ map: canvasTex(tinted(leather, '#3b2350', 0.9)), roughness: 0.6 }),
    dark: std({ color: '#1b120b', roughness: 0.8 }),
  };
  // the bookcase's wood (Customize → Bookcase): a Poly Haven veneer, tinted for the painted and pale woods
  const caseMats = (key, W) => {
    const pal = WOODS[key] || WOODS.oak;
    if (!W) {
      const vt = canvasTex(tinted(woodV, pal[1], 0.55)), ht = canvasTex(tinted(woodH, pal[1], 0.55));
      const dv = canvasTex(tinted(woodV, pal[3], 0.6)), dh = canvasTex(tinted(woodH, pal[3], 0.6));
      return { caseSide: std({ map: tile(vt, 0.5, 2.0), roughness: 0.55 }), caseShelf: std({ map: tile(ht, 1.6, 0.3), roughness: 0.55 }),
        caseDark: std({ map: tile(dv, 0.5, 2.0), roughness: 0.6 }), trim: std({ map: tile(dh, 1.6, 0.3), roughness: 0.5 }), recessWood: std({ color: pal[5], roughness: 0.9 }) };
    }
    const tint = WOOD_TINT[key] || pal[0];
    return { caseSide: pbrMat(W, 0.7, 1.4, { color: tint, roughness: 1 }), caseShelf: pbrMat(W, 0.7, 1.4, { color: tint, rot: true }),
      caseDark: pbrMat(W, 0.7, 1.4, { color: new THREE.Color(tint).multiplyScalar(0.55) }),
      trim: pbrMat(W, 0.7, 1.4, { color: new THREE.Color(tint).multiplyScalar(0.5), rot: true }),
      recessWood: pbrMat(W, 0.5, 1.4, { color: new THREE.Color(tint).multiplyScalar(0.2) }) };
  };
  Object.assign(M, caseMats(lib.theme.wood || 'oak', sets[woodSet]));
  // a new wood repaints the same materials (the fused bookcase keeps using them)
  async function setWood(key) {
    const set = WOOD_SET[key] || WOOD_SET.oak;
    const W2 = sets[set] || (sets[set] = await loadSet(set));
    const next = caseMats(key, W2);
    for (const k of Object.keys(next)) { if (M[k]) { M[k].copy(next[k]); M[k].needsUpdate = true; } next[k].dispose(); }
    renderer.shadowMap.needsUpdate = true; kick();
  }
  if (sets.dark_wooden_planks) M.beam = pbrMat(sets.dark_wooden_planks, 2.2, 2.2, { color: '#b9a48c' });
  if (extra.leather) { M.tomeLeather.normalMap = tile(extra.leather, 0.15, 0.15); M.tomeLeather.needsUpdate = true; }
  M.bark = sets.bark_willow_02 ? pbrMat(sets.bark_willow_02, 0.3, 0.6, { color: '#b49a80' }) : std({ color: '#5a4430', roughness: 0.9 });
  M.logs = sets.bark_willow_02 ? pbrMat(sets.bark_willow_02, 0.3, 0.6, { color: '#6d5a48' }) : std({ color: '#3a2a1c', roughness: 0.9 });
  M.stoneSurround = sets.marble_01 ? pbrMat(sets.marble_01, 1.0, 1.0, { color: '#f4e6d0' }) : std({ color: '#cbbd9f', roughness: 0.7 });
  M.firebrick = sets.castle_brick_07 ? pbrMat(sets.castle_brick_07, 0.7, 0.7, { color: '#6a4a3e' }) : std({ color: '#3a2420', roughness: 0.9 });
  M.slate = sets.slate_floor_03 ? pbrMat(sets.slate_floor_03, 0.9, 0.9, { color: '#bdb2a6' }) : std({ color: '#3c3a38', roughness: 0.6 });
  M.iron = std({ color: '#1c1a19', roughness: 0.55, metalness: 0.8 });
  const floorT = canvasTex(floorImg || tinted(null, '#8e5f35'));
  const floorMat = sets.herringbone_parquet ? pbrMat(sets.herringbone_parquet, 1.5, 1.5, { color: '#f2dcc2' }) : std({ map: tile(floorT, 2.2, 0.52), roughness: 0.62 });
  const plasterT = canvasTex(tinted(plaster, '#c7ab82', 0.9));
  const starT = canvasTex(starChart());
  const PW = sets.plastered_wall;
  const wallMat = PW ? pbrMat(PW, 2.2, 2.2, { color: '#ecc995', normalScale: 0.6 }) : std({ map: tile(plasterT, 1.6, 1.6), roughness: 0.92 });
  // the floor (Customize → Room → Floor): any of FLOORS, changed in place
  let floorKey = 'herringbone';
  async function setFloor(key) {
    const F = FLOORS[key] ? key : 'herringbone', f = FLOORS[F];
    if (F === floorKey) return;
    floorKey = F;
    const set = sets[f.set] || (sets[f.set] = await track(loadSet(f.set)));
    if (floorKey !== F || !set) return;                       // (changed again while it loaded, or offline)
    const next = pbrMat(set, f.size, f.size, { color: f.color, rot: !!f.rot, roughness: f.rough || 1 });
    for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap']) if (floorMat[k]) floorMat[k].dispose();
    floorMat.copy(next); floorMat.needsUpdate = true; next.dispose(); kick();
  }
  const wallDay = wallMat.map, wallNight = tile(starT, 1.8, 1.8);
  const panelMat = sets.wooden_panels ? pbrMat(sets.wooden_panels, 1.2, 1.2, { color: '#d9b48f' }) : std({ map: canvasTex(panelTex(woodH)), roughness: 0.6 });
  if (!sets.wooden_panels) panelMat.map.repeat.set(1 / 1.2, 1 / 0.9);
  // the paneling and its chair rail (Customize → Room → Walls → Wood paneling): stained or painted in place
  const railMat = M.trim.clone(), panel0 = { map: panelMat.map, color: panelMat.color.clone(), rough: panelMat.roughness };
  function applyPanels(night) {
    const P = panelLook(), was = panelMat.map;
    railMat.copy(M.trim);
    if (!P) { panelMat.map = panel0.map; panelMat.color.copy(panel0.color); panelMat.roughness = panel0.rough; }
    else {
      const c = new THREE.Color(P.c);
      if (P.paint) { const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; c.lerp(new THREE.Color(l, l, l), 0.1).multiplyScalar(night ? 0.6 : 1.3 - 0.35 * l); }
      panelMat.map = plainPanel(panel0.map, !!P.paint); panelMat.color.copy(c); panelMat.roughness = P.paint ? 0.8 : panel0.rough;
      railMat.map = P.paint ? null : railMat.map; railMat.color.copy(c).multiplyScalar(P.paint ? 1 : 1.5); if (P.paint) railMat.roughness = 0.6;
      if (P.paint) railMat.normalMap = railMat.roughnessMap = railMat.aoMap = null;
    }
    if (was !== panelMat.map) panelMat.needsUpdate = true;
    railMat.needsUpdate = true;
  }

  // ----- the room's shell: floor, walls, ceiling. It grows as you read (shell.js): a study, then a
  // two-storey library, then a great hall. Built further down, once the materials are ready.
  const cut = (m) => { m.userData.cut = true; CUT.push(m); return m; };
  const WIN = { z0: -1.3, z1: 0.1, y0: 0.85, y1: 2.45 };

  // ----- window
  const winMid = (WIN.z0 + WIN.z1) / 2, winW = WIN.z1 - WIN.z0, winH = WIN.y1 - WIN.y0;
  box(0.08, 0.1, winW + 0.24, M.trim, -2.97, WIN.y1 + 0.05, winMid);
  box(0.09, 0.04, winW + 0.3, M.trim, -2.965, WIN.y0 - 0.02, winMid);
  box(0.08, winH, 0.1, M.trim, -2.97, (WIN.y0 + WIN.y1) / 2, WIN.z0 - 0.05);
  box(0.08, winH, 0.1, M.trim, -2.97, (WIN.y0 + WIN.y1) / 2, WIN.z1 + 0.05);
  box(0.04, winH, 0.035, M.trim, -3.04, (WIN.y0 + WIN.y1) / 2, winMid);
  for (const y of [WIN.y0 + winH / 3, WIN.y0 + (2 * winH) / 3]) box(0.04, 0.035, winW, M.trim, -3.04, y, winMid);
  const skyMat = new THREE.MeshBasicMaterial({ map: canvasTex(skyTex('day'), { repeat: false }) });
  // (no picture behind the window any more: it looks out on the real wood around the house)
  // curtains on a brass rod
  const rod = mesh(new THREE.CylinderGeometry(0.018, 0.018, winW + 1.5, 12).rotateX(Math.PI / 2), M.brass);
  rod.position.set(-2.9, WIN.y1 + 0.2, winMid);
  for (const [z, w] of [[WIN.z0 - 0.33, 0.48], [WIN.z1 + 0.33, 0.48]]) {
    const g = new THREE.PlaneGeometry(w, 2.15, 28, 1).rotateY(Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, 0.035 * Math.sin(p.getZ(i) * 38) + 0.015 * Math.sin(p.getZ(i) * 97));
    g.computeVertexNormals();
    const c = mesh(g, M.velvet); c.position.set(-2.88, WIN.y1 + 0.18 - 1.075, z);
  }

  // ----- the arched bookcase
  const books = buildBookcase(M, { cloth, leather });
  // ----- the desk under the window
  const desk = buildDesk(M, woodH, MOD);
  const cart = buildCart(M, MOD, books);
  buildFireplace.M = M;
  const furniture = placeFurniture(MOD, M);
  // ----- the magic tome
  const tome = buildTome(M, MOD);
  // ----- a rug, a plant, a star map
  // a claret damask rug (Poly Haven's Floral Jacquard, recolored, with a woven border and fringe);
  // the plain painted one if it can't load
  const rugMap = extra.rug ? Object.assign(extra.rug, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }) : canvasTex(rugTex(), { repeat: false });
  const rug = mesh(new THREE.PlaneGeometry(extra.rug ? 2.8 * 1580 / 1520 : 2.8, 1.9).rotateX(-Math.PI / 2), std({ map: rugMap, roughness: 0.96, alphaTest: extra.rug ? 0.5 : 0, normalMap: extra.wool ? tile(extra.wool, 0.18, 0.18) : null, normalScale: new THREE.Vector2(0.6, 0.6) }), scene, { cast: false });
  rug.position.set(0, 0.004, -0.35);
  rug.userData.dyn = true;              // it changes with what your reading has earned (bare boards, wool, damask)
  const rugMaps = { damask: rug.material.map, wool: canvasTex(rugTex(), { repeat: false }) };
  // the star chart over the tome: the reader's sky (sky.js), a star for every finished book
  const sky = buildSky({ mkCanvas, rng }, { w: 1.0, h: 1.25 });
  sky.group.position.set(2.984, 1.75, 0.1); sky.group.rotation.y = -Math.PI / 2;
  sky.group.traverse((o) => { o.userData.station = 'sky'; });
  scene.add(sky.group); cut(sky.group);
  cut(box(0.04, 0.05, 1.12, M.gold, 2.98, 2.4, 0.1)); cut(box(0.04, 0.05, 1.12, M.gold, 2.98, 1.1, 0.1));
  cut(box(0.04, 1.35, 0.05, M.gold, 2.98, 1.75, -0.45)); cut(box(0.04, 1.35, 0.05, M.gold, 2.98, 1.75, 0.65));

  // ----- the shell, at the size your reading has earned
  const K = {
    THREE, scene, M, MOD, WIN, rng, hash, mergeGeometries, worldUV, canvasTex, mkCanvas, std, lathe, plateTex, colorOf, roundRugTex,
    box, mesh, mergeGroup, kick, coverMaterial, envMap: scene.environment, glowTex: canvasTex(glowTex(), { repeat: false }),
    mats: { floor: floorMat, wall: wallMat, panel: panelMat, rail: railMat, sky: skyMat },
    paintingImage: familyPaintingImage,
    rugMap: rugMaps.damask,
    smallFire: (parent, pos, rotY) => smallFire(parent, pos, rotY),
    get season() { const sn = seasonNow(); return { xmas: sn.holiday === 'holiday', garland, tree: christmasTree }; },
    loadImg: (src, cors) => track(new Promise((res) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; const t = setTimeout(() => res(null), 10000); i.onload = () => { clearTimeout(t); res(i.naturalWidth > 2 ? i : null); }; i.onerror = () => { clearTimeout(t); res(null); }; i.src = src; })),
  };
  let shell = buildShell(K, tierNow());
  BAYS = shell.slots || [];
  books.refill();
  if (!HOST) window.__bays = () => BAYS.map((b) => [+(b.a1 - b.a0).toFixed(4), b.ys.length]);  // (the test page checks these against shelving.js)
  shell.cut.forEach((m) => CUT.push(m)); shell.plinth.forEach((m) => PLINTH.push(m));
  applyTierStations(shell);
  cart.place(); cart.refill();

  // ----- light
  const hemi = new THREE.HemisphereLight('#ffe6c4', '#4a3020', 1);
  scene.add(hemi);
  const sunDir = new THREE.Vector3(1, -0.62, -0.3).normalize();
  const sunTarget = new THREE.Vector3(-1.0, 0.3, -1.1);
  const sun = new THREE.DirectionalLight('#ffb26b', 4);
  sun.position.copy(sunTarget).addScaledVector(sunDir, -8);
  sun.target.position.copy(sunTarget);
  sun.castShadow = true;
  const sm = isPhone ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 2, far: 16 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  // The sun's shadow box is fitted to the whole room, walls and ceiling included. It used to be a fixed
  // 8 m square around the window, so once the cottage grew (zF 2.7 → 3.6) its front part, and more of the
  // bigger rooms, fell outside it — and anything outside the box counts as sunlit. That's the hard
  // straight edge TJ saw splitting the author wall and the floor in half (Dec 16).
  sunFit = (d) => {
    const c = new THREE.Vector3(0, (d.top || d.H) / 2, (d.zB + d.zF) / 2);
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, -14);
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    const view = new THREE.Matrix4().lookAt(sun.position, c, new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert();
    const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = lo.clone().negate(), p = new THREE.Vector3();
    const m = 0.35;                                          // a little past the outer faces of the walls
    for (const x of [-d.x - m, d.x + m]) for (const y of [-0.1, (d.top || d.H) + m]) for (const z of [d.zB - m, d.zF + m]) {
      p.set(x, y, z).applyMatrix4(view); lo.min(p); hi.max(p);
    }
    Object.assign(sun.shadow.camera, { left: lo.x, right: hi.x, bottom: lo.y, top: hi.y, near: Math.max(0.5, -hi.z), far: -lo.z + 1 });
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  };
  sunFit(shell.dims);
  const bounce = new THREE.PointLight('#ffb87a', 1, 5, 2);   // sunlight bouncing off the floor
  bounce.position.set(-0.9, 0.35, -1.0);
  scene.add(bounce);
  const shelfGlow = new THREE.PointLight('#ffa64d', 0, 3.2, 2);   // candlelight on the bookcase after dark
  shelfGlow.position.set(0.55, 1.6, -1.7);
  scene.add(shelfGlow);
  const fill = new THREE.PointLight('#ffd9a8', 1, 7, 2);     // soft fill so the far corners aren't black
  fill.position.set(0.6, 2.4, 1.2);
  scene.add(fill);

  const beam = buildBeam(WIN, sunDir);
  const motes = buildMotes(WIN, sunDir);

  const LOOK = {
    day: { hemi: ['#ffe8c8', '#4a3020', 0.55], sun: ['#ffb46b', 8.5], bounce: 3.0, fill: 1.3, fillC: '#ffd9a8', lamp: 0.6, candle: 0, tome: 0.5, shelf: 0, oil: 0, chand: 0,
      env: 0.3, exposure: 1.0, beam: [1, 0.78, 0.5], beamA: 0.85, mote: [1, 0.9, 0.7], moteA: 1, wall: wallDay, wallC: '#ecc995', sky: 'day', bg: '#1a120c' },
    // lamplight: a darker room around warm pools of light, deep library-green walls
    night: { hemi: ['#5c5070', '#120a08', 0.15], sun: ['#8fa8ff', 0.8], bounce: 0.18, fill: 0.42, fillC: '#ffb47a', lamp: 4.8, candle: 2.1, tome: 1.8, shelf: 1.7, oil: 4.0, chand: 4.2,
      env: 0.06, exposure: 1.16, beam: [0.55, 0.66, 1], beamA: 0.14, mote: [0.9, 0.75, 0.5], moteA: 0.38, wall: wallDay, wallC: '#6e5944', sky: 'night', bg: '#0b0a0f' },
  };
  const skyCanvases = { day: skyMat.map, night: canvasTex(skyTex('night'), { repeat: false }) };
  // the stage around the dollhouse: a warm pool of lamplight fading into the dark (or moonlit dusk at night)
  // instead of a flat black void; seen only from outside the room
  const stageTex = (night) => {
    const [c, x] = mkCanvas(512, 512);
    x.fillStyle = night ? '#0b0a10' : '#1b120c'; x.fillRect(0, 0, 512, 512);
    const g = x.createRadialGradient(256, 245, 10, 256, 245, 330);
    if (night) { g.addColorStop(0, 'rgba(70,56,64,1)'); g.addColorStop(0.45, 'rgba(38,30,40,.85)'); g.addColorStop(1, 'rgba(11,10,16,0)'); }
    else { g.addColorStop(0, 'rgba(112,78,50,1)'); g.addColorStop(0.45, 'rgba(66,44,28,.85)'); g.addColorStop(1, 'rgba(27,18,12,0)'); }
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    // a little grain so the gradient never bands
    const r = rng(17), d = x.getImageData(0, 0, 512, 512);
    for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * 7; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
    x.putImageData(d, 0, 0);
    const t = canvasTex(c, { repeat: false }); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const stageBg = { day: stageTex(false), night: stageTex(true) };
  // ...though from outside, the room now stands in a pine wood (forestyard.js) that runs off into haze:
  // warm golden mist by day, blue moonlight by night. The haze is fog, and the sky behind it is the same colour.
  const HAZE = { day: new THREE.Color('#cdb48c'), night: new THREE.Color('#2a3650') };
  scene.fog = new THREE.Fog(HAZE.day, 1e4, 1e4 + 1);
  // the view out of the window: a park of umbrella pines (Poly Haven's Borghese Gardens, cut flat, warmed
  // and softened as if seen through old glass), and the same tree line under a night sky. The drawn
  // skies above stay as the fallback if these don't load.
  Promise.all([loadTex('window_day', true), loadTex('window_night', true)]).then(([d, n]) => {
    for (const t of [d, n]) if (t) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
    if (d) skyCanvases.day = d;
    if (n) skyCanvases.night = n;
    skyMat.map = (seasonNow().season === 'winter' && winterView(skyCanvases[LOOK[mode].sky], LOOK[mode].sky)) || skyCanvases[LOOK[mode].sky]; skyMat.needsUpdate = true; kick();
  });
  function applyLook() {
    const L = LOOK[mode];
    const starry = mode === 'night' && lib.theme.nightWall === 'stars';   // the star chart keeps its moonlight
    hemi.color.set(starry ? '#6f86c0' : L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = starry ? 0.34 : L.hemi[2];
    sun.color.set(L.sun[0]); sun.intensity = L.sun[1];
    bounce.intensity = L.bounce; bounce.color.set(mode === 'day' ? '#ffb87a' : '#7d90d0');
    fill.intensity = L.fill; fill.color.set(L.fillC); shelfGlow.intensity = L.shelf;
    desk.setLight(L.lamp, L.candle);
    furniture.setLight(L);
    tome.setLight(L.tome);
    if (world && world.shell) world.shell.setLight(L, mode === 'night'); else shell.setLight(L, mode === 'night');
    if (world && world.display) world.display.setLight(mode === 'night');
    if (world && world.fam) world.fam.setLight(mode === 'night');
    applyPanels(mode === 'night');
    if (world && world.portraits) world.portraits.setLight(mode === 'night');
    const big = (world && world.shell ? world.shell : shell).tier !== 'study';
    hemi.intensity = (starry ? 0.34 : L.hemi[2]) * (big ? (mode === 'night' ? 1.4 : 1.35) : 1);
    scene.environmentIntensity = L.env;
    renderer.toneMappingExposure = L.exposure;
    beam.material.uniforms.uColor.value.set(...L.beam); beam.material.uniforms.uA.value = L.beamA;
    motes.material.uniforms.uColor.value.set(...L.mote); motes.material.uniforms.uA.value = L.moteA;
    const stars = mode === 'night' && lib.theme.nightWall === 'stars';
    const WL = wallLook(wallDay);
    wallMat.map = stars ? wallNight : WL.map || L.wall; wallMat.color.set(stars ? '#ffffff' : WL[mode] || L.wallC); wallMat.needsUpdate = true;
    setNookLight(mode === 'night');
    if (world && world.drift) world.drift.night(mode === 'night');
    if (world && world.fireworks) for (const f of world.fireworks) f.night(mode === 'night');
    skyMat.map = (seasonNow().season === 'winter' && winterView(skyCanvases[L.sky], L.sky)) || skyCanvases[L.sky]; skyMat.needsUpdate = true;
    scene.background = HAZE[mode] || stageBg[mode] || stageBg.day; scene.fog.color.copy(HAZE[mode] || HAZE.day);
    if (world && world.yard) world.yard.setLook(mode);
    if ($('light')) { $('light').textContent = mode === 'day' ? '☾' : '☀'; $('light').setAttribute('aria-label', mode === 'day' ? 'Switch to night' : 'Switch to day'); }
    document.querySelector('meta[name="theme-color"]').setAttribute('content', L.bg);
    renderer.shadowMap.needsUpdate = true;   // (the night lights' shadows switch on and off with the look)
  }

  await fontReady;
  if (!books.painted) { books.paint(); books.showPage(books.page); cart.refill(); }     // spine lettering needs the font (once it's in, if it wasn't at first)
  applyLook();

  // nothing in the room moves on its own except a few small things: freeze the rest,
  // and fuse every still piece that shares a material into one mesh (fewer draw calls)
  mergeStatics();
  scene.traverse((o) => { if (o.isMesh && !o.userData.dyn) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  renderer.shadowMap.needsUpdate = true;
  return { books, desk, cart, tome, sky, beam, motes, applyLook, furniture, setWood, setFloor, applyPanels, shell, K, rug, rugMaps, display: null, fam: null, portraits: null, MOD, WIN, M };
}

// ---------------------------------------------------------------- the room's big surfaces (Customize → Room)
// walls, the rug, the armchair's velvet, the curtains, a throw on the ottoman. The defaults are the room
// as it was: warm plaster, the claret damask rug and chair, green velvet curtains, no throw.
const WALLS = {
  // (c: the paint's true colour, laid over a plaster with no colour of its own, so the wall matches the
  // swatch; after dark it deepens by itself)
  green: { name: 'Library green', c: '#5b7560' },
  sage: { name: 'Sage', c: '#a9b596' },
  ivory: { name: 'Ivory', c: '#efe6d3' },
  dove: { name: 'Dove grey', c: '#b9b6ae' },
  blue: { name: 'Dusk blue', c: '#7f95a6' },
  navy: { name: 'Ink blue', c: '#3f5070' },
  teal: { name: 'Peacock', c: '#3c6a6c' },
  plum: { name: 'Plum', c: '#6b4a5e' },
  rose: { name: 'Old rose', c: '#c09a90' },
  oxblood: { name: 'Oxblood', c: '#7c3a34' },
  charcoal: { name: 'Charcoal', c: '#55524e' },
  plaster: { name: 'Warm plaster', day: '#ecc995', night: '#6e5944' },   // (after dark: lamplit umber, not green)
  damask: { name: 'Damask paper', day: '#eed9b6', night: '#6d5e4b', paper: true },
};
const WALL_DEFAULT = 'green';
// the wood paneling below the chair rail: the mahogany it came in, other woods, or painted
const PANELS = {
  mahogany: null,
  walnut: { c: '#6b4a33' }, oak: { c: '#b07a45' }, ebony: { c: '#2e2825' },
  ivory: { c: '#efe6d3', paint: true }, dove: { c: '#b9b6ae', paint: true }, sage: { c: '#a9b596', paint: true }, green: { c: '#3f5847', paint: true },
  navy: { c: '#34435f', paint: true }, charcoal: { c: '#4a4744', paint: true },
};
function panelLook() {
  const k = lib.theme.panels, hex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
  if (k === 'custom' && hex(lib.theme.panelColor)) return { c: lib.theme.panelColor, paint: true };
  if (k === 'match') {                                       // (the same colour as the wall above it)
    const w = lib.theme.walls === 'custom' && hex(lib.theme.wallColor) ? lib.theme.wallColor : (WALLS[lib.theme.walls] || WALLS[WALL_DEFAULT]).c || '#d9b98c';
    return { c: w, paint: true };
  }
  return PANELS[k] || null;
}
// the panels' light and shade without their own red: the full grain for a stain, softened under paint
const plainPanels = {};
function plainPanel(base, paint) {
  const key = paint ? 'paint' : 'wood';
  if (plainPanels[key] || !base || !base.image) return plainPanels[key] || base;
  const img = base.image, S = img.width || 512, [c, x] = mkCanvas(S, S);
  x.drawImage(img, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S), p = d.data; let sum = 0;
  for (let i = 0; i < p.length; i += 4) { p[i] = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; sum += p[i]; }
  const mean = sum / (S * S), top = paint ? 222 : 190, keep = paint ? 0.4 : 0.85;
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, top * (1 + (p[i] / mean - 1) * keep)));
  x.putImageData(d, 0, 0);
  const t = canvasTex(c); t.repeat.copy(base.repeat); t.offset.copy(base.offset); t.rotation = base.rotation; t.flipY = base.flipY;
  return (plainPanels[key] = t);
}
// the floors: each a Poly Haven texture, size = metres across one repeat of it
const FLOORS = {
  herringbone: { name: 'Oak herringbone', set: 'herringbone_parquet', size: 1.5, color: '#f2dcc2' },
  walnut: { name: 'Walnut herringbone', set: 'herringbone_parquet', size: 1.5, color: '#9c7a62' },
  honey: { name: 'Honey oak strip', set: 'wooden_floor_01', size: 2.0, color: '#f4e4d0' },
  brown: { name: 'Brown oak boards', set: 'wood_floor', size: 2.0, color: '#ffffff' },
  chestnut: { name: 'Old chestnut boards', set: 'old_wooden_floor_03', size: 2.2, color: '#e8d4c4' },
  dark: { name: 'Dark planks', set: 'dark_wooden_planks', size: 2.2, color: '#cbb8a4' },
  chequer: { name: 'Chequered marble', set: 'floor_tiles_06', size: 2.0, color: '#ffffff' },
  terracotta: { name: 'Terracotta tile', set: 'patterned_terracotta_tiling', size: 1.6, color: '#ffffff' },
  slate: { name: 'Slate', set: 'slate_floor_03', size: 1.8, color: '#d8d2ca' },
};
// the plaster with its own tan taken out: its light and shade only, so a paint colour lands true
let plainMap = null;
function plainPlaster(base) {
  if (plainMap || !base || !base.image) return plainMap;
  const img = base.image, S = Math.min(1024, img.width || 1024), [c, x] = mkCanvas(S, S);
  x.drawImage(img, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S), p = d.data; let sum = 0;
  for (let i = 0; i < p.length; i += 4) { p[i] = p[i + 1] = p[i + 2] = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; sum += p[i]; }
  const k = 232 / (sum / (S * S));
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.min(255, p[i] * k);
  x.putImageData(d, 0, 0);
  plainMap = canvasTex(c); plainMap.repeat.copy(base.repeat); plainMap.offset.copy(base.offset);
  return plainMap;
}
let damaskMap = null;
function wallLook(base) {
  const own = lib.theme.walls === 'custom' && /^#[0-9a-f]{6}$/i.test(lib.theme.wallColor || '') ? { c: lib.theme.wallColor } : null;   // (mixed yourself)
  const W = own || WALLS[lib.theme.walls] || WALLS[WALL_DEFAULT];
  if (W.c) {
    // the room's warm light and film-like contrast deepen a colour, so it goes on a little lighter and softer
    const c = new THREE.Color(W.c), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    c.lerp(new THREE.Color(l, l, l), 0.14).multiplyScalar(1.35);
    return { map: plainPlaster(base), day: c, night: c.clone().multiplyScalar(0.42) };
  }
  if (!W.paper) return W;
  if (!damaskMap && base && base.image) {
    // the plaster's own texture with a two-tone damask printed over it
    const img = base.image, S = Math.min(1024, img.width || 1024), [c, x] = mkCanvas(S, S);
    x.drawImage(img, 0, 0, S, S);
    x.fillStyle = 'rgba(150,110,70,.32)';
    const n = 4, u = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const cx = (i + (j % 2) * 0.5) * u + u / 2, cy = j * u + u / 2;
      x.save(); x.translate(cx % S, cy);
      for (const sx of [-1, 1]) {
        x.save(); x.scale(sx, 1);
        x.beginPath(); x.moveTo(0, -u * 0.42); x.bezierCurveTo(u * 0.22, -u * 0.3, u * 0.08, -u * 0.12, u * 0.26, 0); x.bezierCurveTo(u * 0.08, u * 0.12, u * 0.22, u * 0.3, 0, u * 0.42); x.closePath(); x.fill();
        x.beginPath(); x.ellipse(u * 0.32, -u * 0.2, u * 0.06, u * 0.12, 0.6, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.ellipse(u * 0.32, u * 0.2, u * 0.06, u * 0.12, -0.6, 0, Math.PI * 2); x.fill();
        x.restore();
      }
      x.restore();
    }
    damaskMap = canvasTex(c); damaskMap.repeat.copy(base.repeat); damaskMap.offset.copy(base.offset);
  }
  return Object.assign({ map: damaskMap }, W);
}
// recolouring a texture: pixels of one family of hues (the claret) become another colour, keeping their
// light and shade; another family (the rug's navy medallion) can become a second colour
function rgb2hsl(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s2 = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s2, l]; }
function hsl2rgb(h, s2, l) { const k = (n) => (n + h / 30) % 12, a = s2 * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0), f(8), f(4)]; }
const recolorCache = new Map();
function recolor(tex, key, { main, accent, lift = 0 }) {
  if (!tex || !tex.image) return null;
  const id = tex.uuid + key;
  if (recolorCache.has(id)) return recolorCache.get(id);
  const img = tex.image, W = img.width, H = img.height, [c, x] = mkCanvas(W, H);
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, H), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const [h, s2, l] = rgb2hsl(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255);
    const red = (h > 320 || h < 18) && s2 > 0.18, blue = h > 190 && h < 260 && s2 > 0.15;
    const to = red ? main : blue && accent ? accent : null;
    if (!to) continue;
    const [r, g, b] = hsl2rgb(to[0], Math.min(1, s2 * to[1]), Math.min(0.92, l * (to[2] || 1) + lift));
    p[i] = r * 255; p[i + 1] = g * 255; p[i + 2] = b * 255;
  }
  x.putImageData(d, 0, 0);
  const t = canvasTex(c, { repeat: false });
  t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.flipY = tex.flipY; t.repeat.copy(tex.repeat); t.offset.copy(tex.offset);
  recolorCache.set(id, t);
  return t;
}
// [hue, saturation ×, lightness ×]
const RUGS = {
  claret: { name: 'Claret damask' },
  navy: { name: 'Midnight damask', main: [222, 0.9, 1.05], accent: [352, 1, 1.1] },
  forest: { name: 'Forest damask', main: [138, 0.75, 1.1], accent: [40, 1.1, 1.5] },
  gold: { name: 'Saffron damask', main: [38, 1.1, 1.55], accent: [222, 0.9, 1] },
  dove: { name: 'Dove grey', main: [30, 0.12, 1.7], accent: [352, 0.9, 1.1] },
};
const CHAIRS = {
  claret: { name: 'Claret velvet' },
  forest: { name: 'Forest velvet', main: [140, 0.7, 1.15] },
  navy: { name: 'Ink velvet', main: [222, 0.85, 1.1] },
  mustard: { name: 'Mustard velvet', main: [40, 1.1, 1.7] },
  blush: { name: 'Blush velvet', main: [352, 0.55, 1.9] },
  charcoal: { name: 'Charcoal wool', main: [20, 0.08, 1.1] },
};
const CURTAINS = { green: { name: 'Green velvet', c: '#2f4a33' }, claret: { name: 'Claret velvet', c: '#5a1622' }, navy: { name: 'Ink velvet', c: '#1f2a4a' }, mustard: { name: 'Mustard', c: '#8a6a22' }, linen: { name: 'Linen', c: '#cfc2a8' } };
const THROWS = { none: { name: 'No throw' }, plaid: { name: 'Wool plaid' }, cream: { name: 'Cream knit' }, sage: { name: 'Sage knit' }, claret: { name: 'Claret plaid' } };
function throwTex(kind) {
  const [c, x] = mkCanvas(256, 256);
  if (kind === 'plaid' || kind === 'claret') {
    const [ground, a, b] = kind === 'plaid' ? ['#2f4a3a', 'rgba(150,30,40,.55)', 'rgba(230,200,120,.5)'] : ['#6e1f28', 'rgba(20,30,50,.5)', 'rgba(230,200,120,.45)'];
    x.fillStyle = ground; x.fillRect(0, 0, 256, 256);
    for (const [col, w, off] of [[a, 40, 20], [b, 6, 70], [a, 14, 150], ['rgba(0,0,0,.25)', 4, 200]]) { x.fillStyle = col; x.fillRect(off, 0, w, 256); x.fillRect(0, off, 256, w); }
    for (let i = 0; i < 256; i += 2) { x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(i, 0, 1, 256); }
  } else {
    x.fillStyle = kind === 'sage' ? '#a7b796' : '#ece2cf'; x.fillRect(0, 0, 256, 256);
    // cable knit: braided columns
    x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 5;
    for (let cx = 32; cx < 256; cx += 64) for (let y = 0; y < 256; y += 32) { x.beginPath(); x.moveTo(cx - 12, y); x.bezierCurveTo(cx + 12, y + 10, cx + 12, y + 22, cx - 12, y + 32); x.stroke(); x.beginPath(); x.moveTo(cx + 12, y); x.bezierCurveTo(cx - 12, y + 10, cx - 12, y + 22, cx + 12, y + 32); x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,.08)'; for (let cx = 0; cx < 256; cx += 64) x.fillRect(cx, 0, 4, 256);
  }
  const t = canvasTex(c); t.repeat.set(2, 2); return t;
}
const looksSig = () => JSON.stringify([lib.theme.walls, lib.theme.wallColor, lib.theme.panels, lib.theme.panelColor, lib.theme.floor, lib.theme.rug, lib.theme.chair, lib.theme.curtains, lib.theme.throw, seasonNow().season]);
let lastLooks = '', lastSeason = '';
let chairMap0 = null, rugMap0 = null;
function applySurfaces() {
  if (!world) return;
  const th = lib.theme, F = world.furniture;
  world.applyLook();
  world.applyPanels(mode === 'night');
  world.setFloor(th.floor);
  // the rug
  const rugDef = RUGS[th.rug] || RUGS.claret;
  if (!rugMap0) rugMap0 = world.rugMaps.damask;
  const rm = rugDef.main && extra.rug ? recolor(rugMap0, 'rug-' + th.rug, rugDef) : rugMap0;
  if (rm && world.rug.material.map !== rm) { world.rug.material.map = rm; world.rugMaps.damask = rm; world.rug.material.needsUpdate = true; }
  // the armchair
  const ch = CHAIRS[th.chair] || CHAIRS.claret;
  world.MOD.armchair && world.MOD.armchair.traverse((o) => {
    if (!o.isMesh || !o.material.map) return;
    if (!chairMap0) chairMap0 = o.material.map;
    const t = ch.main ? recolor(chairMap0, 'chair-' + th.chair, ch) : chairMap0;
    if (t && o.material.map !== t) { o.material.map = t; o.material.needsUpdate = true; }
  });
  // the curtains
  const cu = CURTAINS[th.curtains] || CURTAINS.green;
  world.M.velvet.color.set(cu.c); world.M.velvet.roughness = th.curtains === 'linen' ? 0.85 : 0.92;
  // a throw folded on the ottoman (a plaid one comes out by itself in autumn and winter)
  if (world.throwG) { scene.remove(world.throwG); world.throwG.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); world.throwG = null; }
  const season = seasonNow().season;
  const auto = !th.throw || th.throw === 'auto', kind = !auto && th.throw !== 'none' ? th.throw : (auto && (season === 'autumn' || season === 'winter') ? 'plaid' : null);
  const ot = world.MOD.ottoman;
  if (kind && THROWS[kind] && ot) {
    ot.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(ot), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
    const G = new THREE.Group(); G.userData.dyn = true; G.position.set(c.x + sz.x * 0.08, b.max.y, c.z - sz.z * 0.05); G.rotation.y = 0.5; scene.add(G);
    const mat = std({ map: throwTex(kind), roughness: 0.95, normalMap: extra.wool ? tile(extra.wool, 0.12, 0.12) : null });
    const W = Math.min(0.42, sz.x * 0.8), D = Math.min(0.3, sz.z * 0.6), T = 0.03;
    const fold = mesh(new RoundedBoxGeometry(W, T, D, 3, 0.012), mat, G); fold.position.y = T / 2;
    // the loose end falls over the ottoman's side
    const flap = new THREE.PlaneGeometry(W * 0.9, 0.24, 1, 12), fp = flap.attributes.position;
    for (let i = 0; i < fp.count; i++) { const v = (fp.getY(i) + 0.12) / 0.24, a = (1 - v) * Math.PI * 0.5; fp.setXYZ(i, fp.getX(i), -Math.sin(a) * 0.2 * (1 - v * 0.3) + 0.003, D / 2 + Math.cos(a) * 0.02 - (1 - v) * 0.0 + (v < 1 ? (1 - Math.cos(a)) * 0.015 : 0)); }
    flap.computeVertexNormals();
    const fl = mesh(flap, Object.assign(mat.clone(), { side: THREE.DoubleSide }), G); fl.position.z = 0;
    // fringe along the end
    const fr = std({ color: kind === 'cream' ? '#e0d4bc' : kind === 'sage' ? '#8a9a7a' : '#3a2a22', roughness: 1 });
    for (let k = 0; k < 18; k++) { const f = mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.025, 4), fr, G, { cast: false }); f.position.set(-W * 0.43 + (k / 17) * W * 0.86, -0.21, D / 2 + 0.02); }
    G.visible = !!(F.ottoman && F.ottoman.visible !== false && shown('ottoman'));
    world.throwG = G;
  }
  renderer.shadowMap.needsUpdate = true; kick();
}

// ---------------------------------------------------------------- the seasons (seasons.js)
const seasonNow = () => {
  const S = window.TomesteadSeasons, q = !HOST && params.get('season');
  if (q) return { season: q === 'halloween' ? 'autumn' : q === 'holiday' || q === 'newyear' ? 'winter' : q, holiday: q === 'halloween' || q === 'holiday' || q === 'newyear' ? q : null, year: new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0) };
  return S ? S.now(lib.theme) : { season: null, holiday: null };
};
const seasonSig = () => JSON.stringify([seasonNow(), world && world.shell && world.shell.tier]);
// the view from the window under snow: the grass and leaves go white, the colours cool and pale
const winterViews = {};
function winterView(t, key) {
  if (!t || !t.image || !t.image.width) return null;
  if (winterViews[key] && winterViews[key].src === t) return winterViews[key].tex;
  const img = t.image, W = img.width, H = img.height, [c, x] = mkCanvas(W, H);
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, H), p = d.data, night = key === 'night';
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2], row = Math.floor(i / 4 / W) / H;
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    // how green a pixel is (leaves, grass), smoothly, so the snow has no hard edges
    const gn = Math.max(0, Math.min(1, (g - Math.max(r, b)) / 28));
    const ground = Math.max(0, Math.min(1, (row - 0.5) / 0.2));
    // everything: a little paler and cooler, as on a bright winter's day
    let R = l * 0.55 + r * 0.45, G = l * 0.55 + g * 0.45, B = l * 0.5 + b * 0.5 + 10;
    // the leaves: frosted and pale; the grass: under snow
    const k = gn * (0.45 + 0.4 * ground) + ground * 0.18;
    const sn = night ? [92, 104, 138] : [238, 241, 246], lift = night ? 1 : 0.75 + 0.25 * Math.min(1, l / 140);
    R = R * (1 - k) + sn[0] * lift * k; G = G * (1 - k) + sn[1] * lift * k; B = B * (1 - k) + sn[2] * lift * k;
    p[i] = R; p[i + 1] = G; p[i + 2] = Math.min(255, B);
  }
  x.putImageData(d, 0, 0);
  const tex = canvasTex(c, { repeat: false }); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  winterViews[key] = { src: t, tex };
  return tex;
}
function applySeason() {
  if (!world) return;
  const { season, holiday } = seasonNow();
  if (world.seasonG) { scene.remove(world.seasonG); world.seasonG = null; }
  if (world.seasonCut) { const i = CUT.indexOf(world.seasonCut); if (i >= 0) CUT.splice(i, 1); world.seasonCut = null; }
  const G = new THREE.Group(); G.userData.dyn = true; scene.add(G); world.seasonG = G;
  const X = -3.0, Z = 1.68, MH = 1.06;
  // Christmas (Dec 1 – Jan 6): garland along the mantel, two stockings over the stone (well clear of the
  // fire), and a trimmed tree in the corner where the big plant stands the rest of the year
  const xmas = holiday === 'holiday';
  if (xmas) {
    G.add(garland({ x: X + 0.44, y: MH + 0.06, z0: Z - 0.84, z1: Z + 0.84, swags: 3, drop: 0.1 }));
    [[Z - 0.63, '#9e1b24', '#f2ece0', false], [Z + 0.63, '#2f5a3a', '#f2ece0', true]].forEach(([z, c, cf, pat]) => { const st = stocking(c, cf, pat); st.position.set(X + 0.43, MH + 0.02, z); st.rotation.z = 0.03; G.add(st); });
    const tree = christmasTree(1.45); tree.position.set(-2.42, 0, -2.2); tree.rotation.y = 0.4; G.add(tree);
    // a wreath on the inside of the cottage's front door (it lifts away with the front wall in the dollhouse)
    if (world.shell.tier === 'study') {
      const wr = doorWreath(); wr.position.set(0.4, 1.42, world.shell.dims.zF - 0.075); wr.rotation.y = Math.PI;
      wr.userData.cut = true; showCut(wr, !isOut); CUT.push(wr); G.add(wr); world.seasonCut = wr;
    }
  }
  if (world.MOD.plant) world.MOD.plant.visible = !xmas;
  // New Year's (Dec 26 – Jan 6): the tree comes down; gold, silver and black on the mantel with the new
  // year's figures hanging from it, champagne on the hearth, confetti on the rug, fireworks after dark
  const ny = holiday === 'newyear';
  if (ny) {
    const yr = seasonNow().year || new Date().getFullYear() + 1;
    G.add(garland({ x: X + 0.44, y: MH + 0.06, z0: Z - 0.84, z1: Z + 0.84, swags: 4, drop: 0.08, bow: '#1a1a1d', baubles: ['#e3bb62', '#d8dde4', '#1a1a1d', '#c99a3c'] }));
    G.add(yearMedallions(yr, { x: X + 0.44, y: MH + 0.06, z0: Z - 0.5, z1: Z + 0.5 }));
    const ch = champagne(); ch.position.set(-2.62, 0.04, 0.98); ch.rotation.y = 0.5; G.add(ch);
    const cf = confetti(1.3, 0.9); cf.position.set(0.1, 0.012, 0.15); G.add(cf);
  }
  if (world.fireworks) { for (const f of world.fireworks) scene.remove(f.pts); world.fireworks = null; }
  if (ny) {
    const W = world.WIN, d = world.shell.dims;
    // over the wood behind the house (for the dollhouse) and out past the window (for the desk)
    const westward = fireworks({ box: [-42, -24, 7, 14, W.z0 - 14, W.z1 + 14], R: 2.6, bursts: 4, per: 110, pt: 0.16 });
    const over = fireworks({ box: [-16, 16, (d.top || d.H) + 7, (d.top || d.H) + 12, d.zB - 14, d.zB - 4], R: 2.2, bursts: 5, per: 110, pt: 0.14 });
    world.fireworks = [westward, over];
    for (const f of world.fireworks) { f.night(mode === 'night'); scene.add(f.pts); }
  }
  if (season === 'autumn') {
    const carved = holiday === 'halloween';
    for (const [x, z, sc] of [[-2.56, 0.95, 1], [-2.42, 1.07, 0.6], [-2.86, 2.52, 0.7]]) { const p = pumpkin(sc, carved); p.position.set(x, 0.04, z); p.rotation.y = carved ? 0 : sc * 3; G.add(p); }
  }
  if (season === 'spring' || season === 'summer') { const p = sillPiece(season); p.position.set(-2.6, 0.04, 0.95); p.rotation.y = 0.4; G.add(p); }
  if (season === 'winter') {
    const W = world.WIN, fm = new THREE.Mesh(new THREE.PlaneGeometry(W.z1 - W.z0, W.y1 - W.y0).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: frostTex(), transparent: true, depthWrite: false, opacity: 0.9 }));
    fm.position.set(-3.02, (W.y0 + W.y1) / 2, (W.z0 + W.z1) / 2); fm.userData.sky = true; fm.visible = !isOut; G.add(fm);
    // icicles along the window's head outside, snow banked on its outside sill
    G.add(windowWinter({ x: -3.13, yTop: W.y1, yBot: W.y0, z0: W.z0, z1: W.z1 }));
  }
  G.traverse((o) => { o.userData.dyn = true; if (o.isMesh) { o.castShadow = o.castShadow !== false; o.receiveShadow = true; } });
  // snow, petals, leaves or fireflies drifting past outside (and all round the house from the dollhouse)
  const kind = { winter: 'snow', spring: 'petals', autumn: 'leaves', summer: 'fireflies' }[season];
  if (world.drift) { scene.remove(world.drift.pts); world.drift = null; }
  if (kind) {
    const d = world.shell.dims;
    world.drift = drift({ N: kind === 'snow' ? 9000 : 2600, box: [-30, 30, d.zB - 25, d.zF + 25, 10], keepOut: [-Math.abs(d.x) - 0.05, Math.abs(d.x) + 0.05, d.zB - 0.05, d.zF + 0.05, (d.top || d.H) + 0.6] });
    world.drift.set(kind); world.drift.night(mode === 'night'); scene.add(world.drift.pts);
  }
  if (world.yard && world.yard.setSeason) world.yard.setSeason(season);
  world.applyLook();
  renderer.shadowMap.needsUpdate = true; kick();
}

function mergeStatics() {
  scene.updateMatrixWorld(true);
  const buckets = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.material.visible || Object.keys(o.userData).length) return;
    for (let p = o.parent; p; p = p.parent) if (p.userData && (p.userData.dyn || p.userData.shell)) return;
    const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      const g2 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g2.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g2.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g2.deleteAttribute(k);
      g2.clearGroups();
      return g2;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    scene.add(m);
    for (const o of list) { o.parent.remove(o); o.geometry.dispose(); }
  }
}

// the same, inside one group (the shell, the family room): fuse still pieces that share a material.
// Pieces listed in `cutList` (they lift away in the dollhouse) fuse among themselves, and the fused
// mesh takes their place in the list.
function mergeGroup(G, cutList) {
  G.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(G.matrixWorld).invert();
  const buckets = new Map();
  G.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.material.visible) return;
    const keys = Object.keys(o.userData).filter((k) => k !== 'cut');
    if (keys.length) return;
    for (let p = o.parent; p && p !== G; p = p.parent) if (p.userData && Object.keys(p.userData).length) return;
    const isCut = !!o.userData.cut;
    const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '') + (isCut ? 'X' : '');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      const g2 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g2.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g2.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g2.deleteAttribute(k);
      if (!g2.attributes.uv) return null;
      g2.clearGroups();
      return g2;
    });
    if (geos.some((g) => !g)) continue;
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    G.add(m);
    if (list[0].userData.cut) {
      m.userData.cut = true;
      for (const o of list) { const i = cutList.indexOf(o); if (i >= 0) cutList.splice(i, 1); }
      cutList.push(m);
    }
    for (const o of list) { o.parent.remove(o); o.geometry.dispose(); }
  }
}

// ---------------------------------------------------------------- painted textures
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 >>> 0) / 4294967296); }
function starChart(framed) {
  const S = framed ? 512 : 1024;
  const [c, x] = mkCanvas(S, framed ? 640 : S);
  const r = rng(framed ? 9 : 7);
  x.fillStyle = '#0f1a2b'; x.fillRect(0, 0, c.width, c.height);
  const g = x.createRadialGradient(c.width / 2, c.height / 2, 10, c.width / 2, c.height / 2, c.width * 0.8);
  g.addColorStop(0, 'rgba(60,80,130,.35)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = 'rgba(201,161,91,.18)'; x.lineWidth = 1.5;
  if (framed) {
    for (const rad of [120, 180, 240]) { x.beginPath(); x.arc(256, 320, rad, 0, Math.PI * 2); x.stroke(); }
    for (let a = 0; a < 12; a++) { x.beginPath(); x.moveTo(256, 320); x.lineTo(256 + Math.cos(a * Math.PI / 6) * 240, 320 + Math.sin(a * Math.PI / 6) * 240); x.stroke(); }
  } else {
    x.beginPath(); x.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.moveTo(0, S / 2); x.lineTo(S, S / 2); x.stroke();
  }
  for (let i = 0; i < (framed ? 260 : 520); i++) {
    const px = r() * c.width, py = r() * c.height, s = r() < 0.08 ? 2.4 : r() * 1.3 + 0.4;
    x.fillStyle = r() < 0.25 ? 'rgba(230,200,134,.9)' : 'rgba(239,227,200,.8)';
    x.beginPath(); x.arc(px, py, s, 0, Math.PI * 2); x.fill();
  }
  x.strokeStyle = 'rgba(230,200,134,.45)'; x.lineWidth = 1.2;
  for (let k = 0; k < (framed ? 5 : 7); k++) {
    let px = r() * c.width, py = r() * c.height;
    x.beginPath(); x.moveTo(px, py);
    for (let j = 0; j < 4; j++) { px += (r() - 0.5) * 140; py += (r() - 0.5) * 140; x.lineTo(px, py); }
    x.stroke();
  }
  return c;
}
function skyTex(which) {
  const [c, x] = mkCanvas(512, 512);
  const g = x.createLinearGradient(0, 0, 0, 512);
  if (which === 'day') { g.addColorStop(0, '#f7c98d'); g.addColorStop(0.55, '#ffdca6'); g.addColorStop(1, '#f2a35e'); }
  else { g.addColorStop(0, '#08102a'); g.addColorStop(0.6, '#15244a'); g.addColorStop(1, '#25335c'); }
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const r = rng(3);
  if (which === 'day') {
    const s = x.createRadialGradient(330, 300, 5, 330, 300, 220);
    s.addColorStop(0, 'rgba(255,250,230,1)'); s.addColorStop(0.15, 'rgba(255,230,170,.8)'); s.addColorStop(1, 'rgba(255,200,120,0)');
    x.fillStyle = s; x.fillRect(0, 0, 512, 512);
  } else {
    for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(255,255,240,${0.3 + r() * 0.6})`; x.fillRect(r() * 512, r() * 330, 1.6, 1.6); }
    x.fillStyle = '#f4efd8'; x.beginPath(); x.arc(170, 150, 34, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(244,239,216,.12)'; x.beginPath(); x.arc(170, 150, 80, 0, Math.PI * 2); x.fill();
  }
  // tree line and a far hill
  x.fillStyle = which === 'day' ? 'rgba(120,90,60,.55)' : 'rgba(10,14,30,.9)';
  x.beginPath(); x.moveTo(0, 430); x.quadraticCurveTo(250, 360, 512, 420); x.lineTo(512, 512); x.lineTo(0, 512); x.fill();
  x.fillStyle = which === 'day' ? 'rgba(70,60,35,.85)' : '#05070f';
  for (let i = 0; i < 22; i++) { const tx = i * 25 + r() * 10, th = 50 + r() * 70; x.beginPath(); x.ellipse(tx, 470 - th / 3, 18 + r() * 10, th / 2, 0, 0, Math.PI * 2); x.fill(); }
  x.fillRect(0, 465, 512, 47);
  return c;
}
function panelTex(woodH) {
  const [c, x] = mkCanvas(512, 384);
  x.fillStyle = wood[2]; x.fillRect(0, 0, 512, 384);
  if (woodH) { x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.8; x.drawImage(woodH, 0, 0, 1024, 192, 0, 0, 512, 384); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
  // a raised panel with a shadowed groove and a lit edge
  x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 10; x.strokeRect(46, 46, 420, 292);
  x.strokeStyle = 'rgba(255,230,190,.18)'; x.lineWidth = 4; x.strokeRect(58, 58, 396, 268);
  x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 8, 384); x.fillRect(504, 0, 8, 384);
  return c;
}
function rugTex() {
  // a plain claret wool rug with a darker band and one fine cream line
  const [c, x] = mkCanvas(1024, 696);
  x.fillStyle = '#6a2128'; x.fillRect(0, 0, 1024, 696);
  const r = rng(11);
  for (let i = 0; i < 14000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '20,4,6' : '150,70,70'},${r() * 0.07})`; x.fillRect(r() * 1024, r() * 696, 3, 2); }
  x.strokeStyle = '#4a1419'; x.lineWidth = 64; x.strokeRect(32, 32, 960, 632);
  x.strokeStyle = '#e3cfa8'; x.lineWidth = 4; x.strokeRect(78, 78, 868, 540);
  x.strokeStyle = 'rgba(201,161,91,.55)'; x.lineWidth = 2; x.strokeRect(88, 88, 848, 520);
  return c;
}

// ---------------------------------------------------------------- the bookcase
// The bookcase, built to look like the one in the Tomestead app: an arched top over a sill
// with a brass name plate and a few trinkets, three shelves, section bookends and labels,
// and a climbing vine up the right side and over the arch.
function bookendMesh(kind, M, flip) {
  const k = 0.00155;                                 // the app's bookend drawings are 110 units tall → 17 cm
  const P = (x, y) => [(flip ? 34 - x : x) * k, (110 - y) * k];
  const g = new THREE.Group();
  const ext = (shape, mat, depth = 0.11) => { const m = mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 10 }), mat, g); m.position.z = -depth / 2; return m; };
  if (kind === 'brass') {
    const s2 = new THREE.Shape(); s2.moveTo(...P(4, 110)); s2.lineTo(...P(4, 30)); s2.quadraticCurveTo(...P(4, 8), ...P(26, 6)); s2.quadraticCurveTo(...P(14, 22), ...P(14, 40));
    s2.lineTo(...P(14, 96)); s2.lineTo(...P(30, 96)); s2.lineTo(...P(30, 110)); s2.lineTo(...P(4, 110));
    ext(s2, M.brass, 0.1);
  } else if (kind === 'oak' || kind === 'marble') {
    const s2 = new THREE.Shape();
    if (kind === 'oak') { s2.moveTo(...P(2, 110)); s2.lineTo(...P(2, 24)); s2.quadraticCurveTo(...P(2, 6), ...P(18, 6)); s2.quadraticCurveTo(...P(34, 6), ...P(34, 24)); s2.lineTo(...P(34, 110)); s2.lineTo(...P(2, 110)); }
    else { s2.moveTo(...P(2, 110)); s2.lineTo(...P(2, 18)); s2.lineTo(...P(32, 18)); s2.lineTo(...P(32, 110)); s2.lineTo(...P(2, 110)); }
    ext(s2, kind === 'oak' ? M.caseDark : std({ color: '#e9e4da', roughness: 0.3 }), 0.1);
    if (kind === 'oak') { const d = mesh(new THREE.SphereGeometry(0.005, 10, 8), M.brass, g); d.position.set(18 * k, (110 - 26) * k, 0.052); }
  } else if (kind === 'owl') {
    const iron = std({ color: '#3e3e44', roughness: 0.5, metalness: 0.6 });
    box(0.056, 0.025, 0.08, iron, 20 * k, 0.0125, 0, g);
    const body = mesh(new THREE.SphereGeometry(0.03, 16, 12), iron, g); body.scale.set(0.95, 1.45, 0.85); body.position.set(20 * k, 0.065, 0);
    const head = mesh(new THREE.SphereGeometry(0.024, 16, 12), iron, g); head.scale.set(1.05, 0.95, 0.9); head.position.set(20 * k, 0.118, 0.002);
    for (const sx of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.007, 0.022, 8), iron, g); ear.position.set(20 * k + sx * 0.016, 0.142, 0); ear.rotation.z = -sx * 0.35;
      const eye = mesh(new THREE.SphereGeometry(0.0065, 10, 8), std({ color: '#e6c886', roughness: 0.3, metalness: 0.4, emissive: '#3a2a08' }), g); eye.position.set(20 * k + sx * 0.0095, 0.121, 0.02);
    }
    const beak = mesh(new THREE.ConeGeometry(0.004, 0.01, 6), M.brass, g); beak.rotation.x = Math.PI; beak.position.set(20 * k, 0.11, 0.023);
  } else if (kind === 'stones') {
    const st = [['#6d6a64', 19, 10, 100], ['#8c877d', 15, 9, 82], ['#5e5b56', 12, 8, 66], ['#a39d90', 9, 6.5, 52]];
    for (const [c, rx, ry, cy] of st) { const m = mesh(new THREE.SphereGeometry(1, 16, 10), std({ color: c, roughness: 0.6 }), g); m.scale.set(rx * k, ry * k, rx * k * 0.8); m.position.set(20 * k, (110 - cy) * k, 0); }
  }
  return g;
}
function leafTex(rose) {
  const [c, x] = mkCanvas(128, 128);
  x.fillStyle = rose ? '#4f7a3a' : '#3d6b2f';
  x.beginPath(); x.moveTo(64, 6); x.bezierCurveTo(118, 40, 104, 104, 64, 122); x.bezierCurveTo(24, 104, 10, 40, 64, 6); x.fill();
  x.strokeStyle = 'rgba(210,235,170,.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 14); x.lineTo(64, 118); x.stroke();
  x.lineWidth = 1.5; for (let i = 0; i < 5; i++) { const y = 30 + i * 17; x.beginPath(); x.moveTo(64, y + 8); x.lineTo(38, y); x.moveTo(64, y + 8); x.lineTo(90, y); x.stroke(); }
  return c;
}
function roseTex() {
  const [c, x] = mkCanvas(128, 128);
  x.translate(64, 64);
  for (let r = 54; r > 6; r -= 9) {
    x.fillStyle = `hsl(350, ${55 + (54 - r) * 0.4}%, ${82 - (54 - r) * 0.55}%)`;
    x.beginPath(); for (let a = 0; a <= 6.3; a += 0.3) { const rr = r * (0.82 + 0.18 * Math.sin(a * 5 + r)); x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.fill();
    x.strokeStyle = 'rgba(120,30,50,.25)'; x.lineWidth = 1.5; x.stroke();
  }
  return c;
}
// at Christmas: glossy spiked holly leaves, and clusters of red berries where the roses were
function hollyLeafTex() {
  const [c, x] = mkCanvas(128, 128);
  x.fillStyle = '#1f4a24'; x.beginPath(); x.moveTo(64, 4);
  const pts = 6; for (let i = 1; i <= pts; i++) { const y = 4 + (i / pts) * 120, w = Math.sin((i / pts) * Math.PI) * 44; x.quadraticCurveTo(64 + w * 0.55, y - 10, 64 + w + (i < pts ? 6 : 0), y); }
  for (let i = pts - 1; i >= 0; i--) { const y = 4 + (i / pts) * 120, w = Math.sin((i / pts) * Math.PI) * 44; x.quadraticCurveTo(64 - w * 0.55, y + 10, 64 - w - (i > 0 ? 6 : 0), y); }
  x.fill();
  const g = x.createLinearGradient(30, 0, 100, 128); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); x.fillStyle = g; x.fill();
  x.strokeStyle = 'rgba(190,220,150,.5)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(64, 10); x.lineTo(64, 120); x.stroke();
  return c;
}
function berryTex() {
  const [c, x] = mkCanvas(128, 128);
  for (const [bx, by, r] of [[48, 54, 22], [80, 50, 20], [62, 82, 21], [90, 80, 15]]) {
    const g = x.createRadialGradient(bx - r * 0.35, by - r * 0.35, 1, bx, by, r);
    g.addColorStop(0, '#ff8a86'); g.addColorStop(0.35, '#d0141f'); g.addColorStop(1, '#6a0810');
    x.fillStyle = g; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill();
  }
  return c;
}
// a climbing vine (roses or ivy) up the right post and over the arch
function buildVine(parent, { W, top, RISE, ZF, ivy, holly }) {
  const r = rng(5);
  const pts = [];
  const x0 = W / 2 - 0.02;
  for (let i = 0; i <= 10; i++) { const y = 0.12 + (top - 0.12) * (i / 10); pts.push(new THREE.Vector3(x0 + Math.sin(i * 1.3) * 0.012, y, ZF + 0.025)); }
  for (let th = 0.08; th < 1.25; th += 0.12) pts.push(new THREE.Vector3(Math.cos(th) * (W / 2 + 0.005), top + Math.sin(th) * (RISE + 0.01) + Math.cos(th * 7) * 0.01, ZF + 0.025));
  const curve = new THREE.CatmullRomCurve3(pts);
  mesh(new THREE.TubeGeometry(curve, 120, 0.006, 6, false), std({ color: '#5a4a2a', roughness: 0.9 }), parent, { recv: false });
  const leafMat = std({ map: canvasTex(holly ? hollyLeafTex() : leafTex(!ivy), { repeat: false }), alphaTest: 0.5, side: THREE.DoubleSide, roughness: holly ? 0.45 : 0.75 });
  const N = 150, leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.045, 0.045), leafMat, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const t = Math.min(1, (i / N) * 1.02 + r() * 0.01);
    curve.getPointAt(t, p);
    p.x += (r() - 0.5) * 0.07; p.y += (r() - 0.5) * 0.05; p.z += 0.005 + r() * 0.02;
    e.set((r() - 0.5) * 0.9, (r() - 0.5) * 0.9, r() * 6.28); q.setFromEuler(e);
    const s2 = 0.7 + r() * 0.6; sc.set(s2, s2, s2);
    leaves.setMatrixAt(i, m4.compose(p, q, sc));
  }
  leaves.castShadow = true; parent.add(leaves);
  if (ivy && !holly) return;
  const roseMat = std({ map: canvasTex(holly ? berryTex() : roseTex(), { repeat: false }), alphaTest: 0.4, roughness: 0.7, side: THREE.DoubleSide });
  const R2 = 22, roses = new THREE.InstancedMesh(new THREE.CircleGeometry(0.022, 16), roseMat, R2);
  for (let i = 0; i < R2; i++) {
    curve.getPointAt(0.12 + (i / R2) * 0.86, p);
    p.x += (r() - 0.5) * 0.05; p.z += 0.03; p.y += (r() - 0.5) * 0.04;
    e.set((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, r() * 6.28); q.setFromEuler(e);
    const s2 = 0.7 + r() * 0.6; sc.set(s2, s2, s2);
    roses.setMatrixAt(i, m4.compose(p, q, sc));
  }
  parent.add(roses);
}
function plateTex(text, w = 512, h = 96) {
  const [c, x] = mkCanvas(w, h);
  const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e6c886'); gr.addColorStop(0.6, '#c9a15b'); gr.addColorStop(1, '#9c7637');
  x.fillStyle = gr; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, 10); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(12, 6); x.lineTo(w - 12, 6); x.stroke();
  x.fillStyle = '#3a2610'; x.font = `italic ${Math.round(h * 0.58)}px "IM Fell English", Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2 + 3);
  return c;
}
// ---- special editions (editions.js): sprayed page edges, foil, a ribbon bookmark
// the page block's edges, sprayed: a colour deepening toward the boards, speckled, with a stencilled
// pattern (one material for each colour and pattern, shared by every book that has it)
const edgeMats = new Map();
function edgeMat(E) {
  const ED = window.TomesteadEditions, key = E.edge + '|' + E.stencil;
  if (edgeMats.has(key)) return edgeMats.get(key);
  const e = ED.EDGES[E.edge], [c, x] = mkCanvas(64, 256), r = rng(hash(key));
  const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, e.c2); g.addColorStop(0.18, e.c); g.addColorStop(0.82, e.c); g.addColorStop(1, e.c2);
  x.fillStyle = g; x.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.12})`; x.fillRect(r() * 64, r() * 256, 1.5, 1.5); }
  // fine page lines
  x.fillStyle = 'rgba(0,0,0,.12)'; for (let px = 3; px < 64; px += 3) x.fillRect(px, 0, 1, 256);
  // the stencil, in a contrasting shade
  const ink = E.edge === 'gold' || E.edge === 'rose' || E.edge === 'lavender' || E.edge === 'ember' ? 'rgba(60,30,10,.55)' : 'rgba(240,220,170,.8)';
  x.fillStyle = ink; x.strokeStyle = ink; x.lineWidth = 2;
  const motif = (cx, cy, k) => {
    x.save(); x.translate(cx, cy);
    switch (E.stencil) {
      case 'stars': x.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 3 : 8; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); break;
      case 'moons': { const ph = k % 5; x.beginPath(); x.arc(0, 0, 8, 0, Math.PI * 2); x.fill(); if (ph !== 2) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc((ph - 2) * 5, 0, 8, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; } break; }
      case 'roses': for (let i = 0; i < 5; i++) { x.rotate((Math.PI * 2) / 5); x.beginPath(); x.ellipse(0, -5, 3.5, 5.5, 0, 0, Math.PI * 2); x.fill(); } break;
      case 'vines': x.beginPath(); x.moveTo(-14, -14); x.bezierCurveTo(10, -6, -10, 6, 14, 14); x.stroke(); x.beginPath(); x.ellipse(-4, -6, 3, 6, 0.8, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(5, 6, 3, 6, -0.8, 0, Math.PI * 2); x.fill(); break;
      case 'daggers': x.beginPath(); x.moveTo(0, -12); x.lineTo(3, 6); x.lineTo(-3, 6); x.closePath(); x.fill(); x.fillRect(-6, 6, 12, 2); x.fillRect(-1.5, 8, 3, 6); break;
      case 'waves': x.beginPath(); for (let px = -16; px <= 16; px++) x.lineTo(px, Math.sin(px / 3) * 4); x.stroke(); break;
      default: break;
    }
    x.restore();
  };
  if (E.stencil && E.stencil !== 'none') for (let k = 0; k < 7; k++) motif(32, 18 + k * 37, k);
  const t = canvasTex(c, { repeat: false });
  const mat = std({ map: t, roughness: e.metal ? 0.28 : 0.75, metalness: e.metal ? 0.85 : 0 });
  edgeMats.set(key, mat);
  return mat;
}
// a ribbon bookmark slipping out from the foot of the book and over the edge of the shelf
const ribbonGeo = (() => {
  const g = new THREE.PlaneGeometry(0.007, 0.07, 1, 10), p = g.attributes.position;
  // runs forward along the shelf for the first part, then hangs down over its edge; a V cut at the end
  for (let i = 0; i < p.count; i++) {
    const k = (p.getY(i) + 0.035) / 0.07, along = 1 - k, x0 = p.getX(i);
    const run = 0.03, L = along * 0.07;
    let y = 0, z = 0;
    if (L < run) { z = L; y = 0.0006; } else { z = run + Math.sin(Math.min(1, (L - run) / 0.012) * Math.PI / 2) * 0.004; y = -(L - run); }
    if (along === 1) y += Math.abs(x0) > 0.001 ? 0 : 0.004;
    p.setXYZ(i, x0, y, z);
  }
  g.computeVertexNormals();
  return g;
})();
const ribbonMats = new Map();
function addRibbon(m, it) {
  const ED = window.TomesteadEditions, E = ED ? ED.of(it.b) : null;
  if (!E || !E.ribbon) return;
  const col = ED.RIBBONS[E.ribbon].c;
  if (!ribbonMats.has(col)) ribbonMats.set(col, std({ color: col, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide }));
  const rb = new THREE.Mesh(ribbonGeo, ribbonMats.get(col));
  rb.position.set((hash(it.b.id) % 5 - 2) * it.t * 0.08, -it.h / 2, it.d / 2 - 0.004);
  rb.castShadow = false; rb.userData.dyn = true; rb.userData.ribbon = true;
  m.add(rb);
}
function buildBookcase(M, { cloth, leather }) {
  const g = new THREE.Group(); scene.add(g);
  const W = 1.65, D = 0.4, P = 0.055, PL = 0.12, ROWH = 0.43, PLK = 0.035, ROWS = 3, HS = 0.16, RISE = 0.3;
  const ZB = -2.68, ZF = ZB + D, ZC = ZB + D / 2;
  const plankY = (k) => PL + k * (ROWH + PLK);
  const SILL = plankY(ROWS);                       // the sill sits where a fourth plank would
  const theme = Object.assign({ bookend: 'brass', vine: 'roses' }, lib.theme);
  // plinth, posts, back, planks, sill
  box(W + 0.04, PL, D + 0.03, M.caseDark, 0, PL / 2, ZC + 0.015, g);
  for (const sx of [-1, 1]) box(P, SILL + 0.04 - PL, D, M.caseSide, sx * (W / 2 - P / 2), PL + (SILL + 0.04 - PL) / 2, ZC, g);
  const recess = M.recessWood || M.recess;
  box(W - 2 * P, SILL + 0.04 - PL, 0.02, recess, 0, PL + (SILL + 0.04 - PL) / 2, ZB + 0.01, g);
  const rowsY = [];
  for (let k2 = 0; k2 < ROWS; k2++) { box(W - 2 * P, PLK, D - 0.015, M.caseShelf, 0, plankY(k2) + PLK / 2, ZC + 0.0075, g); rowsY.push(plankY(k2) + PLK); }
  box(W + 0.03, 0.045, D + 0.035, M.caseShelf, 0, SILL + 0.0225, ZC + 0.0175, g);
  // the arched top: a band of wood following the arch, with a dark panel behind
  const AY = SILL + 0.045, rx = W / 2, rxi = W / 2 - P;
  const band = new THREE.Shape();
  band.moveTo(-rx, 0); band.lineTo(-rx, HS); band.absellipse(0, HS, rx, RISE, Math.PI, 0, true); band.lineTo(rx, 0); band.lineTo(rxi, 0); band.lineTo(rxi, HS);
  band.absellipse(0, HS, rxi, RISE - P * 0.8, 0, Math.PI, false); band.lineTo(-rxi, 0); band.lineTo(-rx, 0);
  const bandM = mesh(new THREE.ExtrudeGeometry(band, { depth: D, bevelEnabled: false, curveSegments: 48 }), M.caseSide, g); bandM.position.set(0, AY, ZB);
  const back = new THREE.Shape(); back.moveTo(-rxi, 0); back.lineTo(-rxi, HS); back.absellipse(0, HS, rxi, RISE - P * 0.8, Math.PI, 0, true); back.lineTo(rxi, 0); back.lineTo(-rxi, 0);
  const backM = mesh(new THREE.ExtrudeGeometry(back, { depth: 0.02, bevelEnabled: false, curveSegments: 48 }), recess, g); backM.position.set(0, AY, ZB);
  // a light bead moulding along the outside of the arch
  const arcPts = []; for (let i = 0; i <= 48; i++) { const a = Math.PI - (i / 48) * Math.PI; arcPts.push(new THREE.Vector3(Math.cos(a) * (rx + 0.004), AY + HS + Math.sin(a) * (RISE + 0.004), ZF + 0.002)); }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 64, 0.009, 8, false), M.caseShelf, g);
  const AT = SILL + 0.045, AZ = ZC + 0.02;      // the arch's floor (the picked trinkets are set out there; trophies stand on the mantel)
  // the climbing vine (roses, ivy or none) lives in its own group so Customize can change it
  const vineG = new THREE.Group(); vineG.userData.dyn = true; g.add(vineG);
  const setVine = (kind) => {
    for (const c of [...vineG.children]) { vineG.remove(c); if (c.geometry) c.geometry.dispose(); }
    if (kind !== 'none') buildVine(vineG, { W, top: AY + HS, RISE, ZF, ivy: kind === 'ivy', holly: seasonNow().holiday === 'holiday' });   // (at Christmas the roses give way to holly)
    renderer.shadowMap.needsUpdate = true;
  };
  setVine(theme.vine);

  // ---- everything that depends on the library lives in its own group, shelved again when books change
  const shelfGroup = new THREE.Group(); shelfGroup.userData.dyn = true; g.add(shelfGroup);
  // the books on the room's other bookcases (the Study's, the Library's, the Hall's): seen from afar
  // as one batch of plain spines, and as real books with lettered spines on the bay you're looking at
  const wallGroup = new THREE.Group(); wallGroup.userData.dyn = true; scene.add(wallGroup);
  const api = {
    meshes: [], meshes0: [], hidden: 0, count: 0, order: null, page: 0, pages: 1, all: [], paint() {}, group: g, keepsOut: new Set(), dressed: null,
    refill() { fill(api.page); api.paint(); showCase(Math.min(api.page, api.pages - 1)); },
    showPage(p) { showCase(p); },
  };
  const outer = g;
  // ---- trinkets: the pieces picked in Customize (Poly Haven models), set out as a person would:
  // a centrepiece in the arch with a smaller piece either side, the rest in the open spots on the
  // shelves (standing upright, facing the room with a slight natural turn, set a hand's width
  // apart from the books, never on top of each other), and something small on the stack of books.
  const decoGroup = new THREE.Group(); decoGroup.userData.dyn = true; g.add(decoGroup);
  let dressToken = 0;
  const RI = W / 2 - P, RIN = RISE - P * 0.8;                       // the arch's inner radius and rise
  const archRoom = (x) => HS + RIN * Math.sqrt(Math.max(0, 1 - (x / RI) ** 2)) - 0.03;   // headroom at x
  const plankTop = (row) => rowsY[row];
  const CLEAR = ROWH - 0.035;                                         // headroom on a shelf
  async function dress(page, placed, { endW, innerL, innerR }) {
    const token = ++dressToken;
    decoGroup.clear();
    const keeps = keepPicks(), picks = [...keeps, ...trinketPicks()], isKeep = new Set(keeps);
    api.keepsOut = new Set();
    if (!picks.length) return;
    const models = await Promise.all(picks.map((k) => (isKeep.has(k) ? keepModel(k) : trinketModel(k)).catch(() => null)));
    if (token !== dressToken) return;           // (the shelf was re-made meanwhile)
    const pieces = picks.map((k, i) => models[i] && { k, ...models[i], spec: isKeep.has(k) ? keepSpec(k) : TRINKET3D[k], keep: isKeep.has(k) }).filter(Boolean);
    if (!pieces.length) return;
    const rnd = rng(hash(picks.join('|')));
    const turn = (p, side = 0) => (p.spec.turn || 0) * (side || 1) + (rnd() - 0.5) * 0.2;
    // how wide a piece stands once turned
    const foot = (p, yaw) => Math.abs(p.w * Math.cos(yaw)) + Math.abs(p.d * Math.sin(yaw));
    const put = (p, x, y, z, yaw) => {
      const o = p.obj.clone(true); o.position.set(x, y, z); o.rotation.y = yaw; decoGroup.add(o);
      o.userData.piece = p.k;
      // (tap a keepsake for its little brass plaque)
      if (p.keep) { o.userData.keep = p.k; o.traverse((m) => { if (m.isMesh) m.userData.keep = p.k; }); api.keepsOut.add(p.k); }
      return o;
    };
    // where it stands front to back: lined up with the books' spines, a little back from the edge
    const zFor = (p, yaw) => { const dd = Math.abs(p.d * Math.cos(yaw)) + Math.abs(p.w * Math.sin(yaw)); return Math.max(ZB + 0.03 + dd / 2, ZF - 0.05 - dd / 2); };
    let left = [...pieces];
    const take = (p) => { left = left.filter((q) => q !== p); return p; };
    // where each shelf's books end (the open part of every row), worked out first so pieces you placed
    // yourself (Arrange) can be checked against it
    const nRows0 = (caseOfAbs(placed) + 1) * ROWS;
    const rowInfo = [];
    for (let abs = 0; abs < nRows0; abs++) {
      const used = placed.filter((i) => i.abs === abs);
      const end = used.length ? Math.max(...used.map((i) => i.x + (i.kind === 'book' ? i.t + i.lean : i.kind === 'nook' ? i.w : endW(i.sec)) + (i.kind === 'end' && i.flip ? 0.006 : 0))) : null;
      rowInfo.push({ abs, page: Math.floor(abs / ROWS), row: ROWS - 1 - (abs % ROWS), books: end !== null, from: end === null ? innerL + 0.03 : end + 0.05, to: innerR - 0.03 });
    }
    // pieces you arranged yourself (lib.theme.arrange: key → { row: 'arch' | 0–2, x }), where they still fit
    const arr = (lib.theme && lib.theme.arrange) || {}, mine = [], blockedRows = new Set();
    let archMine = false;
    api.geom = { innerL, innerR, ZB, ZF, AT, rowsY, ROWS };
    api.layout = { rows: rowInfo.filter((r) => r.page === page), sizes: Object.fromEntries(pieces.map((p) => [p.k, { w: p.w, h: p.h, d: p.d }])), archRoom, RI, AT, plankTop, arr };
    for (const p of pieces) {
      const a = arr[p.k];
      if (!a || page !== 0 || !api.canPlace(p.k, a.row, a.x, mine)) continue;
      const yaw = (p.spec.turn || 0) * 0.5;
      if (a.row === 'arch') { put(p, a.x, AT, AZ, yaw); archMine = true; }
      else { put(p, a.x, plankTop(a.row), zFor(p, yaw), yaw); blockedRows.add(a.row); }
      mine.push({ k: p.k, row: a.row, x0: a.x - p.w / 2, x1: a.x + p.w / 2 });
      take(p);
    }
    // the stack of books carries one small piece on top
    const stack = left.find((p) => p.k === 'bookstack');
    let topper = null;
    if (stack) { topper = left.filter((p) => p !== stack && p.spec.small).sort((a, b) => a.h - b.h)[0] || null; if (topper) take(topper); }
    const pileOf = (p) => (p === stack && topper ? { p, top: topper, h: p.h + topper.h, w: Math.max(p.w, topper.w) } : { p, h: p.h, w: p.w });

    // 1. the arch (first bookcase): a centrepiece, then a smaller piece either side, mirrored
    const arches = [];
    const centre = archMine ? null : left.find((p) => p.spec.centre && p.h <= archRoom(0)) || left.find((p) => p.h >= 0.16 && p.h <= archRoom(0) && p !== stack);
    if (centre) {
      take(centre);
      const a = [{ pile: pileOf(centre), x: 0 }];
      const sides = left.filter((p) => p.h < centre.h && p.h <= archRoom(0.4)).sort((x, y) => y.h - x.h).slice(0, 2);
      sides.forEach((p, i) => { take(p); a.push({ pile: pileOf(p), x: (i ? -1 : 1) * Math.min(0.46, Math.max(0.3, centre.w / 2 + p.w / 2 + 0.16)) }); });
      if (sides.length === 1) a[1].x = -a[1].x;        // a single companion sits to the left, the plate stays centred
      arches.push(a);
    }

    // 2. the shelves: every row of every bookcase, with the space after its last book and bookend
    // (a shelf holding a piece you placed yourself is left as you arranged it)
    const rows = rowInfo.map((r) => {
      const out = { ...r, piles: [] };
      if (r.page !== 0 || !blockedRows.has(r.row)) return out;
      // the widest stretch left open around the pieces you placed on this shelf
      const spans = mine.filter((q) => q.row === r.row).sort((a, b) => a.x0 - b.x0);
      let best = null, at = r.from;
      for (const q of [...spans, { x0: r.to + 0.05, x1: r.to + 0.05 }]) {
        const gap = [at, q.x0 - 0.05];
        if (!best || gap[1] - gap[0] > best[1] - best[0]) best = gap;
        at = Math.max(at, q.x1 + 0.05);
      }
      out.from = best[0]; out.to = best[1]; out.books = true;      // (spaced like a shelf with books on it)
      return out;
    });
    const piles = left.map(pileOf).filter((pl) => pl.p !== topper);
    // keepsakes first (they're earned), then big pieces, so they get the open shelves
    piles.sort((a, b) => (b.p.keep ? 1 : 0) - (a.p.keep ? 1 : 0) || b.w * b.h - a.w * a.h);
    for (const pl of piles) {
      if (pl.h > CLEAR) continue;
      let best = null, bestScore = Infinity;
      for (const r of rows) {
        const cap = r.books ? 2 : 3;
        if (r.piles.length >= cap) continue;
        const usedW = r.piles.reduce((t, q) => t + q.w + 0.1, 0);
        if (r.to - r.from - usedW < pl.w + 0.04) continue;
        // first bookcase first; spread out rather than crowd; a big piece prefers an empty shelf
        const score = r.page * 3 + r.piles.length * 1.2 + (r.books && pl.w > 0.2 ? 0.6 : 0) + (r.abs % ROWS) * 0.05;
        if (score < bestScore) { bestScore = score; best = r; }
      }
      if (best) best.piles.push(pl);
    }
    // leftovers keep the arch of a later bookcase company, one each
    for (let pg = 1; pg <= caseOfAbs(placed); pg++) {
      const pl = piles.find((x) => !rows.some((r) => r.piles.includes(x)) && x.h <= archRoom(0));
      if (pl) arches[pg] = [{ pile: pl, x: 0 }]; else break;
    }

    // set out this bookcase's pieces
    const placePile = (pl, x, y, z0, yawBias) => {
      const yaw = turn(pl.p, yawBias);
      const z = z0 ?? zFor(pl.p, yaw);
      put(pl.p, x, y, z, yaw);
      if (pl.top) {
        // something small on the stack: off-centre, turned a little
        const ty = turn(pl.top, -yawBias);
        put(pl.top, x + (rnd() - 0.5) * Math.max(0, pl.p.w - pl.top.w) * 0.6, y + pl.p.h, z + (rnd() - 0.5) * 0.03, ty);
      }
    };
    for (const a of arches[page] || []) placePile(a.pile, a.x, AT, AZ, a.x === 0 ? 0 : -Math.sign(a.x));
    for (const r of rows.filter((x) => x.page === page && x.piles.length)) {
      const y = plankTop(r.row), span = r.to - r.from, total = r.piles.reduce((t, q) => t + q.w, 0);
      let xs;
      if (r.books) {
        // beside the books with a little air, a second piece further along if there's room
        const spare = span - total;
        xs = r.piles.length === 1 ? [r.from + Math.min(0.04 + rnd() * 0.06, spare * 0.4)]
          : [r.from + 0.03, spare > 0.3 ? r.to - r.piles[1].w - 0.02 - rnd() * 0.05 : r.from + 0.03 + r.piles[0].w + Math.min(0.08, spare * 0.4)];
      } else {
        // an open shelf: spaced out along it, a little off the exact thirds
        const anchors = { 1: [0.5 + (rnd() - 0.5) * 0.2], 2: [0.27, 0.71], 3: [0.14, 0.5, 0.84] }[r.piles.length];
        let edge = r.from;
        xs = r.piles.map((p, i) => {
          let x = r.from + anchors[i] * span - p.w / 2 + (rnd() - 0.5) * 0.04;
          x = Math.max(x, edge + (i ? 0.08 : 0));
          x = Math.min(x, r.to - p.w - r.piles.slice(i + 1).reduce((t, q) => t + q.w + 0.08, 0));
          edge = x + p.w; return x;
        });
      }
      r.piles.forEach((pl, i) => placePile(pl, xs[i] + pl.w / 2, y, null, i ? -1 : 1));
    }
    renderer.shadowMap.needsUpdate = true;
    kick();
  }
  const caseOfAbs = (placed) => Math.floor((placed.length ? placed[placed.length - 1].abs : 0) / ROWS);
  // ---- shelving: every finished book, in library order (shelving.js): Fiction A–Z by author, then
  // nonfiction by Dewey class. The first bookcase fills first; then the room's other bookcases, bay by
  // bay, top shelf to bottom, left to right. (Books being read sit open on the desk; books to read wait
  // on the cart by the door.)
  const S = window.TomesteadShelving;
  let far = [], farMesh = null, farMat = null, farTex = null, plates = [], caseMeshes = [], caseMat = null, hiddenPage = -1;
  const plateGeo = new THREE.PlaneGeometry(0.42, 0.063), plateMats = new Map();
  const plateMat = (text) => { if (!plateMats.has(text)) plateMats.set(text, std({ map: canvasTex(plateTex(text, 640, 96), { repeat: false }), roughness: 0.35, metalness: 0.6 })); return plateMats.get(text); };
  const V3 = THREE.Vector3;
  function farPose(it) {
    const s2 = it.slot, start = s2.LR > 0 ? s2.a0 : s2.a1, a = start + s2.LR * (it.ax + it.t / 2);
    const n = s2.front - s2.dir * (it.d / 2 + 0.02), y = s2.ys[it.ri] + it.h / 2;
    return {
      pos: s2.axis === 'x' ? new V3(a, y, n) : new V3(n, y, a),
      ry: s2.axis === 'x' ? (s2.dir > 0 ? 0 : Math.PI) : (s2.dir > 0 ? Math.PI / 2 : -Math.PI / 2),
      out: s2.axis === 'x' ? new V3(0, 0, s2.dir) : new V3(s2.dir, 0, 0),
    };
  }
  const fontReady = () => { try { return document.fonts.check('20px "IM Fell English"'); } catch { return true; } };
// spine lettering: one texture for a set of books (one material for every spine in the set)
  function paintSet(bookMeshes) {
    const n = bookMeshes.length;
    if (!n) return null;
    const A = 2048;
    const rw = n <= 128 ? 64 : n <= 252 ? 48 : 40, rh = rw * 7;
    const cols = Math.floor(A / rw);
    const rows = Math.max(1, Math.ceil(n / cols));
    const [c, x] = mkCanvas(A, Math.min(A, THREE.MathUtils.ceilPowerOfTwo(rows * rh)));
    const AH = c.height;
    // a second sheet says how shiny each part is (green: roughness, blue: metal): gilt lettering has a
    // soft sheen, a special edition's foil really catches the light
    const [mc, mx] = mkCanvas(A, AH);
    mx.fillStyle = 'rgb(0,184,0)'; mx.fillRect(0, 0, A, AH);
    const ED = window.TomesteadEditions;
    const edged = [];
    const pat = (img) => (img ? x.createPattern(img, 'repeat') : null);
    const clothP = pat(cloth), leatherP = pat(leather);
    bookMeshes.forEach((m, i) => {
      const { book: b, it } = m.userData;
      const [bg, ink] = colorOf(b);
      const cx = (i % cols) * rw, cy = Math.floor(i / cols) * rh;
      const art = rh - 14;
      x.save();
      x.beginPath(); x.rect(cx, cy, rw, rh); x.clip();
      x.fillStyle = bg; x.fillRect(cx, cy, rw, rh);
      const p = it.variant === 3 ? leatherP : clothP;
      if (p) { x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.6; x.fillStyle = p; x.fillRect(cx, cy, rw, art); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
      // rounded spine shading
      const sh = x.createLinearGradient(cx, 0, cx + rw, 0);
      sh.addColorStop(0, 'rgba(0,0,0,.42)'); sh.addColorStop(0.22, 'rgba(255,255,255,.12)'); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)');
      x.fillStyle = sh; x.fillRect(cx, cy, rw, art);
      const E = ED ? ED.of(b) : null, foil = E && E.foil ? ED.FOILS[E.foil].c : null;
      m.userData.edition = E;
      const darkInk = ink === '#2B1C0E' || ink === '#24170C' || ink === '#3A2614';
      // everything in gold (or foil) is drawn twice: in colour, and on the shine sheet
      const gild = (g, col, shine) => {
        g.save();
        g.beginPath(); g.rect(cx, cy, rw, rh); g.clip();
        g.fillStyle = col; g.strokeStyle = col;
        const u = rw / 64;
        if (it.variant !== 2 || foil) { g.fillRect(cx, cy + 22 * u, rw, 3 * u); g.fillRect(cx, cy + art - 26 * u, rw, 3 * u); }
        if (it.variant === 1 || foil) { g.fillRect(cx, cy + 28 * u, rw, 1.5 * u); g.fillRect(cx, cy + art - 32 * u, rw, 1.5 * u); }
        // a special edition: a fine double rule down both edges and a lozenge above the author's name
        if (foil) {
          g.lineWidth = 1.2 * u;
          for (const ox of [4 * u, rw - 4 * u]) { g.beginPath(); g.moveTo(cx + ox, cy + 32 * u); g.lineTo(cx + ox, cy + art - 34 * u); g.stroke(); }
          const ly = cy + art - 66 * u; g.beginPath(); g.moveTo(cx + rw / 2, ly - 7 * u); g.lineTo(cx + rw / 2 + 6 * u, ly); g.lineTo(cx + rw / 2, ly + 7 * u); g.lineTo(cx + rw / 2 - 6 * u, ly); g.closePath(); g.fill();
          for (const dy of [12 * u, 18 * u]) { g.beginPath(); g.arc(cx + rw / 2, cy + dy, 1.6 * u, 0, Math.PI * 2); g.fill(); }
        }
        // stars at the top for rated books
        const stars = Math.max(0, Math.min(5, Math.floor(b.rating || 0)));
        g.font = `${Math.round(13 * u)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let k = 0; k < stars; k++) g.fillText('★', cx + rw / 2, cy + 38 * u + k * 13 * u);
        // title down the spine, surname at the foot
        const top = cy + (stars ? 38 * u + stars * 13 * u + 6 * u : 40 * u), bottom = cy + art - (foil ? 76 : 64) * u;
        const len = bottom - top;
        g.save(); g.translate(cx + rw / 2, top + len / 2); g.rotate(Math.PI / 2);
        let fs = Math.min(26 * u, rw * 0.5);
        g.font = `${fs}px "IM Fell English", Georgia, serif`;
        let title = String(b.title);
        while (g.measureText(title).width > len && fs > 14 * u) { fs -= 1; g.font = `${fs}px "IM Fell English", Georgia, serif`; }
        while (g.measureText(title).width > len && title.length > 3) title = title.slice(0, -2).trimEnd() + '…';
        // (dark lettering on a pale cloth is ink, not gilt, unless it's foil-stamped)
        if (!(darkInk && !foil && shine)) {
          g.fillStyle = shine ? col : foil || (darkInk ? '#2a1a0c' : '#ead19a');
          g.fillText(title, 0, 1);
        }
        g.restore();
        const surname = String(b.author || '').trim().split(/\s+/).pop() || '';
        if (surname) {
          g.save(); g.translate(cx + rw / 2, cy + art - 44 * u); g.rotate(Math.PI / 2);
          let fs2 = 15 * u; g.font = `${fs2}px "IM Fell English", Georgia, serif`;
          while (g.measureText(surname).width > 34 * u && fs2 > 9 * u) { fs2 -= 1; g.font = `${fs2}px "IM Fell English", Georgia, serif`; }
          g.fillStyle = col; g.fillText(surname, 0, 1); g.restore();
        }
        g.restore();
      };
      x.restore();
      gild(x, foil || '#e6c886', false);
      gild(mx, foil ? 'rgb(0,56,255)' : 'rgb(0,120,140)', true);
      x.save(); x.beginPath(); x.rect(cx, cy, rw, rh); x.clip();
      // swatches for the other faces: cover cloth, then page edges
      x.fillStyle = bg; x.fillRect(cx, cy + art, rw, 7);
      x.fillStyle = '#e9dcbc'; x.fillRect(cx, cy + art + 7, rw, 7);
      x.restore();
      // map this book's faces into its slot
      const U0 = cx / A, U1 = (cx + rw) / A, VT = 1 - cy / AH, VB = 1 - (cy + art) / AH;
      const swatch = [(cx + rw / 2) / A, 1 - (cy + art + 3.5) / AH];
      const pageSw = [(cx + rw / 2) / A, 1 - (cy + art + 10.5) / AH];
      const uv = m.geometry.attributes.uv;
      // (painting again, when the font arrives: start from the box's own mapping)
      if (!m.geometry.userData.uv0) m.geometry.userData.uv0 = uv.array.slice(); else uv.array.set(m.geometry.userData.uv0);
      const sprayed = E && E.edge;
      if (sprayed) edged.push(m);
      for (let f = 0; f < 6; f++) {
        if (sprayed && (f === 2 || f === 3 || f === 5)) continue;
        for (let k = 0; k < 4; k++) {
          const i2 = f * 4 + k;
          if (f === 4) { const u0 = uv.getX(i2), v0 = uv.getY(i2); uv.setXY(i2, U0 + u0 * (U1 - U0), VB + v0 * (VT - VB)); }
          else if (f === 2 || f === 3) uv.setXY(i2, pageSw[0], pageSw[1]);
          else uv.setXY(i2, swatch[0], swatch[1]);
        }
      }
      uv.needsUpdate = true;
    });
    const tex = canvasTex(c, { repeat: false });
    const shine = canvasTex(mc, { repeat: false, srgb: false });
    const mat = std({ map: tex, roughness: 1, metalness: 1, roughnessMap: shine, metalnessMap: shine });
    const old0 = bookMeshes[0] && bookMeshes[0].material, old = Array.isArray(old0) ? old0[4] : old0;
    bookMeshes.forEach((m) => { m.material = mat; });
    for (const m of edged) { const em = edgeMat(m.userData.edition); m.material = [mat, mat, em, em, mat, em]; }
    if (old && old !== mat && old.map) { old.map.dispose(); if (old.roughnessMap) old.roughnessMap.dispose(); old.dispose(); }
    return mat;
  }
  function fill(want = 0) {
  shelfGroup.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material && !Array.isArray(o.material) && o.material.map && o.material !== api.mat && !o.userData.nook) o.material.map.dispose(); } });
  shelfGroup.clear();
  if (api.mat) { api.mat.map.dispose(); api.mat.dispose(); api.mat = null; }
  for (const m of caseMeshes) { wallGroup.remove(m); m.geometry.dispose(); } caseMeshes = [];
  if (caseMat) { caseMat.map.dispose(); caseMat.dispose(); caseMat = null; }
  for (const o of [...wallGroup.children]) { wallGroup.remove(o); if (o.geometry && o.geometry !== plateGeo) o.geometry.dispose(); }
  farMesh = null; plates = []; hiddenPage = -1;
  const g = shelfGroup;
  // brass name plate on the sill, like the app ("16 read")
  const nRead = lib.books.filter((b) => (b.status || 'read') === 'read').length;
  const plate = mesh(new THREE.PlaneGeometry(0.2, 0.034), std({ map: canvasTex(plateTex(`${nRead} read`), { repeat: false }), roughness: 0.35, metalness: 0.6 }), g, { cast: false });
  plate.position.set(0, SILL + 0.0225, ZF + 0.035 / 2 + 0.0185);

  const list = S ? S.order(lib.books) : lib.books.filter((b) => (b.status || 'read') === 'read');
  const secOf = (b) => (S ? S.section(b) : 'F');
  const counts = {}; list.forEach((b) => { const k2 = secOf(b); counts[k2] = (counts[k2] || 0) + 1; });
  const labelled = Object.keys(counts).length > 1;
  const endFor = () => theme.bookend;
  const endW = () => (theme.bookend === 'none' ? 0 : theme.bookend === 'owl' || theme.bookend === 'stones' ? 0.064 : 0.054);
  const innerL = -W / 2 + P + 0.02, innerR = W / 2 - P - 0.02, rowW = innerR - innerL;
  const SC = S ? S.SCALE : 1.2;
  // first the run of books (with a bookend at either end), then lay it onto the shelves
  const seq = [];
  let sec = null;
  seq.push({ kind: 'end', sec: 'read', w: endW() + 0.004, start: true });
  for (const b of list) {
    const h0 = hash(b.id + '|' + b.title);
    const t = S ? S.thick(b) : 0.03;
    const h = (176 + (h0 % 66)) * 0.00118 * SC;
    const d = (0.15 + (h0 % 5) * 0.011) * 1.1;
    const k2 = secOf(b);
    if (k2 !== sec) { seq.push({ kind: 'mark', sec: k2, w: 0 }); sec = k2; }
    seq.push({ kind: 'book', w: t + (S ? S.GAP : 0.0025), b, t, h, d, lean: 0, st: 'read', sec: k2, variant: (h0 >>> 9) % 4 });
  }
  seq.push({ kind: 'end', sec: 'read', w: endW(), flip: true });
  // the book nooks you've earned stand among the books on the first bookcase, spread through its run
  const nooks = nookPicks();
  if (nooks.length) {
    const bookIdx = seq.map((e, i) => (e.kind === 'book' ? i : -1)).filter((i) => i >= 0);
    const span = Math.min(bookIdx.length, 90);
    const at = nooks.map((k, j) => ({ k, i: span ? bookIdx[Math.min(span - 1, Math.floor(((j + 1) * span) / (nooks.length + 1)))] : seq.length - 1 }));
    for (const a of at.reverse()) seq.splice(a.i, 0, { kind: 'nook', key: a.k, w: NOOK_SIZE.w + 0.01, sec: seq[a.i] && seq[a.i].sec });
  }
  // a small library is spread over the first bookcase's shelves, with room for trinkets; past that,
  // its shelves fill and the books carry on to the room's other bookcases
  const total = seq.reduce((s2, e) => s2 + e.w, 0);
  const needed = Math.ceil(total / rowW);
  const multi = needed > ROWS;
  const rowsUsed = multi ? ROWS : Math.min(ROWS, Math.max(needed, Math.ceil(total / (rowW * 0.72))));
  const cap = multi ? rowW : Math.min(rowW, total / rowsUsed + 0.06);
  let k = 0, placed = [];
  const lay = (cap) => {
    let abs = 0, x = innerL; k = 0; placed = [];
    for (; k < seq.length; k++) {
      const e = seq[k];
      if (x + e.w > innerL + cap && x > innerL) {
        if (e.kind === 'end' && e.flip) { placed.push({ ...e, abs, x }); x += e.w; continue; }
        if (abs + 1 >= ROWS) break;
        abs++; x = innerL;
      }
      placed.push({ ...e, abs, x }); x += e.w;
    }
  };
  lay(cap);
  // (spread out, it no longer fits: pack the shelves tight instead)
  if (k < seq.length && cap < rowW) lay(rowW);
  // the rest go onto the room's bookcases, bay by bay
  far = [];
  let si = 0, ri = 0, ax = 0, hidden = 0;
  for (; k < seq.length; k++) {
    const e = seq[k];
    if (e.kind !== 'book') continue;
    while (si < BAYS.length && ax + e.w > BAYS[si].a1 - BAYS[si].a0) { ri++; ax = 0; if (ri >= BAYS[si].ys.length) { si++; ri = 0; } }
    if (si >= BAYS.length) { hidden++; continue; }
    const slot = BAYS[si];
    far.push({ ...e, h: Math.min(e.h, slot.clear - 0.015), slot, si, ri, ax, page: 1 + si });
    ax += e.w;
  }
  const items = placed.map((i) => ({ ...i, row: ROWS - 1 - (i.abs % ROWS) }));
  const all = [...placed.filter((i) => i.kind === 'book').map((i) => ({ b: i.b, page: 0, st: 'read', sec: i.sec })), ...far.map((i) => ({ b: i.b, page: i.page, st: 'read', sec: i.sec }))];

  const bookMeshes = [];
  let lastLabel = -1, lastRow = -1;
  for (const it of items) {
    const y = rowsY[it.row];
    if (it.kind === 'mark') {
      // a small brass label on the plank where each section starts ("Fiction · 40", "500 Science · 6")
      if (labelled && !(it.row === lastRow && it.x - lastLabel < 0.17)) {
        const sx = S ? S.byKey[it.sec] : null, name = it.sec === 'F' ? 'Fiction' : `${it.sec} ${sx ? sx.name : ''}`;
        const lb = mesh(new THREE.PlaneGeometry(0.15, 0.022), std({ map: canvasTex(plateTex(`${name} · ${counts[it.sec]}`, 640, 96), { repeat: false }), roughness: 0.35, metalness: 0.6 }), g, { cast: false });
        lb.position.set(Math.min(it.x + 0.075, innerR - 0.075), y - PLK / 2, ZF + 0.0006);
        lastLabel = it.x; lastRow = it.row;
      }
      continue;
    }
    if (it.kind === 'nook') {
      const p = nookPiece(it.key);
      if (p) {
        const o = p.obj.clone(true); o.position.set(it.x + it.w / 2, y, Math.max(ZB + 0.02 + p.d / 2, ZF - 0.02 - p.d / 2));
        o.rotation.y = (hash(it.key) % 7 - 3) * 0.004;
        o.userData.nookRoot = it.key;
        o.traverse((m2) => { if (m2.isMesh) m2.userData.nook = it.key; }); g.add(o);
      }
      continue;
    }
    if (it.kind === 'end') {
      const kind = endFor();
      if (kind !== 'none') { const e = bookendMesh(kind, M, !!it.flip); g.add(e); e.position.set(it.x + (it.flip ? 0.006 : 0), y, ZF - 0.1); }
      continue;
    }
    const geo = new THREE.BoxGeometry(it.t, it.h, it.d);
    const m = mesh(geo, undefined, g);
    m.position.set(it.x + it.t / 2, y + it.h / 2, ZF - 0.025 - it.d / 2);
    m.userData = { book: it.b, home: m.position.clone(), homeRot: m.rotation.clone(), dyn: true, it, out: new V3(0, 0, 1), page: 0 };
    addRibbon(m, it);
    bookMeshes.push(m);
  }
  // the trinkets picked in Customize, set out in the arch and in the open spots on the shelves
  api.dressed = dress(0, placed, { endW, innerL, innerR });

  // the books further along the walls: one batch, each a plain cloth spine in its own colour
  if (far.length) {
    if (!farTex) { farTex = canvasTex(spineTex({ mkCanvas, rng }), { repeat: false }); farMat = std({ map: farTex, roughness: 0.78 }); }
    farMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), farMat, far.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), up = new V3(0, 1, 0);
    far.forEach((it, i) => {
      const { pos, ry } = farPose(it);
      it.m4 = m4.compose(pos, q.setFromAxisAngle(up, ry), new V3(it.t, it.h, it.d)).clone();
      farMesh.setMatrixAt(i, it.m4); farMesh.setColorAt(i, col.set(colorOf(it.b)[0]));
      it.fi = i;
    });
    farMesh.instanceMatrix.needsUpdate = true; if (farMesh.instanceColor) farMesh.instanceColor.needsUpdate = true;
    farMesh.castShadow = false; farMesh.receiveShadow = true;
    farMesh.userData = { farBooks: true, station: 'shelf' };
    wallGroup.add(farMesh);
    // a brass plate on each bay that holds books, naming what's on it ("Fiction D–G", "500 Science")
    const bySlot = new Map(); for (const it of far) { if (!bySlot.has(it.si)) bySlot.set(it.si, []); bySlot.get(it.si).push(it); }
    for (const [i2, its] of bySlot) {
      const s2 = BAYS[i2], text = S ? S.range(its[0].b, its[its.length - 1].b) : '';
      const pl = new THREE.Mesh(plateGeo, plateMat(text.replace(/\s+/g, ' '))); pl.userData.dyn = true; wallGroup.add(pl);
      const mid = (s2.a0 + s2.a1) / 2, yv = s2.y1 - 0.04, n = s2.front + s2.dir * 0.075;
      if (s2.axis === 'x') { pl.position.set(mid, yv, n); pl.rotation.y = s2.dir > 0 ? 0 : Math.PI; } else { pl.position.set(n, yv, mid); pl.rotation.y = s2.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
      plates.push(pl);
    }
  }

  let mat = null;
  api.paintSet = paintSet;
  function paint() { api.mat = mat = paintSet(bookMeshes); api.painted = fontReady(); }
  Object.assign(api, { meshes: bookMeshes, meshes0: bookMeshes, paint, hidden, count: list.length, order: null, page: 0, pages: 1 + BAYS.length, all, far,
    byId: new Map(bookMeshes.map((m) => [m.userData.book.id, m])) });
  }
  // the bay you're looking at: its books as real books, lettered spines and all (the batch copies hide)
  function showCase(p) {
    for (const m of caseMeshes) { wallGroup.remove(m); m.geometry.dispose(); }
    caseMeshes = [];
    if (caseMat) { caseMat.map.dispose(); caseMat.dispose(); caseMat = null; }
    if (farMesh && hiddenPage > 0) { for (const it of far) if (it.page === hiddenPage) farMesh.setMatrixAt(it.fi, it.m4); farMesh.instanceMatrix.needsUpdate = true; }
    hiddenPage = -1;
    api.page = Math.max(0, Math.min(api.pages - 1, p | 0));
    if (api.page > 0 && farMesh) {
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      for (const it of far) {
        if (it.page !== api.page) continue;
        const { pos, ry, out } = farPose(it);
        const m = mesh(new THREE.BoxGeometry(it.t, it.h, it.d), undefined, wallGroup);
        m.position.copy(pos); m.rotation.y = ry;
        m.userData = { book: it.b, home: pos.clone(), homeRot: m.rotation.clone(), dyn: true, it, out, page: it.page };
        addRibbon(m, it);
        caseMeshes.push(m);
        farMesh.setMatrixAt(it.fi, zero);
      }
      farMesh.instanceMatrix.needsUpdate = true;
      hiddenPage = api.page;
      if (caseMeshes.length) caseMat = paintSet(caseMeshes);
    }
    api.meshes = api.page === 0 ? api.meshes0 : caseMeshes;
    api.byId = new Map([...api.meshes0, ...caseMeshes].map((m) => [m.userData.book.id, m]));
    renderer.shadowMap.needsUpdate = true;
    kick();
  }
  // the room's bays, for browsing: where each is, and how full
  api.slot = (p) => (p > 0 ? BAYS[p - 1] || null : null);
  api.fillOf = (p) => {
    if (p === 0) return api.meshes0.length ? Math.min(1, api.meshes0.reduce((t, m) => t + m.userData.it.t + 0.0025, 0) / (ROWS * 1.5)) : 0;
    const s2 = BAYS[p - 1]; if (!s2) return 0;
    const used = far.filter((it) => it.page === p).reduce((t, it) => t + it.w, 0);
    return Math.min(1, used / ((s2.a1 - s2.a0) * s2.ys.length));
  };
  api.hitPage = (instanceId) => (far[instanceId] ? far[instanceId].page : -1);
  // Arrange: can a piece stand at x on a row of the first bookcase ('arch' or 0–2, bottom up)?
  api.canPlace = (k, row, x, others) => {
    const L = api.layout; if (!L) return false;
    const sz = L.sizes[k]; if (!sz || !Number.isFinite(x)) return false;
    const x0 = x - sz.w / 2, x1 = x + sz.w / 2;
    const placedNow = others || Object.entries(L.arr || {}).filter(([k2]) => k2 !== k && L.sizes[k2]).map(([k2, a]) => ({ k: k2, row: a.row, x0: a.x - L.sizes[k2].w / 2, x1: a.x + L.sizes[k2].w / 2 }));
    if (placedNow.some((q) => q.k !== k && q.row === row && x1 > q.x0 - 0.01 && x0 < q.x1 + 0.01)) return false;
    if (row === 'arch') return Math.abs(x) + sz.w / 2 <= L.RI - 0.02 && sz.h <= L.archRoom(Math.abs(x) + sz.w / 2 * 0.6);
    const r = L.rows.find((q) => q.row === row);
    return !!r && sz.h <= CLEAR && x0 >= r.from - 0.01 && x1 <= r.to + 0.025;
  };
  api.decoGroup = decoGroup;
  api.farMesh = () => farMesh;
  // (the books are shelved once the room's other bookcases are known: see build())

  // one picking target for the whole case (books are picked first)
  const HT = AY + HS + RISE;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, HT, D), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, HT / 2, ZC); hit.userData.station = 'shelf'; scene.add(hit);
  api.setVine = setVine;
  return api;
}

// ---------------------------------------------------------------- the book cart
// A wooden library cart carrying the books you mean to read: upright on its two shelves, spines out,
// the ones marked Up next first. In the cottage it stands against the right-hand wall between the
// tome and the reading chair; in the bigger rooms, by the doors. Tap it for the list.
function buildCart(M, MOD, shelfBooks) {
  const g = new THREE.Group(); g.userData.dyn = true; scene.add(g);
  const place = () => { if (dims.zF > 4) g.position.set(2.45, 0, dims.zF - 1.35); else g.position.set(2.6, 0, -0.74); g.rotation.y = -Math.PI / 2; };   // (its long side faces into the room)
  place();
  // the trolley itself: turned walnut with brass rails and castors, modelled in Blender (tools/cart.py)
  const L = 0.86, Dp = 0.36, SH = [0.5605, 0.2005];                        // the two shelves (tops), top first
  if (MOD.cart) { MOD.cart.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.userData.model = true; if (/walnut/.test(o.material.name)) { o.material.color.set('#c9a284'); o.material.roughness = 0.5; o.material.envMapIntensity = 0.7; } }); g.add(MOD.cart); }
  else for (const y of SH) box(L, 0.025, Dp, M.caseDark, 0, y - 0.0125, 0, g);
  // a little brass plate on the front edge of the top shelf
  const pl = mesh(new THREE.PlaneGeometry(0.15, 0.0225), std({ map: canvasTex(plateTex('To be read', 640, 96), { repeat: false }), roughness: 0.35, metalness: 0.6 }), g, { cast: false });
  pl.position.set(0, SH[0] - 0.034, Dp / 2 - 0.0235);
  // an invisible tap target over the whole cart
  const hit = new THREE.Mesh(new THREE.BoxGeometry(L + 0.2, 1.05, Dp + 0.2), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.52, 0); hit.userData.cart = true; g.add(hit);
  const books = new THREE.Group(); books.userData.dyn = true; g.add(books);
  let mat = null;
  // the books are bound like the ones on the shelves: cloth or leather, title and author in gilt
  function refill() {
    for (const o of [...books.children]) { books.remove(o); o.traverse((m) => { if (m.isMesh && m.userData.book) m.geometry.dispose(); }); }
    if (mat) { if (mat.map) mat.map.dispose(); if (mat.roughnessMap) mat.roughnessMap.dispose(); mat.dispose(); mat = null; }
    const want = wantOrder(lib.books.filter((b) => b.status === 'want'));
    g.visible = want.length > 0;
    if (!want.length || !shelfBooks.paintSet) return;       // (the first bookcase is shelved first: it has the bindery)
    const SH2 = window.TomesteadShelving, list = [], x0 = -L / 2 + 0.05, x1 = L / 2 - 0.05;
    let row = 0, x = x0;
    for (const b of want) {
      const h0 = hash(b.id + '|' + b.title), t = SH2 ? SH2.thick(b) : 0.03, h = Math.min(0.265, (176 + (h0 % 66)) * 0.00118 * 1.05), d = (0.15 + (h0 % 5) * 0.011) * 1.1;
      if (x + t > x1) { row++; x = x0; if (row >= SH.length) break; }
      list.push({ b, t, h, d, row, x, variant: h0 % 4 }); x += t + 0.0015;
    }
    const meshes = list.map((it, i) => {
      const m = mesh(new THREE.BoxGeometry(it.t, it.h, it.d), undefined, books);
      const last = !list[i + 1] || list[i + 1].row !== it.row, room = x1 - it.x - it.t;
      // the last in a row that isn't full leans back on its neighbours, as books on a trolley do
      const a = last && i && list[i - 1].row === it.row && room > 0.09 ? 0.16 : 0;
      const ox = it.x + it.t / 2 + (a ? (Math.sin(a) * it.h) / 2 + (Math.cos(a) - 1) * it.t / 2 : 0);
      m.position.set(ox, SH[it.row] + (Math.cos(a) * it.h + Math.sin(a) * it.t) / 2, Dp / 2 - 0.03 - it.d / 2 - (hash(it.b.id) % 4) * 0.003);
      m.rotation.z = a;
      m.userData = { book: it.b, it, dyn: true };
      return m;
    });
    mat = shelfBooks.paintSet(meshes);
    for (const m of meshes) m.userData = { cart: true, dyn: true, book: null };
    renderer.shadowMap.needsUpdate = true;
  }
  refill();
  return { group: g, refill, place };
}
// the cart's card: the to-read pile, ready to start
function cartCard() {
  const want = wantOrder(lib.books.filter((b) => b.status === 'want'));
  if (!want.length) return;
  const n = want.length, top = want.slice(0, 12);
  openCard(`<div class="eyebrow">On the book cart</div><h2>To read · ${n}</h2>
    <div class="meta">Finish one and it goes up on your shelves, in its place.</div>
    <ul>${top.map((b) => `<li><b>${esc(b.title)}</b>${b.author ? ` · <i>${esc(b.author)}</i>` : ''}${b.upNext ? ' <span class="upnext">Up next</span>' : ''}
      ${HOST ? `<div class="acts"><button type="button" data-act="start" data-id="${esc(b.id)}">Start reading</button><button type="button" class="quiet" data-act="open" data-id="${esc(b.id)}">Open</button></div>` : ''}</li>`).join('')}</ul>
    ${n > top.length ? `<div class="meta">and ${n - top.length} more.</div>` : ''}`, 'cart');
}

// ---------------------------------------------------------------- the desk
// a smaller fire (the family parlour's hearth): the fireside's flame shader on five crossed planes
function smallFire(parent, pos, rotY = 0) {
  const uTime = { value: 0 }, uI = { value: 1 };
  const mat = (seed) => new THREE.ShaderMaterial({
    uniforms: { uTime, uI, uSeed: { value: seed } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uTime, uI, uSeed; varying vec2 vUv;` + NOISE + `
      void main(){ vec2 uv = vUv; float t = uTime * (0.9 + uSeed * 0.07);
        float sway = (fbm(vec2(uv.y * 1.6 - t * 0.9 + uSeed * 3.1, t * 0.35 + uSeed)) - 0.5) * 0.55 * uv.y;
        float x = (uv.x - 0.5 + sway) * 2.0; float w = (1.0 - uv.y * 0.92) * 0.95 + 0.05;
        float shape = 1.0 - smoothstep(0.15, 1.0, abs(x) / w);
        float n = fbm(vec2(x * 1.4 + uSeed * 5.7, uv.y * 2.3 - t * 2.3)); float n2 = fbm(vec2(x * 3.6 - uSeed * 2.3, uv.y * 5.0 - t * 3.4));
        float f = shape * (0.42 + n * 1.05 + n2 * 0.38) - uv.y * 0.95;
        f = smoothstep(0.04, 0.72, clamp(f, 0.0, 1.0)) * smoothstep(0.0, 0.07, uv.y);
        vec3 c = mix(vec3(0.5, 0.05, 0.0), vec3(1.0, 0.36, 0.04), smoothstep(0.04, 0.32, f));
        c = mix(c, vec3(1.0, 0.72, 0.26), smoothstep(0.32, 0.68, f)); c = mix(c, vec3(1.0, 0.9, 0.7), smoothstep(0.82, 1.0, f));
        gl_FragColor = vec4(c * f * uI * 0.85, f * uI * 0.9); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = rotY; parent.add(g);
  for (const [ry, w, h, dx, seed] of [[0, 0.4, 0.46, 0, 1], [0.7, 0.28, 0.38, -0.13, 2], [-0.6, 0.3, 0.4, 0.13, 3], [1.25, 0.22, 0.34, 0.02, 4], [0.3, 0.2, 0.3, -0.22, 5]]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), mat(seed));
    f.rotation.y = ry; f.position.set(dx, 0, 0); f.renderOrder = 8; g.add(f);
  }
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(glowTex(), { repeat: false }), color: '#ff8a32', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
  heart.scale.set(0.6, 0.42, 1); heart.position.set(0, 0.12, 0.02); heart.renderOrder = 7; g.add(heart);
  return { tick(t) { uTime.value = t; }, setI(v) { uI.value = v; } };
}
const NOISE = `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }`;
function buildSteam() {
  // two crossed planes of drifting, curling wisps
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uA: { value: 0.42 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uTime, uA; varying vec2 vUv;` + NOISE + `
      void main(){ vec2 uv = vUv;
        float sway = (fbm(vec2(uv.y*2.0 - uTime*0.4, 3.1)) - 0.5) * 0.7 * uv.y;
        float n = fbm(vec2((uv.x + sway)*4.0, uv.y*3.0 - uTime*0.55));
        float col = smoothstep(0.42, 0.0, abs(uv.x - 0.5 + sway));
        float a = min(1.0, col * smoothstep(0.0, 0.18, uv.y) * pow(1.0 - uv.y, 1.1) * smoothstep(0.3, 0.62, n) * uA * 2.2);
        gl_FragColor = vec4(vec3(0.93, 0.93, 0.95), a); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const g = new THREE.Group(); g.userData.dyn = true;
  for (const ry of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.32).translate(0, 0.16, 0), mat); m.rotation.y = ry; m.userData.dyn = true; m.renderOrder = 7; g.add(m); }
  g.material = mat;
  return g;
}
function shadeTex() {
  const [c, x] = mkCanvas(512, 128);
  x.fillStyle = '#efe2c6'; x.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 64; i++) { x.fillStyle = i % 2 ? 'rgba(120,90,50,.10)' : 'rgba(255,255,255,.10)'; x.fillRect(i * 8, 0, 4, 128); }
  x.fillStyle = '#b8935a'; x.fillRect(0, 0, 512, 6); x.fillRect(0, 122, 512, 6);
  return c;
}

// ---------------------------------------------------------------- the fireplace (left wall, nearer the front)
function buildFireplace(MOD) {
  const g = new THREE.Group(); scene.add(g);
  const M = buildFireplace.M, X = -3.0, Z = 1.68, D = 0.32, W = 1.6, OW = 0.9, OH = 0.75, MH = 1.06;
  // stone surround, brick-lined firebox, slate hearth, wooden mantel
  box(D, MH, (W - OW) / 2, M.stoneSurround, X + D / 2, MH / 2, Z - OW / 2 - (W - OW) / 4, g);
  box(D, MH, (W - OW) / 2, M.stoneSurround, X + D / 2, MH / 2, Z + OW / 2 + (W - OW) / 4, g);
  box(D, MH - OH, OW, M.stoneSurround, X + D / 2, OH + (MH - OH) / 2, Z, g);
  box(0.03, OH, OW, M.firebrick, X + 0.05, OH / 2, Z, g);           // stands just in front of the wall panelling, so the two never overlap
  box(D - 0.07, OH, 0.025, M.firebrick, X + 0.065 + (D - 0.07) / 2, OH / 2, Z - OW / 2 + 0.0125, g);
  box(D - 0.07, OH, 0.025, M.firebrick, X + 0.065 + (D - 0.07) / 2, OH / 2, Z + OW / 2 - 0.0125, g);
  box(D - 0.07, 0.02, OW - 0.05, M.firebrick, X + 0.065 + (D - 0.07) / 2, OH - 0.011, Z, g);
  box(0.72, 0.04, W + 0.3, M.slate, X + 0.36, 0.02, Z, g);
  box(0.44, 0.065, W + 0.26, M.trim, X + 0.22, MH + 0.0325, Z, g);
  box(0.38, 0.035, W + 0.12, M.trim, X + 0.19, MH - 0.0175, Z, g);
  for (const sz of [-1, 1]) box(0.06, 0.12, 0.06, M.trim, X + D + 0.02, MH - 0.07, Z + sz * (W / 2 - 0.08), g);
  // an iron grate with three logs
  for (const dz of [-0.2, 0, 0.2]) box(0.26, 0.015, 0.012, M.iron, X + 0.17, 0.09, Z + dz, g);
  for (const sz of [-1, 1]) box(0.012, 0.09, 0.012, M.iron, X + 0.27, 0.045, Z + sz * 0.26, g);
  // the logs: knotted, uneven split logs with sawn ends (rings, a charred rim), glowing cracks along
  // their undersides that breathe with the fire; two along the grate, two across them, kindling between
  const endMat = std({ map: canvasTex(logEndTex(), { repeat: false }), roughness: 0.9, emissive: '#ff5a14', emissiveMap: canvasTex(logEndGlowTex(), { repeat: false }), emissiveIntensity: 0.6 });
  const barkMat = M.logs.clone();
  barkMat.color = new THREE.Color('#4a382b');
  barkMat.emissive = new THREE.Color('#ff5a12'); barkMat.emissiveMap = canvasTex(emberCracksTex(), { repeat: true }); barkMat.emissiveIntensity = 0.7;
  const LOGS = [
    // x, y, z, radius, length, yaw, pitch, roll, seed
    [X + 0.11, 0.135, Z - 0.02, 0.058, 0.66, 0.06, 0.02, 0, 1],
    [X + 0.23, 0.13, Z + 0.03, 0.052, 0.6, -0.1, -0.03, 0.4, 2],
    [X + 0.15, 0.205, Z - 0.12, 0.044, 0.42, 1.15, 0.22, 0, 3],
    [X + 0.17, 0.21, Z + 0.15, 0.04, 0.4, -1.2, -0.25, 0, 4],
    [X + 0.2, 0.17, Z + 0.01, 0.018, 0.34, 0.7, 0.5, 0, 5],
    [X + 0.14, 0.17, Z - 0.02, 0.015, 0.3, -0.55, -0.4, 0, 6],
  ];
  for (const [x, y, z, r, l, ry, rx, rz, seed] of LOGS) {
    const lg = mesh(logGeometry(r, l, seed), [barkMat, endMat, endMat], g); lg.position.set(x, y, z); lg.rotation.set(rx, ry, rz, 'YXZ');
  }
  // a bed of ash and glowing coals under the logs
  const coal = mesh(new THREE.PlaneGeometry(0.26, 0.66).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(coalTex(), { repeat: false }), color: '#ffffff' }), g, { cast: false });
  coal.position.set(X + 0.17, 0.046, Z);
  const coalMat = std({ color: '#1c0d06', roughness: 0.95, emissive: '#ff4a0e', emissiveIntensity: 1.2 });
  const cr = rng(41), coals = [];
  for (let i = 0; i < 22; i++) {
    const c = mesh(new THREE.IcosahedronGeometry(0.012 + cr() * 0.016, 0), coalMat, g, { cast: false });
    c.position.set(X + 0.08 + cr() * 0.2, 0.05 + cr() * 0.012, Z - 0.28 + cr() * 0.56); c.rotation.set(cr() * 3, cr() * 3, cr() * 3); c.scale.y = 0.6;
    coals.push(c);
  }
  // the flames: seven tongues of fire, each with its own sway and rhythm (a noise shader on crossed
  // planes); deep red at the root, orange, then a pale yellow core, narrowing as they rise
  const uTime = { value: 0 }, uI = { value: 1 };
  const flameShader = (seed) => new THREE.ShaderMaterial({
    uniforms: { uTime, uI, uSeed: { value: seed } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uTime, uI, uSeed; varying vec2 vUv;` + NOISE + `
      void main(){ vec2 uv = vUv; float t = uTime * (0.9 + uSeed * 0.07);
        float sway = (fbm(vec2(uv.y * 1.6 - t * 0.9 + uSeed * 3.1, t * 0.35 + uSeed)) - 0.5) * 0.55 * uv.y;
        float x = (uv.x - 0.5 + sway) * 2.0;
        float w = (1.0 - uv.y * 0.92) * 0.95 + 0.05;
        float shape = 1.0 - smoothstep(0.15, 1.0, abs(x) / w);
        float n = fbm(vec2(x * 1.4 + uSeed * 5.7, uv.y * 2.3 - t * 2.3));
        float n2 = fbm(vec2(x * 3.6 - uSeed * 2.3, uv.y * 5.0 - t * 3.4));
        float f = shape * (0.42 + n * 1.05 + n2 * 0.38) - uv.y * 0.95;
        f = smoothstep(0.04, 0.72, clamp(f, 0.0, 1.0)) * smoothstep(0.0, 0.07, uv.y);
        vec3 c = mix(vec3(0.5, 0.05, 0.0), vec3(1.0, 0.36, 0.04), smoothstep(0.04, 0.32, f));
        c = mix(c, vec3(1.0, 0.72, 0.26), smoothstep(0.32, 0.68, f));
        c = mix(c, vec3(1.0, 0.9, 0.7), smoothstep(0.82, 1.0, f));
        gl_FragColor = vec4(c * f * uI * 0.85, f * uI * 0.9); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const flames = [];
  for (const [ry, w, h, dz, dx, seed] of [[0, 0.5, 0.62, 0, 0.0, 1], [0.7, 0.34, 0.5, -0.17, 0.02, 2], [-0.6, 0.36, 0.54, 0.16, 0.01, 3], [1.25, 0.28, 0.46, 0.02, 0.0, 4],
    [0.25, 0.26, 0.4, -0.3, 0.03, 5], [-0.3, 0.26, 0.42, 0.29, 0.02, 6], [1.2, 0.22, 0.34, 0.06, 0.06, 7]]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), flameShader(seed));
    f.rotation.y = Math.PI / 2 + ry; f.position.set(X + 0.16 + dx, 0.1, Z + dz); f.renderOrder = 8; f.userData.dyn = true; g.add(f); flames.push(f);
  }
  // a soft glow at the heart of the fire
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(glowTex(), { repeat: false }), color: '#ff8a32', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  heart.scale.set(0.75, 0.55, 1); heart.position.set(X + 0.2, 0.22, Z); heart.renderOrder = 7; heart.userData.dyn = true; g.add(heart);
  // sparks drifting up the chimney
  const N = 50, seed = new Float32Array(N * 3), rs = rng(17);
  for (let i = 0; i < N * 3; i++) seed[i] = rs();
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: 14 * dpr }, uO: { value: new THREE.Vector3(X + 0.17, 0.12, Z) } },
    vertexShader: `uniform float uTime, uSize; uniform vec3 uO; varying float vA;
      void main(){ vec3 s = position; float life = fract(s.x + uTime*(0.25 + 0.3*s.y));
        vec3 p = uO + vec3((s.z-0.5)*0.12 + sin(uTime*3.0 + s.y*20.0)*0.02, life*0.65, (s.y-0.5)*0.5 + sin(uTime*2.0 + s.z*9.0)*0.03);
        vA = (1.0 - life) * smoothstep(0.0, 0.1, life);
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_PointSize = uSize*(0.4 + s.z)/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d)*vA; gl_FragColor = vec4(vec3(1.0,0.6,0.2)*a, a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const sparks = new THREE.Points(sg, sparkMat); sparks.frustumCulled = false; sparks.userData.dyn = true; g.add(sparks);
  // firelight: a flickering light and a warm glow on the hearth
  const light = new THREE.PointLight('#ff8c3a', 2, 5.5, 2); light.position.set(X + 0.55, 0.45, Z); g.add(light);
  light.shadow.mapSize.set(isPhone ? 512 : 1024, isPhone ? 512 : 1024); light.shadow.bias = -0.002; light.shadow.normalBias = 0.03; light.shadow.radius = 5; light.shadow.camera.near = 0.15;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(glowTex(), { repeat: false }), color: '#ff9a4a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 }));
  glow.position.set(X + 0.6, 0.046, Z); glow.renderOrder = 4; g.add(glow);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.3, W + 0.2), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(X + 0.4, 0.65, Z); hit.userData.station = 'hearth'; g.add(hit);
  // trinkets on the mantel (the trophies and treasures shelf)
  const MT = MH + 0.065;
  placeModel(MOD.clock, X + 0.2, MT, Z, Math.PI / 2, 1.05);
  for (const sz of [-1, 1]) {
    const cs = MOD.candlestick && (sz < 0 ? MOD.candlestick : MOD.candlestick.clone());
    if (cs) placeModel(cs, X + 0.2, MT, Z + sz * 0.78, 0, 1.15);     // (left unlit: nothing burns on a shelf)
  }
  const vase = placeModel(MOD.vase, X + 0.19, MT, Z - 0.42, 0.3, 0.45);
  // a big painting over the mantel, in the ornate gilt frame
  let art = null;
  if (MOD.painting) {
    art = MOD.painting.clone(true);
    art.traverse((o) => { if (o.isMesh && /canvas/.test(o.material.name)) { o.material = o.material.clone(); o.material.map = null; o.material.color.set('#3a2a1c'); canvasMats.mantel = o.material; o.material.needsUpdate = true; } });
    placeModel(art, X + 0.005, MT + 0.62, Z, Math.PI / 2, 2.25, { cast: false });
  }
  const elephant = placeModel(MOD.elephant, X + 0.2, MT, Z + 0.42, Math.PI / 2 + 0.3, 1.7);
  // the trophies you've earned stand along the mantel (re-made whenever a goal is met)
  const cups = new THREE.Group(); cups.userData.dyn = true; g.add(cups);
  function setTrophies(trophies) {
    cups.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) { o.material.map.dispose(); o.material.dispose(); } } });
    cups.clear();
    const years = Object.keys(trophies || {}).sort();
    const n = years.length;
    // one or two take the places of the vase and the elephant; more line up either side of the clock
    let slots;
    if (n <= 2) slots = [-0.42, 0.42].slice(0, n);
    else {
      const L = Math.ceil(n / 2), R = n - L, span = (k, of, sx) => sx * (0.2 + (k + 0.5) * (0.48 / of));
      slots = [...Array.from({ length: L }, (_, k) => span(k, L, -1)), ...Array.from({ length: R }, (_, k) => span(k, R, 1))];
    }
    // the oldest at the ends, the newest nearest the clock
    slots.sort((a, b) => Math.abs(b) - Math.abs(a));
    const sc = n > 2 ? Math.min(0.85, (0.48 / Math.ceil(n / 2)) / 0.17) : 0.85;
    years.forEach((y, i) => {
      const t = trophyMesh(y, M); t.scale.setScalar(sc);
      t.position.set(X + 0.21, MT, Z + slots[i]);
      t.traverse((o) => { o.userData.dyn = true; if (o.isMesh) o.userData.trophy = y; });
      cups.add(t);
    });
    if (vase) vase.visible = !years.length;
    if (elephant) elephant.visible = years.length < 2;
    renderer.shadowMap.needsUpdate = true;
  }
  // the cat, asleep on the hearth beside the fire (earned at three books)
  const cat = buildCat(); cat.group.position.set(-2.52, 0.04, 2.3); cat.group.rotation.y = 0.5; g.add(cat.group);
  let base = 2;
  return {
    setTrophies, art, cat: cat.group,
    light, setLight(L) { base = mode === 'night' ? 4.2 : 1.6; },
    tick(t) {
      uTime.value = t; sparkMat.uniforms.uTime.value = t;
      const fl = 0.82 + 0.1 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7 + 1.3) * Math.sin(t * 3.3);
      light.intensity = base * fl; glow.material.opacity = (mode === 'night' ? 0.5 : 0.28) * fl;
      // the embers breathe: slower than the flames, a little out of step with them
      const br = 0.75 + 0.25 * Math.sin(t * 1.7) * Math.sin(t * 0.63 + 1.1);
      const night = mode === 'night' ? 1.4 : 1;
      barkMat.emissiveIntensity = 0.32 * br * night; endMat.emissiveIntensity = 0.5 * br * night; coalMat.emissiveIntensity = (0.9 + 0.5 * br) * night;
      heart.material.opacity = 0.45 * fl * (mode === 'night' ? 1.25 : 0.9);
      if (cat.group.visible) cat.tick(t);
    },
  };
}
// ---------------------------------------------------------------- the cat by the fire
// A ginger tabby asleep on the hearth, curled nose to tail with its back to the fire. It breathes,
// and now and then an ear twitches.
// soft fur: shells of the same shape pushed out along the normals, each with a sparser scatter of hair
// tips (alpha-tested), darker at the root, so the outline is fuzzy instead of a hard plastic edge
let strandMap = null;
function strandTex() {
  if (strandMap) return strandMap;
  const [c, x] = mkCanvas(256, 256), r = rng(23), d = x.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = Math.floor(Math.pow(r(), 0.7) * 255); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0);
  strandMap = canvasTex(c, { repeat: true, srgb: false }); strandMap.repeat.set(16, 9); strandMap.magFilter = strandMap.minFilter = THREE.NearestFilter; strandMap.generateMipmaps = false;   // (no mipmaps: averaged, every shell would be all-or-nothing)
  return strandMap;
}
// a ginger tabby's coat, painted from the shape's own coordinates (no UVs, so no stripes bunching at
// the poles of a sphere): rings of darker stripes round the body, a cream belly, a darker back.
// `f` is how many stripes per unit, `belly` whether this part has an underside. Shells add fur.
function tabbyPatch(mat, { f = 9, belly = 1, cream = false, push = 0, shade = 1 } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvOP = position;\ntransformed += objectNormal * ${push.toFixed(5)};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
      .replace('#include <map_fragment>', `
        vec3 p = vOP; vec3 coat;
        if (${cream ? 'true' : 'false'}) coat = vec3(0.80, 0.66, 0.48);   // (linear colours)
        else {
          float n = sin(p.z * ${(f * 0.6).toFixed(2)} + 1.3) * 0.5 + sin(p.y * ${(f * 0.45).toFixed(2)}) * 0.35;
          float band = sin(p.x * ${f.toFixed(2)} + n * 1.6);
          float top = ${belly ? 'smoothstep(-0.55, 0.25, p.y)' : '1.0'};
          float stripe = smoothstep(0.25, 0.7, band) * top;
          coat = mix(vec3(0.80, 0.66, 0.48), vec3(0.60, 0.19, 0.045), top);
          coat = mix(coat, vec3(0.24, 0.055, 0.012), stripe * 0.8);
          coat *= 1.0 - 0.15 * ${belly ? 'smoothstep(0.3, 1.0, p.y)' : '0.0'};
        }
        diffuseColor.rgb *= coat * ${shade.toFixed(3)};`);
  };
  mat.customProgramCacheKey = () => ['tabby', f, belly, cream, push, shade].join(':');
  return mat;
}
// soft fur: shells of the same shape pushed out along the normals, each with a sparser scatter of hair
// tips (alpha-tested), darker at the root, so the outline is fuzzy instead of a hard plastic edge
function furShells(m, opts, len = 0.012, n = isPhone ? 7 : 11) {
  const s = m.scale, avg = (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3, L = len / avg;
  for (let k = 1; k <= n; k++) {
    const f = k / n;
    const mat = tabbyPatch(new THREE.MeshStandardMaterial({ roughness: 1, alphaMap: strandTex(), alphaTest: 0.25 + f * 0.7 }), { ...opts, push: L * f, shade: 0.62 + 0.4 * f });
    const sh = new THREE.Mesh(m.geometry, mat); sh.castShadow = false; sh.receiveShadow = true; sh.userData.dyn = true; m.add(sh);
  }
}
function buildCat() {
  const g = new THREE.Group();
  const furM = (o) => tabbyPatch(new THREE.MeshPhysicalMaterial({ roughness: 0.92, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffd2a0') }), o);
  const fur = furM({ f: 9 }), headFur = furM({ f: 7 }), tailFur = furM({ f: 60, belly: 0 });
  const cream = furM({ cream: true });
  const dark = std({ color: '#2a1810', roughness: 0.7 });
  const pink = std({ color: '#c98278', roughness: 0.6 });
  const blob = (rx, ry, rz, mat, x, y, z, parent = g) => { const m = mesh(new THREE.SphereGeometry(1, 32, 20), mat, parent); m.scale.set(rx, ry, rz); m.position.set(x, y, z); return m; };
  // body and haunch
  const body = blob(0.165, 0.085, 0.13, fur, 0, 0.082, 0);
  const haunch = blob(0.1, 0.08, 0.095, fur, -0.075, 0.09, -0.035);
  const chest = blob(0.065, 0.05, 0.06, cream, 0.085, 0.055, 0.045);
  // front paws, tucked under the chin
  blob(0.03, 0.018, 0.024, cream, 0.155, 0.02, 0.0); blob(0.03, 0.018, 0.024, cream, 0.165, 0.02, 0.05);
  // the tail, wrapped round the front
  const tc = new THREE.CatmullRomCurve3([[-0.15, 0.05, -0.06], [-0.14, 0.03, 0.08], [-0.04, 0.025, 0.145], [0.08, 0.025, 0.15], [0.17, 0.03, 0.1]].map((p) => new THREE.Vector3(...p)));
  const tail = mesh(new THREE.TubeGeometry(tc, 40, 0.022, 10, false), tailFur, g);
  blob(0.022, 0.022, 0.022, dark, 0.17, 0.03, 0.1);
  // the head, resting on its paws, nose tipped down
  const head = new THREE.Group(); head.position.set(0.125, 0.095, 0.045); head.rotation.set(0.22, 0.35, -0.3); head.scale.setScalar(1.2); g.add(head);
  blob(0.062, 0.054, 0.066, headFur, 0, 0, 0, head);
  blob(0.028, 0.022, 0.034, cream, 0.05, -0.016, 0, head);
  blob(0.008, 0.006, 0.01, pink, 0.077, -0.006, 0, head);
  for (const sz of [-1, 1]) {
    const lid = mesh(new THREE.TorusGeometry(0.011, 0.0018, 6, 12, Math.PI), dark, head); lid.position.set(0.054, 0.014, sz * 0.024); lid.rotation.set(0, Math.PI / 2 - sz * 0.35, Math.PI);
  }
  const ears = [];
  for (const sz of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(-0.005, 0.042, sz * 0.036); ear.rotation.set(sz * -0.35, 0, -0.15); head.add(ear);
    const outer = mesh(new THREE.ConeGeometry(0.026, 0.048, 4).translate(0, 0.024, 0), fur, ear); outer.scale.z = 0.45;
    const inner = mesh(new THREE.ConeGeometry(0.017, 0.034, 4).translate(0, 0.017, 0), pink, ear); inner.scale.z = 0.3; inner.position.set(0.006, 0.002, 0);
    ears.push(ear);
  }
  // fur: shells on the body, haunch, chest, head and tail; a few fine whiskers
  furShells(body, { f: 9 }, 0.011); furShells(haunch, { f: 9 }, 0.011); furShells(chest, { cream: true }, 0.01);
  furShells(head.children[0], { f: 7 }, 0.008); furShells(head.children[1], { cream: true }, 0.006);
  furShells(tail, { f: 60, belly: 0 }, 0.012);
  const wh = new THREE.LineBasicMaterial({ color: '#f4ead8', transparent: true, opacity: 0.7 });
  for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) {
    const pts = [new THREE.Vector3(0.068, -0.012, sz * 0.016), new THREE.Vector3(0.1, -0.012 - i * 0.008 + 0.004, sz * (0.05 + i * 0.008)), new THREE.Vector3(0.12, -0.02 - i * 0.012, sz * (0.07 + i * 0.012))];
    head.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(pts).getPoints(8)), wh));
  }
  g.traverse((o) => { o.userData.dyn = true; });
  let nextTwitch = 6;
  return {
    group: g,
    tick(t) {
      const b = Math.sin(t * 1.5);                       // a slow, sleepy breath
      body.scale.y = 0.085 * (1 + 0.035 * b); body.position.y = 0.082 + 0.002 * b;
      haunch.scale.y = 0.08 * (1 + 0.02 * b); chest.scale.y = 0.06 * (1 + 0.04 * b);
      head.position.y = 0.095 + 0.0015 * b;
      if (t > nextTwitch + 0.35) nextTwitch = t + 5 + ((t * 7.31) % 9);
      const tw = t > nextTwitch ? Math.sin(((t - nextTwitch) / 0.35) * Math.PI * 2) * 0.3 : 0;
      ears[1].rotation.x = 0.35 + tw; ears[0].rotation.x = -0.35;
    },
  };
}
// a gold cup with two handles on a little walnut plinth, the year on a brass plate facing the room
function trophyMesh(year, M) {
  const g = new THREE.Group();
  const plinth = mesh(new RoundedBoxGeometry(0.12, 0.045, 0.12, 2, 0.006), M.trim, g); plinth.position.y = 0.0225;
  const plate = mesh(new THREE.PlaneGeometry(0.08, 0.024).rotateY(Math.PI / 2), std({ map: canvasTex(plateTex(String(year), 256, 76), { repeat: false }), roughness: 0.35, metalness: 0.6 }), g, { cast: false });
  plate.position.set(0.0605, 0.0225, 0);
  const cup = new THREE.Group(); cup.position.y = 0.045; cup.rotation.y = Math.PI / 2; g.add(cup);
  mesh(lathe([[0, 0], [0.05, 0], [0.05, 0.016], [0.03, 0.026], [0.011, 0.046], [0.011, 0.09], [0.028, 0.11], [0.06, 0.155], [0.067, 0.205], [0.061, 0.205], [0.019, 0.12], [0, 0.12]], 32), M.gold, cup);
  for (const sx of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(0.032, 0.0055, 8, 20, Math.PI), M.gold, cup); h.rotation.z = sx * -Math.PI / 2; h.position.set(sx * 0.064, 0.17, 0); }
  return g;
}
// a split log: a cylinder pushed in and out by noise (knots, ridges, a slight bend), with its ends as
// separate faces for the sawn-end texture
function logGeometry(r, len, seed) {
  const g = new THREE.CylinderGeometry(r, r * 1.04, len, 18, 10, false);
  const p = g.attributes.position, R = rng(seed * 13 + 1);
  const knots = Array.from({ length: 3 }, () => ({ a: R() * Math.PI * 2, y: (R() - 0.5) * len * 0.8, s: 0.18 + R() * 0.25 }));
  const ridge = 5 + Math.floor(R() * 4), ph = R() * 6.28, bend = (R() - 0.5) * 0.035;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const rr = Math.hypot(x, z); if (rr < 1e-5) continue;
    const a = Math.atan2(z, x);
    let k = 1 + 0.05 * Math.sin(a * ridge + ph + y * 9) + 0.04 * Math.sin(a * 3 + y * 4.3 + ph * 2);
    for (const kn of knots) { const da = Math.atan2(Math.sin(a - kn.a), Math.cos(a - kn.a)), dy = (y - kn.y) / len; k += kn.s * Math.exp(-(da * da) * 10 - dy * dy * 160) * 0.5; }
    const sc = (Math.abs(y) > len / 2 - 1e-4) ? 1 : k;
    p.setXYZ(i, x * sc, y, z * sc + bend * (1 - (2 * y / len) ** 2) * 1.2);
  }
  g.computeVertexNormals();
  return g.rotateX(Math.PI / 2);
}
// a sawn end: growth rings, cracks from the heart, a charred rim
function logEndTex() {
  const [c, x] = mkCanvas(128, 128); const r = rng(5);
  x.fillStyle = '#b58a5a'; x.fillRect(0, 0, 128, 128);
  for (let i = 18; i > 0; i--) { x.strokeStyle = i % 2 ? 'rgba(90,55,28,.45)' : 'rgba(160,115,70,.35)'; x.lineWidth = 2; x.beginPath(); x.arc(64 + (r() - 0.5) * 3, 64 + (r() - 0.5) * 3, i * 3.4, 0, Math.PI * 2); x.stroke(); }
  x.strokeStyle = 'rgba(40,20,8,.7)'; x.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) { const a = r() * 6.28; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * (20 + r() * 40), 64 + Math.sin(a) * (20 + r() * 40)); x.stroke(); }
  const rim = x.createRadialGradient(64, 64, 34, 64, 64, 64); rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(0.6, 'rgba(30,14,6,.75)'); rim.addColorStop(1, 'rgba(10,5,2,1)');
  x.fillStyle = rim; x.fillRect(0, 0, 128, 128);
  return c;
}
function logEndGlowTex() {
  const [c, x] = mkCanvas(128, 128);
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128);
  const g = x.createRadialGradient(64, 64, 44, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, 'rgba(255,120,40,.55)'); g.addColorStop(1, 'rgba(255,80,20,.15)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return c;
}
// glowing cracks in charred bark: a web of fine bright lines on black
function emberCracksTex() {
  const [c, x] = mkCanvas(256, 256); const r = rng(29);
  x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
  x.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    let px = r() * 256, py = r() * 256; const steps = 3 + Math.floor(r() * 5);
    x.strokeStyle = `rgba(255,${110 + Math.floor(r() * 70)},40,${0.35 + r() * 0.45})`; x.lineWidth = 0.6 + r() * 1.4;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < steps; k++) { px += (r() - 0.5) * 30; py += (r() - 0.3) * 22; x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 14; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 10); const cx = r() * 256, cy = r() * 256; x.save(); x.translate(cx, cy); g.addColorStop(0, 'rgba(255,110,30,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-10, -10, 20, 20); x.restore(); }
  return c;
}
function coalTex() {
  const [c, x] = mkCanvas(128, 256);
  x.fillStyle = '#1a0a04'; x.fillRect(0, 0, 128, 256);
  const r = rng(8);
  for (let i = 0; i < 160; i++) {
    const px = r() * 128, py = r() * 256, rad = 3 + r() * 9;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(255,${120 + r() * 100},40,1)`); g.addColorStop(1, 'rgba(120,20,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
  }
  return c;
}

function buildPedestalDesk(M, g, topY) {
  const D = 0.66, L = 1.32, PH = topY - 0.04;
  const top = mesh(new RoundedBoxGeometry(D, 0.04, L, 2, 0.008), M.trim, g); top.position.y = topY - 0.02;
  const inlay = mesh(new THREE.PlaneGeometry(D - 0.14, L - 0.2).rotateX(-Math.PI / 2), std({ map: canvasTex(inlayTex(), { repeat: false }), roughness: 0.55, normalMap: extra.leather ? tile(extra.leather, 0.2, 0.2) : null }), g, { cast: false });
  inlay.position.y = topY + 0.0008;
  for (const sz of [-1, 1]) {
    const z = sz * (L / 2 - 0.21);
    box(D - 0.06, PH - 0.06, 0.4, M.caseDark, 0, 0.06 + (PH - 0.06) / 2, z, g);
    box(D - 0.02, 0.06, 0.42, M.trim, 0, 0.03, z, g);                       // plinth
    const dh = (PH - 0.08) / 3;
    for (let k = 0; k < 3; k++) {
      const y = 0.07 + dh * k + dh / 2;
      box(0.014, dh - 0.016, 0.36, M.caseSide, D / 2 - 0.03 + 0.007, y, z, g);   // drawer front
      const pull = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8).rotateX(Math.PI / 2), M.brass, g); pull.position.set(D / 2 - 0.01, y + dh * 0.15, z);
      for (const pz of [-0.045, 0.045]) { const post = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 6).rotateZ(Math.PI / 2), M.brass, g); post.position.set(D / 2 - 0.018, y + dh * 0.15, z + pz); }
    }
  }
  const midW = L - 0.84;
  box(D - 0.06, 0.1, midW, M.caseDark, 0, PH - 0.05, 0, g);                       // centre drawer
  box(0.014, 0.08, midW - 0.03, M.caseSide, D / 2 - 0.023, PH - 0.05, 0, g);
  const cp = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 8).rotateX(Math.PI / 2), M.brass, g); cp.position.set(D / 2 - 0.008, PH - 0.05, 0);
  box(0.02, PH - 0.2, midW, M.caseDark, -D / 2 + 0.06, 0.1 + (PH - 0.2) / 2, 0, g);  // modesty panel
}
function inlayTex() {
  const [c, x] = mkCanvas(512, 1024);
  x.fillStyle = '#284531'; x.fillRect(0, 0, 512, 1024);
  const r = rng(3);
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '120,160,120'},${r() * 0.06})`; x.fillRect(r() * 512, r() * 1024, 3, 3); }
  x.strokeStyle = '#c9a15b'; x.lineWidth = 5; x.strokeRect(14, 14, 484, 996);
  x.lineWidth = 2; x.strokeRect(28, 28, 456, 968);
  return c;
}
// a flat strip of ribbon or leather following a path (points in the parent's frame), a little above it
function stripGeo(pts, w) {
  const pos = [], idx = [];
  pts.forEach((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    const dx = q.x - o.x, dz = q.z - o.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L * w / 2, nz = dx / L * w / 2;
    pos.push(p.x + nx, p.y, p.z + nz, p.x - nx, p.y, p.z - nz);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const BOOKMARKS = { ribbon: 'Red ribbon', tassel: 'Leather tassel', flower: 'Pressed flower', charm: 'Brass charm', none: 'No bookmark' };
function buildBookmark(G, kind) {
  if (kind === 'none') return;
  // (the open book's frame: x across the spread, z down the page, y up; the gutter at x = 0)
  const V = THREE.Vector3;
  const path = [new V(0.012, 0.036, -0.13), new V(0.016, 0.038, -0.1), new V(0.03, 0.04, 0), new V(0.042, 0.036, 0.1), new V(0.046, 0.028, 0.118), new V(0.047, 0.004, 0.126), new V(0.047, -0.016, 0.128)];
  if (kind === 'flower') {
    // a pressed pansy lying on the right-hand page, its stem toward the gutter
    const petals = [['#5a3a8a', 0.012], ['#7a5ab0', 0.011], ['#e8c94a', 0.009], ['#6a4a9a', 0.011], ['#7a5ab0', 0.01]];
    const fl = new THREE.Group(); fl.position.set(0.085, 0.034, 0.02); fl.rotation.y = 0.4; G.add(fl);
    petals.forEach(([c, r], i) => { const a = (i / petals.length) * Math.PI * 2; const pm = mesh(new THREE.CircleGeometry(r, 16).rotateX(-Math.PI / 2), std({ color: c, roughness: 0.8, side: THREE.DoubleSide }), fl, { cast: false }); pm.position.set(Math.cos(a) * 0.009, 0.0005 * i, Math.sin(a) * 0.009); });
    mesh(new THREE.CircleGeometry(0.004, 10).rotateX(-Math.PI / 2), std({ color: '#f2d27a' }), fl, { cast: false }).position.y = 0.004;
    const st = mesh(stripGeo([new V(0, 0, 0), new V(-0.03, 0, 0.004), new V(-0.06, 0, 0.012)], 0.0016), std({ color: '#6a7a3a', side: THREE.DoubleSide }), fl, { cast: false }); st.position.y = 0.001;
    return;
  }
  const col = kind === 'tassel' ? '#6b3a1e' : kind === 'charm' ? '#1d2a55' : '#9e1b24';
  const strip = mesh(stripGeo(path, kind === 'tassel' ? 0.011 : 0.008), std({ color: col, roughness: kind === 'tassel' ? 0.7 : 0.4, side: THREE.DoubleSide }), G, { cast: true });
  const end = path[path.length - 1];
  if (kind === 'tassel') {
    const t = mesh(new THREE.CylinderGeometry(0.004, 0.007, 0.03, 10), std({ color: '#7a4422', roughness: 0.85 }), G); t.position.set(end.x, end.y - 0.016, end.z);
    mesh(new THREE.TorusGeometry(0.0042, 0.0012, 6, 14).rotateX(Math.PI / 2), std({ color: '#c9a15b', metalness: 1, roughness: 0.3 }), G).position.set(end.x, end.y - 0.004, end.z);
  } else if (kind === 'charm') {
    const c = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.002, 20).rotateX(Math.PI / 2), std({ color: '#c9a15b', metalness: 1, roughness: 0.25 }), G); c.position.set(end.x, end.y - 0.01, end.z + 0.002);
    mesh(new THREE.TorusGeometry(0.0025, 0.0007, 6, 12), std({ color: '#c9a15b', metalness: 1, roughness: 0.25 }), G).position.set(end.x, end.y - 0.001, end.z + 0.002);
  } else {
    // a V cut at the ribbon's end
    strip.geometry.attributes.position.setY(strip.geometry.attributes.position.count - 2, end.y - 0.006); strip.geometry.attributes.position.needsUpdate = true;
  }
}
// an e-reader in its case, lying on the desk with the page you're on: the case's colour, the stickers on
// its frame and a dangle charm from Customize → Desk (lib.theme.ereader)
const EREADER = {
  cases: { clear: { name: 'Clear', c: '#e8eef2', o: 0.35 }, sage: { name: 'Sage', c: '#9caf8f' }, blush: { name: 'Blush', c: '#e3b5b5' }, lilac: { name: 'Lilac', c: '#b7a6d6' }, black: { name: 'Black', c: '#222124' }, cream: { name: 'Cream', c: '#ece2cf' } },
  stickers: { none: 'None', stars: 'Moons and stars', florals: 'Wildflowers', gothic: 'Gothic', cottage: 'Cottage', bookish: 'Book stack' },
  charms: { none: 'None', moon: 'Crescent moon', star: 'Star', book: 'Tiny book', heart: 'Heart', bow: 'Bow' },
};
function stickerTex(set) {
  const [c, x] = mkCanvas(512, 512); x.clearRect(0, 0, 512, 512);
  const r = rng(hash(set));
  const draw = {
    stars: (cx, cy, s) => { x.fillStyle = '#f2d27a'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? s * 0.4 : s; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); },
    moon: (cx, cy, s) => { x.fillStyle = '#f5e6b8'; x.beginPath(); x.arc(cx, cy, s, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx + s * 0.45, cy - s * 0.2, s * 0.85, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; },
    flower: (cx, cy, s, col) => { x.fillStyle = col; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; x.beginPath(); x.ellipse(cx + Math.cos(a) * s * 0.55, cy + Math.sin(a) * s * 0.55, s * 0.45, s * 0.3, a, 0, Math.PI * 2); x.fill(); } x.fillStyle = '#f2d27a'; x.beginPath(); x.arc(cx, cy, s * 0.25, 0, Math.PI * 2); x.fill(); },
    bat: (cx, cy, s) => { x.fillStyle = '#1b1a1d'; x.beginPath(); x.moveTo(cx - s, cy); x.quadraticCurveTo(cx - s * 0.5, cy - s * 0.6, cx, cy - s * 0.1); x.quadraticCurveTo(cx + s * 0.5, cy - s * 0.6, cx + s, cy); x.quadraticCurveTo(cx + s * 0.4, cy - s * 0.1, cx, cy + s * 0.3); x.quadraticCurveTo(cx - s * 0.4, cy - s * 0.1, cx - s, cy); x.fill(); },
    rose: (cx, cy, s) => { x.fillStyle = '#7b1e2b'; x.beginPath(); x.arc(cx, cy, s * 0.7, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#4a0f19'; x.lineWidth = s * 0.12; for (let k = 1; k < 4; k++) { x.beginPath(); x.arc(cx, cy, s * 0.18 * k, k, k + 4); x.stroke(); } },
    mushroom: (cx, cy, s) => { x.fillStyle = '#efe4c9'; x.fillRect(cx - s * 0.2, cy, s * 0.4, s * 0.6); x.fillStyle = '#b02a1f'; x.beginPath(); x.ellipse(cx, cy, s * 0.7, s * 0.45, 0, Math.PI, 0); x.fill(); x.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(cx - s * 0.35 + k * s * 0.35, cy - s * 0.22, s * 0.08, 0, Math.PI * 2); x.fill(); } },
    books: (cx, cy, s) => { const cols = ['#7b1e2b', '#2f5a3a', '#1f2a52', '#c99a3c']; cols.forEach((cl, k) => { x.fillStyle = cl; x.fillRect(cx - s + k * s * 0.5, cy - s * (0.5 + (k % 2) * 0.2), s * 0.45, s * (1.3 + (k % 2) * 0.2)); }); },
  };
  const sets = { stars: ['stars', 'moon', 'stars', 'moon', 'stars'], florals: ['flower', 'flower', 'flower', 'flower'], gothic: ['bat', 'rose', 'moon', 'bat', 'rose'], cottage: ['mushroom', 'flower', 'mushroom', 'flower'], bookish: ['books', 'stars', 'books', 'flower'] }[set] || [];
  const fcol = ['#e8a0b4', '#9c8cc9', '#f2f2f2', '#e8c94a', '#a8c6e8'];
  // stickers sit around the frame: the bottom bar and the corners (the screen stays clear)
  const spots = [[90, 470], [200, 478], [330, 472], [440, 466], [60, 60], [460, 40], [470, 300], [40, 280]];
  sets.forEach((k, i) => { const [sx, sy] = spots[i % spots.length]; x.save(); x.translate(sx, sy); x.rotate((r() - 0.5) * 0.6); x.translate(-sx, -sy); x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 3; draw[k](sx, sy, 22 + r() * 10, fcol[i % fcol.length]); x.restore(); });
  return canvasTex(c, { repeat: false });
}
function buildEreader(G, er, cur) {
  const W = 0.118, L = 0.165, T = 0.009;
  const cs = EREADER.cases[er.case] || EREADER.cases.clear;
  // the device: a dark slab with its screen showing the page you're on
  const body = mesh(new RoundedBoxGeometry(W, T * 0.8, L, 3, 0.004), std({ color: '#1c1c1f', roughness: 0.5 }), G); body.position.y = T * 0.4;
  const [pc, px] = mkCanvas(256, 360);
  px.fillStyle = '#e7e4dc'; px.fillRect(0, 0, 256, 360);
  px.fillStyle = '#3a3a3a'; px.font = '15px Georgia, serif';
  px.fillText(String(cur ? cur.title : 'Your library').slice(0, 26), 20, 34);
  for (let ln = 0; ln < 15; ln++) px.fillRect(20, 56 + ln * 19, 216 - ((ln * 37) % 50), 3);
  if (cur) { px.font = '11px Georgia, serif'; px.fillText(`${Math.min(100, Math.round(Number(cur.progress) || 0))}%`, 20, 348); }
  const screen = mesh(new THREE.PlaneGeometry(W - 0.02, L - 0.035).rotateX(-Math.PI / 2), std({ map: canvasTex(pc, { repeat: false }), roughness: 0.85, emissive: '#ffffff', emissiveMap: canvasTex(pc, { repeat: false }), emissiveIntensity: 0.08 }), G, { cast: false });
  screen.position.set(0, T * 0.8 + 0.0004, -0.006);
  // the case: a thin shell around it (clear, or a colour), its stickers on the frame
  const shell = mesh(new RoundedBoxGeometry(W + 0.016, T, L + 0.016, 3, 0.007), std({ color: cs.c, roughness: cs.o ? 0.1 : 0.55, transparent: !!cs.o, opacity: cs.o || 1, depthWrite: !cs.o }), G, { cast: true });
  shell.position.y = T / 2 - 0.0006; shell.scale.y = 0.75;
  if (er.stickers && er.stickers !== 'none') {
    const st = mesh(new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), std({ map: stickerTex(er.stickers), transparent: true, alphaTest: 0.2, roughness: 0.5 }), G, { cast: false });
    st.position.y = T * 0.8 + 0.0008;
  }
  // a dangle charm from the top corner: a short beaded strand and the charm itself
  if (er.charm && er.charm !== 'none') {
    const gold = std({ color: '#d9b25c', metalness: 1, roughness: 0.25 }), V = THREE.Vector3;
    const beads = [new V(W / 2 - 0.004, 0.006, -L / 2 + 0.006), new V(W / 2 + 0.012, 0.004, -L / 2 + 0.002), new V(W / 2 + 0.024, 0.002, -L / 2 + 0.012), new V(W / 2 + 0.03, 0.002, -L / 2 + 0.026)];
    const cols = ['#e8a0b4', '#f2f2f2', '#9c8cc9', '#f2d27a'];
    beads.forEach((b, i) => mesh(new THREE.SphereGeometry(0.0022, 10, 8), std({ color: cols[i % cols.length], roughness: 0.2 }), G, { cast: false }).position.copy(b));
    const end = beads[beads.length - 1].clone().add(new V(0.004, 0, 0.012));
    let charm;
    if (er.charm === 'moon') { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.008, 0.6, Math.PI * 2 - 0.6, false); sh.absarc(0.004, 0, 0.006, Math.PI * 2 - 0.9, 0.9, true); charm = new THREE.ExtrudeGeometry(sh, { depth: 0.0015, bevelEnabled: false }); }
    else if (er.charm === 'star') { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 0.0035 : 0.008; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } charm = new THREE.ExtrudeGeometry(sh, { depth: 0.0015, bevelEnabled: false }); }
    else if (er.charm === 'heart') { const sh = new THREE.Shape(); sh.moveTo(0, -0.007); sh.bezierCurveTo(-0.012, 0.0, -0.005, 0.009, 0, 0.004); sh.bezierCurveTo(0.005, 0.009, 0.012, 0.0, 0, -0.007); charm = new THREE.ExtrudeGeometry(sh, { depth: 0.0015, bevelEnabled: false }); }
    else if (er.charm === 'bow') { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-0.009, 0.006); sh.lineTo(-0.009, -0.006); sh.lineTo(0, 0); sh.lineTo(0.009, 0.006); sh.lineTo(0.009, -0.006); sh.lineTo(0, 0); charm = new THREE.ExtrudeGeometry(sh, { depth: 0.002, bevelEnabled: false }); }
    else charm = new THREE.BoxGeometry(0.011, 0.003, 0.014);
    const cm = mesh(charm, er.charm === 'bow' ? std({ color: '#d77f98', roughness: 0.4 }) : gold, G);
    cm.position.copy(end); if (er.charm !== 'book') cm.rotation.x = -Math.PI / 2;
  }
}
function buildDesk(M, woodH, MOD) {
  const g = new THREE.Group(); scene.add(g);
  // a pedestal writing desk with a tooled leather top
  g.position.set(-2.655, 0, -0.6);
  const TOP = 0.736;
  buildPedestalDesk(M, g, TOP + 0.022);
  // the lamp's light (lit only when there's a desk lamp among the things on the desk)
  const lampLight = new THREE.PointLight('#ffb35c', 0, 3.2, 2); g.add(lampLight);
  let lampBase = 0, hasLamp = false;
  // the book you're reading, open
  const reading = lib.books.find((b) => b.status === 'reading') || null;
  const open = new THREE.Group(); g.add(open); open.userData.dyn = true; open.position.set(0.06, TOP + 0.024, 0.0); open.rotation.y = -Math.PI / 2;   // (set aside while a book from the shelf lies here)
  const [cb] = reading ? colorOf(reading) : ['#6E1F24'];
  box(0.36, 0.008, 0.25, std({ color: cb, roughness: 0.6 }), 0, 0.004, 0, open);
  const pageMat = std({ map: canvasTex(pageTex(reading), { repeat: false }), roughness: 0.9 });
  const pg = new THREE.PlaneGeometry(0.34, 0.23, 24, 1).rotateX(-Math.PI / 2);
  const pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) { const px = pp.getX(i); pp.setY(i, 0.012 + 0.02 * Math.sin(Math.min(1, Math.abs(px) / 0.17) * Math.PI * 0.5) * (1 - Math.abs(px) / 0.34) - (Math.abs(px) < 0.01 ? 0.006 : 0)); }
  pg.computeVertexNormals();
  const pages = mesh(pg, pageMat, open, { cast: false }); pages.userData.deskBook = true;
  // the things on the desk (Customize → Reading table), set out as you'd keep them sitting here:
  // the lamp at a back corner, tall things at the back, books behind the open book, the cup by your
  // right hand, small flat things by your left. (+x is toward the chair; your right is −z.)
  const SLOTS = { backR: [-0.17, -0.46], backL: [-0.19, 0.47], backM: [-0.17, 0.24], frontR: [0.17, -0.45], frontL: [0.18, 0.35] };
  const deco = new THREE.Group(); deco.userData.dyn = true; g.add(deco);
  let deskToken = 0;
  async function dressDesk() {
    const token = ++deskToken;
    const picks = deskPicks();
    const pieces = await Promise.all(picks.map((k) => loadPiece(DESK3D[k].file, DESK3D[k]).catch(() => null)));
    if (token !== deskToken) return;
    deco.clear(); hasLamp = false;
    const rnd = rng(hash('desk|' + picks.join('|')));
    const free = new Set(Object.keys(SLOTS));
    picks.forEach((k, i) => {
      const p = pieces[i]; if (!p) return;
      const slot = DESK3D[k].slots.find((sl) => free.has(sl)) || [...free][0];
      if (!slot) return;
      free.delete(slot);
      // facing the chair, turned a little; the lamp leans its shade over the book
      const yaw = Math.PI / 2 + (k === 'lamp' ? (slot === 'backR' ? Math.PI + 1.3 : Math.PI - 1.3) : (rnd() - 0.5) * 0.5);
      const fx = Math.abs(p.w * Math.cos(yaw)) + Math.abs(p.d * Math.sin(yaw)), fz = Math.abs(p.w * Math.sin(yaw)) + Math.abs(p.d * Math.cos(yaw));
      // keep it on the desk top
      const x = THREE.MathUtils.clamp(SLOTS[slot][0], -0.31 + fx / 2, 0.31 - fx / 2), z = THREE.MathUtils.clamp(SLOTS[slot][1], -0.64 + fz / 2, 0.64 - fz / 2);
      const o = p.obj.clone(true); o.position.set(x, TOP + 0.022, z); o.rotation.y = yaw; deco.add(o);
      if (DESK3D[k].light) { hasLamp = true; lampLight.position.set(x + 0.06, TOP + 0.022 + p.h * 0.8, z + (slot === 'backR' ? 0.08 : -0.08)); }
    });
    lampLight.intensity = hasLamp ? lampBase : 0;
    renderer.shadowMap.needsUpdate = true;
    kick();
  }
  // ---- an e-reader on the desk while you read an ebook (Customize → Desk): in its case, with stickers
  // and a dangle charm; and a bookmark in the paper book (a ribbon, a leather tassel, a pressed flower or
  // a brass charm)
  const ereader = new THREE.Group(); ereader.userData.dyn = true; ereader.position.set(0.07, TOP + 0.022, 0.02); ereader.rotation.y = -Math.PI / 2 - 0.12; g.add(ereader);
  const mark = new THREE.Group(); mark.userData.dyn = true; open.add(mark);
  let eSig = '';
  function dressReader() {
    const cur = lib.books.find((b) => b.status === 'reading') || null, th = lib.theme || {}, er = th.ereader || {};
    const show = er.show === 'always' || (er.show !== 'never' && cur && cur.format === 'ebook');
    const sig = JSON.stringify([show, er, cur && cur.id, cur && cur.title, th.bookmark || 'ribbon']);
    if (sig === eSig) return;
    eSig = sig;
    ereader.clear(); mark.clear();
    ereader.visible = !!show; open.visible = !show;
    if (show) buildEreader(ereader, er, cur);
    else buildBookmark(mark, th.bookmark || 'ribbon');
    renderer.shadowMap.needsUpdate = true; kick();
  }
  dressDesk();
  dressReader();
  // a green upholstered desk chair (Poly Haven) tucked up to the desk, or a simple Windsor chair
  if (MOD.deskchair) placeModel(MOD.deskchair, -1.98, 0, -0.6, -Math.PI / 2, 1);
  const chair = new THREE.Group(); if (!MOD.deskchair) g.add(chair); chair.position.set(0.68, 0, 0); chair.rotation.y = Math.PI / 2;
  const seat = mesh(new RoundedBoxGeometry(0.44, 0.04, 0.42, 2, 0.015), M.trim, chair); seat.position.y = 0.46;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const l = mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.47, 10), M.trim, chair); l.position.set(sx * 0.17, 0.225, sz * 0.15); l.rotation.set(sz * 0.08, 0, -sx * 0.08);
  }
  for (let i = 0; i < 6; i++) { const sp = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8), M.trim, chair); sp.position.set(-0.15 + i * 0.06, 0.69, 0.19); sp.rotation.x = -0.1; }
  const crest = mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 24, Math.PI * 0.55), M.trim, chair);
  crest.rotation.set(-0.1, 0, Math.PI * 0.225); crest.position.set(0, 0.68, 0.21); crest.scale.set(1, 0.5, 1);
  // tap target
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.7, 0); hit.userData.station = 'desk'; g.add(hit);
  return {
    reading, openBook: open, dress() { dressDesk(); dressReader(); }, sync: dressReader, restore() { eSig = ''; dressReader(); }, ereader,
    setLight(l) { lampBase = l; lampLight.intensity = hasLamp ? l : 0; },
    tick() {},
  };
}
function pageTex(b) {
  const [c, x] = mkCanvas(1024, 692);
  x.fillStyle = '#efe3c8'; x.fillRect(0, 0, 1024, 692);
  const gfold = x.createLinearGradient(440, 0, 584, 0);
  gfold.addColorStop(0, 'rgba(0,0,0,0)'); gfold.addColorStop(0.5, 'rgba(60,40,20,.28)'); gfold.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gfold; x.fillRect(440, 0, 144, 692);
  x.fillStyle = '#3a2a1c'; x.textAlign = 'center';
  x.font = 'italic 34px "IM Fell English", Georgia, serif';
  x.fillText(b ? String(b.title).slice(0, 34) : 'Chapter One', 256, 86);
  x.font = '26px "IM Fell English", Georgia, serif';
  x.fillText(b && b.author ? String(b.author).slice(0, 40) : '', 256, 124);
  const r = rng(21);
  x.fillStyle = 'rgba(58,42,28,.55)';
  for (const [x0, y0] of [[70, 170], [574, 70]]) {
    for (let l = 0; l < (y0 === 70 ? 19 : 15); l++) {
      let px = x0 + (l === 0 ? 36 : 0);
      while (px < x0 + 380) { const w = 14 + r() * 46; x.fillRect(px, y0 + l * 30, Math.min(w, x0 + 380 - px), 7); px += w + 9; }
    }
  }
  return c;
}
function glowTex() {
  const [c, x] = mkCanvas(128, 128);
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,240,210,.9)'); g.addColorStop(0.25, 'rgba(255,200,120,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return c;
}

// ---------------------------------------------------------------- the magic tome
// a tube along a curve whose radius follows r(t), with UVs in meters (for bark)
function taperTube(curve, segs, radial, r) {
  const frames = curve.computeFrenetFrames(segs, false), len = curve.getLength();
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, P = curve.getPointAt(t), N = frames.normals[i], B = frames.binormals[i], rad = r(t);
    for (let j = 0; j <= radial; j++) {
      const v = (j / radial) * Math.PI * 2, c = Math.cos(v), sn = Math.sin(v);
      const n = new THREE.Vector3().addScaledVector(N, c).addScaledVector(B, sn).normalize();
      pos.push(P.x + n.x * rad, P.y + n.y * rad, P.z + n.z * rad); nor.push(n.x, n.y, n.z); uv.push((j / radial) * 0.25, t * len);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g.toNonIndexed();
}
// The tome stands on a carved walnut lectern (models/lectern.glb, modelled in Blender: room/tools/lectern.py,
// Poly Haven's American Walnut Veneer): cross feet on bun feet, a turned column with a brass collar and a
// sloping desk with a ledge. A short stack of old books and an unlit brass lantern wait at its foot
// (Poly Haven's Encyclopedia Set and Lantern 01, the shelf trinkets' files). TJ, Dec 16: the twisted-root
// stand is kept for the wizard's observatory (rootStand(), not used in this room).
function buildTome(M, MOD = {}) {
  const g = new THREE.Group(); scene.add(g);
  g.position.set(2.25, 0, 0.1); g.rotation.y = -1.1;
  if (MOD.lectern) {
    const L = MOD.lectern; g.add(L);
    L.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.model = true; o.userData.station = 'tome'; } });
  } else {
    // (if the model can't load: a plain turned walnut post and desk)
    mesh(lathe([[0, 0], [0.2, 0], [0.2, 0.05], [0.08, 0.09], [0.05, 0.2], [0.035, 0.75], [0.07, 0.84], [0, 0.86]]), M.trim, g);
    const stand = box(0.5, 0.03, 0.38, M.trim, 0, 0, 0, g); stand.position.set(0, 0.905, 0); stand.rotation.x = 0.32;
  }
  for (const [path, spec, x, z, ry] of [['trinkets/bookstack', {}, 0.36, -0.12, 0.5], ['trinkets/oillantern', { h: 0.3 }, -0.3, 0.2, -0.4]]) {
    loadPiece(path, spec).then((p) => { if (!p) return; const o = p.obj.clone(true); o.position.set(x, 0, z); o.rotation.y = ry; o.traverse((m) => { if (m.isMesh) m.userData.station = 'tome'; }); g.add(o); renderer.shadowMap.needsUpdate = true; kick(); }).catch(() => {});
  }
  // the tome: two halves hinged on the spine
  const tome = new THREE.Group(); g.add(tome); tome.position.set(0, 0.93, 0.0); tome.rotation.x = 0.32; tome.userData.dyn = true;
  const glyphs = canvasTex(glyphTex(), { repeat: false });
  const pageMat = std({ color: '#cfc2a2', roughness: 0.9, emissive: '#7fc4ff', emissiveMap: glyphs, emissiveIntensity: 0.6 });
  const halves = [];
  for (const sx of [-1, 1]) {
    const h = new THREE.Group(); tome.add(h); h.userData.dyn = true;
    const cover = mesh(new THREE.BoxGeometry(0.21, 0.014, 0.3), M.tomeLeather, h, { cast: false }); cover.position.x = sx * 0.105;
    const block = mesh(new THREE.BoxGeometry(0.195, 0.03, 0.28), [M.paper, M.paper, pageMat, M.paper, M.paper, M.paper], h, { cast: false });
    block.position.set(sx * 0.1, 0.022, 0);
    // face UVs: show only this half of the glyph page
    const uv = block.geometry.attributes.uv;
    for (let k = 8; k < 12; k++) uv.setX(k, sx < 0 ? uv.getX(k) * 0.5 : 0.5 + uv.getX(k) * 0.5);
    for (const cz of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(0.03, 0.016, 0.03), M.gold, h, { cast: false }); c.position.set(sx * 0.195, 0.001, cz * 0.135); }
    h.userData.sx = sx; halves.push(h);
    h.traverse((o) => { o.userData.tome = true; o.userData.dyn = true; });
  }
  // rune rings that hover above it
  const ringTex = canvasTex(runeRingTex(), { repeat: false });
  const ringMat = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: '#9fd0ff' });
  const rings = [0.34, 0.24].map((r, i) => {
    const m = mesh(new THREE.RingGeometry(r * 0.78, r, 64).rotateX(-Math.PI / 2), ringMat, g, { cast: false, recv: false });
    m.position.y = 1.18 + i * 0.1; m.userData.dyn = true; return m;
  });
  const light = new THREE.PointLight('#9db8ff', 1, 3.2, 2); light.position.set(0, 1.55, 0.25); g.add(light);
  // sparks rising in a slow spiral
  const N = 140, seed = new Float32Array(N * 3);
  const r = rng(99);
  for (let i = 0; i < N; i++) { seed[i * 3] = r(); seed[i * 3 + 1] = r(); seed[i * 3 + 2] = r(); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  sg.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: 30 * dpr }, uA: { value: 1 }, uBoost: { value: 0 } },
    vertexShader: `uniform float uTime, uSize, uBoost; attribute vec3 seed; varying float vA;
      void main(){ float life = fract(seed.x + uTime*(0.06+0.05*seed.y)*(1.0+uBoost*2.0));
        float a = seed.z*6.283 + life*5.0; float rad = 0.08 + 0.22*seed.y*(1.0-life*0.5);
        vec3 p = vec3(cos(a)*rad, 0.98 + life*(0.7+0.5*uBoost), sin(a)*rad);
        vA = smoothstep(0.0,0.15,life)*(1.0-life);
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_PointSize = uSize*(0.5+seed.y)/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uA; varying float vA;
      void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d)*vA*uA; gl_FragColor = vec4(vec3(0.7,0.85,1.0)*a, a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const sparks = new THREE.Points(sg, sparkMat); sparks.frustumCulled = false; g.add(sparks);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 12), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.8; hit.userData.station = 'tome'; g.add(hit);
  let openTo = 0.32, open = 0.32, boost = 0, base = 1, asleep = false;
  return {
    group: g,
    setLight(v) { base = v; },
    // before your first finished book the tome lies closed and dark (it still answers if you ask)
    sleep(on) { asleep = !!on; rings.forEach((r) => { r.visible = !asleep; }); sparks.visible = !asleep; if (asleep) openTo = -0.02; else if (openTo < 0) openTo = 0.32; },
    wake() { if (asleep) return; openTo = 0.06; boost = 1; },
    rest() { openTo = asleep ? -0.02 : 0.32; },
    tick(t, dt) {
      open += (openTo - open) * Math.min(1, dt * 3);
      boost = Math.max(0, boost - dt * 0.25);
      for (const h of halves) h.rotation.z = h.userData.sx * open;
      rings[0].rotation.y = t * 0.25 * (1 + boost * 3); rings[1].rotation.y = -t * 0.4 * (1 + boost * 3);
      const glow = 0.8 + 0.2 * Math.sin(t * 1.7) + boost;
      ringMat.opacity = (mode === 'night' ? 0.9 : 0.55) * Math.min(1.3, glow);
      pageMat.emissiveIntensity = asleep ? 0 : (mode === 'night' ? 0.8 : 0.7) * glow;
      light.intensity = asleep ? 0 : base * glow;
      sparkMat.uniforms.uTime.value = t; sparkMat.uniforms.uBoost.value = boost;
      sparkMat.uniforms.uA.value = mode === 'night' ? 1 : 0.6;
    },
    setDpr(d) { sparkMat.uniforms.uSize.value = 30 * d; },
  };
}
// branches that root into the floor, twist together and open out to cradle a book: the old tome stand,
// kept for the wizard's observatory (a Patron room style)
export function rootStand(M, g) {
  const r0 = rng(31);
  const branches = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r0() * 0.4, tw = 1.5 + r0() * 0.5, out = 0.3 + r0() * 0.18;
    const P = (rad, y, da) => new THREE.Vector3(Math.cos(a + da) * rad, y, Math.sin(a + da) * rad);
    const curve = new THREE.CatmullRomCurve3([P(out + 0.12, 0.0, -0.25), P(out, 0.025, 0), P(0.2, 0.09, 0.35), P(0.075, 0.32, tw * 0.45), P(0.055, 0.55, tw * 0.75),
      P(0.07, 0.7, tw), P(0.11 + r0() * 0.03, 0.79, tw + 0.3), P(0.14 + r0() * 0.03, 0.815, tw + 0.5)]);
    branches.push(taperTube(curve, 90, 10, (t) => 1.35 * (t < 0.14 ? 0.01 + 0.042 * (t / 0.14) : t < 0.55 ? 0.052 - 0.016 * ((t - 0.14) / 0.41) : 0.036 - 0.026 * ((t - 0.55) / 0.45))));
  }
  mesh(mergeGeometries(branches, false), M.bark, g);
  const stand = box(0.44, 0.03, 0.32, M.trim, 0, 0, 0, g); stand.position.set(0, 0.905, 0); stand.rotation.x = 0.32;
}
function glyphTex() {
  const [c, x] = mkCanvas(512, 256);
  x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256);
  const r = rng(42);
  x.strokeStyle = '#fff'; x.lineWidth = 2.2; x.lineCap = 'round';
  for (const ox of [0, 256]) {
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 6; col++) {
        const cx = ox + 36 + col * 34, cy = 30 + row * 32;
        x.globalAlpha = 0.4 + r() * 0.6;
        x.beginPath();
        for (let k = 0; k < 3; k++) { const a = r() * 6.28; x.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); x.lineTo(cx + Math.cos(a + 2 + r()) * 9, cy + Math.sin(a + 2 + r()) * 9); }
        if (r() < 0.4) x.arc(cx, cy, 4 + r() * 4, 0, 6.28);
        x.stroke();
      }
    }
  }
  x.globalAlpha = 1;
  return c;
}
function runeRingTex() {
  const [c, x] = mkCanvas(512, 512);
  x.translate(256, 256);
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3;
  x.beginPath(); x.arc(0, 0, 250, 0, 7); x.stroke();
  x.beginPath(); x.arc(0, 0, 206, 0, 7); x.stroke();
  const r = rng(77);
  x.lineWidth = 2.5;
  for (let i = 0; i < 28; i++) {
    x.save(); x.rotate((i / 28) * Math.PI * 2); x.translate(0, -228);
    x.beginPath();
    for (let k = 0; k < 3; k++) { const a = r() * 6.28; x.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); x.lineTo(Math.cos(a + 2.2) * 9, Math.sin(a + 2.2) * 9); }
    x.stroke(); x.restore();
  }
  return c;
}
function roundRugTex() {
  const [c, x] = mkCanvas(512, 512);
  x.fillStyle = '#1b2440'; x.fillRect(0, 0, 512, 512);
  x.translate(256, 256);
  for (const [rad, col, w] of [[244, '#c79a4b', 8], [222, '#3a2350', 18], [190, '#c79a4b', 3], [120, '#2b3a66', 60], [60, '#c79a4b', 4]]) {
    x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(0, 0, rad, 0, 7); x.stroke();
  }
  for (let i = 0; i < 12; i++) { x.save(); x.rotate(i * Math.PI / 6); x.fillStyle = '#c79a4b'; x.beginPath(); x.moveTo(0, -150); x.lineTo(8, -170); x.lineTo(0, -186); x.lineTo(-8, -170); x.fill(); x.restore(); }
  return c;
}

// ---------------------------------------------------------------- a potted plant
function buildPlant(M, px, pz) {
  const g = new THREE.Group(); scene.add(g); g.position.set(px, 0, pz);
  mesh(lathe([[0, 0], [0.16, 0], [0.2, 0.36], [0.22, 0.38], [0.22, 0.42], [0, 0.42]]), M.terracotta, g);
  const soil = mesh(new THREE.CircleGeometry(0.2, 20).rotateX(-Math.PI / 2), M.dark, g, { cast: false }); soil.position.y = 0.4;
  const r = rng(13);
  const leafG = new THREE.SphereGeometry(0.1, 10, 6);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, lift = 0.3 + r() * 0.8, out = 0.08 + r() * 0.22;
    const stem = mesh(new THREE.CylinderGeometry(0.004, 0.006, lift + 0.1, 5), M.leaf, g, { recv: false });
    stem.position.set(Math.cos(a) * out * 0.5, 0.42 + (lift + 0.1) / 2, Math.sin(a) * out * 0.5);
    stem.rotation.set(Math.sin(a) * out, 0, -Math.cos(a) * out);
    const l = mesh(leafG, M.leaf, g);
    l.scale.set(0.45, 0.14, 1.3);
    l.position.set(Math.cos(a) * out * 1.4, 0.42 + lift + 0.05, Math.sin(a) * out * 1.4);
    l.rotation.set(0.3 + r() * 0.5, -a + Math.PI / 2, 0.2);
  }
}

// ---------------------------------------------------------------- light through the window
function buildBeam(WIN, dir) {
  // a soft volume of light: a stack of thin sheets through the beam (rather than its four outer faces, which
  // drew hard-edged wedges where they met the walls and curtains). Each sheet is masked by where its light
  // came through the window, feathered at the edges, so the beam has no outline at all.
  const L = 3.9, F = 0.22, N = 7, pos = [], along = [];
  const quad = (a, b) => { const fa = a.clone().addScaledVector(dir, L), fb = b.clone().addScaledVector(dir, L);
    for (const [v, t] of [[a, 0], [b, 0], [fb, 1], [a, 0], [fb, 1], [fa, 1]]) { pos.push(v.x, v.y, v.z); along.push(t); } };
  const P = (y, z) => new THREE.Vector3(-3.0, y, z);
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const y = WIN.y0 + (WIN.y1 - WIN.y0) * t, z = WIN.z0 + (WIN.z1 - WIN.z0) * t;
    quad(P(y, WIN.z0 - F), P(y, WIN.z1 + F));
    quad(P(WIN.y0 - F, z), P(WIN.y1 + F, z));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Vector3(1, 0.8, 0.5) }, uA: { value: 0.14 }, uTime: { value: 0 }, uDir: { value: dir },
      uWin: { value: new THREE.Vector4(WIN.y0, WIN.y1, WIN.z0, WIN.z1) }, uN: { value: N } },
    vertexShader: `attribute float along; varying float vAl; varying vec3 vW;
      void main(){ vAl = along; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uColor, uDir; uniform vec4 uWin; uniform float uA, uTime, uN; varying float vAl; varying vec3 vW;
      void main(){
        float fade = pow(1.0 - vAl, 1.6) * smoothstep(0.0, 0.1, vAl + 0.02);
        vec3 q = vW - uDir*((vW.x + 3.0)/uDir.x);   // where this bit of light came through the window
        float m = smoothstep(uWin.x - 0.05, uWin.x + 0.22, q.y) * (1.0 - smoothstep(uWin.y - 0.22, uWin.y + 0.05, q.y))
                * smoothstep(uWin.z - 0.05, uWin.z + 0.22, q.z) * (1.0 - smoothstep(uWin.w - 0.22, uWin.w + 0.05, q.z));
        float shafts = 0.65 + 0.35*sin(q.z*13.0 + 1.3*sin(q.y*5.0)) * sin(q.z*5.3 - q.y*2.1 + 0.7);
        float shimmer = shafts * (0.9 + 0.1*sin(q.z*9.0 + uTime*0.35));
        float a = uA * 0.16 * m * fade * shimmer; gl_FragColor = vec4(uColor*a, a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; m.userData.dyn = true;
  scene.add(m);
  return m;
}
function buildMotes(WIN, dir) {
  const N = isPhone ? 260 : 420, seed = new Float32Array(N * 3), r = rng(5);
  for (let i = 0; i < N; i++) { seed[i * 3] = -2.95 + r() * 3.4; seed[i * 3 + 1] = r() * 2.7; seed[i * 3 + 2] = -2.3 + r() * 3.0; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDir: { value: dir }, uWin: { value: new THREE.Vector4(WIN.y0, WIN.y1, WIN.z0, WIN.z1) },
      uSize: { value: 7 * dpr }, uColor: { value: new THREE.Vector3(1, 0.9, 0.7) }, uA: { value: 1 } },
    vertexShader: `uniform float uTime, uSize; uniform vec3 uDir; uniform vec4 uWin; varying float vA;
      void main(){ vec3 s = position; vec3 p = s;
        p.y = mod(s.y - uTime*0.012*(0.5+fract(s.x*7.31)), 2.7) + 0.05;
        p.x += sin(uTime*0.21 + s.z*5.0)*0.06; p.z += cos(uTime*0.17 + s.x*4.0)*0.06;
        float k = (p.x + 3.0)/uDir.x; vec3 q = p - uDir*k;
        float inB = step(0.0,k)*step(uWin.x,q.y)*step(q.y,uWin.y)*step(uWin.z,q.z)*step(q.z,uWin.w);
        float tw = 0.55 + 0.45*sin(uTime*1.7 + s.x*31.0 + s.z*17.0);
        vA = mix(0.07, 1.0, inB) * tw;
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_PointSize = uSize*(0.6+fract(s.z*13.7))*(1.0+inB*0.6)/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uA; varying float vA;
      void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d)*vA*uA*0.8; gl_FragColor = vec4(uColor*a, a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const p = new THREE.Points(g, mat); p.frustumCulled = false; p.userData.dyn = true; p.renderOrder = 6;
  scene.add(p);
  return p;
}

// ---------------------------------------------------------------- camera stations
const STATIONS = {
  // the dollhouse: the whole room from outside, its ceiling and two walls lifted away, on a long lens
  house: { p: [9.6, 9.0, 11.0], t: [-0.3, 0.5, -0.2], w: 9.4, h: 6.8, max: 90, fov: 24, free: true },
  // in the room: standing out on the rug, near the middle of the room (not by the door, where a look
  // round put you inside the wreath)
  room: { p: [0.75, 1.65, 1.55], t: [-0.75, 1.1, -1.9], w: 4.4, h: 2.6, max: 3.8 },
  shelf: { p: [0, 1.4, -0.95], t: [0, 1.2, -2.4], w: 1.25, h: 1.0, max: 2.15 },
  desk: { p: [-1.25, 1.55, 0.55], t: [-2.65, 0.82, -0.6], w: 1.5, h: 1.2, max: 2.4 },
  // the cottage's front wall: the door and the painting beside it
  frontdoor: { p: [0.3, 1.55, 0.4], t: [-0.6, 1.45, 3.6], w: 3.6, h: 2.4, max: 4.5 },
  hearth: { p: [-0.5, 1.45, 2.3], t: [-2.7, 0.95, 1.6], w: 2.1, h: 2.0, max: 2.9 },
  tome: { p: [0.6, 1.6, 0.95], t: [2.25, 1.08, 0.1], w: 1.3, h: 1.4, max: 2.4 },
  // the reader's sky over the tome, face on
  sky: { p: [1.2, 1.72, 0.1], t: [2.98, 1.75, 0.1], w: 1.1, h: 1.36, max: 2.4 },
  nook: { p: [0.55, 1.45, -0.1], t: [2.05, 0.72, -1.8], w: 1.5, h: 1.2, max: 2.7 },
  // Customize (app.js CZ_VIEW): each thing being changed, framed so you can see it change
  czwalls: { p: [-0.6, 1.6, 2.6], t: [1.2, 1.45, -1.6], w: 3.6, h: 2.4, max: 5.2 },
  czpanels: { p: [-0.5, 1.35, 1.5], t: [1.75, 0.72, -2.3], w: 2.9, h: 1.7, max: 4.4 },
  czfloor: { p: [0.2, 2.1, 2.5], t: [0.1, 0, 0.0], w: 3.4, h: 2.0, max: 4.0 },
  czrug: { p: [0, 2.3, 2.2], t: [0, 0, -0.3], w: 3.0, h: 1.9, max: 4.0 },
  czchair: { p: [0.35, 1.45, 0.15], t: [1.85, 0.6, -1.9], w: 1.5, h: 1.25, max: 2.8 },
  czcurtains: { p: [0.2, 1.6, -0.1], t: [-2.95, 1.6, -0.6], w: 2.5, h: 2.1, max: 4.0 },
  czmantel: { p: [-0.6, 1.72, 1.68], t: [-2.98, 1.7, 1.68], w: 1.75, h: 1.3, max: 3.4 },
  cznook: { p: [1.75, 1.7, -0.6], t: [1.85, 1.76, -2.69], w: 1.35, h: 1.0, max: 2.7 },
  czdoor: { p: [-1.3, 1.65, 1.4], t: [-1.55, 1.7, 3.6], w: 1.5, h: 1.1, max: 3.2 },
  // the morning paper on the armchair (the daily question), seen from in front of the chair
  paper: { p: [1.3, 1.22, -1.18], t: [1.72, 0.34, -1.98], w: 0.52, h: 0.48, max: 1.5 },
  // (the cat on the hearth, for when it arrives)
  catview: { p: [-1.65, 0.85, 2.75], t: [-2.5, 0.15, 2.25], w: 0.9, h: 0.7, max: 1.6 },
  // (the painting above the reading corner, for when it arrives)
  nookart: { p: [1.55, 1.6, -0.55], t: [1.85, 2.0, -2.69], w: 1.3, h: 1.1, max: 2.6 },
  case: { p: [0, 1.2, 0.4], t: [0, 1.12, -2.5], w: 2.0, h: 2.25, max: 4.2 },
  // reading mode: the armchair, the oil lamp and the tea from across the rug, sitting in the top of
  // the screen above the reading-mode controls
  read: { p: [-0.1, 1.8, 0.75], t: [2.0, 0.3, -2.2], w: 2.2, h: 1.5, max: 4.6 },
};
// ---------------------------------------------------------------- the room grows (growth.js)
// How big the room is and what's in it follow what your reading has earned (the app keeps it in
// your settings). The lab page can try any size: ?tier=study|library|hall (everything earned).
const Grow = window.TomesteadGrowth || null;
const ALL_EARNED = { tome: 1, vine: 1, cat: 1, rug: 1, mantel: 1, display: 1, ottoman: 1, authors: 1, nook: 1, damask: 1, roomStudy: 1, roomLibrary: 1, roomHall: 1 };
function earnedNow() {
  if (!HOST) { const t = params.get('tier'), drop = { study: ['roomStudy', 'roomLibrary', 'roomHall'], den: ['roomLibrary', 'roomHall'], library: ['roomHall'] }[t] || []; return Object.fromEntries(Object.entries(ALL_EARNED).filter(([k]) => !drop.includes(k))); }
  return lib.earned || {};
}
// what the room shows: earned, minus anything still waiting for its moment of arrival
let pendingArrive = [];
const shown = (k) => !!earnedNow()[k] && !pendingArrive.includes(k);
function tierNow() {
  const e = earnedNow(), pick = (lib.theme && lib.theme.roomSize) || 'auto';
  const ok = (k) => !!e[k] && !pendingArrive.includes(k);
  const top = ok('roomHall') ? 'hall' : ok('roomLibrary') ? 'library' : ok('roomStudy') ? 'den' : 'study';
  const order = ['study', 'den', 'library', 'hall'];
  // (a smaller room can be picked only while its shelves still hold every finished book)
  const SH = window.TomesteadShelving, fits = (k) => !HOST || !SH || SH.pack(SH.order(lib.books), k).all;
  return pick !== 'auto' && order.indexOf(pick) >= 0 && order.indexOf(pick) <= order.indexOf(top) && fits(pick) ? pick : top;
}
// the dollhouse and the doorway view, for each size of room
let dims = { x: 3, zB: -2.7, zF: 3.6, H: 3, top: 3 };
function applyTierStations(sh) {
  dims = sh.dims;
  const T = sh.tier;
  Object.assign(STATIONS.house, T === 'hall' ? { p: [11.5, 13.5, 21.0], t: [-0.4, 3.9, 3.6], w: 12.5, h: 15.8, max: 120 }
    : T === 'library' ? { p: [10.6, 11.0, 15.5], t: [-0.4, 2.1, 1.7], w: 10.8, h: 9.6, max: 100 }
    : T === 'den' ? { p: [10.6, 9.6, 15.2], t: [-0.4, 1.0, 1.7], w: 10.4, h: 7.6, max: 100 }
    : { p: [9.6, 9.0, 11.6], t: [-0.3, 0.5, 0.2], w: 9.4, h: 7.2, max: 90 });
  // standing in the room: a good two metres in from the front wall, out where you can look all round
  Object.assign(STATIONS.room, T === 'hall' ? { p: [1.3, 1.7, 7.6], t: [-0.25, 3.1, -1.5], w: 4.4, h: 2.6, max: 11.2 }
    : T === 'library' ? { p: [1.2, 1.7, 3.9], t: [-0.45, 2.35, -1.6], w: 4.4, h: 2.6, max: 7.6 }
    : T === 'den' ? { p: [1.2, 1.65, 3.9], t: [-0.45, 1.25, -1.6], w: 4.4, h: 2.6, max: 7.6 }
    : { p: [0.75, 1.65, 1.55], t: [-0.75, 1.1, -1.9], w: 4.4, h: 2.6, max: 3.8 });
  // the cottage's painting by the front door
  canvasMats.door = sh.doorArt || null;
  if (canvasMats.door) hangPainting('door');
}
// a cover for the display case: the plain cloth one at once, the real picture once it loads
function coverMaterial(b, aspect) {
  const mat = std({ map: canvasTex(plainCover(b, aspect), { repeat: false }), roughness: 0.5 });
  coverImage(b).then((img) => { if (!img) return; const old = mat.map; mat.map = canvasTex(artCover(img, aspect), { repeat: false }); mat.needsUpdate = true; old.dispose(); kick(); });
  return mat;
}
// the family room's painting: the first family painting, otherwise a landscape
async function familyPaintingImage() {
  const fam = HOST && HOST.family ? HOST.family() : null;
  let url = null;
  if (HOST && HOST.familyPainting && lib.theme && lib.theme.paintings) {
    // the parlour's own pick (Customize → Paintings → Family parlour) comes first
    const own = lib.theme.paintings.parlour;
    if (own === 'mine' && HOST.paintingPhoto) url = await HOST.paintingPhoto('parlour').catch(() => null);
    else if (PAINTINGS.includes(own)) url = asset(`tex/paintings/${own}.webp`);
    const k = [own, lib.theme.paintings.mantel, lib.theme.paintings.nook].find((v) => String(v || '').startsWith('fam:'));
    if (!url && k) url = HOST.familyPainting(k.slice(4));
  }
  if (!url && fam && fam.paintings && fam.paintings.length) url = fam.paintings[0];
  if (!url) url = asset('tex/paintings/pastoral.webp');
  return loadImg(url);
}
const cam = { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), dist: 2, yaw: 0, pitch: 0, vyaw: 0, vpitch: 0, vx: 0 };
let station = 'room', tween = null;
// home is the dollhouse, or standing in the room: your pick, remembered on this device
// Where the app opens and where the Room button goes: inside the room, unless you've switched it to
// the dollhouse with the swap button (a newer key, so everyone starts inside once; growing still
// flies out to the dollhouse to show the bigger room)
const HOME_KEY = 'tomestead.roomhome.v2';
// the opening sweep: how close to the room it starts (a share of the dollhouse distance), how long
const INTRO_SIDE = Number(params.get('side')) || 0.55, INTRO_DOWN = Number(params.get('down')) || 0.45, INTRO_WIDE = Number(params.get('wide')) || 16, INTRO_SECS = Number(params.get('secs')) || 5.2;
const camQ0 = () => !HOST && params.get('cam');
const SLOWMO = (!HOST && Number(params.get('slowmo'))) || 1;
if (!HOST) window.__tw = () => (tween ? +Math.min(1, tween.t).toFixed(3) : -1);
if (!HOST) window.__scene = () => scene;
let homeView = (() => { try { return localStorage.getItem(HOME_KEY) === 'house' ? 'house' : 'room'; } catch { return 'room'; } })();
const home = () => homeView;
const isHome = (st) => st === 'house' || st === 'room';
function setHome(v) { homeView = v === 'house' ? 'house' : 'room'; try { localStorage.setItem(HOME_KEY, homeView); } catch {} }
const baseFov = () => (portrait() ? 62 : 50);
const fovFor = (name) => (STATIONS[name] && STATIONS[name].fov) || baseFov();
function pressStation(name) {
  document.querySelectorAll('.stations button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.go === name || (b.dataset.go === 'room' && isHome(name)))));
}
// Customize covers part of the screen (a panel on the right, or a sheet along the bottom on phones):
// the camera frames each view inside the clear part, and the rest of the room carries on under the panel
let inset = { r: 0, b: 0 }, customizing = false;
const viewW = () => Math.max(1, innerWidth - inset.r), viewH = () => Math.max(1, innerHeight - inset.b);
function portrait() { return viewW() / viewH() < 1; }
// (an iPad's places bar and cards stand a little taller: room.css)
const padMQ = matchMedia('(pointer: coarse) and (min-width: 700px) and (min-height: 600px)');
const footX = () => (padMQ.matches ? 34 : 0);
let shelfSpan = null, shelfY = null;
function framing(name) {
  const s = STATIONS[name];
  const p = new THREE.Vector3(...s.p), t = new THREE.Vector3(...s.t);
  const dir = t.clone().sub(p); const base = dir.length(); dir.normalize();
  const fov = fovFor(name), vt = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const hf = 2 * Math.atan(vt * camera.aspect);
  if (name === 'house') return houseFraming(s, t, dir, vt, hf);
  if (name === 'mailbox') return { pos: p, dir, dist: base };   // (out on the path, as placed: not pulled back inside the house)
  const need = Math.max(s.w / 2 / Math.tan(hf / 2), s.h / 2 / vt);
  const d = Math.min(s.max, Math.max(base, need));
  const pos = t.clone().addScaledVector(dir, -d);
  if (name === 'shelf' && world && world.books.page > 0) return bayFraming(world.books.slot(world.books.page));
  if (name === 'shelf' && shelfSpan) return shelfFraming(dir);
  pos.x = THREE.MathUtils.clamp(pos.x, -2.75, 2.75); pos.z = Math.min(pos.z, (where === 'family' ? 2.05 : dims.zF - (name === 'room' ? 2.0 : 0.1)));
  return { pos, dir: t.clone().sub(pos).normalize(), dist: t.distanceTo(pos) };
}
// The dollhouse sits in the clear band between the header and what's along the bottom (the stations,
// and the Reading now card), not just the middle of the screen
function houseFraming(s, t, dir, vt, hf) {
  const H = viewH();
  const top = customizing ? 0.03 : Math.min(0.35, topInset() / H);
  const reserve = customizing ? 12 : 84 + footX() + (nowBook() && portrait() && HOST ? 170 : 0);
  const bot = Math.max(top + 0.35, (H - reserve) / H), band = bot - top, mid = (top + bot) / 2;
  const d = Math.max(s.w / 2 / Math.tan(hf / 2), s.h / 2 / vt / band);
  const vh = 2 * d * vt;
  const up = new THREE.Vector3().crossVectors(new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(), dir).normalize();
  const aim = t.clone().addScaledVector(up, (mid - 0.5) * vh);
  const pos = aim.clone().addScaledVector(dir, -d);
  return { pos, dir: dir.clone(), dist: d };
}
// The bookcase view: close enough that spines are readable and easy to tap on a phone, with every
// shelf of books between the controls at the top and the station bar at the bottom. When the books
// are wider than the screen, drag to slide along them (the view starts on the last book you touched).
// how far down the screen the controls at the top reach (the app's header, toolbar, timer and goals; or the test page's bar)
function topInset() {
  let y = 64;
  for (const sel of ['.topbar', '.toolbar', '#timerChip', '#roomGoals']) {
    const el = HOST ? document.querySelector(sel) : null;
    if (el && !el.hidden && el.offsetParent !== null) y = Math.max(y, el.getBoundingClientRect().bottom + 6);
  }
  return y;
}
function shelfFraming(dir) {
  const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), ht = vt * camera.aspect;
  const H = viewH(), top = customizing ? 0.04 : Math.min(0.3, topInset() / H), bot = Math.max(top + 0.4, (H - (customizing ? 16 : world && world.books.pages > 1 ? 178 + footX() : 132 + footX())) / H);
  const band = bot - top, mid = (top + bot) / 2;
  const [x0, x1] = shelfSpan, [y0, y1] = shelfY;
  const dV = (y1 - y0 + 0.08) / band / 2 / vt;
  const dW = Math.min(x1 - x0, portrait() ? 0.66 : 1.25) / 2 / ht;
  const d = THREE.MathUtils.clamp(Math.max(dV, dW), 0.75, STATIONS.shelf.max);
  const wv = 2 * d * ht, vh = 2 * d * vt;
  let tx;
  if (x1 - x0 <= wv - 0.1) tx = (x0 + x1) / 2;
  else {
    const m = world && world.books.meshes.length ? meshAt(Math.max(0, browseIdx)) : null;
    tx = THREE.MathUtils.clamp(m ? m.userData.home.x : x0, x0 + wv / 2 - 0.05, x1 - wv / 2 + 0.05);
  }
  // aim a little below the books so they sit in the middle of the clear band
  const t = new THREE.Vector3(tx, (y0 + y1) / 2 - (0.5 - mid) * vh, STATIONS.shelf.t[2]);
  const pos = t.clone().addScaledVector(dir, -d);
  shelfBaseY = pos.y;
  return { pos, dir: dir.clone(), dist: d };
}
// One of the room's other bays, square on: every shelf of it between the controls at the top and the
// bar at the bottom, as close as that allows
function bayFraming(s) {
  if (!s) return framing('room');
  const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), ht = vt * camera.aspect;
  const H = viewH(), top = Math.min(0.3, topInset() / H), bot = Math.max(top + 0.4, (H - 178 - footX()) / H);
  const band = bot - top, mid = (top + bot) / 2;
  const y0 = s.ys[s.ys.length - 1] - 0.03, y1 = s.y1 + 0.03;          // (the brass plate on top too)
  const dV = (y1 - y0) / band / 2 / vt, dW = (s.a1 - s.a0 + 0.16) / 2 / ht;
  // (as far back as the room allows, on a wide screen)
  const room = s.axis === 'x' ? (s.dir > 0 ? dims.zF - s.front : s.front - dims.zB) : (s.dir > 0 ? dims.x - s.front : s.front + dims.x);
  const d = THREE.MathUtils.clamp(Math.max(dV, dW), 0.7, Math.max(1, room - 0.3));
  const out = s.axis === 'x' ? new THREE.Vector3(0, 0, s.dir) : new THREE.Vector3(s.dir, 0, 0);
  const along = (s.a0 + s.a1) / 2, vh = 2 * d * vt;
  const t = s.axis === 'x' ? new THREE.Vector3(along, (y0 + y1) / 2 - (0.5 - mid) * vh, s.front) : new THREE.Vector3(s.front, (y0 + y1) / 2 - (0.5 - mid) * vh, along);
  const pos = t.clone().addScaledVector(out, d);
  return { pos, dir: out.clone().negate(), dist: d };
}
// how far the view can slide along the shelf, and up and down it (null when everything already fits on
// the screen). The view frames the shelves that hold books; the trinkets, keepsakes and the arch above
// and below them are a drag away (TJ, Dec 16: "I can't scroll on the shelf to see my trinkets").
let shelfBaseY = null, decoBox = null, decoSig = '';
function decoBounds() {
  const dg = world && world.books.decoGroup;
  if (!dg || !dg.children.length) return null;
  const sig = dg.children.length + ':' + dg.children[0].uuid;
  if (sig !== decoSig) { decoSig = sig; dg.updateMatrixWorld(true); decoBox = new THREE.Box3().setFromObject(dg); }
  return decoBox.isEmpty() ? null : decoBox;
}
function shelfPan() {
  if (!shelfSpan || (world && world.books.page > 0)) return null;
  const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), ht = vt * camera.aspect;
  const dist = Math.max(0.3, cam.pos.z - STATIONS.shelf.t[2]);
  const wv = 2 * dist * ht, vh = 2 * dist * vt;
  let [x0, x1] = shelfSpan;
  const db = decoBounds();
  if (db) { x0 = Math.min(x0, db.min.x - 0.04); x1 = Math.max(x1, db.max.x + 0.04); }
  const x = x1 - x0 > wv - 0.1;
  // up and down: from where the books were framed, far enough to bring the highest and lowest pieces in
  let ylo = null, yhi = null;
  if (db && shelfY && shelfBaseY !== null) {
    const H = viewH(), top = Math.min(0.3, topInset() / H), bot = Math.max(top + 0.4, (H - 132 - footX()) / H);
    const room = (bot - top) * vh;                                 // the clear band's height at the shelf
    const up = Math.max(0, db.max.y + 0.04 - shelfY[1]), down = Math.max(0, shelfY[0] - (db.min.y - 0.04));
    const span = Math.max(db.max.y + 0.04, shelfY[1]) - Math.min(db.min.y - 0.04, shelfY[0]);
    if (span > room - 0.02 && (up > 0.02 || down > 0.02)) { ylo = shelfBaseY - down; yhi = shelfBaseY + up; }
  }
  if (!x && ylo === null) return null;
  return { x, lo: x ? x0 + wv / 2 - 0.05 : cam.pos.x, hi: x ? x1 - wv / 2 + 0.05 : cam.pos.x, ylo, yhi, perPx: wv / viewW() };
}
// people who ask their phone for less motion get short, flat moves and no flicks
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const haptic = (k) => { if (window.TomesteadHaptic) window.TomesteadHaptic(k); };
function go(name, dur = 1.5, { arrive = true } = {}) {
  if (!outBook && name !== station) haptic('select');
  if (name !== 'mailbox' && doorA > 0) swingDoor(false);
  if (name !== 'shelf' && asideNow.length) { for (const o of asideNow) o.visible = true; asideNow = []; }
  if (outBook && outBook.phase === 'held') dropOutBook();     // going somewhere else: the book you're holding goes home
  if (outBook) return;              // the book is open: closing it brings you back
  closeCard();
  if (pulled) { pulled.userData.anim = -1; pulled = null; }
  glide(name, dur, arrive);
  if (name === 'shelf') clearView();
  if (name !== 'tome' && world) world.tome.rest();
  // an empty bookcase shows the dashed "Your first book goes here" spot instead of a card (overlays())
  if (name === 'shelf' && world && (world.books.meshes.length || !HOST)) shelfHint();
}
// just the camera move
function glide(name, dur, arrive) {
  if ((famStation(name) ? 'family' : 'main') !== where) { crossTo(name, arrive); return; }
  if (calm.matches) dur = Math.min(dur, 0.35);
  if (station === 'house' && !tween) bakeOrbit();
  const outer = name === 'house' || station === 'house';
  if (outer) dur = Math.max(dur, calm.matches ? 0.35 : 1.9);   // stepping in or out takes a breath longer
  station = name; cam.vx = 0;
  pressStation(name);
  const to = framing(name); to.fov = fovFor(name);
  tween = { t: 0, dur, flat: calm.matches || name === 'house', from: { pos: cam.pos.clone(), dir: lookDir(), dist: cam.dist, fov: camera.fov }, to, arrive: arrive ? name : null };
  // Into or out of the dollhouse the camera never looks away from the room: it keeps its eye on a
  // point that slides from where it was looking to where it's going, and swings around that point
  // while the distance shrinks (or grows) smoothly
  if (outer) {
    const f = tween.from;
    const fT = f.pos.clone().addScaledVector(f.dir, f.dist), tT = to.pos.clone().addScaledVector(to.dir, to.dist);
    const fO = f.pos.clone().sub(fT), tO = to.pos.clone().sub(tT);
    const fD = Math.max(0.05, fO.length()), tD = Math.max(0.05, tO.length());
    fO.divideScalar(fD); tO.divideScalar(tD);
    tween.aim = { fT, tT, fO, fD, tD, q: new THREE.Quaternion().setFromUnitVectors(fO, tO) };
  }
  cam.yaw = 0; cam.pitch = 0; cam.vyaw = 0; cam.vpitch = 0;
  shelfTools();
}
// arriving somewhere opens what's there, so nobody has to guess to tap the desk or the fire
function arrived(name) {
  if (name !== station || !HOST || outBook || !$('card').hidden || document.querySelector('dialog[open]')) return;
  // a place's card arrives folded small, so you can see what you came to look at; tap it to open
  peekNext = true;
  if (name === 'desk') deskCard();
  else if (name === 'hearth') hearthCard();
  else if (name === 'tome') tomeCard();
  else if (name === 'sky') skyCard();
  else if (name === 'display') displayCard();
  else if (name === 'authors') authorsCard();
  else if (name === 'family') familyCard();
  else if (/^fam\d$/.test(name)) famPersonCard(Number(name.slice(3)));
  else if (name === 'paper') { peekNext = false; triviaCard(); } // the day's question opens in full
  else if (name === 'mailbox') { peekNext = false; openMailbox(); }
  else if (isHome(name)) { peekNext = false; if (!growIntro()) firstRun(); }
  peekNext = false;
  setTimeout(playArrival, 400);
}
// a word on how the shelf works, the first few visits
const HINT_KEY = 'tomestead.shelfhint';
function shelfHint() {
  let n = 0; try { n = Number(localStorage.getItem(HINT_KEY)) || 0; } catch {}
  if (n >= 3) return;
  try { localStorage.setItem(HINT_KEY, String(n + 1)); } catch {}
  showHint('Tap a spine to pull it out · tap it again to read it', 4200, 1400);
}
let hintTimer = 0;
function showHint(text, ms, delay = 0) {
  setTimeout(() => {
    const h = $('hint'); h.textContent = text; h.classList.add('show');
    clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.remove('show'), ms);
  }, delay);
}
const TOUR_KEY = 'tomestead.tour.v1';
const tourSeen = () => { try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return true; } };
const markTour = () => { try { localStorage.setItem(TOUR_KEY, '1'); } catch {} };
// a brand-new library gets a welcome; everyone gets a short tour once
function firstRun() {
  if (!HOST) return;
  if (!lib.books.length) return welcomeCard();
  if (!tourSeen()) tourCard(0);
}
function welcomeCard() {
  openCard(`<div class="eyebrow">Welcome</div><h2>What are you reading right now?</h2>
    <div class="meta">Add one book and it lands on your shelf. Everything else in the room wakes up as your library grows.</div>
    <div class="acts stack"><button type="button" data-act="add">Add a book</button><button type="button" class="quiet" data-act="import">Bring my Goodreads or StoryGraph shelf</button></div>`, 'welcome');
}
const TOUR = [
  ['Getting around', 'Tap a place (Shelf, Desk, Fireside or Tome) on the room or along the bottom and the view glides over. Drag to look around. Step inside stands you in the room; Whole room takes you back out to the dollhouse.'],
  ['Your bookcase', 'Tap a spine and it slides out a little. Tap it again and it comes off the shelf into your hands: tap the cover to open it, or anywhere else to put it back. Drag to slide along the shelves; the magnifier finds any book.'],
  ['Desk, fire and tome', 'The desk keeps a reading timer. The fireside holds your streak, calendar, goals and year in books, and your trophies stand on the mantel. Wake the tome for what to read next, and the morning paper on the armchair has a new literary question every day.'],
  ['Everything else', 'Your reading goals stay at the top. + Add is up there too, and the ••• menu has imports, backups, tags, Customize the room (paintings, the bookcase, trinkets and the desk) and Send feedback.'],
];
function tourCard(i) {
  const [h, t] = TOUR[i], last = i === TOUR.length - 1;
  openCard(`<div class="eyebrow">A quick tour · ${i + 1} of ${TOUR.length}</div><h2>${h}</h2><div class="meta">${t}</div>
    <div class="acts">${last ? '<button type="button" data-act="tour-done">Got it</button>' : `<button type="button" data-act="tour-next" data-i="${i + 1}">Next</button><button type="button" class="quiet" data-act="tour-done">Skip</button>`}</div>`, 'tour');
}
function skyCard() {
  const S = world.sky.info();
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const body = !S.count
    ? 'Every book you finish adds a star to this sky. Your first one is waiting.'
    : `A star for every book you’ve finished: ${S.count} so far. Your five-star reads wear a gold halo, and books by the same author join into a constellation${S.consts ? ` (${S.consts} of them)` : ''}.`;
  const more = [S.newest ? `Newest star: <i>${esc(S.newest.title)}</i>` : '', S.biggest ? `Biggest constellation: ${esc(S.biggest.name)}, ${S.biggest.n} stars` : ''].filter(Boolean).join('<br>');
  openCard(`<div class="eyebrow">The star chart</div><h2>The Reader’s Sky</h2>
    <div class="meta">${body}</div>${more ? `<div class="meta">${more}</div>` : ''}`, 'sky');
}
function tomeCard() {
  openCard(`<div class="eyebrow">The magic tome</div><h2>What should I read next?</h2>
    <div class="meta">The tome reads the books you rate highest and deals three you haven’t logged, each from a different genre.</div>
    <div class="acts"><button type="button" data-act="wake">Wake the tome</button></div>`, 'tome');
}
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeSoft = (x) => (1 - Math.cos(Math.PI * x)) / 2;     // (gentler: the opening move)
function lookDir() {
  const d = cam.dir.clone();
  const right = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
  d.applyAxisAngle(right, cam.pitch).applyAxisAngle(new THREE.Vector3(0, 1, 0), cam.yaw);
  return d;
}
function updateCamera(dt) {
  // (test page ?cam=…) the camera held wherever it was put
  if (station === 'free' && !tween) {
    cam.dist = 1; cam.yaw = 0; cam.pitch = 0;
    camera.position.copy(cam.pos);
    camera.lookAt(cam.pos.clone().add(cam.dir));
    outside();
    return;
  }
  if (tween) {
    tween.t += dt / tween.dur;
    const k = (tween.ease || ease)(Math.min(1, tween.t));
    if (tween.aim) {
      const a = tween.aim;
      const T = a.fT.clone().lerp(a.tT, k);
      const off = a.fO.clone().applyQuaternion(new THREE.Quaternion().slerp(a.q, k));
      const d = Math.exp(THREE.MathUtils.lerp(Math.log(a.fD), Math.log(a.tD), k));
      cam.pos.copy(T).addScaledVector(off, d);
      cam.dir.copy(off).negate();
      cam.dist = d;
      if (tween.from.fov && tween.to.fov) setFov(THREE.MathUtils.lerp(tween.from.fov, tween.to.fov, k));
      if (tween.t >= 1) { const ar = tween.arrive; setFov(tween.to.fov); cam.pos.copy(tween.to.pos); cam.dir.copy(tween.to.dir); cam.dist = tween.to.dist; tween = null; if (ar) arrived(ar); }
    } else {
    cam.pos.lerpVectors(tween.from.pos, tween.to.pos, k);
    // arc slightly upward mid-glide, so moves feel like walking rather than sliding
    cam.pos.y += Math.sin(k * Math.PI) * 0.08;
    cam.dir.copy(tween.from.dir).lerp(tween.to.dir, k).normalize();
    cam.dist = THREE.MathUtils.lerp(tween.from.dist, tween.to.dist, k);
    if (tween.flat) cam.pos.y -= Math.sin(k * Math.PI) * 0.08;
    if (tween.from.fov && tween.to.fov) setFov(THREE.MathUtils.lerp(tween.from.fov, tween.to.fov, k));
    if (tween.t >= 1) { const a = tween.arrive; if (tween.to.fov) setFov(tween.to.fov); tween = null; if (a) arrived(a); }
    }
  } else if (!drag) {
    cam.yaw += cam.vyaw; cam.pitch += cam.vpitch;
    cam.vyaw *= 0.9; cam.vpitch *= 0.9;
    if (Math.abs(cam.vyaw) < 1e-5) cam.vyaw = 0;
    if (Math.abs(cam.vpitch) < 1e-5) cam.vpitch = 0;
    // a flick along the shelf coasts to a stop
    if (cam.vx) {
      const lim = station === 'shelf' ? shelfPan() : null;
      cam.pos.x += cam.vx * dt * 1000;
      cam.vx *= Math.pow(0.9, dt * 60);
      if (!lim || cam.pos.x <= lim.lo || cam.pos.x >= lim.hi) { if (lim) cam.pos.x = THREE.MathUtils.clamp(cam.pos.x, lim.lo, lim.hi); cam.vx = 0; }
      if (Math.abs(cam.vx) < 2e-6) cam.vx = 0;
    }
  }
  const orbit = station === 'house' && !tween;
  // standing in the room you can turn all the way round (the display case and the portraits are behind
  // you there); elsewhere the view only sways a little around what you came to see
  const yl = orbit ? 0.55 : station === 'room' ? Math.PI : yawLimit();
  cam.yaw = station === 'room' && !orbit ? Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw)) : THREE.MathUtils.clamp(cam.yaw, -yl, yl);
  cam.pitch = THREE.MathUtils.clamp(cam.pitch, orbit ? -0.12 : -0.3, orbit ? 0.22 : 0.3);
  if (orbit) {
    // in the dollhouse, dragging turns the little room on its plinth (the camera circles it)
    const tgt = cam.pos.clone().addScaledVector(cam.dir, cam.dist);
    const off = cam.pos.clone().sub(tgt).applyAxisAngle(UP, -cam.yaw);
    off.applyAxisAngle(new THREE.Vector3().crossVectors(off, UP).normalize(), cam.pitch);
    camera.position.copy(tgt).add(off);
    camera.lookAt(tgt);
  } else {
    camera.position.copy(cam.pos);
    camera.lookAt(cam.pos.clone().addScaledVector(lookDir(), cam.dist));
  }
  outside();
}
const UP = new THREE.Vector3(0, 1, 0);
// at a place (the tome, the desk, the fire…) the view only sways so far; keep dragging past the edge and
// you step back out into the room, so a look round never leaves you stuck facing one thing
function yawLimit() { return portrait() ? 0.7 : 0.5; }
const canStepOut = () => !isHome(station) && !settled && !outBook && !tween && !searching && !/^(read|family|fam\d)$/.test(station);
const OUT_KEY = 'tomestead.stepout';
function stepOutHint() {
  let n = 0; try { n = Number(localStorage.getItem(OUT_KEY)) || 0; } catch {}
  if (n >= 3) return;
  try { localStorage.setItem(OUT_KEY, String(n + 1)); } catch {}
  showHint('Keep dragging to step back into the room · or tap Room', 3200);
}
function setFov(f) { if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); } }
// leaving the dollhouse: the turned view becomes the starting point of the glide
function bakeOrbit() {
  cam.pos.copy(camera.position);
  cam.dir.copy(camera.getWorldDirection(new THREE.Vector3()));
  cam.yaw = 0; cam.pitch = 0; cam.vyaw = 0; cam.vpitch = 0;
}
// From outside, the ceiling and the near walls lift away and the room stands on its plinth; step
// back in and they return. Near and far planes follow how far out the camera is.
const CUT = [], PLINTH = [];
let sunFit = null;   // fits the sun's shadow box to the room (set when the room is built)
// A piece that "lifts away" isn't hidden: it moves to layer 2, which the camera doesn't draw but the
// lights' shadow cameras still do, so the missing front wall, right wall and ceiling still keep the
// sun and the lamps out of the room the way the real walls would (TJ, Dec 16: "the light is shining
// into the room as if the wall isn't there").
const CUT_LAYER = 2;
function showCut(m, on) { m.visible = true; m.traverse((o) => o.layers.set(on ? 0 : CUT_LAYER)); }
function shadowsSeeCut() { scene.traverse((o) => { if (o.isLight && o.shadow) { o.shadow.camera.layers.enable(0); o.shadow.camera.layers.enable(CUT_LAYER); } }); }
let BAYS = [];                      // the room's bookcases beyond the first, bay by bay (shell.js)
let isOut = false;
function outside() {
  const p = camera.position;
  if (where === 'family') { if (isOut) { isOut = false; for (const m of CUT) showCut(m, true); for (const m of PLINTH) m.visible = false; } return; }
  const dx = Math.max(0, Math.abs(p.x) - 3.1), dy = Math.max(0, p.y - dims.top - 0.1, -p.y), dz = Math.max(0, p.z - dims.zF - 0.1, dims.zB - 0.1 - p.z);
  const away = Math.hypot(dx, dy, dz);
  const out = away > 0.02;
  fitHaze(out);
  const near = out && station !== 'mailbox' ? THREE.MathUtils.clamp(away * 0.5, 0.05, 3) : 0.05, far = out ? 30 + away * 2 : 150;
  if (Math.abs(camera.near - near) > 0.01 || Math.abs(camera.far - far) > 0.5) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
  if (out === isOut) return;
  isOut = out;
  for (const m of CUT) showCut(m, !out);
  for (const m of PLINTH) m.visible = out;
  setSkies(!out);
  shadowsSeeCut();
  renderer.shadowMap.needsUpdate = true;
}
// the dollhouse's yard (stone foundation, porch and steps, the gravel path) for this size of room;
// it's part of the outside view, so it shows and hides with the plinth
function buildYardNow() {
  if (world.yard) world.yard.dispose();
  world.yard = buildForestYard(world.K, world.shell.dims, world.shell.tier, groundTex);
  if (!groundTex.asked) { groundTex.asked = true; groundTex.ready = Promise.all([loadTex('ground_diff', true), loadTex('bark_diff', true)]).then(([d, b]) => { Object.assign(groundTex, { diff: d, bark: b }); if (world.yard) world.yard.setGround(groundTex); kick(); }); }
  world.yard.group.visible = true;      // seen from the dollhouse and through the windows alike
  world.yard.setLook(mode);
  world.yard.setSeason(seasonNow().season);
  syncMail();
  // the mailbox close up: standing on the path a little to its right, looking at its front door
  // (the lab page can start there: ?st=mailbox)
  const ma = world.yard.mailAt && world.yard.mailAt();
  if (ma) { const [mx, my, mz] = ma; STATIONS.mailbox = { p: [mx + 0.5, my + 0.28, mz + 1.15], t: [mx, my + 0.02, mz + 0.18], w: 0.6, h: 0.5, max: 2, fov: 40 }; }
  else delete STATIONS.mailbox;
  if (world.yard.setDoor) world.yard.setDoor(doorA);
}
// The haze: from outside it starts a little beyond the room and closes in over the far woods; inside the
// room there's none (it's pushed out of reach rather than switched off, which would rebuild every shader).
const groundTex = {};
const hazeC = new THREE.Vector3();
function fitHaze(out) {
  if (!scene.fog) return;
  if (!world || !world.shell) { scene.fog.near = 1e4; scene.fog.far = 1e4 + 1; return; }
  if (!out) { const reach = Math.hypot(dims.x * 2 || 6, (dims.zF - dims.zB) || 6, dims.top || 3) + 1; scene.fog.near = reach + 3; scene.fog.far = reach + 46; return; }
  const d = camera.position.distanceTo(hazeC.set(0, 1, (dims.zB + dims.zF) / 2));
  scene.fog.near = d + 4; scene.fog.far = d + 42;
}
// the pictures behind the windows only make sense from inside: from the dollhouse they'd hang in the air
function setSkies(on) { scene.traverse((o) => { if (o.userData.sky) o.visible = on; }); }

// ---------------------------------------------------------------- input
let drag = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, moved: 0, trail: [[e.timeStamp, e.clientX]] };
  cam.vx = 0;
  if (tween && tween.pan) tween = null;      // grabbing the shelf stops a slide along it
  canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); kick();
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved < 6 || outBook) return;
  if (station === 'shelf' && !searching) {
    // at the bookcase, dragging slides the view along the shelves (like the classic bookcase scrolls)
    const lim = shelfPan();
    if (lim) {
      if (tween) return;
      drag.trail.push([e.timeStamp, e.clientX]); if (drag.trail.length > 8) drag.trail.shift();
      const want = cam.pos.x - dx * lim.perPx;
      // (pushing on past the end of the shelves counts toward moving on to the next bookcase)
      if (want > lim.hi) drag.over = (drag.over || 0) + (want - Math.max(lim.hi, cam.pos.x)) / lim.perPx;
      if (want < lim.lo) drag.over = (drag.over || 0) - (Math.min(lim.lo, cam.pos.x) - want) / lim.perPx;
      cam.pos.x = THREE.MathUtils.clamp(want, lim.lo, lim.hi);
      // up and down the bookcase, to the trinkets above and below the books
      if (lim.ylo !== null) cam.pos.y = THREE.MathUtils.clamp(cam.pos.y + dy * lim.perPx, lim.ylo, lim.yhi);
      kick(); return;
    }
    // a bay that fits the screen: a sideways swipe glides to the next bookcase (see endDrag)
    if (world && world.books.pages > 1) return;
  }
  const k = 2.2 / Math.max(innerWidth, innerHeight);
  // pushing on past the edge of a place's view: past a little more, glide back out into the room
  if (canStepOut()) {
    const yl = yawLimit(), want = cam.yaw + dx * k;
    if (Math.abs(want) > yl && Math.sign(want) === Math.sign(dx)) {
      if (!drag.edge) { drag.edge = true; stepOutHint(); }
      drag.out = (drag.out || 0) + Math.abs(dx * k) - Math.max(0, yl - Math.abs(cam.yaw));
      if (drag.out > 0.4) { drag.moved = 1e9; drag.out = -1e9; putBack(); go('room'); kick(); return; }
    }
  }
  cam.yaw += dx * k; cam.pitch += dy * k * 0.8;
  cam.vyaw = dx * k * 0.6; cam.vpitch = dy * k * 0.5;
  kick();
});
function endDrag(e) {
  if (!drag) return;
  const d = drag; drag = null; canvas.classList.remove('dragging');
  if (d.moved < 8 && e.timeStamp - d.t < 450) { tap(e.clientX, e.clientY); return; }
  // swiping along the shelves: on to the next bookcase (or back), once the view can slide no further
  if (station === 'shelf' && !outBook && !searching && world && world.books.pages > 1) {
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0, lim = shelfPan();
    const step = dx < 0 ? 1 : -1;
    // a bay that fits the screen: any clear sideways swipe; a wider one: pushing on past its end
    const go2 = lim ? Math.abs(d.over || 0) > 45 && Math.sign(d.over) === step : Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4;
    const p = world.books.page + step;
    if (go2 && p >= 0 && p < world.books.pages) { closeCard(); turnCase(p, -1, 0.75); return; }
  }
  // a quick flick along the shelf keeps the view sliding for a moment
  if (station === 'shelf' && !outBook && !searching && !calm.matches && d.trail.length > 1) {
    const lim = shelfPan(), now = e.timeStamp, recent = d.trail.filter(([t]) => now - t < 110);
    if (lim && lim.x && recent.length > 1) {
      const [t0, x0] = recent[0], [t1, x1] = recent[recent.length - 1];
      const v = (x1 - x0) / Math.max(16, t1 - t0);
      if (Math.abs(v) > 0.3) { cam.vx = -v * lim.perPx; kick(600); }
    }
  }
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('dragging'); });

function tap(px, py) {
  if (customizing) return;
  if (!world) return;
  if (arranging) return arrangeTap(px, py);
  if (outBook) {
    const ph = outBook.phase;
    if (ph === 'out' || ph === 'open') skipAhead();
    else if (ph === 'held') { if (hitsHeld(px, py)) openHeld(); else putAway(); }
    else if (!HOST && ph === 'desk') closeUp();
    return;
  }
  if (where === 'family') return famTap(px, py);
  if (station === 'shelf') {
    if (searching) return closeSearch();
    if (turning) return;
    // a keepsake or a book nook right under your finger: its little brass plaque
    const kh = keepHit(px, py);
    if (kh) { if (pulled) putBack(); return keepCard(kh); }
    // like the classic bookcase: the first tap slides a spine out a little, the second takes it down
    const m = nearestBook(px, py);
    if (m && m === pulled) return openOnDesk(m.userData.book.id);
    if (m) return selectBook(indexOfMesh(m));
    if (pulled) return putBack();
  }
  ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(scene.children, true);
  const kindOf = (u) => (u.floorKeep ? 'floorkeep' : u.book || u.keep || u.nook ? 'shelf' : u.tome ? 'tome' : u.deskBook ? 'desk' : u.trophy ? 'hearth' : u.fav ? 'display' : u.author ? 'authors' : u.cart ? 'cart' : u.station || null);
  const first = hits.find((h) => kindOf(h.object.userData));
  if (first && first.object.userData.cart) { if (pulled) putBack(); return cartCard(); }
  if (first) {
    // a book on one of the room's other bookcases: glide to its bay and slide it out
    if (first.object.userData.farBooks && first.instanceId != null) {
      const it = world.books.far[first.instanceId];
      if (it) { closeCard(); return turnCase(it.page, allBooks().findIndex((e) => e.b.id === it.b.id)); }
    }
    // the first bookcase, while the view was last on another one
    if (kindOf(first.object.userData) === 'shelf' && station !== 'shelf' && world.books.page !== 0 && !first.object.userData.book) { world.books.showPage(0); shelfTools(); }
    const st = kindOf(first.object.userData);
    // the mailbox by the path: a letter waiting opens straight from it; otherwise in to the morning paper
    // the mailbox by the path: the view leans in, the front door drops open and what's inside comes out
    if (st === 'mailbox') { if (pulled) putBack(); if (station === 'mailbox') return openMailbox(); return go('mailbox'); }
    // the door to the family parlour: through it, or (no household yet) start or join one
    if (st === 'familydoor') { if (isOut) return; if (pulled) putBack(); return throughFamilyDoor(); }
    // a floor piece (the suit of armour): its brass plaque
    if (st === 'floorkeep') { if (isOut) return; if (pulled) putBack(); return keepCard(first.object.userData.floorKeep); }
    // the invisible tap areas are generous; prefer the exact thing under your finger
    const exact = hits.find((h) => { const u = h.object.userData; return (u.book || u.tome || u.deskBook) && kindOf(u) === st && h.distance < first.distance + 0.8; });
    if (station !== st) return go(st);
    if (st === 'authors') { const f = hits.find((h) => h.object.userData.author); return f ? authorCard(f.object.userData.author) : authorsCard(); }
    if (st === 'display') { const f = hits.find((h) => h.object.userData.fav); return f ? openOnDesk(f.object.userData.fav.id) : displayCard(); }
    if (exact && exact.object.userData.book) return selectBook(indexOfMesh(exact.object));
    const cup = hits.find((h) => h.object.userData.trophy && h.distance < first.distance + 0.8);
    if (cup) return trophyCard(cup.object.userData.trophy);
    if (st === 'tome') return magic();
    if (st === 'paper') return triviaCard();
    if (st === 'desk') return deskCard();
    if (st === 'hearth' && HOST) return hearthCard();
  }
  if (pulled) putBack();
  closeCard();
}

// ---------------------------------------------------------------- keepsakes and book nooks: their plaques
// ---------------------------------------------------------------- Arrange: setting out the trinkets yourself
// Tap a trinket or keepsake to pick it up (it lifts a little), then tap an open spot on a shelf or in the
// arch. Where it goes is kept in lib.theme.arrange; a spot that books later fill hands it back to the room.
let arranging = null;
function arrange(on) {
  if (!world) return;
  if (!on) { closeCard(); arranging = null; shelfTools(); kick(); return; }
  if (world.books.page !== 0) world.books.showPage(0);
  arranging = { lifted: null, key: null };
  go('case', 1.2, { arrive: false });
  arrangeCard('Tap a trinket or keepsake to pick it up, then tap where it should stand: an open spot on a shelf, or in the arch.');
}
function arrangeCard(msg) {
  openCard(`<div class="eyebrow">Arrange your shelves</div><div class="meta">${esc(msg)}</div>
    <div class="acts"><button type="button" data-act="arrange-done">Done</button><button type="button" class="quiet" data-act="arrange-reset">Let the room arrange them</button></div>`, 'arrange');
}
function pieceAt(px, py) {
  ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  for (const h of ray.intersectObjects(world.books.decoGroup.children, true)) {
    for (let o = h.object; o; o = o.parent) if (o.userData.piece) return o;
  }
  return null;
}
function spotAt(px, py) {
  const G = world.books.geom; if (!G) return null;
  ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let best = null;
  const planes = [...G.rowsY.map((y, row) => ({ row, y })), { row: 'arch', y: G.AT }];
  for (const pl of planes) {
    if (Math.abs(d.y) < 1e-4) continue;
    const t = (pl.y - o.y) / d.y; if (t <= 0) continue;
    const x = o.x + d.x * t, z = o.z + d.z * t;
    if (x < G.innerL - 0.05 || x > G.innerR + 0.05 || z < G.ZB - 0.02 || z > G.ZF + 0.08) continue;
    if (!best || t < best.t) best = { t, row: pl.row, x };
  }
  return best;
}
function arrangeTap(px, py) {
  const A = arranging;
  const hit = pieceAt(px, py);
  if (!A.key || (hit && hit !== A.lifted)) {
    if (!hit) return arrangeCard('Tap a trinket or keepsake to pick it up first.');
    if (A.lifted) A.lifted.position.y -= 0.03;
    A.lifted = hit; A.key = hit.userData.piece; hit.position.y += 0.03; kick(600);
    const K = KS(), it = K && K.item(A.key), name = it ? it.name : (A.key.charAt(0).toUpperCase() + A.key.slice(1)).replace(/([a-z])([A-Z])/g, '$1 $2');
    return arrangeCard(`Picked up: ${name}. Now tap where it should stand.`);
  }
  if (hit === A.lifted) { A.lifted.position.y -= 0.03; A.lifted = null; A.key = null; kick(300); return arrangeCard('Put back. Tap another piece to pick it up.'); }
  const sp = spotAt(px, py);
  if (!sp) return arrangeCard('Tap a spot on one of the shelves or in the arch.');
  const x = Math.round(sp.x * 1000) / 1000;
  if (!world.books.canPlace(A.key, sp.row, x)) return arrangeCard('There isn’t room for it there. Try an open part of a shelf, away from the books.');
  const next = { ...((lib.theme && lib.theme.arrange) || {}), [A.key]: { row: sp.row, x } };
  A.lifted = null; A.key = null;
  setArrange(next);
  arrangeCard('Placed. Pick up another, or tap Done.');
}
function setArrange(map) {
  lib.theme.arrange = map;
  if (HOST && HOST.setArrange) HOST.setArrange(map);
  else { world.books.refill(); kick(); }
}
function keepHit(px, py) {
  ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const first = ray.intersectObjects(scene.children, true).find((h) => h.object.visible && !h.object.userData.sky && (h.object.material ? (Array.isArray(h.object.material) ? true : h.object.material.visible !== false) : true));
  if (!first) return null;
  const u = first.object.userData;
  return u.keep || u.nook || null;
}
function keepCard(key) {
  const K = KS(), it = K && K.item(key), rec = (lib.keeps || {})[key] || {};
  if (!it) return;
  openCard(`<div class="eyebrow">${it.patron ? 'Patron decor' : it.monthly ? 'Patron’s keepsake' : it.kind === 'nook' ? 'Book nook' : 'Keepsake'}</div><h2>${esc(it.name.replace(/^Book nook: /, ''))}</h2>
    <div class="plaque">${rec.at ? `<span>${it.monthly ? 'Arrived' : 'Earned'} ${esc(fmtDate(rec.at))}</span>` : ''}<span>${esc(rec.line || it.plaque || '')}</span></div>
    <div class="acts">${HOST ? '<button type="button" data-act="keeps">All keepsakes</button>' : ''}${HOST ? `<button type="button" class="quiet" data-act="keep-away" data-k="${esc(key)}">Put it away</button>` : ''}</div>`, 'keep');
}
// ---------------------------------------------------------------- browsing the bookcase
// It works like the classic bookcase: drag to slide along the shelves, tap a spine to slide it out
// a little, tap it again to carry it to the desk and open it. A small bar holds search and, for a
// library bigger than one bookcase, the arrows that turn to the next case.
let browseIdx = 0, searching = false, searchQ = '';
const allBooks = () => (world ? world.books.all : []);
const meshAt = (i) => { const e = allBooks()[i]; return e && e.page === world.books.page ? world.books.byId.get(e.b.id) || null : null; };
const indexOfMesh = (m) => allBooks().findIndex((e) => e.b.id === m.userData.book.id);
// a soft warm halo (a slightly larger copy of the book, drawn from the inside) around the book you slid out
const glowMat = new THREE.MeshBasicMaterial({ color: '#ffcf7a', side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
function glowFor(m) {
  if (!m.userData.glow) {
    const g = new THREE.Mesh(m.geometry, glowMat.clone());
    g.scale.set(1 + 0.007 / m.userData.it.t, 1 + 0.007 / m.userData.it.h, 1 + 0.004 / m.userData.it.d);
    g.castShadow = g.receiveShadow = false; g.renderOrder = 2;
    m.add(g); m.userData.glow = g;
  }
  return m.userData.glow;
}
// slide book i (counting through every bookcase) out a little; turns to its bookcase first if needed
function selectBook(i, { focus = true } = {}) {
  const list = allBooks(); if (!list.length || i < 0) return false;
  i = Math.min(list.length - 1, i);
  if (list[i].page !== world.books.page) { turnCase(list[i].page, i); return true; }
  browseIdx = i;
  const m = meshAt(i);
  if (!m) return false;
  if (pulled !== m) { if (pulled) pulled.userData.anim = -1; pulled = m; m.userData.anim = 0; glowFor(m); coverImage(m.userData.book); haptic('light'); }   // (fetch its cover now, for the trip to the desk)
  if (focus) focusOn(m);
  kick(900);
  return true;
}
// the books slide back into the case, the next bookcase's books slide out
let turning = null;
// Browsing a bay that something stands in front of (the spiral stair, the ladder, the display case,
// the cart, the hall's reading table): it steps out of the way while you look, like a cutaway, and is
// back as soon as you look elsewhere.
let asideNow = [];
function clearView(force) {
  for (const o of asideNow) o.visible = true;
  asideNow = [];
  if (!world || (!force && station !== 'shelf') || world.books.page === 0) return;
  const s2 = world.books.slot(world.books.page), f = bayFraming(s2);
  if (!s2) return;
  const out = s2.axis === 'x' ? new THREE.Vector3(0, 0, s2.dir) : new THREE.Vector3(s2.dir, 0, 0);
  const pt = (a, y, n) => (s2.axis === 'x' ? new THREE.Vector3(a, y, n) : new THREE.Vector3(n, y, a));
  const n0 = s2.front + s2.dir * 0.1, n1 = (s2.axis === 'x' ? f.pos.z : f.pos.x);
  const box3 = new THREE.Box3().setFromPoints([pt(s2.a0 - 0.15, s2.y0, n0), pt(s2.a1 + 0.15, s2.y1, n0), pt(s2.a0 - 0.15, s2.y0, n1), pt(s2.a1 + 0.15, s2.y1, n1)]);
  const pieces = [...(world.shell.cutaways || []), world.display && world.display.group, world.cart && world.cart.group].filter(Boolean);
  for (const o of pieces) if (o.visible && new THREE.Box3().setFromObject(o).intersectsBox(box3)) { o.visible = false; asideNow.push(o); }
  if (asideNow.length) renderer.shadowMap.needsUpdate = true;
}
function turnCase(page, then, dur = 0.9) {
  cam.vx = 0;
  if (pulled) { pulled.userData.anim = -1; pulled.position.copy(pulled.userData.home); pulled.rotation.copy(pulled.userData.homeRot); if (pulled.userData.glow) pulled.userData.glow.material.opacity = 0; pulled = null; }
  world.books.showPage(page);
  renderer.shadowMap.needsUpdate = true;
  const list = allBooks();
  browseIdx = then >= 0 ? Math.min(list.length - 1, then) : Math.max(0, list.findIndex((e) => e.page === page));
  shelfTools();
  if (station !== 'shelf') { go('shelf'); clearView(); }
  else {
    const to = framing('shelf');
    cam.yaw = 0; cam.pitch = 0;
    tween = { t: 0, dur: calm.matches ? 0.3 : dur, flat: true, from: { pos: cam.pos.clone(), dir: lookDir(), dist: cam.dist }, to };
    clearView();
  }
  if (then >= 0) setTimeout(() => { if (world.books.page === page) selectBook(browseIdx, { focus: false }); }, (calm.matches ? 0.3 : dur) * 1000);
  kick(1600);
}
function finishTurn() {
  const { page, then } = turning; turning = null;
  world.books.showPage(page);
  frameShelf();
  renderer.shadowMap.needsUpdate = true;
  world.books.meshes.forEach((m, k) => { m.userData.enter = -k * 0.006; });
  const list = allBooks();
  browseIdx = then >= 0 ? Math.min(list.length - 1, then) : Math.max(0, list.findIndex((e) => e.page === page));
  kick(1600);
  shelfTools();
  if (station !== 'shelf') return;     // (you walked away mid-turn)
  const to = framing('shelf');
  cam.yaw = 0; cam.pitch = 0;
  tween = { t: 0, dur: 0.7, flat: true, from: { pos: cam.pos.clone(), dir: lookDir(), dist: cam.dist }, to };
  if (then >= 0) selectBook(browseIdx, { focus: false });
}
const toScreen = (v) => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight, p]; };
function nearestBook(px, py) {
  let best = null, bd = Math.max(30, innerWidth / 16);
  for (const m of world.books.meshes) {
    const h = m.userData.it.h / 2;
    const [x, yTop] = toScreen(m.userData.home.clone().add(new THREE.Vector3(0, h, 0)));
    const [, yBot] = toScreen(m.userData.home.clone().add(new THREE.Vector3(0, -h, 0)));
    if (py < yTop - 24 || py > yBot + 24) continue;
    const d = Math.abs(px - x);
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}
// slide the view along the shelf when the chosen book is near an edge
function focusOn(m) {
  const [, , p] = toScreen(m.userData.home);
  if (Math.abs(p.x) < 0.7 && p.y > -0.75 && p.y < 0.8) return;
  const dir = lookDir(), d = Math.max(0.5, m.userData.home.clone().sub(cam.pos).dot(dir));
  const hf = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), wv = hf * camera.aspect;
  const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const delta = right.multiplyScalar(Math.abs(p.x) >= 0.7 ? p.x * wv * d * 0.8 : 0).add(new THREE.Vector3(0, (p.y <= -0.75 || p.y >= 0.8) ? (p.y - 0.25) * hf * d : 0, 0));
  const to = cam.pos.clone().add(delta);
  const lim = station === 'shelf' ? shelfPan() : null;
  if (lim && lim.x) to.x = THREE.MathUtils.clamp(to.x, lim.lo, lim.hi);
  cam.dir.copy(dir); cam.yaw = 0; cam.pitch = 0;
  tween = { t: 0, dur: 0.45, flat: true, pan: true, from: { pos: cam.pos.clone(), dir: dir.clone(), dist: cam.dist }, to: { pos: to, dir: dir.clone(), dist: cam.dist } };
}
const stOf = (b) => b.status || 'read';
const SEARCH_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

// ---- the small bar at the bookcase: find a book, and turn to another bookcase
const tools = document.createElement('div');
tools.className = 'shelf-tools'; tools.hidden = true;
tools.innerHTML = `<div class="st-tabs" role="tablist" aria-label="Sections"></div>
  <div class="st-bar"><button type="button" class="st-find" aria-label="Find a book">${SEARCH_ICON}</button>
  <span class="st-case"><button type="button" data-case="-1" aria-label="Previous bookcase">‹</button>
  <span class="st-mid"><span class="st-n"></span><span class="st-strip" aria-hidden="true"></span></span>
  <button type="button" data-case="1" aria-label="Next bookcase">›</button></span></div>`;
$('card').parentElement.appendChild(tools);
let stripSig = '';
function shelfTools() {
  const show = active && station === 'shelf' && !!world && (world.books.meshes.length > 0 || world.books.pages > 1) && !outBook && !searching;
  tools.hidden = !show;
  if (!show) return;
  const P = world.books.pages, cs = tools.querySelector('.st-case'), page = world.books.page;
  cs.hidden = P < 2;
  const SH = window.TomesteadShelving;
  const all = allBooks(), here = all.filter((e) => e.page === page);
  // the sections, as tabs (only when there's more than one)
  const secs = [...new Set(all.map((e) => e.sec))];
  const tabs = tools.querySelector('.st-tabs'), cur = here.length ? here[0].sec : null;
  const sig = JSON.stringify([P, secs, all.length, world.shell && world.shell.tier]);
  if (sig !== stripSig) {
    stripSig = sig;
    tabs.innerHTML = secs.length > 1 ? secs.map((k) => `<button type="button" role="tab" data-sec="${esc(k)}">${esc(k === 'F' ? 'Fiction' : k)}</button>`).join('') : '';
    tools.querySelector('.st-strip').innerHTML = Array.from({ length: P }, (_, p) => `<i data-p="${p}" style="--f:${Math.round(world.books.fillOf(p) * 100)}%"></i>`).join('');
  }
  tabs.hidden = secs.length < 2;
  tabs.querySelectorAll('[data-sec]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sec === cur)));
  const on = tabs.querySelector('[aria-selected="true"]'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  tools.querySelectorAll('.st-strip i').forEach((el) => el.classList.toggle('on', Number(el.dataset.p) === page));
  if (P > 1) {
    const what = here.length ? (SH ? SH.range(here[0].b, here[here.length - 1].b).replace(/\s+/g, ' ') : '') : 'Empty shelves, waiting for books';
    tools.querySelector('.st-n').textContent = `${page === 0 ? 'Your first bookcase' : `Bookcase ${page + 1} of ${P}`}${what ? ' · ' + what : ''}`;
    tools.querySelector('[data-case="-1"]').disabled = page === 0;
    tools.querySelector('[data-case="1"]').disabled = page === P - 1;
  }
}
// the strip: tap or drag along it to fly to a bookcase
{
  const strip = tools.querySelector('.st-strip');
  let scrub = false, lastP = -1, lastT = 0;
  const at = (x) => { const r = strip.getBoundingClientRect(); return Math.max(0, Math.min(world.books.pages - 1, Math.floor((x - r.left) / r.width * world.books.pages))); };
  const to = (x, force) => {
    if (!world || outBook) return;
    const p = at(x), now = performance.now();
    if (p === world.books.page || (!force && (p === lastP || now - lastT < 260))) return;
    lastP = p; lastT = now; closeCard(); turnCase(p, -1, 0.55);
  };
  strip.addEventListener('pointerdown', (e) => { scrub = true; strip.setPointerCapture(e.pointerId); to(e.clientX, true); e.stopPropagation(); });
  strip.addEventListener('pointermove', (e) => { if (scrub) to(e.clientX); });
  strip.addEventListener('pointerup', (e) => { if (scrub) { scrub = false; to(e.clientX, true); } });
  strip.addEventListener('pointercancel', () => { scrub = false; });
}
tools.addEventListener('click', (e) => {
  if (outBook) return;
  if (e.target.closest('.st-find')) { openSearch(); return; }
  // a section's tab: glide to where it starts
  const t = e.target.closest('[data-sec]');
  if (t && world) { const i = allBooks().findIndex((x) => x.sec === t.dataset.sec); if (i >= 0) { closeCard(); turnCase(allBooks()[i].page, i); } return; }
  const c = e.target.closest('[data-case]');
  if (c && world) {
    const p = world.books.page + Number(c.dataset.case);
    if (p >= 0 && p < world.books.pages) { closeCard(); turnCase(p, -1); }
  }
  kick();
});

// ---- search: find a book anywhere on the shelves and go straight to it
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function matches(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const shelved = new Map(allBooks().map((e, i) => [e.b.id, i]));
  const hits = [];
  for (const b of lib.books) {
    const hay = norm([b.title, b.author, b.series, b.genre, ...(Array.isArray(b.tags) ? b.tags : [])].join(' '));
    if (!words.every((w) => hay.includes(w))) continue;
    const t = norm(b.title);
    const score = (t.startsWith(words.join(' ')) ? 0 : t.includes(words[0]) ? 1 : 2) + (shelved.has(b.id) ? 0 : 0.5);
    hits.push({ b, i: shelved.has(b.id) ? shelved.get(b.id) : -1, score });
  }
  return hits.sort((a, b) => a.score - b.score || String(a.b.title).localeCompare(String(b.b.title))).slice(0, 7);
}
function openSearch() {
  searching = true; cam.vx = 0;
  openCard(`<form class="sf" role="search" onsubmit="return false">
      <span class="sf-icon">${SEARCH_ICON}</span>
      <input type="search" id="rm-find" placeholder="Title, author, series or tag" autocomplete="off" enterkeyhint="go" aria-label="Find a book" value="${esc(searchQ)}">
      <button type="button" class="sf-cancel" data-find-cancel>Cancel</button>
    </form>
    <ul class="sf-list" id="rm-find-list" role="listbox"></ul>`, 'search');
  shelfTools();
  const input = $('find');
  input.addEventListener('input', () => { searchQ = input.value; listMatches(); });
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { const first = $('find-list').querySelector('[data-hit]'); if (first) first.click(); }
    if (ev.key === 'Escape') closeSearch();
  });
  listMatches();
  setTimeout(() => input.focus(), 30);
}
function listMatches() {
  const hits = matches(searchQ);
  $('find-list').innerHTML = !searchQ.trim() ? '<li class="sf-empty">Type to find any book on your shelves.</li>'
    : hits.length ? hits.map((h) => `<li><button type="button" data-hit="${h.i}" data-id="${esc(h.b.id)}" role="option">
        <span class="sf-t">${esc(h.b.title)}</span><span class="sf-s">${esc([h.b.author, h.i < 0 ? ({ reading: 'Reading now · on the desk', want: 'To read · on the cart' }[stOf(h.b)] || 'Set aside') + ' · opens the book' : (world.books.pages > 1 ? `Bookcase ${allBooks()[h.i].page + 1}` : 'On the shelf')].filter(Boolean).join(' · '))}</span></button></li>`).join('')
    : '<li class="sf-empty">No book on your shelves matches that.</li>';
}
function closeSearch(goTo) {
  searching = false;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  closeCard();
  if (goTo != null && goTo >= 0) {
    const e = allBooks()[goTo];
    if (e.page !== world.books.page) { turnCase(e.page, goTo); return; }
    browseIdx = goTo;
    // fly to it: frame the shelf around the book, then slide it out
    const to = framing('shelf');
    tween = { t: 0, dur: 0.8, flat: true, from: { pos: cam.pos.clone(), dir: lookDir(), dist: cam.dist }, to };
    selectBook(goTo, { focus: false });
  }
}

$('card-body').addEventListener('click', (e) => {
  if (e.target.closest('[data-find-cancel]')) { closeSearch(); return; }
  const hit = e.target.closest('[data-hit]');
  if (hit) {
    const i = Number(hit.dataset.hit);
    if (i < 0) { closeSearch(); openOnDesk(hit.dataset.id); return; }
    closeSearch(i); return;
  }
  const act = e.target.closest('[data-act]');
  if (act && act.dataset.act === 'putback') { closeUp(); return; }
  if (act && act.dataset.act === 'hold-open') { openHeld(); return; }
  if (act && act.dataset.act === 'hold-read') { readHeld(); return; }
  if (act) {
    const a = act.dataset.act;
    if (a === 'arrived') { closeCard(); setTimeout(playArrival, 300); return; }
    if (a === 'trivia' && Trivia) { Trivia.answer(Number(act.dataset.i)); paperNow(); triviaCard(); return; }
    if (a === 'trivia-want' && Trivia) { const bk = Trivia.state().item.book; if (bk && HOST && HOST.wantBook) { HOST.wantBook({ title: bk.title, author: bk.author }); setTimeout(triviaCard, 50); } return; }
    if (a === 'step-in') { closeCard(); setHome('room'); go('room'); setTimeout(playArrival, 2600); return; }
    if (a === 'open-fav') { openOnDesk(act.dataset.id); return; }
    if (a === 'fam-go') { closeCard(); go('fam' + act.dataset.i); return; }
    if (a === 'fam-all') { familyCard(); return; }
    if (a === 'household' && HOST && HOST.openHousehold) { closeCard(); HOST.openHousehold(); return; }
    if (a === 'author' && world.portraits) { const m = world.portraits.items[Number(act.dataset.i)]; if (m) authorCard(m.userData.author); return; }
    if (a === 'arrange-done') { arrange(false); return; }
    if (a === 'arrange-reset') { setArrange({}); arrangeCard('The room has set them out again. Pick one up to move it, or tap Done.'); return; }
    if (a === 'arrange') { closeCard(); arrange(true); return; }
    if (a === 'letter' && HOST && HOST.openLetter) { closeCard(); HOST.openLetter(); return; }
    if (a === 'go-paper') { closeCard(); go('paper'); return; }
    if (a === 'keeps' && HOST) { closeCard(); if (HOST.openCustomize) HOST.openCustomize('trinkets'); return; }
    if (a === 'keep-away' && HOST && HOST.keepAway) { closeCard(); HOST.keepAway(act.dataset.k); return; }
    if (a === 'fam-page') { const n = world.fam ? world.fam.pages : 1; famPage = (famPage + Number(act.dataset.d) + n) % n; closeCard(); crossTo('family', true); return; }
  }
  if (act && HOST) {
    const id = act.dataset.id, a = act.dataset.act;
    if (a === 'progress') HOST.openProgress(id);
    else if (a === 'open') openOnDesk(id);
    else if (a === 'add') HOST.addBook();
    else if (a === 'goals') HOST.openGoals();
    else if (a === 'year') HOST.openYear();
    else if (a === 'calendar') HOST.openCalendar();
    else if (a === 'timer-start') { HOST.startTimer(id); if (!settled) deskCard(); }
    else if (a === 'settle') { closeCard(); HOST.settle(id); }
    else if (a === 'life') { closeCard(); HOST.openLife(); }
    else if (a === 'timer-stop') { closeCard(); HOST.stopTimer(); }
    else if (a === 'start') { closeCard(); HOST.startBook(id); }
    else if (a === 'import') { closeCard(); HOST.openImport(); }
    else if (a === 'tour') tourCard(0);
    else if (a === 'tour-next') tourCard(Number(act.dataset.i));
    else if (a === 'tour-done') { markTour(); closeCard(); }
    else if (a === 'wake') { closeCard(); magic(); }
    else if (a === 'choose-showcase') { closeCard(); HOST.chooseShowcase(); }
    else if (a === 'room-size') { closeCard(); if (HOST.openCustomize) HOST.openCustomize('room'); }
    else if (a === 'open-mine') { closeCard(); crossTo(home(), false); setTimeout(() => openOnDesk(id), 900); }
    else if (a === 'fam-want' && famPick && HOST.wantBook) { HOST.wantBook({ title: famPick.t, author: famPick.a, pages: famPick.p || null, olKey: famPick.k || null, cover: famPick.cv || null }); closeCard(); }
  }
});

// ---------------------------------------------------------------- a book slid out a little
let pulled = null;
function putBack() { if (pulled) { pulled.userData.anim = -1; pulled = null; } closeCard(); }
// k = 0 in its slot … 1 slid out: forward a few centimetres, its top tipped toward you
function pullPose(m, k) {
  const { home, homeRot } = m.userData;
  m.position.copy(home); m.position.z += k * 0.075; m.position.y += k * 0.012;
  m.rotation.set(homeRot.x + k * 0.12, homeRot.y + k * 0.04, homeRot.z * (1 - k));
}
// slid out toward you, tipped back a little (whichever wall its bookcase stands against)
const _tip = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.04, 0));
function pulledPose(m) {
  const { home, homeRot } = m.userData, out = m.userData.out || new THREE.Vector3(0, 0, 1);
  return { pos: home.clone().add(new THREE.Vector3(0, 0.012, 0)).addScaledVector(out, 0.075), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(homeRot.x, homeRot.y, 0)).multiply(_tip) };
}
function animateBooks(dt) {
  let moving = false;
  for (const m of world.books.meshes) {
    if (m.userData.fly) continue;          // (on its way to or from the desk)
    if (m.userData.leave !== undefined || m.userData.enter !== undefined) {
      const out = m.userData.leave !== undefined;
      const key = out ? 'leave' : 'enter';
      m.userData[key] += dt * (out ? 5 : 3.2);
      const k = ease(THREE.MathUtils.clamp(m.userData[key], 0, 1));
      m.position.copy(m.userData.home); m.rotation.copy(m.userData.homeRot);
      m.position.addScaledVector(m.userData.out || new THREE.Vector3(0, 0, 1), -(out ? k : 1 - k) * 0.32);
      if (!out && m.userData.enter >= 1) { delete m.userData.enter; if (m !== pulled) m.position.copy(m.userData.home); }
      else if (!out || m.userData.leave < 1) moving = true;
      continue;
    }
    const a = m.userData.anim;
    if (a === undefined) continue;
    const out = m === pulled;
    m.userData.p = THREE.MathUtils.clamp((m.userData.p || 0) + (out ? dt : -dt) * 4, 0, 1);
    const k = ease(m.userData.p);
    pullPose(m, k);
    if (m.userData.glow) m.userData.glow.material.opacity = 0.22 * k;
    if (!out && m.userData.p === 0) { delete m.userData.anim; m.position.copy(m.userData.home); m.rotation.copy(m.userData.homeRot); }
    else if (!(out && m.userData.p === 1)) moving = true;
  }
  if (moving) renderer.shadowMap.needsUpdate = true;
  return moving;
}

// ---------------------------------------------------------------- carrying a book to the desk
// The second tap takes the book off the shelf. A copy of it with a real front cover (its cover art,
// or a plain cloth cover with the title in gold) slides out of the slot and floats across while the
// view pans to the desk. It lands on the leather and falls open to its real pages, and the camera
// leans in until the open book fills the screen; then the app's own open book (review, quotes, Edit)
// takes over in the same place. Closing it plays all of that backwards and the book goes home to its
// slot, still slid out a little. A tap while it's on its way skips straight to the open book.
const DESK_AT = new THREE.Vector3(-2.57, 0.758, -0.66);     // where the open spread lies
let outBook = null;        // { id, b, m, it, carry, from, phase: 'out' | 'open' | 'desk' | 'close' | 'back', t, dur, p0, q0, pending }
const NOMINAL = { t: 0.032, h: 0.24, d: 0.16 };
const DESK_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.16, Math.PI / 2, 'YXZ'));
// lying on the desk, cover up, its top toward the window and its spine on your left
// (placed so that the spread, once it falls open to the left, is centred on DESK_AT)
function deskPose(it) {
  const pos = DESK_AT.clone().add(new THREE.Vector3(0, it.t / 2 + 0.001, 0)).add(new THREE.Vector3(0, 0, -it.d / 2).applyQuaternion(DESK_Q));
  return { pos, q: DESK_Q.clone() };
}
const bez = (a, c, b, t) => new THREE.Vector3().copy(a).multiplyScalar((1 - t) * (1 - t)).addScaledVector(c, 2 * (1 - t) * t).addScaledVector(b, t * t);
// u = 0 at the shelf (where it started: in its slot or slid out) … 1 lying on the desk
function flightPose(o, u) {
  const { home, homeRot } = o.m.userData, obj = o.carry.root;
  const qHome = new THREE.Quaternion().setFromEuler(homeRot);
  const out = home.clone().add(new THREE.Vector3(0, 0.03, 0.3));     // clear of the shelf
  const D = deskPose(o.it);
  const ctrl = out.clone().lerp(D.pos, 0.5).add(new THREE.Vector3(0, 0.3, 0.35));
  const S = 0.24;
  if (u < S) {
    const k = ease(u / S);
    obj.position.lerpVectors(o.p0, out, k); obj.quaternion.slerpQuaternions(o.q0, qHome, k);
  } else {
    const k = ease((u - S) / (1 - S));
    obj.position.copy(bez(out, ctrl, D.pos, k)); obj.quaternion.slerpQuaternions(qHome, D.q, k);
  }
}

// ---- the book you carry: boards, a page block in two halves and a front cover that swings open
// Built in the shelf book's own frame (x: thickness, y: height, z: depth with the spine at +z), so it
// starts exactly where the spine on the shelf was. The front half (cover and half the pages) turns
// about the spine and lands beside the back half: both page faces up, like a real open book.
function buildCarry(b, m) {
  const it = m ? m.userData.it : NOMINAL, { t, h, d } = it;
  const bd = Math.min(0.0035, t * 0.14), ph = h - 0.006, pd = d - 0.005;
  const [bg, ink] = colorOf(b);
  const cloth = std({ color: bg, roughness: 0.7 });
  const EDn = window.TomesteadEditions, E = EDn ? EDn.of(b) : null, ec = E && E.edge ? EDn.EDGES[E.edge] : null;
  const edge = ec ? std({ color: ec.c, roughness: ec.metal ? 0.3 : 0.8, metalness: ec.metal ? 0.8 : 0 }) : std({ color: '#e7dabb', roughness: 0.95 });
  const spineM = m ? (Array.isArray(m.material) ? m.material[4] : m.material) : null;
  const coverMat = std({ map: canvasTex(plainCover(b, d / h), { repeat: false }), roughness: 0.55 });
  const pageMat = (side) => { const tx = canvasTex(pageCanvas(b, side, pd / ph), { repeat: false }); return std({ map: tx, roughness: 0.95, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.3 }); };
  const root = new THREE.Group(); root.userData.dyn = true; scene.add(root);
  const add = (geo, mat, parent, x, y, z) => { const me = new THREE.Mesh(geo, mat); me.castShadow = true; me.receiveShadow = true; me.position.set(x, y, z); parent.add(me); return me; };
  const zp = d / 2 - pd / 2 - 0.0005;                          // the pages sit flush to the spine, a little in from the fore-edge
  // back half
  add(new THREE.BoxGeometry(bd, h, d), cloth, root, -t / 2 + bd / 2, 0, 0);
  add(new THREE.BoxGeometry(t / 2 - bd, ph, pd), edge, root, (-t / 2 + bd) / 2, 0, zp);
  add(new THREE.PlaneGeometry(pd - 0.004, ph - 0.004).rotateY(Math.PI / 2), pageMat('right'), root, 0.0004, 0, zp);
  // the spine, in two halves that fold under as it opens, painted like the spine on the shelf
  const spineHalf = (upper) => {
    const g = new THREE.PlaneGeometry(t / 2, h);
    let mat = cloth;
    if (spineM && m.geometry.attributes.uv) {
      const uv = m.geometry.attributes.uv, u0 = uv.getX(16), u1 = uv.getX(17), vT = uv.getY(16), vB = uv.getY(18), um = (u0 + u1) / 2;
      const [a, c] = upper ? [um, u1] : [u0, um];
      g.attributes.uv.array.set([a, vT, c, vT, a, vB, c, vB]); g.attributes.uv.needsUpdate = true;
      mat = spineM;
    }
    return { g, mat };
  };
  const lo = spineHalf(false); add(lo.g, lo.mat, root, -t / 4, 0, d / 2 + 0.0004);
  // front half, hinged at the spine
  const pivot = new THREE.Group(); pivot.position.set(0, 0, d / 2); root.add(pivot);
  add(new THREE.BoxGeometry(bd, h, d), cloth, pivot, t / 2 - bd / 2, 0, -d / 2);
  add(new THREE.BoxGeometry(t / 2 - bd, ph, pd), edge, pivot, (t / 2 - bd) / 2, 0, zp - d / 2);
  add(new THREE.PlaneGeometry(d, h).rotateY(Math.PI / 2), coverMat, pivot, t / 2 + 0.0004, 0, -d / 2);
  add(new THREE.PlaneGeometry(pd - 0.004, ph - 0.004).rotateY(-Math.PI / 2), pageMat('left'), pivot, -0.0004, 0, zp - d / 2);
  const hi = spineHalf(true); add(hi.g, hi.mat, pivot, t / 4, 0, 0.0004);
  root.traverse((o) => { o.userData.dyn = true; });
  // the real cover, as soon as it has loaded
  let live = true;
  coverImage(b).then((img) => {
    if (!live || !img) return;
    const old = coverMat.map; coverMat.map = canvasTex(artCover(img, d / h), { repeat: false }); coverMat.needsUpdate = true; old.dispose(); kick();
  });
  return {
    root, it,
    setOpen(k) { pivot.rotation.y = -Math.PI * k; },
    dispose() {
      live = false;
      root.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); if (o.material !== spineM) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      scene.remove(root);
    },
  };
}
// cover pictures: the app's (Open Library, or your own photo), fetched once per book
const coverImgs = new Map();
function coverImage(b) {
  const key = b.id + '|' + JSON.stringify(b.art || null);
  if (!coverImgs.has(key)) coverImgs.set(key, track((async () => {
    const C = window.TomesteadCovers;
    if (!C || !C.coverSrc) return null;
    let src = null; try { src = await C.coverSrc(b, 'L'); } catch {}
    if (!src) return null;
    return new Promise((res) => {
      const im = new Image();
      if (!/^(data|blob):/.test(src)) im.crossOrigin = 'anonymous';      // so it can be drawn into the room
      const t = setTimeout(() => res(null), 8000);
      im.onload = () => { clearTimeout(t); res(im.naturalWidth > 2 ? im : null); };
      im.onerror = () => { clearTimeout(t); res(null); };
      im.src = src;
    });
  })()));
  return coverImgs.get(key);
}
const COVER_W = 512;
function artCover(img, aspect) {
  const [c, x] = mkCanvas(COVER_W, Math.round(COVER_W / aspect));
  const s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  x.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
  // the hinge groove near the spine and a little sheen, as on a real board
  const g = x.createLinearGradient(0, 0, c.width * 0.08, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, c.width * 0.08, c.height);
  return c;
}
const SERIF = '"IM Fell English", Georgia, serif', SANS = '-apple-system, "Segoe UI", Roboto, sans-serif';
function wrapLines(x, text, maxW) {
  const out = [];
  for (const para of String(text).split(/\n/)) {
    let line = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const tryL = line ? line + ' ' + w : w;
      if (x.measureText(tryL).width > maxW && line) { out.push(line); line = w; } else line = tryL;
    }
    out.push(line);
  }
  return out;
}
// the plain cloth cover the app uses when there's no picture: a gold frame, the title and author
function plainCover(b, aspect) {
  const [c, x] = mkCanvas(COVER_W, Math.round(COVER_W / aspect));
  const W = c.width, H = c.height, [bg, ink] = colorOf(b);
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const v = x.createRadialGradient(W / 2, H * 0.4, W * 0.1, W / 2, H / 2, W * 0.9); v.addColorStop(0, 'rgba(255,255,255,.08)'); v.addColorStop(1, 'rgba(0,0,0,.28)');
  x.fillStyle = v; x.fillRect(0, 0, W, H);
  const gold = '#d9b46a';
  x.strokeStyle = gold; x.lineWidth = 6; x.strokeRect(W * 0.09, W * 0.09, W * 0.82, H - W * 0.18);
  x.lineWidth = 2; x.strokeRect(W * 0.12, W * 0.12, W * 0.76, H - W * 0.24);
  x.fillStyle = gold; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `${Math.round(W * 0.07)}px ${SERIF}`; x.fillText('✦', W / 2, H * 0.22);
  let fs = W * 0.11; x.font = `${fs}px ${SERIF}`;
  let lines = wrapLines(x, b.title || '', W * 0.66);
  while (lines.length > 4 && fs > W * 0.07) { fs -= 2; x.font = `${fs}px ${SERIF}`; lines = wrapLines(x, b.title || '', W * 0.66); }
  lines = lines.slice(0, 5);
  const y0 = H * 0.44 - (lines.length - 1) * fs * 0.6;
  lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * fs * 1.2));
  const yl = y0 + lines.length * fs * 1.2;
  x.fillRect(W * 0.4, yl, W * 0.2, 3);
  if (b.author) { x.font = `italic ${Math.round(W * 0.058)}px ${SERIF}`; x.fillText(b.author, W / 2, yl + W * 0.1); }
  const g = x.createLinearGradient(0, 0, W * 0.08, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, W * 0.08, H);
  return c;
}
// the open pages, laid out like the app's open book (so the hand-over to it is seamless):
// on a wide screen details and the summary on the left, your review and favourite lines on the right;
// on a phone (one page at a time) the right-hand page carries the details and your review
const REVIEW_HEAD = { read: 'My review', reading: 'Thoughts so far', want: 'Why I want to read it', dnf: 'Why I put it down' };
const REVIEW_EMPTY = { read: 'You haven’t written a review yet.', reading: 'Nothing noted yet.', want: 'No note yet.', dnf: 'No note yet.' };
function pageCanvas(b, side, aspect) {
  const W = 900, H = Math.round(W / aspect), narrow = innerWidth < 720;
  const [c, x] = mkCanvas(W, H);
  x.fillStyle = '#f3e9d2'; x.fillRect(0, 0, W, H);
  // the gutter darkens toward the spine
  const gut = side === 'right' ? x.createLinearGradient(0, 0, W * 0.14, 0) : x.createLinearGradient(W, 0, W * 0.86, 0);
  gut.addColorStop(0, 'rgba(90,60,25,.28)'); gut.addColorStop(1, 'rgba(90,60,25,0)');
  x.fillStyle = gut; x.fillRect(0, 0, W, H);
  const pad = W * 0.1, maxW = W - pad * 2, bottom = H - W * 0.12;
  let y = W * 0.12;
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  const ink = '#22170f', soft = '#5a4a3a', gold = '#9a6e22';
  const write = (text, font, color, lh, max = 99) => {
    x.font = font; x.fillStyle = color;
    const lines = wrapLines(x, text, maxW);
    for (const l of lines.slice(0, max)) { if (y + lh > bottom) return false; y += lh; x.fillText(l, pad, y); }
    return true;
  };
  const gap = (n) => { y += n; };
  const st = stOf(b), r = Number(b.rating) || 0;
  const info = () => {
    write(b.title || '', `${W * 0.072}px ${SERIF}`, ink, W * 0.082, 3);
    if (b.author) { gap(W * 0.01); write('by ' + b.author, `italic ${W * 0.04}px ${SERIF}`, soft, W * 0.05, 2); }
    if (st === 'read') { gap(W * 0.02); write(r ? starText(r) : 'Not rated', `${W * 0.045}px ${SERIF}`, gold, W * 0.06, 1); }
    const pr = st === 'reading' ? progressOf(b) : null;
    gap(W * 0.02);
    write([STATUS[st], pr ? pr.text : ''].filter(Boolean).join(' · '), `600 ${W * 0.03}px ${SANS}`, st === 'reading' ? '#8b2a1f' : soft, W * 0.045, 1);
    const meta = [b.finished ? `Finished ${fmtDate(b.finished)}` : '', b.series ? `Series: ${b.series}${b.seriesNo ? ' #' + b.seriesNo : ''}` : '', b.pages ? `${b.pages} pages` : ''].filter(Boolean);
    for (const l of meta) write(l, `${W * 0.03}px ${SANS}`, soft, W * 0.045, 1);
  };
  const rule = () => { gap(W * 0.04); if (y + W * 0.06 > bottom) return; x.font = `${W * 0.04}px ${SERIF}`; x.fillStyle = gold; x.textAlign = 'center'; x.fillText('❦', W / 2, y + W * 0.03); x.textAlign = 'left'; y += W * 0.06; };
  const heading = (t) => { gap(W * 0.03); write(t, `${W * 0.045}px ${SERIF}`, ink, W * 0.06, 1); gap(W * 0.01); };
  const review = () => {
    heading(REVIEW_HEAD[st] || 'My review');
    if (b.review) write(b.review, `${W * 0.036}px ${SERIF}`, ink, W * 0.052);
    else write(REVIEW_EMPTY[st] || '', `italic ${W * 0.034}px ${SERIF}`, soft, W * 0.05);
  };
  const quotes = () => {
    heading('Favorite lines');
    const qs = Array.isArray(b.quotes) ? b.quotes : [];
    if (!qs.length) write('+ Save a line you loved', `${W * 0.03}px ${SANS}`, '#7a4a1a', W * 0.045, 1);
    for (const q of qs.slice(0, 3)) { write('“' + q.text + '”', `italic ${W * 0.034}px ${SERIF}`, ink, W * 0.05, 4); gap(W * 0.015); }
  };
  const about = () => {
    heading('About the book');
    const a = b.about && b.about.text;
    write(a || 'No summary yet.', `${a ? '' : 'italic '}${W * 0.032}px ${SERIF}`, a ? ink : soft, W * 0.048);
  };
  if (side === 'left') { if (narrow) about(); else { info(); rule(); about(); } }
  else if (narrow) { info(); rule(); review(); rule(); quotes(); }
  else { review(); rule(); quotes(); }
  if (!narrow || side === 'left') { x.font = `italic ${W * 0.032}px ${SERIF}`; x.fillStyle = soft; x.textAlign = 'center'; x.fillText(side === 'left' ? 'i' : 'ii', W / 2, H - W * 0.05); }
  return c;
}

// ---- the camera, leaning in over the open book until it sits where the app draws its open book
// (the same sizes as reader.js geo(): one page on a phone, the whole spread on a wider screen)
function readingView(o) {
  const vw = innerWidth, vh = innerHeight, narrow = vw < 720;
  let Wb, Hb;
  if (narrow) { Wb = Math.min(vw * 0.9, 440); Hb = Math.min(Wb / 0.68, vh * 0.72); Wb = Hb * 0.68; }
  else { Hb = Math.min(vh * 0.78, 820, (vw * 0.92 / 2) / 0.68); Wb = Hb * 0.68; }
  const sx = narrow ? vw * 0.05 + Wb / 2 : vw / 2, sy = vh * (narrow ? 0.45 : 0.47);
  const { h, d } = o.it, pd = d - 0.005, ph = h - 0.006, zp = d / 2 - pd / 2 - 0.0005;
  const R = o.carry.root; R.updateMatrixWorld(true);
  const P = new THREE.Vector3(0, 0, narrow ? zp : d / 2).applyMatrix4(R.matrixWorld);
  const n = new THREE.Vector3(1, 0, 0).transformDirection(R.matrixWorld);       // the pages face this way (up)
  const top = new THREE.Vector3(0, 1, 0).transformDirection(R.matrixWorld);     // toward the top of the book
  const a = 0.2;                                                                 // looking down, tilted a touch, as if sitting at the desk
  const dir = n.clone().multiplyScalar(-Math.cos(a)).addScaledVector(top, Math.sin(a)).normalize();
  const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const D = Math.max(ph / Hb, pd / (Wb * 1.08)) * vh / (2 * vt);                // as tall as the app's page (unless that makes it much wider)
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
  const right = new THREE.Vector3().crossVectors(dir, up).normalize();
  const k = 2 * D * vt / vh;
  const T = P.clone().addScaledVector(right, -(sx - vw / 2) * k).addScaledVector(up, (sy - vh / 2) * k);
  return { pos: T.clone().addScaledVector(dir, -D), dir, dist: D };
}
function zoomTo(to, dur) {
  if (calm.matches) dur = Math.min(dur, 0.35);
  cam.yaw = 0; cam.pitch = 0; cam.vyaw = 0; cam.vpitch = 0;
  tween = { t: 0, dur, flat: true, from: { pos: cam.pos.clone(), dir: lookDir(), dist: cam.dist }, to };
}
const T_OUT = 1.45, T_OPEN = 0.8, T_ZOOM = 1.0, T_CLOSE = 0.65, T_BACK = 1.45;
const sped = (s) => (calm.matches ? Math.min(s, 0.4) : s);

// ---- holding the book: the second tap on a spine brings it off the shelf and down into your hands,
// closed, cover toward you. Tap the cover and it falls open where the app's open book is drawn, and
// that takes over; closing it brings it back to your hands. Tap anywhere else and it goes home.
// "Start reading" lowers it and settles you into the armchair with the timer running.
function camBasis() {
  camera.updateMatrixWorld();
  const R = new THREE.Vector3(), U = new THREE.Vector3(), B = new THREE.Vector3();
  camera.matrixWorld.extractBasis(R, U, B);
  return { R, U, B, P: new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), vt: Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) };
}
// the point in the room that shows at screen pixel (sx, sy), D metres from the eye
function screenPoint(c, sx, sy, D) {
  const k = 2 * D * c.vt / innerHeight;
  return c.P.clone().addScaledVector(c.B, -D).addScaledVector(c.R, (sx - innerWidth / 2) * k).addScaledVector(c.U, -(sy - innerHeight / 2) * k);
}
const basisQ = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
// held closed: cover toward you, spine on your left, its top tipped away a little, a touch low on screen
function holdPose(it) {
  const c = camBasis(), vw = innerWidth, vh = innerHeight;
  let D = it.h / ((vw < 720 ? 0.4 : 0.46) * 2 * c.vt);
  D = Math.max(D, it.d / (0.62 * 2 * c.vt * vw / vh));
  const a = 0.24, U2 = c.U.clone().multiplyScalar(Math.cos(a)).addScaledVector(c.B, -Math.sin(a)), B2 = c.B.clone().multiplyScalar(Math.cos(a)).addScaledVector(c.U, Math.sin(a));
  const q = new THREE.Quaternion().setFromAxisAngle(B2, -0.05).multiply(basisQ(B2, U2, c.R.clone().negate()));
  return { pos: screenPoint(c, vw / 2, vh * 0.4, D), q, dist: D, U: c.U };
}
// open, facing you, its pages exactly where the app draws its open book (reader.js geo(): one page
// on a phone, the whole spread on a wider screen)
function readPose(it) {
  const c = camBasis(), vw = innerWidth, vh = innerHeight, narrow = vw < 720;
  let Wb, Hb;
  if (narrow) { Wb = Math.min(vw * 0.9, 440); Hb = Math.min(Wb / 0.68, vh * 0.72); Wb = Hb * 0.68; }
  else { Hb = Math.min(vh * 0.78, 820, (vw * 0.92 / 2) / 0.68); Wb = Hb * 0.68; }
  const sx = narrow ? vw * 0.05 + Wb / 2 : vw / 2, sy = vh * (narrow ? 0.45 : 0.47);
  const { h, d } = it, pd = d - 0.005, ph = h - 0.006, zp = d / 2 - pd / 2 - 0.0005;
  const D = Math.max(ph / Hb, pd / (Wb * 1.08)) * vh / (2 * c.vt);
  const q = basisQ(c.B, c.U, c.R.clone().negate());
  const pos = screenPoint(c, sx, sy, D).sub(new THREE.Vector3(0, 0, narrow ? zp : d / 2).applyQuaternion(q));
  return { pos, q };
}
function setPose(obj, P) { obj.position.copy(P.pos); obj.quaternion.copy(P.q); }
function mixPose(A, B, k) { return { pos: A.pos.clone().lerp(B.pos, k), q: A.q.clone().slerp(B.q, k) }; }
// u = 0 on the shelf … 1 in your hands. From the bookcase it slides out of its slot and comes down to
// you; from anywhere else (the display case, search) it simply rises into view
function handFlight(o, u) {
  const H = holdPose(o.it), obj = o.carry.root;
  if (!o.shelf) {
    const k = ease(u);
    obj.position.copy(H.pos).addScaledVector(H.U, -(1 - k) * 0.5 * H.dist); obj.quaternion.copy(H.q);
    return;
  }
  const { home, homeRot } = o.m.userData;
  const qHome = new THREE.Quaternion().setFromEuler(homeRot);
  const out = home.clone().add(new THREE.Vector3(0, 0.03, 0.22));
  const S = 0.3;
  if (u < S) { const k = ease(u / S); obj.position.lerpVectors(o.p0, out, k); obj.quaternion.slerpQuaternions(o.q0, qHome, k); return; }
  const k = ease((u - S) / (1 - S));
  const ctrl = out.clone().lerp(H.pos, 0.5).add(new THREE.Vector3(0, 0.1, 0));
  obj.position.copy(bez(out, ctrl, H.pos, k)); obj.quaternion.slerpQuaternions(qHome, H.q, k);
}
const T_HAND = 1.1, T_LIFT = 0.85, T_SHUT = 0.6, T_HOME = 1.0, T_STOW = 0.45;

function openOnDesk(id) {
  if (!world) return;
  if (outBook) {
    if (outBook.phase === 'back') outBook.pending = id;
    else if (outBook.phase === 'held' && outBook.id !== id) { outBook.pending = id; putAway(); }
    return;
  }
  const b = lib.books.find((x) => x.id === id);
  if (!b) return;
  closeCard(); cam.vx = 0;
  const m = world.books.byId.get(id) || null;
  if (pulled && pulled !== m) pulled.userData.anim = -1;
  pulled = null;
  const carry = buildCarry(b, m);
  const o = { id, b, m, it: carry.it, carry, from: station, shelf: !!m && station === 'shelf', phase: 'out', t: 0, dur: sped(T_HAND), p0: null, q0: null, pending: null };
  if (m) {
    delete m.userData.anim; m.userData.p = 0;
    if (m.userData.glow) m.userData.glow.material.opacity = 0;
    o.p0 = m.position.clone(); o.q0 = m.quaternion.clone();
    m.visible = false;
    browseIdx = Math.max(0, indexOfMesh(m));
  }
  outBook = o;
  handFlight(o, 0);
  if (world.tome) world.tome.rest();
  shelfTools();
  kick(4000);
}
function stepDesk(dt) {
  const o = outBook;
  if (!o) return;
  o.t += dt;
  const R = o.carry.root;
  if (o.phase === 'out') {
    const u = Math.min(1, o.t / o.dur);
    handFlight(o, u);
    if (u >= 1) toHands();
  } else if (o.phase === 'held') {
    setPose(R, holdPose(o.it));             // (it stays in your hands if the view moves)
    return;
  } else if (o.phase === 'open') {
    const k = Math.min(1, o.t / sped(T_LIFT)), e = ease(k);
    setPose(R, mixPose(holdPose(o.it), readPose(o.it), e));
    o.carry.setOpen(ease(Math.min(1, Math.max(0, (k - 0.15) / 0.85))));
    if (k >= 1) handOff();
  } else if (o.phase === 'desk') {
    setPose(R, readPose(o.it));
    return;
  } else if (o.phase === 'close') {
    const k = Math.min(1, o.t / sped(T_SHUT)), e = ease(k);
    o.carry.setOpen(1 - ease(Math.min(1, k / 0.8)));
    setPose(R, mixPose(readPose(o.it), holdPose(o.it), e));
    if (k >= 1) { o.carry.setOpen(0); toHands(); }
  } else if (o.phase === 'stow') {
    // lowered out of sight on the way to the armchair
    const k = Math.min(1, o.t / sped(T_STOW)), H = holdPose(o.it);
    R.position.copy(H.pos).addScaledVector(H.U, -ease(k) * 0.6 * H.dist); R.quaternion.copy(H.q);
    if (k >= 1) { const id = o.id; homeAgain(); if (HOST && HOST.startTimer) HOST.startTimer(id); }
  } else if (o.phase === 'back') {
    const u = Math.min(1, o.t / o.dur);
    handFlight(o, 1 - u);
    if (u >= 1) homeAgain();
  }
  renderer.shadowMap.needsUpdate = true;
  kick(300);
}
function toHands() {
  const o = outBook;
  o.phase = 'held'; o.t = 0;
  setPose(o.carry.root, holdPose(o.it));
  renderer.shadowMap.needsUpdate = true;
  heldCard(o.b);
  kick();
}
function heldCard(b) {
  const st = stOf(b), t = HOST && HOST.timer && HOST.timer();
  const going = t && t.id === b.id;
  const canRead = HOST && HOST.startTimer && (st === 'reading' || st === 'want' || going);
  openCard(`<h2>${esc(b.title)}</h2>${b.author ? `<div class="by">${esc(b.author)}</div>` : ''}
    <div class="acts"><button type="button" data-act="hold-open">Open it</button>${canRead ? `<button type="button" class="quiet" data-act="hold-read">${going ? 'Back to reading' : 'Start reading'}</button>` : ''}</div>
    <div class="note">Tap the cover to open it, or anywhere else to put it back.</div>`, 'held');
}
// a tap while it's moving: skip ahead (to your hands, or to the open book)
function skipAhead() {
  const o = outBook; if (!o) return;
  if (o.phase === 'out') toHands();
  else if (o.phase === 'open') { o.carry.setOpen(1); setPose(o.carry.root, readPose(o.it)); handOff(); }
}
function openHeld() {
  const o = outBook; if (!o || o.phase !== 'held') return;
  closeCard();
  o.phase = 'open'; o.t = 0;
  kick(2000);
}
function hitsHeld(px, py) {
  const o = outBook; if (!o) return false;
  ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObject(o.carry.root, true).length > 0;
}
// the app's open book takes over, right where the room's lies
function handOff() {
  const o = outBook;
  o.phase = 'desk';
  haptic('soft');
  if (window.TomesteadSound) window.TomesteadSound.page();
  renderer.shadowMap.needsUpdate = true;
  kick();
  if (HOST && HOST.openOnDesk) {
    const ok = HOST.openOnDesk(o.id, { onClosed: () => { if (outBook === o) closeUp(); } });
    if (ok === false) closeUp();
    return;
  }
  bookCard(o.b);
}
// closing the app's book: it shuts and comes back to your hands
function closeUp() {
  const o = outBook;
  if (!o || o.phase !== 'desk') return;
  if (cardKind === 'book') closeCard();
  o.phase = 'close'; o.t = 0;
  kick(1500);
}
// back to the shelf (or the display case)
function putAway() {
  const o = outBook;
  if (!o || o.phase !== 'held') return;
  closeCard();
  o.phase = 'back'; o.t = 0; o.dur = sped(T_HOME);
  if (o.m && o.shelf) {
    const P = station === 'shelf' ? pulledPose(o.m) : { pos: o.m.userData.home.clone(), q: new THREE.Quaternion().setFromEuler(o.m.userData.homeRot) };
    o.p0 = P.pos; o.q0 = P.q;
  }
  kick(2000);
}
function readHeld() {
  const o = outBook; if (!o || o.phase !== 'held') return;
  closeCard();
  o.phase = 'stow'; o.t = 0;
  kick(1000);
}
function homeAgain() {
  const o = outBook;
  outBook = null;
  o.carry.dispose();
  const m = o.m;
  if (m) {
    m.visible = true;
    if (o.shelf && station === 'shelf' && o.phase === 'back') { pulled = m; m.userData.anim = 0; m.userData.p = 1; glowFor(m).material.opacity = 0.22; pullPose(m, 1); }
    else { m.position.copy(m.userData.home); m.rotation.copy(m.userData.homeRot); }
  }
  renderer.shadowMap.needsUpdate = true;
  shelfTools();
  kick();
  if (o.pending) setTimeout(() => openOnDesk(o.pending), 60);
}
// the shelf was re-made while the book was out (an edit, a sync): keep its new slot empty until it's back
function reacquireOutBook() {
  const o = outBook; if (!o) return;
  const nm = world.books.byId.get(o.id) || null;
  o.m = nm;
  if (!nm) return;
  nm.visible = false;
  if (o.phase === 'back') { const P = o.from === 'shelf' ? pulledPose(nm) : { pos: nm.userData.home.clone(), q: new THREE.Quaternion().setFromEuler(nm.userData.homeRot) }; o.p0 = P.pos; o.q0 = P.q; }
}
function dropOutBook() {
  const o = outBook; if (!o) return;
  outBook = null;
  o.carry.dispose();
  if (world) world.desk.restore();
  if (o.m) { o.m.visible = true; o.m.position.copy(o.m.userData.home); o.m.rotation.copy(o.m.userData.homeRot); }
}

// ---------------------------------------------------------------- the cards
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function fmtDate(d) { try { return new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }); } catch { return d; } }
const STATUS = { read: 'Read', reading: 'Reading now', want: 'To read', dnf: 'Set aside' };
// stars as text, halves included: ★★★½☆
const starText = (v) => { const r = Math.round((Number(v) || 0) * 2) / 2, f = Math.floor(r), h = r - f ? 1 : 0; return '★'.repeat(f) + (h ? '½' : '') + '☆'.repeat(5 - f - h); };
function progressOf(b) {
  const pages = Number(b.pages) || 0, p = Number(b.progress) || 0;
  if (!p) return null;
  if ((b.format === 'ebook' || b.format === 'audio') || !pages) return { pct: Math.min(100, p), text: `${Math.round(p)}%` };
  return { pct: Math.min(100, (p / pages) * 100), text: `Page ${p} of ${pages}` };
}
function sampleNote() { return lib.sample ? '<div class="note">These are sample books. Open this page on the phone where you use Tomestead to see your own shelf here.</div>' : ''; }
// (the test page has no app to open the book in: a card stands in for it)
function bookCard(b) {
  const r = Number(b.rating) || 0;
  const pr = b.status === 'reading' ? progressOf(b) : null;
  const meta = [STATUS[b.status || 'read'], b.pages ? `${b.pages} pages` : '', b.format === 'audio' && b.hours ? `${b.hours} h audiobook` : '', b.finished ? `Finished ${fmtDate(b.finished)}` : ''].filter(Boolean).join(' · ');
  openCard(`<h2>${esc(b.title)}</h2>${b.author ? `<div class="by">${esc(b.author)}</div>` : ''}
    ${r && (b.status || 'read') === 'read' ? `<div class="stars">${starText(r)}</div>` : ''}
    <div class="meta">${esc(meta)}</div>
    ${pr ? `<div class="bar"><i style="width:${pr.pct}%"></i></div><div class="meta">${esc(pr.text)}</div>` : ''}
    <div class="note">In the app, the book opens here to your review.</div>${sampleNote()}
    <div class="acts"><button type="button" data-act="putback">Put it back</button></div>`, 'book');
}
function trophyCard(y) {
  const t = (lib.trophies || {})[y] || {};
  const n = Number(t.goal) || 0;
  openCard(`<div class="eyebrow">On the mantel</div><h2>${esc(y)} reading goal</h2>
    <div class="meta">${n ? `You set out to read ${n} ${n === 1 ? 'book' : 'books'} and did it${t.at ? ` (${esc(fmtDate(t.at))})` : ''}.` : 'Goal reached.'}</div>`, 'trophy');
}
function deskCard() {
  const reading = lib.books.filter((b) => b.status === 'reading');
  const t = HOST && HOST.timer ? HOST.timer() : null;
  const row = (b) => {
    const pr = progressOf(b), on = t && t.id === b.id;
    const acts = !HOST ? '' : on
      ? `<div class="acts"><button type="button" class="timer-on" data-act="timer-stop" data-id="${esc(b.id)}"><span class="rec"></span><span data-since="${t.start}">0:00</span> · Stop</button>${HOST.settle ? `<button type="button" class="quiet" data-act="settle" data-id="${esc(b.id)}">Settle in</button>` : ''}<button type="button" class="quiet" data-act="open" data-id="${esc(b.id)}">Open the book</button></div>`
      : `<div class="acts"><button type="button" data-act="timer-start" data-id="${esc(b.id)}">${t ? 'Switch timer here' : 'Start reading'}</button><button type="button" class="quiet" data-act="progress" data-id="${esc(b.id)}">Update progress</button><button type="button" class="quiet" data-act="open" data-id="${esc(b.id)}">Open</button></div>`;
    return `<li${on ? ' class="timing"' : ''}><b>${esc(b.title)}</b>${b.author ? ` · <i>${esc(b.author)}</i>` : ''}${pr ? `<div class="bar"><i style="width:${pr.pct}%"></i></div><span class="meta">${esc(pr.text)}</span>` : ''}${acts}</li>`;
  };
  if (HOST) {
    return openCard(`<div class="eyebrow">On the desk</div><h2>${reading.length ? 'Reading now' : 'Nothing open yet'}</h2>
      ${reading.length ? `<ul>${reading.map(row).join('')}</ul><div class="meta desk-tip">${t ? 'When you stop, tap Stop and tell it where you got to.' : 'Start reading dims the room, starts a timer and lights the fire. Stop it to log your time and page.'}</div>` : deskPile()}`, 'desk');
  }
  openCard(`<div class="eyebrow">On the desk</div><h2>${reading.length ? 'Reading now' : 'Nothing open yet'}</h2>
    ${reading.length ? `<ul>${reading.map(row).join('')}</ul>` : '<div class="meta">Start a book and it will lie open here.</div>'}
    <div class="note">In the app, the desk has a reading timer: start it when you sit down, stop it to log your time and page.</div>${sampleNote()}`, 'desk');
}
// nothing open: the top of the to-read pile, ready to start
function deskPile() {
  const want = wantOrder(lib.books.filter((b) => b.status === 'want')).slice(0, 3);
  if (!want.length) return `<div class="meta">Start a book and it will lie open here.</div><div class="acts"><button type="button" data-act="add">Add a book</button></div>`;
  const n = lib.books.filter((b) => b.status === 'want').length;
  return `<div class="meta">Pick one from your to-read pile${n > 3 ? ` (${n} waiting)` : ''} and it will lie open here.</div>
    <ul>${want.map((b) => `<li><b>${esc(b.title)}</b>${b.author ? ` · <i>${esc(b.author)}</i>` : ''}${b.upNext ? ' <span class="upnext">Up next</span>' : ''}
      <div class="acts"><button type="button" data-act="start" data-id="${esc(b.id)}">Start reading</button><button type="button" class="quiet" data-act="open" data-id="${esc(b.id)}">Open</button></div></li>`).join('')}</ul>
    <div class="acts"><button type="button" class="quiet" data-act="add">Add a different book</button></div>`;
}
// the to-read pile: books marked "Up next" first (in the order you marked them), then newest first
function wantOrder(list) {
  return [...list].sort((a, b) => (!a.upNext - !b.upNext) || ((Number(a.upNext) || 0) - (Number(b.upNext) || 0)) || (Number(b.addedAt) || 0) - (Number(a.addedAt) || 0));
}
function magic() {
  world.tome.wake();
  if (HOST) { setTimeout(() => HOST.openRecs(), 650); return; }
  const want = lib.books.filter((b) => b.status === 'want').slice(0, 4);
  openCard(`<div class="eyebrow">The tome stirs…</div><h2>What to read next</h2>
    ${want.length ? `<div class="meta">Waiting on your to-read pile:</div><ul>${want.map((b) => `<li><b>${esc(b.title)}</b>${b.author ? ` · <i>${esc(b.author)}</i>` : ''}</li>`).join('')}</ul>` : '<div class="meta">Your to-read pile is empty.</div>'}
    <div class="note">In the app, this is where "What to read next" would open, with picks from Open Library based on the books you rate highest.</div>${sampleNote()}`);
}
function hearthCard() {
  const sk = HOST && HOST.streak ? HOST.streak() : null;
  const streak = sk ? (sk.cur ? `<div class="streak"><span class="flame" aria-hidden="true"></span><b>${sk.cur}</b> ${sk.cur === 1 ? 'day' : 'days'} in a row${sk.readToday ? '' : ' · read today to keep it going'}</div>`
    : `<div class="meta">${sk.best ? `Your longest streak is ${sk.best} ${sk.best === 1 ? 'day' : 'days'}. Read today to start a new one.` : 'Read today to start a streak.'}</div>`) : '';
  openCard(`<div class="eyebrow">By the fire</div><h2>Goals, streaks and trophies</h2>
    ${streak}
    <div class="meta">Your streak, goals and year in books live by the fire. Trophies you earn stand on the mantel.</div>
    ${(() => { const nx = HOST && HOST.nextUnlock ? HOST.nextUnlock() : null; return nx ? `<div class="meta next-up">✦ ${esc(nx.text)}</div>` : ''; })()}
    <div class="acts"><button type="button" data-act="calendar">Reading calendar</button><button type="button" class="quiet" data-act="goals">Reading goals</button><button type="button" class="quiet" data-act="year">Year in review</button>${HOST && HOST.openLife ? '<button type="button" class="quiet" data-act="life">Your reading life</button>' : ''}</div>`, 'hearth');
}
let cardKind = '', clockTimer = null;
let peekNext = false;
function openCard(html, kind = '') {
  // folded ("peek"): only the card's eyebrow and title show, as a small tab; tapping it opens it.
  // A card that's folded stays folded when it refreshes itself.
  const was = !$('card').hidden && $('card').classList.contains('peek') && cardKind === kind;
  cardKind = kind;
  $('card-body').innerHTML = html; $('card').hidden = false;
  const fold = (peekNext || was) && !!$('card-body').querySelector('h2');
  peekNext = false;
  setPeek(fold);
  $('card').classList.toggle('searchcard', kind === 'search');
  if (kind !== 'search') searching = false;
  shelfTools();
  clearInterval(clockTimer); clockTimer = null;
  // a running reading timer ticks on the card
  if ($('card-body').querySelector('[data-since]')) {
    const tickClock = () => $('card-body').querySelectorAll('[data-since]').forEach((el) => { el.textContent = clockText(Date.now() - Number(el.dataset.since)); });
    tickClock(); clockTimer = setInterval(tickClock, 1000);
  }
}
function closeCard() { if (arranging && cardKind === 'arrange') { const A = arranging; arranging = null; if (A.lifted) A.lifted.position.y -= 0.03; kick(); } $('card').hidden = true; setPeek(false); cardKind = ''; searching = false; clearInterval(clockTimer); clockTimer = null; shelfTools(); }
const cardOpenBtn = document.createElement('button');
cardOpenBtn.type = 'button'; cardOpenBtn.className = 'card-open';
cardOpenBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$('card').appendChild(cardOpenBtn);
function setPeek(on) {
  $('card').classList.toggle('peek', on);
  cardOpenBtn.hidden = !on;
  cardOpenBtn.setAttribute('aria-expanded', 'false');
  const t = $('card-body').querySelector('h2');
  cardOpenBtn.setAttribute('aria-label', `Open ${t ? t.textContent : 'card'}`);
}
// tapping a folded card anywhere (but its ×) opens it
$('card').addEventListener('click', (e) => {
  if (!$('card').classList.contains('peek') || e.target.closest('.card-x')) return;
  e.stopPropagation(); setPeek(false); cardOpenBtn.setAttribute('aria-expanded', 'true');
}, true);
function clockText(ms) {
  const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), p2 = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p2(m)}:${p2(t % 60)}` : `${m}:${p2(t % 60)}`;
}
$('card').querySelector('.card-x').addEventListener('click', () => { if (cardKind === 'tour') markTour(); if (outBook) { if (outBook.phase === 'held') putAway(); else closeUp(); return; } if (cardKind !== 'search') putBack(); closeCard(); });
// each place along the bottom gets a small line drawing above its name
const STATION_ICONS = {
  room: '<path d="M3 20h18M5 20V9l7-5 7 5v11M10 20v-5h4v5"/>',
  shelf: '<path d="M4 4v16M8 6v14M12 5v15M16 7l3 13M3 20h18"/>',
  desk: '<path d="M3 13h18M5 13v7M19 13v7M8 13l3-6 4 2M15 9l-1 4"/>',
  hearth: '<path d="M12 21c-4 0-6-2.6-6-5.6 0-3.2 3-4.9 3.6-8.4 2.4 1.6 3.4 3.6 3.4 5.6 1-.6 1.6-1.8 1.8-3 1.8 1.6 3.2 3.6 3.2 5.8 0 3-2 5.6-6 5.6z"/>',
  tome: '<path d="M3 6c3-1 6-1 9 1 3-2 6-2 9-1v12c-3-1-6-1-9 1-3-2-6-2-9-1zM12 7v12"/>',
  paper: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4"/>',
  display: '<path d="M12 4.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.8l5-.7z"/>',
  authors: '<path d="M12 3c3.6 0 6 3.6 6 9s-2.4 9-6 9-6-3.6-6-9 2.4-9 6-9zM12 7.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8.6 17c.7-2 2-3 3.4-3s2.7 1 3.4 3"/>',
  family: '<path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 20c.5-3.5 2.8-5.5 5.5-5.5s5 2 5.5 5.5M13.5 15.2c.8-.5 1.6-.7 2.5-.7 2.4 0 4.3 1.8 4.8 5.5"/>',
};
function stationIcon(b) {
  const d = STATION_ICONS[b.dataset.go];
  if (!d || b.querySelector('.st-ic')) return;
  const label = b.textContent.trim();
  b.innerHTML = `<svg class="st-ic" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg><span class="st-name">${esc(label)}</span>`;
}
document.querySelectorAll('.stations button').forEach((b) => { stationIcon(b); b.addEventListener('click', () => { putBack(); go(b.dataset.go === 'room' ? home() : b.dataset.go); kick(); }); });
// ---------------------------------------------------------------- the morning paper (trivia.js)
// One literary question a day, on the armchair in the reading corner. The paper lies folded until
// it's answered, then opens to the trivia page. The Paper button wears a small dot until then.
const Trivia = window.TomesteadTrivia || null;
let paperDay = '';
const normTitle = (t) => String(t || '').toLowerCase().replace(/^(the|a|an) /, '').replace(/[^a-z0-9]+/g, '');
function paperNow(instant = false) {
  if (!Trivia || !world || !world.paper) return;
  const st = Trivia.state();
  const [y, m, d] = st.key.split('-').map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const moving = world.paper.set(st, date, instant || paperDay === '');
  if (paperDay && paperDay !== st.key && !$('card').hidden && cardKind === 'trivia') triviaCard();
  paperDay = st.key;
  renderer.shadowMap.needsUpdate = true;
  if (moving) kick(1500); else kick(200);
  const b = document.querySelector('.stations [data-go="paper"]');
  if (b) b.classList.toggle('fresh', st.picked < 0);
  syncMail();
}
function triviaCard() {
  if (!Trivia) return;
  const st = Trivia.state(), bk = st.item.book;
  const owned = !!(bk && lib.books.some((b) => normTitle(b.title) === normTitle(bk.title)));
  const letter = HOST && HOST.letter ? HOST.letter() : null;
  const mail = letter ? `<div class="desk-letter"><span class="seal" aria-hidden="true"></span><div><b>A letter has come for you</b><span class="meta">${esc(letter.title)}</span></div><button type="button" data-act="letter">Open it</button></div>` : '';
  openCard(mail + Trivia.html(st, { canWant: !!(HOST && HOST.wantBook), owned }), 'trivia');
}
// Favorites and Authors: buttons along the bottom once the display case or the portrait gallery is in the room
let placeSig = '';
function placeButtons() {
  const bar = document.querySelector('.stations'); if (!bar) return;
  const want = [world && world.display && STATIONS.display ? 'display' : '', world && world.portraits && STATIONS.authors ? 'authors' : ''];
  const sig = want.join('|'); if (sig === placeSig) return; placeSig = sig;
  const before = bar.querySelector('[data-go="paper"]');
  for (const [k, label] of [['display', 'Favorites'], ['authors', 'Authors']]) {
    let b = bar.querySelector(`[data-go="${k}"]`);
    if (!want.includes(k)) { if (b) b.remove(); continue; }
    if (b) continue;
    b = document.createElement('button'); b.type = 'button'; b.dataset.go = k; b.textContent = label; stationIcon(b);
    b.addEventListener('click', () => { putBack(); go(k); kick(); });
    bar.insertBefore(b, before);
  }
  bar.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.go === station || (x.dataset.go === 'room' && isHome(station)))));
}
// the door in the right wall: an invisible tap area over it (the door itself is part of the shell)
let famDoorHit = null;
function placeFamilyDoor() {
  if (famDoorHit) { scene.remove(famDoorHit); famDoorHit.geometry.dispose(); famDoorHit = null; }
  const d = world && world.shell && world.shell.famDoor; if (!d) return;
  famDoorHit = new THREE.Mesh(new THREE.BoxGeometry(d.w + 0.2, d.h + 0.1, 0.4), new THREE.MeshBasicMaterial({ visible: false }));
  famDoorHit.position.set(d.x, (d.h + 0.1) / 2, d.z - 0.2); famDoorHit.userData.station = 'familydoor';
  scene.add(famDoorHit);
}
function throughFamilyDoor() {
  const fd = familyData();
  if (fd.on && fd.shelves.length) { putBack(); go('family'); kick(); return; }
  closeCard();
  if (HOST && HOST.openHousehold) HOST.openHousehold();
  else openCard(`<div class="eyebrow">The family parlour</div><h2>A room for your household</h2><div class="meta">Start a household and invite your family: each person’s bookcase stands in here.</div>`, 'family');
}
// (the family parlour is reached through its door in the room, not a button on the crowded bar:
// this only tidies away the old button, and leaves the parlour if the household is gone)
function familyButton() {
  const bar = document.querySelector('.stations');
  const b = bar && bar.querySelector('[data-go="family"]'); if (b) b.remove();
  const fd = familyData();
  if (!(fd.on && fd.shelves.length) && where === 'family') go(home());
}
if ($('light')) $('light').addEventListener('click', () => { mode = mode === 'day' ? 'night' : 'day'; world.applyLook(); kick(); });
addEventListener('keydown', (e) => {
  if (!active || outBook || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement && document.activeElement.tagName) || '')) return;
  const order = [home(), 'shelf', 'desk', 'hearth', 'tome'];
  if (station === 'shelf' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { selectBook(browseIdx + (e.key === 'ArrowRight' ? 1 : -1)); kick(); return; }
  if (station === 'shelf' && e.key === 'Enter' && pulled) { e.preventDefault(); openOnDesk(pulled.userData.book.id); return; }
  if (station === 'shelf' && (e.key === '/' || (e.key === 'f' && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); openSearch(); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') go(order[(Math.max(0, order.indexOf(isHome(station) ? home() : station)) + (e.key === 'ArrowRight' ? 1 : 4)) % 5]);
  if (e.key === 'Escape') { if (outBook && outBook.phase === 'held') { putAway(); return; } putBack(); closeCard(); }
  kick();
});


// ---------------------------------------------------------------- what your reading has earned
// Pieces of the room appear as your reading earns them (growth.js). Before then: bare floorboards,
// a bare wall over the mantel and in the reading corner, no ottoman or tea, no vine, a sleeping tome,
// no display case. (Everything useful works from the first minute; this only changes how it looks.)
function favourites() {
  if (Array.isArray(lib.showcase)) return lib.showcase.map((id) => lib.books.find((b) => b.id === id)).filter(Boolean).slice(0, 5);
  if (Grow) return Grow.favourites(lib.books);
  return lib.books.filter((b) => (b.status || 'read') === 'read' && Number(b.rating) > 0).sort((a, b) => Number(b.rating) - Number(a.rating)).slice(0, 5);
}
const favSig = () => favourites().map((b) => [b.id, b.rating, b.title, JSON.stringify(b.art || null)].join('~')).join('|');
let lastEarned = '', lastFav = '', lastTier = '';
function applyEarned() {
  if (!world) return;
  const F = world.furniture;
  world.tome.sleep(!shown('tome'));
  const rugOn = 'damask';               // (the claret damask rug is yours from the start)
  world.rug.visible = !!rugOn;
  if (rugOn && world.rug.material.map !== world.rugMaps[rugOn]) { world.rug.material.map = world.rugMaps[rugOn]; world.rug.material.alphaTest = rugOn === 'damask' && extra.rug ? 0.5 : 0; world.rug.material.needsUpdate = true; }
  if (F.hearth.art) F.hearth.art.visible = shown('mantel');
  F.hearth.cat.visible = shown('cat');
  if (F.nookPainting) F.nookPainting.visible = shown('nook');
  for (const o of [F.ottoman, F.teacup, F.steam]) if (o) o.visible = shown('ottoman');
  if (world.throwG) world.throwG.visible = shown('ottoman');
  world.books.setVine(shown('vine') ? (lib.theme.vine || 'roses') : 'none');
  buildDisplayNow();
  buildFloorNow();
  buildPortraitsNow();
  renderer.shadowMap.needsUpdate = true;
  kick();
}
// the big floor pieces (keepsakes.js kind 'floor'), in the rooms with space for them: the suit of
// armour stands to the right of the tall front doors, facing in
const patronNow = () => !!(window.TomesteadPatron && window.TomesteadPatron.is());
let floorG = null, floorTok = 0;
const floorModels = {};
const loadFloor = (n) => (floorModels[n] ||= loadModel(n));
function buildFloorNow() {
  const tok = ++floorTok;
  if (floorG) { scene.remove(floorG); floorG = null; }
  if (world.shell.tier === 'study') return;
  const off = keepsOff();
  // Patron decor: the black knight's suit (it stands here for a Patron whether or not the steel one is earned)
  const black = patronNow() && lib.theme.patronArmour === 'black';
  if (!black && (!(lib.keeps && lib.keeps.armour) || off.has('armour'))) return;
  // a suit of plate (models/armour.glb, or later/breastplate-legendary.glb for the black knight) on an
  // oak plinth, and a lion banner hung on the wall behind
  Promise.all([loadFloor(black ? 'later/breastplate-legendary' : 'armour'), loadFloor('banner')]).then(([arm, ban]) => {
    if (tok !== floorTok || !world || !arm) return;
    const zF = world.shell.dims.zF, x = -1.7, z = zF - 0.55;
    floorG = new THREE.Group(); floorG.userData.dyn = true; scene.add(floorG);
    const fit = (src, h) => { const o = src.clone(true); const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3()); const k = h / sz.y; o.scale.setScalar(k); o.position.set(-(bb.min.x + sz.x / 2) * k, -bb.min.y * k, -(bb.min.z + sz.z / 2) * k); const w = new THREE.Group(); w.add(o); return w; };
    const plinth = new THREE.Group(); plinth.position.set(x, 0, z); floorG.add(plinth);
    const WM = world.M; box(0.7, 0.08, 0.56, WM.caseDark, 0, 0.04, 0, plinth); box(0.64, 0.035, 0.5, WM.caseShelf, 0, 0.0975, 0, plinth);
    const a = fit(arm, 1.8); a.position.set(x, 0.115, z); a.rotation.y = Math.PI; floorG.add(a);
    if (ban) { const b = fit(ban, 1.35); b.position.set(x, 1.45, zF - 0.06); b.rotation.y = Math.PI; floorG.add(b); }
    floorG.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.floorKeep = black ? 'armour-black' : 'armour'; if (o.material) o.material.envMapIntensity = 1.8; } });
    renderer.shadowMap.needsUpdate = true; kick();
  });
}
function buildDisplayNow() {
  if (world.display) { world.display.dispose(); world.display = null; }
  delete STATIONS.display;
  if (!shown('display')) return;
  world.display = buildDisplay(world.K, world.shell.tier === 'den' ? 'library' : world.shell.tier, favourites());
  world.display.setLight(mode === 'night');
  STATIONS.display = world.display.station;
}
// the portrait gallery of your top authors (fetched by the app: authors.js), rebuilt when the list
// changes or the room changes size
let portraitTok = 0, lastAuthors = '';
const authorsSource = (n) => (HOST && HOST.authors ? HOST.authors(n) : window.TomesteadAuthors ? window.TomesteadAuthors.gallery(lib.books, n, lib.theme.authorWall) : Promise.resolve([]));
const authorsSig = () => (window.TomesteadAuthors ? window.TomesteadAuthors.top(lib.books, 6).map((a) => a.name + a.count + a.avg).join('|') : '') + JSON.stringify([lib.theme.authorWall || 0, lib.theme.authorPhoto || 0]) + world.shell.tier + shown('authors');
// (the frames hang on the wall that lifts away in the dollhouse, so they lift away with it)
function dropPortraits() { if (!world.portraits) return; const i = CUT.indexOf(world.portraits.group); if (i >= 0) CUT.splice(i, 1); world.portraits.dispose(); world.portraits = null; }
function buildPortraitsNow() {
  const tok = ++portraitTok;
  lastAuthors = authorsSig();
  if (!shown('authors')) { dropPortraits(); delete STATIONS.authors; return (world.portraitsReady = Promise.resolve()); }
  return (world.portraitsReady = authorsSource(world.shell.tier === 'study' ? 4 : 6).then((list) => {
    if (tok !== portraitTok || !world) return;
    dropPortraits();
    delete STATIONS.authors;
    if (!list || !list.length) return;
    world.portraits = buildPortraits(world.K, world.shell.tier, list);
    world.portraits.setLight(mode === 'night');
    CUT.push(world.portraits.group); showCut(world.portraits.group, where === 'family' || !isOut);
    STATIONS.authors = world.portraits.station;
    renderer.shadowMap.needsUpdate = true; kick();
  }).catch(() => {}));
}
function authorCard(a) {
  const stars = a.avg ? ' · ' + '★'.repeat(Math.round(a.avg)) + ` (${a.avg} on average)` : '';
  const years = a.born ? `${a.born}–${a.died || ''}` : '';
  openCard(`<div class="eyebrow">About the author</div><h2>${esc(a.name)}</h2>${years ? `<div class="meta">${esc(years)}</div>` : ''}
    ${a.bio ? `<div class="author-bio">${esc(a.bio)}</div>` : '<div class="meta">No biography found yet.</div>'}
    <div class="meta">You’ve finished ${a.count} ${a.count === 1 ? 'book' : 'books'} by ${esc(a.name.split(' ')[0])}${stars}.</div>
    <div class="meta author-books">${(a.titles || []).map((t) => `<em>${esc(t)}</em>`).join(' · ')}</div>
    <div class="note">${[a.credit, a.bioSrc ? 'About: ' + a.bioSrc : ''].filter(Boolean).map(esc).join(' · ')}${a.url ? ` · <a href="${esc(a.url)}" target="_blank" rel="noopener">Read more</a>` : ''}</div>`, 'author');
}
function authorsCard() {
  const P = world.portraits;
  if (!P) return;
  openCard(`<div class="eyebrow">Your authors</div><h2>The portrait gallery</h2>
    <div class="fam-who">${P.items.map((m, i) => `<button type="button" data-act="author" data-i="${i}">${esc(m.userData.author.name)}<small>${m.userData.author.count} ${m.userData.author.count === 1 ? 'book' : 'books'}</small></button>`).join('')}</div>
    <div class="meta">The authors you’ve read most. Tap a portrait to read about them.</div>`, 'authors');
}
// the room changes size: everything that hangs off the old shell is swapped for the new one
function rebuildShell(tier) {
  const old = world.shell;
  for (const m of old.cut) { const i = CUT.indexOf(m); if (i >= 0) CUT.splice(i, 1); }
  for (const m of old.plinth) { const i = PLINTH.indexOf(m); if (i >= 0) PLINTH.splice(i, 1); }
  old.dispose();
  const sh = buildShell(world.K, tier);
  BAYS = sh.slots || [];
  sh.cut.forEach((m) => { CUT.push(m); showCut(m, !isOut); }); sh.plinth.forEach((m) => { PLINTH.push(m); m.visible = isOut; }); setSkies(!isOut);
  shadowsSeeCut();
  world.shell = sh;
  if (sunFit) sunFit(sh.dims);
  placeFamilyDoor();
  applyTierStations(sh);
  world.books.refill(); frameShelf(); world.cart.place();
  buildYardNow();
  buildPortraitsNow();
  buildDisplayNow();
  world.applyLook();
  sh.group.traverse((o) => { if (o.isMesh && !o.userData.dyn) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  renderer.shadowMap.needsUpdate = true;
  lastTier = tier;
}

// a short fade to black and back, for changing rooms (the family room, a bigger room)
const fader = document.createElement('div'); fader.className = 'rm-fade'; canvas.parentElement.appendChild(fader);
function fadeThrough(mid, ms = 380) {
  fader.style.transition = `opacity ${ms}ms ease`; fader.classList.add('on');
  return new Promise((done) => setTimeout(() => { try { mid(); } finally { kick(1500); requestAnimationFrame(() => { fader.classList.remove('on'); setTimeout(done, ms); }); } }, ms));
}

// ---------------------------------------------------------------- arrivals: the small moment when something is earned
// The camera walks over to where the new piece will be, it grows into place, and a brass card names
// it. A bigger room arrives from the dollhouse: the old room fades, the bigger one rises in its place.
let arriving = null;
function queueArrivals() {
  if (!HOST || !HOST.arrivals) return;
  const isKeepArrival = (k) => k === 'keeps:intro' || (k.startsWith('keep:') && lib.keeps && lib.keeps[k.slice(5)]);
  const q = HOST.arrivals().filter((k) => !pendingArrive.includes(k) && (isKeepArrival(k) || (earnedNow()[k] && (!Grow || Grow.step(k)))));
  if (q.length) { pendingArrive.push(...q); syncShown(); }
  playArrival();
}
function syncShown() { if (!world) return; const sig = JSON.stringify([Object.keys(earnedNow()).sort(), pendingArrive, !!(lib.keeps && lib.keeps.armour), keepsOff().has('armour'), patronNow(), lib.theme.patronArmour || '']); if (sig !== lastEarned) { lastEarned = sig; applyEarned(); } }
function idle() { return world && !arriving && !outBook && !tween && !customizing && !settled && where === 'main' && $('card').hidden && !document.querySelector('dialog[open]') && active; }
function playArrival() {
  if (!pendingArrive.length || !idle()) return;
  const key = pendingArrive[0], step = Grow ? Grow.step(key) : null;
  if (key === 'keeps:intro' || key.startsWith('keep:')) return keepArrival(key);
  if (Grow && !step) { pendingArrive.shift(); if (HOST && HOST.arrived) HOST.arrived(key); return playArrival(); }   // (something no longer earned, like the old rugs)
  arriving = key;
  const finish = () => { pendingArrive = pendingArrive.filter((k) => k !== key); if (HOST && HOST.arrived) HOST.arrived(key); arriving = null; };
  const card = (extra = '') => openCard(`<div class="eyebrow">Your reading earned</div><h2>${esc(step ? step.name : key)}</h2><div class="meta">${esc(step ? step.line() : '')}</div>${extra}
      <div class="acts"><button type="button" data-act="arrived">Lovely</button>${step && step.where === 'grow' ? '<button type="button" class="quiet" data-act="step-in">Step inside</button>' : ''}</div>`, 'arrival');
  if (step && step.where === 'grow') {
    // from the dollhouse: the old room fades out, the bigger one rises in its place
    const target = key;
    glide('house', 2.2, false);
    setTimeout(() => {
      finish();
      const want = tierNow();
      fadeThrough(() => { if (want !== world.shell.tier) rebuildShell(want); const f = framing('house'); cam.pos.copy(f.pos); cam.dir.copy(f.dir); cam.dist = f.dist; setFov(fovFor('house')); tween = null; }, 650)
        .then(() => { kick(4000); card(`<div class="note">${esc((Grow.TIERS.find((t) => t.key === (step.tier || target)) || {}).blurb || '')}</div>`); });
    }, calm.matches ? 400 : 2400);
    return;
  }
  // the piece is put in place but shrunk to nothing, the camera walks over, and it swells into view
  finish(); syncShown();
  // the portraits are fetched first (they need the network): wait for them so the camera has somewhere to go
  const ready = key === 'authors' ? Promise.race([world.portraitsReady || Promise.resolve(), new Promise((r) => setTimeout(r, 12000))]) : Promise.resolve();
  ready.then(() => {
    const obj = growTarget(key), s0 = obj ? obj.scale.clone() : null;
    if (obj) { obj.scale.multiplyScalar(0.01); obj.updateMatrix(); }
    const to = step ? ({ tome: 'tome', case: 'case', room: home(), hearth: key === 'cat' ? 'catview' : 'hearth', display: 'display', nook: key === 'nook' ? 'nookart' : 'nook', authors: 'authors' }[step.where] || home()) : home();
    glide(STATIONS[to] ? to : home(), 1.6, false);
    setTimeout(() => {
      if (key === 'tome') world.tome.wake();
      if (obj) growIn(obj, s0);
      setTimeout(() => card(), 650);
    }, calm.matches ? 400 : 1700);
  });
}
// a keepsake arrives: the camera goes to the bookcase, the piece swells into its place, and its plaque
// says what earned it. (The first time, a card names the ones your reading had already earned.)
function keepArrival(key) {
  if (HOST) lib = fromHost();     // (the keepsakes may have been earned since the room last looked)
  arriving = key;
  const done = () => { pendingArrive = pendingArrive.filter((k) => k !== key); if (HOST && HOST.arrived) HOST.arrived(key); arriving = null; };
  const K = KS();
  if (key === 'keeps:intro') {
    done();
    const got = Object.keys(lib.keeps || {}).map((k) => K && K.item(k)).filter(Boolean);
    if (!got.length) return playArrival();
    glide(STATIONS.case ? 'case' : 'shelf', 1.6, false);
    setTimeout(() => openCard(`<div class="eyebrow">New</div><h2>Keepsakes</h2>
      <div class="meta">Your reading earns little things for the room now: a dragon egg for fantasy, a rose under glass for romance, a clock at 25 books, a glass ornament for every book you finish in December, and book nooks that stand among your books.</div>
      <div class="meta">The books you’d already read earned ${got.length === 1 ? 'one' : got.length}: ${got.map((x) => `<em>${esc(x.name.replace(/^Book nook: /, 'a book nook, '))}</em>`).join(', ')}. They’re on your shelves.</div>
      <div class="acts"><button type="button" data-act="arrived">Lovely</button><button type="button" class="quiet" data-act="keeps">All keepsakes</button></div>`, 'arrival'), calm.matches ? 300 : 1700);
    return;
  }
  const k = key.slice(5), it = K && K.item(k), rec = (lib.keeps || {})[k] || {};
  done();
  if (!it || !world) return playArrival();
  if (world.books.page !== 0) world.books.showPage(0);
  Promise.resolve(world.books.dressed).then(() => {
    let obj = null;
    world.books.group.traverse((o) => { if (!obj && (o.userData.keep === k || o.userData.nookRoot === k)) obj = o; });
    const s0 = obj ? obj.scale.clone() : null;
    if (obj) { obj.scale.multiplyScalar(0.01); obj.updateMatrix(); }
    glide(STATIONS.case ? 'case' : 'shelf', 1.6, false);
    setTimeout(() => {
      if (obj) growIn(obj, s0);
      setTimeout(() => openCard(`<div class="eyebrow">Your reading earned</div><h2>${esc(it.name.replace(/^Book nook: /, 'A book nook: '))}</h2>
        <div class="plaque"><span>Earned ${esc(fmtDate(rec.at || ''))}</span><span>${esc(rec.line || '')}</span></div>
        ${obj ? '' : '<div class="note">There’s no room for it on your shelves just now: put a trinket away in Customize → Trinkets and it will come out.</div>'}
        <div class="acts"><button type="button" data-act="arrived">Lovely</button><button type="button" class="quiet" data-act="keeps">All keepsakes</button></div>`, 'arrival'), 650);
    }, calm.matches ? 400 : 1700);
  });
}
function growTarget(key) {
  const F = world.furniture;
  return { cat: F.hearth.cat, mantel: F.hearth.art, nook: F.nookPainting, ottoman: F.ottoman, display: world.display && world.display.group, authors: world.portraits && world.portraits.group, rug: world.rug, damask: world.rug }[key] || null;
}
// the new piece swells gently into place
function growIn(obj, s0) {
  const t0 = performance.now();
  const step = () => { const k = Math.min(1, (performance.now() - t0) / 900); const e = 1 - Math.pow(1 - k, 3); obj.scale.copy(s0).multiplyScalar(0.01 + 0.99 * e); obj.updateMatrix(); kick(200); if (k < 1) requestAnimationFrame(step); else renderer.shadowMap.needsUpdate = true; };
  requestAnimationFrame(step);
}
// the first time growth runs for a reader who already had a library: a word on what's happened
const GROW_KEY = 'tomestead.grow.v1';
function growIntro() {
  if (!HOST || !Grow || !idle()) return false;
  try { if (localStorage.getItem(GROW_KEY)) return false; localStorage.setItem(GROW_KEY, '1'); } catch { return false; }
  if (!lib.books.length) return false;
  const n = Grow.readCount(lib.books), e = earnedNow(), got = Grow.LADDER.filter((x) => e[x.key]);
  const nx = HOST.nextUnlock ? HOST.nextUnlock() : null;
  openCard(`<div class="eyebrow">New</div><h2>Your room grows as you read</h2>
    <div class="meta">Finishing books adds to the room: a vine, a cat by the fire, paintings, a case for your five favourites, and when your bookcase is full, a bigger room with more shelves. ${got.length ? `Your ${n} finished ${n === 1 ? 'book has' : 'books have'} already earned ${got.length === Grow.LADDER.length ? 'all of it' : got.length + ' of ' + Grow.LADDER.length + ' things'}.` : ''} ${nx ? esc(nx.text) : ''}</div>
    <div class="acts"><button type="button" data-act="arrived">Lovely</button><button type="button" class="quiet" data-act="room-size">Room size</button></div>`, 'arrival');
  return true;
}

// ---------------------------------------------------------------- the display case
function displayCard() {
  const favs = favourites();
  const choose = HOST && HOST.chooseShowcase ? `<div class="acts"><button type="button" data-act="choose-showcase">${lib.showcaseChosen ? 'Change what’s on display' : 'Choose what’s on display'}</button></div>` : '';
  if (!favs.length) return openCard(`<div class="eyebrow">Your display case</div><h2>An empty case, for now</h2><div class="meta">Choose up to five books to stand here, behind glass. Your family sees them in the family room.</div>${choose}`, 'display');
  const stars = (r) => '★'.repeat(Math.round(Number(r) || 0));
  openCard(`<div class="eyebrow">Your display case</div><h2>On display</h2>
    <ol class="fav-list">${favs.map((b) => `<li><button type="button" data-act="open-fav" data-id="${esc(b.id)}"><span class="fav-t">${esc(b.title)}</span><span class="fav-a">${esc(b.author || '')}</span><span class="fav-s">${stars(b.rating)}</span></button></li>`).join('')}</ol>
    <div class="meta">${lib.showcaseChosen ? 'Chosen by you, in your order.' : 'Tomestead picked your highest rated. Choose your own and your family sees them too.'}</div>${choose}`, 'display');
}

// ---------------------------------------------------------------- the family room
// A second, smaller room (its own scene) with each family reader's shelves. Walking there (or back)
// is a short fade.
let where = 'main';
const famStation = (n) => n === 'family' || /^fam\d$/.test(n);
let famPage = 0, famSig = '';
function familyData() {
  if (HOST && HOST.family) return HOST.family();
  if (params.get('family') === '1') return { on: true, shelves: sampleFamily(), share: true };
  return { on: false, shelves: [] };
}
function sampleFamily() {
  const names = ['Kathryn', 'Ryder', 'Grandma'];
  return names.map((name, k) => ({ uid: 'u' + k, name, sig: 's', books: SAMPLE.slice(k * 3).concat(SAMPLE, SAMPLE).slice(0, 26 + k * 12).map(([title, author], i) => ({ t: title, a: author, s: i % 7 === 0 ? 'reading' : i % 5 === 0 ? 'want' : 'read', r: (i % 5) + 1, c: PALETTE[(i + k) % PALETTE.length][0], p: 200 + i * 13, x: i < 3 + k ? i + 1 : undefined })) }));
}
function ensureFamily() {
  const d = familyData();
  const sig = JSON.stringify([d.shelves.map((m) => [m.uid, m.sig, m.name, m.books.length]), famPage, paintSig(), lib.books.length]);
  if (world.fam && sig === famSig) return world.fam;
  if (world.fam) { world.fam.dispose(); world.fam = null; }
  famSig = sig;
  const mine = new Set(lib.books.filter((b) => b.status === 'read' || (!b.status && b.finished)).map((b) => String(b.title).trim().toLowerCase()));
  world.fam = buildFamilyRoom(world.K, d.shelves, famPage, mine);
  world.fam.setLight(mode === 'night');
  STATIONS.family = world.fam.overview;
  for (let i = 0; i < 4; i++) delete STATIONS['fam' + i];
  world.fam.cases.forEach((c, i) => { STATIONS['fam' + i] = c.station; });
  return world.fam;
}
// moving between the two rooms
function crossTo(name, arrive) {
  if (name === 'family' && where !== 'family' && portrait() && familyData().shelves.length) name = 'fam0';
  const into = famStation(name) ? 'family' : 'main';
  fadeThrough(() => {
    if (into === 'family') ensureFamily();
    where = into;
    if (station === 'house' && into === 'family') bakeOrbit();
    station = name; tween = null; cam.vx = 0; cam.yaw = 0; cam.pitch = 0; cam.vyaw = 0; cam.vpitch = 0;
    pressStation(name);
    setFov(fovFor(name));
    const f = framing(name); cam.pos.copy(f.pos); cam.dir.copy(f.dir); cam.dist = f.dist;
    renderer.shadowMap.needsUpdate = true;
    updateCamera(0);
  }).then(() => { if (arrive) arrived(name); shelfTools(); });
}
function familyCard() {
  const d = familyData(), fam = world.fam;
  if (!d.on) return;
  const house = HOST && HOST.openHousehold ? '<button type="button" class="quiet" data-act="household">Your household</button>' : '';
  if (!d.shelves.length) return openCard(`<div class="eyebrow">The family parlour</div><h2>Shelves for the whole household</h2><div class="meta">Each person’s bookcase stands here once they’ve joined your household and opened Tomestead. ${d.share === false ? 'Your own shelves are private (Customize → Room).' : 'Yours is shared with them too.'}</div><div class="acts">${house}</div>`, 'family');
  const pages = fam ? fam.pages : 1;
  openCard(`<div class="eyebrow">The family parlour</div><h2>Whose shelves?</h2>
    <div class="fam-who">${(fam ? fam.cases : []).map((c, i) => `<button type="button" data-act="fam-go" data-i="${i}">${esc(c.name)}<small>${c.reading.length ? 'Reading ' + esc(c.reading[0].t) : `${c.read} read`}</small></button>`).join('')}</div>
    <div class="acts">${pages > 1 ? '<button type="button" class="quiet" data-act="fam-page" data-d="-1">‹ Before</button><button type="button" class="quiet" data-act="fam-page" data-d="1">More family ›</button>' : ''}${house}</div>
    <div class="meta">Titles, stars and what they’re reading. Never reviews or notes.</div>`, 'family');
}
// one person's bookcase: what they're reading, what you share, and on to the next person
function famPersonCard(i) {
  const fam = world.fam; if (!fam || !fam.cases[i]) return familyCard();
  const c = fam.cases[i], n = fam.cases.length;
  const prev = fam.cases[(i - 1 + n) % n], next = fam.cases[(i + 1) % n];
  const now = c.reading[0];
  openCard(`<div class="eyebrow">${esc(c.name)}’s bookcase</div>
    <h2>${now ? `Reading <em>${esc(now.t)}</em>` : 'Between books'}</h2>
    ${now && now.a ? `<div class="meta">${esc(now.a)}</div>` : ''}
    <div class="meta">${c.read} ${c.read === 1 ? 'book' : 'books'} read${c.both ? ` · you’ve both read ${c.both}` : ''}</div>
    ${c.both ? '<div class="meta fam-ribbon">Books you’ve both read wear a brass ribbon.</div>' : ''}
    <div class="acts">${n > 1 ? `<button type="button" class="quiet" data-act="fam-go" data-i="${(i - 1 + n) % n}" aria-label="Previous: ${esc(prev.name)}">‹ ${esc(prev.name)}</button><button type="button" class="quiet" data-act="fam-go" data-i="${(i + 1) % n}" aria-label="Next: ${esc(next.name)}">${esc(next.name)} ›</button>` : ''}<button type="button" class="quiet" data-act="fam-all">Everyone</button></div>`, 'famperson');
}
function famBookCard(b, who) {
  const stars = b.r ? '★'.repeat(Math.floor(b.r)) + (b.r % 1 ? '½' : '') : '';
  const st = { read: 'Read', reading: 'Reading it now', want: 'Wants to read it', dnf: 'Set it aside' }[b.s] || '';
  const mine = lib.books.find((x) => String(x.title).trim().toLowerCase() === String(b.t).trim().toLowerCase());
  famPick = b;
  openCard(`<div class="eyebrow">${esc(who)}’s shelf</div><h2>${esc(b.t)}</h2><div class="meta">${esc(b.a || '')}</div>
    <div class="meta">${esc(st)}${stars ? ' · ' + stars : ''}${b.f ? ' · ' + esc(fmtDate(b.f)) : ''}</div>${b.x ? `<div class="meta next-up">✦ In ${esc(who)}’s display case</div>` : ''}
    <div class="acts">${mine ? `<button type="button" class="quiet" data-act="open-mine" data-id="${esc(mine.id)}">On your shelves too</button>` : HOST ? '<button type="button" data-act="fam-want">Add to my to-read pile</button>' : ''}</div>`, 'fambook');
}
let famPick = null;
function famTap(px, py) {
  ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(world.fam.scene.children, true);
  const sh = hits.find((h) => h.object.userData.famShow);
  if (sh) { const u = sh.object.userData; if (station !== 'fam' + u.slot) return go('fam' + u.slot); return famBookCard(u.famShow, u.member); }
  const bk = hits.find((h) => h.object.userData.famBooks);
  const cs = hits.find((h) => h.object.userData.famCase !== undefined);
  if (bk && (!cs || bk.distance < cs.distance + 0.5)) {
    const u = bk.object.userData, i = Math.floor(bk.faceIndex / 12), b = u.famBooks[i];
    if (station !== 'fam' + u.slot) return go('fam' + u.slot);
    if (b) return famBookCard(b, u.member);
  }
  if (cs) { const n = 'fam' + cs.object.userData.famCase; if (station !== n) return go(n); }
  closeCard();
}

// ---------------------------------------------------------------- dollhouse overlays
// brass pins over the little room (tap one to walk over), the Step inside / Whole room switch,
// and a Reading now card under the dollhouse
const ROOT = canvas.parentElement;
// a soft vignette over the scene (under every control), so the eye settles in the middle of the room
const vignette = document.createElement('div');
vignette.className = 'vignette'; vignette.setAttribute('aria-hidden', 'true');
canvas.after(vignette);
const BASE_PINS = [['shelf', 'Shelf', [0, 2.3, -2.45]], ['desk', 'Desk', [-2.55, 1.15, -0.6]], ['hearth', 'Fireside', [-2.72, 1.5, 1.6]], ['tome', 'Tome', [2.25, 1.55, 0.1]]];
let PINS = BASE_PINS, pinSig = '';
// the pins over the dollhouse (plus the display case once it's there); in the family room, one per reader
function pinList() {
  if (where === 'family') return world && world.fam ? world.fam.cases.map((c, i) => ['fam' + i, c.name, c.pin]) : [];
  const out = [...BASE_PINS];
  // the family parlour's door is in the wall that lifts away: a pin where it stands
  { const fd = familyData(); if (fd.on && fd.shelves.length) { const fdz = world && world.shell && world.shell.famDoor ? world.shell.famDoor.z : 3.6; out.push(['family', 'Family', [2.05, 2.35, fdz - 0.15]]); } }
  // an empty library: the shelf pin becomes the place your first book goes
  if (HOST && !lib.books.length) out[0] = ['invite', 'Your first book goes here', BASE_PINS[0][2]];
  if (world && world.display) out.push(['display', 'Favorites', world.display.pin]);
  if (world && world.portraits) out.push(['authors', 'Authors', world.portraits.pin]);
  return out;
}
const pinBox = document.createElement('div');
pinBox.className = 'pins'; pinBox.hidden = true;
function paintPins() {
  PINS = pinList();
  const sig = PINS.map((p) => p[0] + p[1]).join('|');
  if (sig === pinSig) return;
  pinSig = sig;
  pinBox.innerHTML = PINS.map(([st, label]) => `<button type="button" class="pin${st === 'invite' ? ' invite' : ''}" data-pin="${st}"><span class="pin-label">${esc(label)}</span><span class="pin-dot" aria-hidden="true"></span></button>`).join('');
}
ROOT.appendChild(pinBox);
pinBox.addEventListener('click', (e) => { const b = e.target.closest('[data-pin]'); if (!b) return; if (b.dataset.pin === 'invite') { if (HOST) HOST.addBook(); return; } go(b.dataset.pin); kick(); });
// inside the room with an empty library: a dashed spot on the bookcase saying your first book goes here
const inviteEl = document.createElement('button');
inviteEl.type = 'button'; inviteEl.className = 'invite-spot'; inviteEl.hidden = true;
inviteEl.innerHTML = `<span class="ghosts" aria-hidden="true"><i></i><i></i><i></i></span><span class="invite-text">Your first book goes here</span>`;
inviteEl.addEventListener('click', () => { if (HOST) HOST.addBook(); });
ROOT.appendChild(inviteEl);
const swap = document.createElement('button');
swap.type = 'button'; swap.className = 'view-swap'; swap.hidden = true;
ROOT.appendChild(swap);
swap.addEventListener('click', () => { setHome(home() === 'house' ? 'room' : 'house'); go(home()); kick(); });
const nowEl = document.createElement('section');
nowEl.className = 'now-card'; nowEl.hidden = true; nowEl.setAttribute('aria-label', 'Reading now');
ROOT.appendChild(nowEl);
nowEl.addEventListener('click', (e) => {
  const a = e.target.closest('[data-now]'); if (!a || !HOST) return;
  const id = a.dataset.id;
  if (a.dataset.now === 'settle') { const t = HOST.timer && HOST.timer(); if (t && t.id === id && HOST.settle) HOST.settle(id); else HOST.startTimer(id); }
  else if (a.dataset.now === 'open') openOnDesk(id);
  kick();
});
// the book you're most likely reading right now
function nowBook() {
  const r = lib.books.filter((b) => b.status === 'reading');
  if (!r.length) return null;
  const at = (b) => Math.max(Number(b.progressAt) || 0, Date.parse(b.started || '') || 0, Number(b.addedAt) || 0);
  return r.sort((a, b) => at(b) - at(a))[0];
}
function nowWhere(b) {
  const p = Number(b.progress) || 0;
  if (b.format === 'ebook' || b.format === 'audio' || !b.pages) return p ? `${Math.round(p)}%` : 'Just started';
  return p ? `p. ${p} of ${b.pages}` : 'Just started';
}
function nowPct(b) { const p = Number(b.progress) || 0; return b.format === 'ebook' || b.format === 'audio' || !b.pages ? Math.min(100, p) : Math.min(100, Math.round((p / b.pages) * 100)); }
let nowSig = '';
function paintNow(b) {
  const t = HOST && HOST.timer ? HOST.timer() : null;
  const sig = b ? [b.id, b.title, b.progress, b.pages, t && t.id].join('|') : '';
  if (sig === nowSig) return;
  nowSig = sig;
  if (!b) { nowEl.innerHTML = ''; return; }
  const going = t && t.id === b.id;
  nowEl.innerHTML = `<div class="now-row"><span class="now-spine" style="background:${esc(b.color || '#7a2f2f')}" aria-hidden="true"></span>
    <div class="now-text"><p class="now-eyebrow">Reading now · ${esc(nowWhere(b))}</p><p class="now-title">${esc(b.title)}</p>
    <div class="now-bar"><span style="width:${nowPct(b)}%"></span></div></div></div>
    <div class="now-acts"><button type="button" class="now-go" data-now="settle" data-id="${esc(b.id)}">${going ? 'Back to reading' : 'Settle in and read'}</button>
    <button type="button" class="now-open" data-now="open" data-id="${esc(b.id)}">Open</button></div>`;
}
const pv = new THREE.Vector3();
function overlays() {
  placeButtons();
  const calmNow = !!tween || customizing || settled || !!outBook || !world;
  const atHouse = (station === 'house' || station === 'family') && !calmNow;
  let labels = [];                                                    // (where the pins' labels ended up)
  pinBox.hidden = !atHouse || (station === 'family' && !$('card').hidden && portrait());
  if (atHouse) {
    paintPins();
    camera.updateMatrixWorld();
    const r = canvas.getBoundingClientRect();
    // each pin's dot stays on its spot; a label that would cover another one lifts clear of it
    const els = [...pinBox.querySelectorAll('.pin')];
    const at = els.map((el, i) => {
      pv.set(...PINS[i][2]).project(camera);
      const lab = el.firstElementChild;
      return { el, lab, x: Math.round(r.left + ((pv.x + 1) / 2) * r.width), y: Math.round(r.top + ((1 - pv.y) / 2) * r.height), w: lab.offsetWidth, h: lab.offsetHeight, lift: 0 };
    });
    const placed = [];
    for (const p of [...at].sort((a, b) => b.y - a.y)) {
      for (let guard = 0; guard < 8; guard++) {
        const top = p.y - 13 - p.h - p.lift, l = p.x - p.w / 2 - 4, rr = p.x + p.w / 2 + 4;
        const hit = placed.find((q) => l < q.r && rr > q.l && top < q.b && top + p.h > q.t);
        if (!hit) break;
        p.lift += top + p.h - hit.t + 4;
      }
      placed.push({ l: p.x - p.w / 2 - 4, r: p.x + p.w / 2 + 4, t: p.y - 13 - p.h - p.lift, b: p.y - 13 - p.lift });
    }
    labels = placed;
    for (const p of at) {
      p.el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      p.lab.style.transform = p.lift ? `translateY(${-Math.round(p.lift)}px)` : '';
      p.el.classList.toggle('lifted', p.lift > 0);
      p.el.style.setProperty('--lift', `${Math.round(p.lift)}px`);
    }
  }
  const showSwap = !calmNow && isHome(station) && !!HOST;
  swap.hidden = !showSwap;
  if (showSwap) {
    const inHouse = station === 'house';
    const label = inHouse ? 'Step inside' : 'Whole room';
    if (swap.dataset.k !== label) {
      swap.dataset.k = label;
      swap.innerHTML = inHouse
        ? `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 20V5.5L12 3l8 2.5V20M9 20v-6h6v6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>${label}`
        : `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 9l9-6 9 6-9 6-9-6zM3 9v6l9 6 9-6V9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>${label}`;
      swap.setAttribute('aria-label', inHouse ? 'Step inside the room' : 'See the whole room, like a dollhouse');
    }
    const top = Math.round(topInset() + 2), sw = swap.offsetWidth, sh = swap.offsetHeight, W = innerWidth;
    swap.style.top = `${top}px`;
    // on a small screen the button could sit on a pin (it hid Shelf): then it moves down, above the Reading now card
    const l = W - 14 - sw, hit = labels.some((q) => l < q.r && W - 14 > q.l && top < q.b && top + sh > q.t);
    if (hit) {
      const under = !nowEl.hidden ? nowEl : document.querySelector('.rm .stations');
      if (under) swap.style.top = `${Math.round(under.getBoundingClientRect().top - sh - 10)}px`;
    }
  }
  const inviteOn = !!HOST && !lib.books.length && !calmNow && where !== 'family' && (station === 'shelf' || (station === 'room' && $('card').hidden));
  inviteEl.hidden = !inviteOn;
  if (inviteOn) {
    camera.updateMatrixWorld();
    const r = canvas.getBoundingClientRect();
    pv.set(0, 1.2, -2.45).project(camera);
    inviteEl.style.transform = `translate3d(${Math.round(r.left + ((pv.x + 1) / 2) * r.width)}px, ${Math.round(r.top + ((1 - pv.y) / 2) * r.height)}px, 0) translate(-50%, -50%)`;
  }
  const b = atHouse && HOST && $('card').hidden ? nowBook() : null;
  paintNow(b);
  nowEl.hidden = !b;
}

// ---------------------------------------------------------------- postcards (share.js)
// The room photographed for a tall phone picture (Share my shelf): standing inside with the walls up,
// in the light asked for, the camera at one of these poses; the app's controls aren't in the shot.
const POSTCARD = {
  shelf: { p: [0, 1.16, 0.78], t: [0, 1.1, -2.45], fov: 48 },
  desk: { p: [-1.05, 1.62, 0.95], t: [-2.6, 0.86, -0.62], fov: 52 },
  // a close-up of the first bookcase: the arch and the shelves below it, keepsakes, nooks and all
  shelfie: { p: [0.12, 1.22, -1.02], t: [0, 1.02, -2.5], fov: 44 },
};
function snapshot({ kind = 'shelf', look = mode, w = 1080, h = 1920 } = {}) {
  if (!world) return null;
  const pose = POSTCARD[kind] || POSTCARD.shelf;
  const keepMode = mode, keepDpr = renderer.getPixelRatio();
  try {
    for (const m of CUT) showCut(m, true);
    for (const m of PLINTH) m.visible = false;
    setSkies(true);
    if (look !== mode) { mode = look; world.applyLook(); }
    renderer.shadowMap.needsUpdate = true;
    camera.clearViewOffset();
    camera.aspect = w / h; camera.fov = pose.fov; camera.near = 0.05; camera.far = 40;
    camera.position.set(...pose.p); camera.lookAt(...pose.t); camera.updateProjectionMatrix();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    const [c, x] = mkCanvas(w, h);
    x.drawImage(renderer.domElement, 0, 0, w, h);      // read in the same task, before the frame is shown
    return c;
  } finally {
    if (mode !== keepMode) { mode = keepMode; world.applyLook(); }
    for (const m of CUT) showCut(m, !isOut);
    for (const m of PLINTH) m.visible = isOut;
    setSkies(!isOut);
    renderer.shadowMap.needsUpdate = true;
    renderer.setPixelRatio(keepDpr);
    resize();
  }
}
// a book's cover as the room draws it: the real cover art when it can be drawn, else cloth and gold
async function coverFor(id) {
  const b = lib.books.find((x) => x.id === id);
  if (!b) return null;
  const img = await coverImage(b).catch(() => null);
  const aspect = img ? img.naturalWidth / img.naturalHeight : 2 / 3;
  return img ? artCover(img, Math.min(0.85, Math.max(0.5, aspect))) : plainCover(b, 2 / 3);
}

let world = null, last = performance.now(), lastRender = 0, activeUntil = 0, firstFrameAt = 0;
const perf = { busy: [], fpsMoving: 0, frames: 0, fpsNow: 0, tick: performance.now() };
function kick(ms = 1200) { activeUntil = performance.now() + ms; }
// Saving the battery: with nothing moving the room draws 30 times a second for the fire and the dust.
// After a while with no touch it slows to 8, then to 1 (the fire still flickers, just lazily); less
// motion slows it sooner. Any touch, key or change (kick) brings it straight back.
let lastTouch = performance.now();
for (const ev of ['pointerdown', 'wheel', 'keydown']) addEventListener(ev, () => { lastTouch = performance.now(); }, { passive: true, capture: true });
function restInterval(now) {
  if (document.querySelector('dialog[open]') || document.documentElement.classList.contains('reading')) return 500;
  if (station === 'sky' && !calm.matches) return 50;      // (close up on the reader's sky: keep its turning smooth)
  const still = now - Math.max(lastTouch, activeUntil);
  if (still > (calm.matches ? 8000 : 45000)) return 1000;
  if (still > (calm.matches ? 3000 : 12000)) return 125;
  return settled ? 66 : 32;
}
function resize() {
  camera.aspect = viewW() / viewH();
  if (!tween) camera.fov = fovFor(station);
  if (inset.r || inset.b) camera.setViewOffset(viewW(), viewH(), 0, 0, innerWidth, innerHeight);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
  if (world && !tween && station !== 'free') { const f = framing(station); cam.pos.copy(f.pos); cam.dir.copy(f.dir); cam.dist = f.dist; }
  kick();
}
addEventListener('resize', resize);
let active = true;
// Before the first frame: every material's shader compiled and every texture on the graphics card,
// including things hidden at the start (the walls lifted away, the woods), so that nothing has to be
// prepared mid-move (that's what makes a glide stutter)
async function warmUp() {
  const hidden = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  try {
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera).catch(() => renderer.compile(scene, camera)); else renderer.compile(scene, camera);
    const seen = new Set();
    scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap', 'aoMap']) { const t = m && m[k]; if (t && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch {} } } });
  } finally { for (const o of hidden) o.visible = false; }
  renderer.shadowMap.needsUpdate = true;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!active || glLost) return;
  // something full-screen over the room (the year story, a letter): rest until it closes
  if (document.documentElement.classList.contains('wrapped-on')) return;
  const busy = !!tween || !!drag || !!turning || (outBook && outBook.phase !== 'desk' && outBook.phase !== 'held') || !!cam.vx || Math.abs(cam.vyaw) + Math.abs(cam.vpitch) > 1e-4 || now < activeUntil;
  // when nothing is moving, only the dust and candles drift: 30 frames a second is plenty
  if (!busy && dprNext) applyDpr();
  if (!busy && now - lastRender < restInterval(now)) return;   // reading mode: the fire still flickers, at 15 fps
  const dt = Math.min(tween ? 1 / 30 : 0.1, (now - last) / 1000) / SLOWMO; last = now;
  const t = now / 1000;
  if (turning && (turning.t += dt) > 0.34) finishTurn();
  updateCamera(dt);
  if (refreshAfterIntro && !(tween && tween.intro)) { refreshAfterIntro = false; refresh(); }
  overlays();
  stepDesk(dt);
  const booksMoving = animateBooks(dt);
  if (booksMoving) kick(300);
  world.desk.tick(t); world.tome.tick(t, dt); world.furniture.tick(t);
  world.sky.tick(t, camera, renderer, calm.matches);
  if (world.sky.shooting() && where !== 'family') kick(200);   // (a shooting star gets smooth frames while it crosses)
  if (where === 'family' && world.fam && world.fam.tick) { world.fam.tick(t); kick(60); }
  if (world.paper && world.paper.tick(dt)) { kick(300); renderer.shadowMap.needsUpdate = true; }
  world.beam.material.uniforms.uTime.value = t;
  world.motes.material.uniforms.uTime.value = t;
  if (world.drift && world.drift.pts.visible) world.drift.tick(t);
  if (world.fireworks && mode === 'night') for (const f of world.fireworks) f.tick(t);
  const r0 = performance.now();
  renderer.render(where === 'family' && world.fam ? world.fam.scene : scene, camera);
  lastRender = now;
  if (!firstFrameAt) firstFrameAt = performance.now();
  perf.frames++;
  if (busy) {
    perf.busy.push(now);
    while (perf.busy.length && now - perf.busy[0] > 1000) perf.busy.shift();
    if (perf.busy.length > 20) perf.fpsMoving = perf.busy.length;
    adapt(performance.now() - r0);
  }
  if (now - perf.tick > 500) { perf.fpsNow = Math.round(perf.frames * 1000 / (now - perf.tick)); perf.frames = 0; perf.tick = now; if (!$('perf').hidden) showPerf(); }
}
// if the phone struggles while moving, draw at a lower resolution
let slow = 0;
// (applied once the camera is still: resizing mid-move is itself a hitch)
let dprNext = 0;
function applyDpr() {
  if (!dprNext) return;
  dpr = dprNext; dprNext = 0;
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); world.tome.setDpr(dpr); world.motes.material.uniforms.uSize.value = 7 * dpr;
}
function adapt() {
  if (perf.busy.length < 20 || (tween && tween.intro)) return;
  const span = perf.busy[perf.busy.length - 1] - perf.busy[0];
  const fps = (perf.busy.length - 1) * 1000 / Math.max(1, span);
  if (fps < 40 && dpr > 1) { if (++slow > 45) { dprNext = Math.max(1, (dprNext || dpr) - 0.25); slow = 0; } }
  else slow = Math.max(0, slow - 1);
}
function showPerf() {
  const res = performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'));
  const kb = (f) => Math.round(res.filter(f).reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0) / 1024);
  const all = kb(() => true), three = kb((r) => /room\.js/.test(r.name));
  const info = renderer.info.render;
  const fm = perf.fpsMoving, cls = fm >= 50 ? 'ok' : fm >= 30 ? 'meh' : fm ? 'bad' : '';
  $('perf').innerHTML = `<b>Speed check</b><br>
    First view: ${((firstFrameAt - T0) / 1000).toFixed(1)} s<br>
    Downloaded: ${all} KB <span style="opacity:.7">(3D code ${three} KB)</span><br>
    While moving: <span class="${cls}">${fm ? fm + ' fps' : 'move to measure'}</span><br>
    Right now: ${perf.fpsNow} fps${perf.fpsNow <= 31 ? ' (resting)' : ''}<br>
    Draw calls: ${info.calls} · ${Math.round(info.triangles / 1000)}k triangles<br>
    Resolution: ${dpr.toFixed(2)}× · Shadows: drawn once<br>
    Books on the shelf: ${world.books.meshes.length}${world.books.hidden ? ` (+${world.books.hidden} that don't fit)` : ''}`;
}
if (HOST && params.get('perf') !== '1') $('perf-btn').hidden = true;
$('perf-btn').addEventListener('click', () => { const p = $('perf'); p.hidden = !p.hidden; $('perf-btn').setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) showPerf(); });
document.addEventListener('visibilitychange', () => { last = performance.now(); });

// ---------------------------------------------------------------- start
// frame the shelf on the rows that hold books, close enough to read the spines
function frameShelf() {
  const ms = world.books.meshes0 || world.books.meshes;
  const bys = ms.map((m) => m.userData.home.y);
  if (bys.length) { const cy = (Math.min(...bys) + Math.max(...bys)) / 2; STATIONS.shelf.t[1] = cy; STATIONS.shelf.p[1] = cy + 0.2; }
  const ys = ms.flatMap((m) => [m.userData.home.y - m.userData.it.h / 2, m.userData.home.y + m.userData.it.h / 2 + 0.03]);
  shelfY = ys.length ? [Math.min(...ys), Math.max(...ys)] : null;
  const bxs = ms.flatMap((m) => [m.userData.home.x - m.userData.it.t / 2, m.userData.home.x + m.userData.it.t / 2]);
  shelfSpan = bxs.length ? [Math.min(...bxs) - 0.07, Math.max(...bxs) + 0.07] : null;   // a little room for the bookends
}
// what the room shows from the library; when this changes, the books are shelved again
const libSig = () => JSON.stringify([lib.books.map((b) => [b.id, b.title, b.author, b.status, b.rating, b.pages, b.hours, b.format, b.color, b.addedAt, b.upNext, b.ddc, b.shelf, b.genre, b.series, b.seriesNo, b.edition]),
  lib.theme.bookend, lib.theme.bookends, lib.theme.trinkets, lib.theme.keepsOff, lib.theme.arrange, Object.keys(lib.keeps || {}).sort()]);
const cupSig = () => JSON.stringify(lib.trophies || {});
const deskSig = () => JSON.stringify(lib.theme.tableItems || null);
let lastSig = '', lastPaint = '', lastCups = '', lastDesk = '', lastWood = '', lastVine = '';
// the app calls this after anything changes (a book added or edited, settings, a sync)
// a letter waiting (letters.js) comes to the mailbox by the path: its flag goes up and an envelope with a
// red wax seal pokes out of the door (the flag is also up while today's Paper is waiting)
function letterWaiting() { return HOST ? !!(HOST.letter && HOST.letter()) : params.get('mail') === '1'; }   // (the lab page: ?mail=1)
function syncMail() {
  if (!world || !world.yard || !world.yard.setMail) return;
  const q = window.TomesteadTrivia ? window.TomesteadTrivia.state().picked < 0 : false;
  world.yard.setMail(q || letterWaiting());
  kick();
}
// the mailbox's front door: swings down open (or shut again) on its bottom hinge
let doorA = 0, doorRaf = 0;
function swingDoor(open, then) {
  cancelAnimationFrame(doorRaf);
  const from = doorA, to = open ? 1 : 0, t0 = performance.now(), dur = calm.matches ? 120 : 620;
  if (from === to) { if (then) then(); return; }
  if (open) haptic('light');
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = open ? 1 - (1 - k) ** 3 : k * k * (3 - 2 * k);
    doorA = from + (to - from) * e;
    if (world && world.yard && world.yard.setDoor) world.yard.setDoor(doorA);
    renderer.shadowMap.needsUpdate = true; kick();
    if (k < 1) doorRaf = requestAnimationFrame(step); else if (then) then();
  };
  doorRaf = requestAnimationFrame(step);
}
// arriving at the mailbox: the door drops open, then the letter (or word that the box is empty)
function openMailbox() {
  closeCard();
  swingDoor(true, () => setTimeout(() => {
    if (station !== 'mailbox') return;
    if (letterWaiting() && HOST && HOST.openLetter) { HOST.openLetter(); return; }
    const sample = !HOST && letterWaiting();
    const q = Trivia && Trivia.state().picked < 0;
    openCard(sample
      ? '<div class="eyebrow">The mailbox</div><h2>A letter has come for you</h2><div class="meta">In the app, the sealed letter opens here: tap the seal to break it.</div>'
      : `<div class="eyebrow">The mailbox</div><h2>No letters today</h2><div class="meta">Letters come when your reading reaches a milestone: the flag goes up when one is waiting.${q ? ' Today’s Paper is waiting on the armchair.' : ''}</div>${q ? '<div class="acts"><button type="button" data-act="go-paper">Read today’s Paper</button></div>' : ''}`, 'mailbox');
  }, 220));
}
let refreshAfterIntro = false;
function refresh() {
  if (!HOST || !world) return;
  // the library changed during the opening glide (a sync arriving): re-shelve once the camera has landed
  // (not while customizing: a pick has to show at once)
  if (tween && tween.intro && !customizing) { refreshAfterIntro = true; return; }
  syncMail();
  lib = fromHost();
  const sig = libSig();
  if (sig !== lastSig) {
    lastSig = sig;
    const was = pulled && pulled.userData.book.id;
    pulled = null;
    world.books.refill();
    world.cart.refill();
    world.sky.setBooks(lib.books);
    frameShelf();
    reacquireOutBook();
    browseIdx = Math.min(browseIdx, Math.max(0, allBooks().length - 1));
    renderer.shadowMap.needsUpdate = true;
    // the book you'd slid out stays slid out (it may have moved, if its status changed)
    if (was && station === 'shelf' && !outBook) { const i = allBooks().findIndex((e) => e.b.id === was); if (i >= 0 && allBooks()[i].page === world.books.page) selectBook(i, { focus: false }); }
    if (station === 'shelf' && !world.books.meshes.length && cardKind !== 'search') closeCard();
    shelfTools();
  }
  if (cupSig() !== lastCups) { lastCups = cupSig(); world.furniture.hearth.setTrophies(lib.trophies); }
  if (deskSig() !== lastDesk) { lastDesk = deskSig(); world.desk.dress(); }
  world.desk.sync();
  if (looksSig() !== lastLooks) { lastLooks = looksSig(); applySurfaces(); }
  if (seasonSig() !== lastSeason) { lastSeason = seasonSig(); applySeason(); }
  if (paintSig() !== lastPaint) { lastPaint = paintSig(); hangPaintings(); }
  if ((lib.theme.wood || 'oak') !== lastWood) { lastWood = lib.theme.wood || 'oak'; world.setWood(lastWood).then(() => { world.applyPanels(mode === 'night'); kick(); }); }
  if ((lib.theme.vine || 'roses') !== lastVine) { lastVine = lib.theme.vine || 'roses'; world.books.setVine(shown('vine') ? lastVine : 'none'); kick(); }
  // what your reading has earned, the size of the room, the favourites in the case, the family's shelves
  queueArrivals();
  syncShown();
  const tier = tierNow();
  if (tier !== world.shell.tier && !arriving) {
    if (station === 'house' || !active) rebuildShell(tier);
    else fadeThrough(() => { rebuildShell(tier); if (isHome(station) || station === 'display') { const f = framing(station === 'display' && !STATIONS.display ? home() : station); cam.pos.copy(f.pos); cam.dir.copy(f.dir); cam.dist = f.dist; } });
  }
  if (favSig() !== lastFav) { lastFav = favSig(); if (shown('display')) buildDisplayNow(); }
  if (authorsSig() !== lastAuthors) buildPortraitsNow();
  if (where === 'family') {
    const before = world.fam;
    ensureFamily();
    if (world.fam !== before && !STATIONS[station]) { station = 'family'; const f = framing('family'); cam.pos.copy(f.pos); cam.dir.copy(f.dir); cam.dist = f.dist; }
  }
  familyButton();
  paperNow();
  // the timer or the calendar may have changed: keep the desk and fireside cards current
  if (!$('card').hidden && cardKind === 'desk') deskCard();
  if (!$('card').hidden && cardKind === 'hearth') hearthCard();
  // the first book is in: the welcome gives way to the tour
  if (!$('card').hidden && cardKind === 'welcome' && lib.books.length) { closeCard(); if (!tourSeen()) tourCard(0); }
  const m = lightNow(lib.theme.light || 'system');
  if (m !== mode && !settled) { mode = m; world.applyLook(); }
  else if ((lib.theme.nightWall || 'green') !== lastWall) world.applyLook();
  lastWall = lib.theme.nightWall || 'green';
  kick();
}
let lastWall = '';
// reading mode (ritual.js): the room goes to lamplight and the view settles by the armchair, then
// comes back the way it was when you're done
let settled = false;
function settle(on) {
  if (!world || on === settled) return;
  settled = on;
  if (on) {
    if (!outBook) { putBack(); closeCard(); glide('read', 2.4, false); }
    if (mode !== 'night') { mode = 'night'; world.applyLook(); renderer.shadowMap.needsUpdate = true; }
  } else {
    const m = lightNow(lib.theme.light || 'system');
    if (m !== mode) { mode = m; world.applyLook(); renderer.shadowMap.needsUpdate = true; }
    if (!outBook) glide(home(), 2.0, false);
  }
  kick(2600);
}
function setActive(on) {
  active = !!on;
  if (active) { last = performance.now(); resize(); kick(); setTimeout(playArrival, 1200); }
  else { dropOutBook(); putBack(); closeCard(); }
  shelfTools();
}

(async () => {
  resize();
  world = await build();
  shadowsSeeCut();     // (from the start, not only once you've been out to the dollhouse: the corner seals in shell.js are on that layer)
  lastSig = libSig(); world.sky.setBooks(lib.books);
  lastPaint = paintSig(); hangPaintings();
  lastCups = cupSig(); world.furniture.hearth.setTrophies(lib.trophies);
  lastDesk = deskSig();
  lastWood = lib.theme.wood || 'oak'; lastVine = lib.theme.vine || 'roses';
  lastTier = world.shell.tier; lastFav = favSig();
  world.paper = buildPaper(world.K); paperNow(true);
  buildYardNow();
  lastLooks = looksSig(); applySurfaces();
  lastSeason = seasonSig(); applySeason();
  if (Trivia) { Trivia.onAnswer(() => paperNow()); setInterval(() => { if (Trivia.dayKey() !== paperDay) paperNow(); }, 60000); }
  if (HOST && HOST.arrivals) pendingArrive = HOST.arrivals().filter((k) => earnedNow()[k] || k === 'keeps:intro' || (k.startsWith('keep:') && lib.keeps && lib.keeps[k.slice(5)]));
  lastEarned = ''; syncShown();
  if (world.shell.tier !== tierNow()) rebuildShell(tierNow());
  placeFamilyDoor();
  familyButton();
  frameShelf();
  const start = params.get('st') && (STATIONS[params.get('st')] || famStation(params.get('st')) || params.get('st') === 'display') ? params.get('st') : null;
  if (!HOST && params.get('case')) { world.books.showPage(Number(params.get('case'))); setTimeout(() => clearView(true), 300); }     // (the test page can open on any bookcase)
  const f = framing(start && STATIONS[start] && !famStation(start) ? start : 'room');
  cam.pos.copy(f.pos); cam.dir.copy(f.dir); cam.dist = f.dist;
  // The opening: high over the room's open side, close enough that the whole room fills the screen,
  // walls lifted like the dollhouse; once the title fades the camera sweeps down and in, and the
  // walls come back as it steps inside
  const intro = !start && !customizing && home() === 'room' && !(camQ0());
  if (intro) {
    // high in the front corner of the room, just under the ceiling, looking down across the whole room
    // with a wide lens; then down to where you stand, the view narrowing to eye level. (It never leaves
    // the room, so no walls or ceiling have to appear mid-move.)
    const H = dims.H || 3, look = new THREE.Vector3(-1.0, Math.min(1.0, H * 0.15), dims.zB + Math.min(2.2, (dims.zF - dims.zB) * 0.4));
    cam.pos.set(dims.x - INTRO_SIDE, H - INTRO_DOWN, dims.zF - 0.35);
    cam.dir.copy(look).sub(cam.pos).normalize(); cam.dist = cam.pos.distanceTo(look);
    setFov(fovFor('room') + INTRO_WIDE);
  } else if (!start) { cam.pos.z = Math.min(dims.zF - 0.1, cam.pos.z + 0.9); cam.pos.y += 0.3; cam.pitch = -0.12; }     // (a step back, easing in)
  if (start === 'house') setFov(fovFor('house'));
  if (params.get('yaw')) cam.yaw = Number(params.get('yaw'));
  // (test page) ?cam=x,y,z,tx,ty,tz puts the camera anywhere, looking at a point
  const camQ = !HOST && params.get('cam') ? params.get('cam').split(',').map(Number) : null;
  if (camQ && camQ.length === 6) { cam.pos.set(camQ[0], camQ[1], camQ[2]); cam.dir.set(camQ[3] - camQ[0], camQ[4] - camQ[1], camQ[5] - camQ[2]).normalize(); cam.dist = 1; }
  updateCamera(0);
  await warmUp();
  requestAnimationFrame(frame);
  // Customize (app.js): frame the room beside the panel and glide to what's being changed
  const customize = (on, r = 0, b = 0) => {
    if (on && !customizing) { dropOutBook(); putBack(); closeCard(); if (pulled) { pulled.userData.anim = -1; pulled = null; } }
    customizing = !!on; inset = on ? { r, b } : { r: 0, b: 0 };
    document.documentElement.classList.toggle('rm-customizing', customizing);
    resize(); shelfTools();
  };
  const show = (st) => { if (!STATIONS[st]) return; if (customizing) { glide(st, 1.1, false); kick(); } else go(st); };
  window.TomesteadRoom = { arrange: (on = true) => arrange(on), snapshot, coverFor, mode: () => mode, state: () => ({ station, where, tier: world && world.shell.tier, stations: Object.keys(STATIONS), cam: cam.pos.toArray().map((v) => +v.toFixed(2)), display: !!(world && world.display), pending: pendingArrive.slice() }), refresh, setActive, customize, show, settle, arrive: () => { if (HOST) lib = fromHost(); queueArrivals(); }, go: (st) => go(st), openBook: (id) => openOnDesk(id), tour: () => { go(home(), 1.5, { arrive: false }); tourCard(0); kick(); }, home: () => home(), setHome: (v) => { setHome(v); go(home()); kick(); } };
  if (HOST && HOST.ready) HOST.ready(window.TomesteadRoom);
  // something earned while a dialog was open (or the room was busy) arrives once things are quiet
  setInterval(() => { if (pendingArrive.length) playArrival(); }, 2500);
  // The title screen is the loading screen: it holds until the library has arrived from the cloud,
  // every picture and model has loaded, every shader is compiled and every texture is on the
  // graphics card, and a few frames have been drawn behind it, so the glide starts with nothing left
  // to prepare. It also stays up long enough to read its quote (a tap skips the quote, not the loading).
  const Q = window.TomesteadQuotes, veil = $('veil');
  $('veil-sub').textContent = 'Lighting the lamps…';
  const loaded = (async () => {
    await Promise.race([Promise.all([
      HOST && HOST.synced ? HOST.synced() : null,
      groundTex.ready || null,
      document.fonts ? document.fonts.ready.catch(() => {}) : null,
    ]), sleep(4000)]);
    await nextFrames(2);          // (whatever the sync changed gets re-shelved, and starts loading)
    await loadsQuiet(6000);
    await warmUp();
    kick(1500);
    await nextFrames(4);          // the first frames' one-off costs, paid behind the title
  })().catch(() => {});
  const wait = Math.max(0, (Q ? T0 + Q.readMs : 0) - performance.now());
  await new Promise((done) => {
    let ready = false, read = !wait;
    const t = read ? null : setTimeout(() => { read = true; go(); }, wait);
    function go() { if (ready && read) { clearTimeout(t); done(); } }
    veil.addEventListener('pointerup', () => { read = true; if (!ready) $('veil-sub').textContent = 'Almost ready…'; go(); }, { once: true });
    loaded.then(() => {
      ready = true;
      if (!read) { veil.classList.add('ready'); $('veil-sub').textContent = 'Tap to step inside'; }
      go();
    });
  });
  if (Q) Q.seen();
  requestAnimationFrame(() => {
    veil.classList.add('gone');
    setTimeout(() => veil.remove(), 1400);
    if (camQ && camQ.length === 6) { station = 'free'; }
    else if (intro && !customizing) { go('room', INTRO_SECS); if (tween) { tween.intro = true; tween.ease = easeSoft; } }
    else if (!start && !customizing) go(home(), 2.6);
    else if (famStation(start)) { crossTo(start, false); }
    else { station = start; pressStation(start); if (start === 'house') setFov(fovFor('house')); shelfTools(); }
    setTimeout(() => { $('hint').classList.add('show'); setTimeout(() => $('hint').classList.remove('show'), 4200); }, start ? 300 : 2600);
    if (params.get('perf') === '1') { $('perf').hidden = false; showPerf(); }
  });
})();

// books in the same series stand together, in series order, where the first of them would stand
function groupSeries(list) {
  const key = (b) => String(b.series || '').trim().toLowerCase();
  const no = (b) => { const n = Number(b.seriesNo); return b.seriesNo === '' || b.seriesNo == null || !Number.isFinite(n) ? Infinity : n; };
  const by = new Map();
  list.forEach((b, i) => { const k = key(b); if (k) { if (!by.has(k)) by.set(k, []); by.get(k).push([b, i]); } });
  const out = [], done = new Set();
  for (const b of list) {
    const k = key(b);
    if (!k || by.get(k).length < 2) { out.push(b); continue; }
    if (done.has(k)) continue;
    done.add(k);
    by.get(k).sort((x, y) => no(x[0]) - no(y[0]) || x[1] - y[1]).forEach(([m]) => out.push(m));
  }
  return out;
}
