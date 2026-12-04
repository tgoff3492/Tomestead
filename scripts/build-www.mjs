// Copies the web app into www/ for the iOS app (Capacitor bundles www/ inside the app).
// GitHub Pages keeps serving the repo root as before; this only feeds the native build.
//   node scripts/build-www.mjs
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');

// everything at the top level except these goes into the app
const SKIP = new Set([
  '.git', '.github', '.gitignore', '.firebaserc', '.nojekyll', 'node_modules', 'www', 'ios', 'scripts',
  'functions', 'tests', 'lab', 'package.json', 'package-lock.json', 'capacitor.config.json',
  'firebase.json', 'firestore.rules', 'storage.rules', 'README.md', 'SETUP-ACCOUNTS.md', 'IOS-SETUP.md',
  'sw.js', 'manifest.webmanifest', 'native.js',
  'privacy.html', 'support.html', 'legal.css',   // web pages the app links to
]);
// native.js is copied below, after Capacitor's own script
// inside room/: only what the browser loads
const ROOM_SKIP = new Set(['src', 'tools', 'build.sh', 'README.md', 'CREDITS.md']);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

for (const name of readdirSync(root)) {
  if (SKIP.has(name)) continue;
  const from = join(root, name);
  if (name === 'room') {
    for (const r of readdirSync(from)) {
      if (ROOM_SKIP.has(r)) continue;
      cpSync(join(from, r), join(out, 'room', r), { recursive: true });
    }
    continue;
  }
  cpSync(from, join(out, name), { recursive: true });
}

// Firebase SDK inside the app (the web version loads it from gstatic.com), so sign-in and sync
// start even without a connection. Imports between the SDK files are pointed at the local copies.
const SDK_VER = '13.3.0';
const sdkFrom = join(root, 'node_modules', 'firebase');
const sdkTo = join(out, 'vendor', 'firebasejs', SDK_VER);
if (!existsSync(join(sdkFrom, 'firebase-app.js'))) {
  console.error('firebase npm package missing: run `npm install` first');
  process.exit(1);
}
const pkgVer = JSON.parse(readFileSync(join(sdkFrom, 'package.json'), 'utf8')).version;
if (pkgVer !== SDK_VER) console.warn(`warning: firebase ${pkgVer} installed, the app expects ${SDK_VER}`);
mkdirSync(sdkTo, { recursive: true });
for (const n of ['app', 'auth', 'firestore', 'storage']) {
  const src = readFileSync(join(sdkFrom, `firebase-${n}.js`), 'utf8')
    .replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z-]+\.js)/g, './$1');
  writeFileSync(join(sdkTo, `firebase-${n}.js`), src);
}

// Capacitor's JavaScript side (plugin calls), then Tomestead's native helpers (native.js)
cpSync(join(root, 'node_modules', '@capacitor', 'core', 'dist', 'capacitor.js'), join(out, 'vendor', 'capacitor-core.js'));
cpSync(join(root, 'native.js'), join(out, 'native.js'));

// the in-app index.html: no web manifest (the native app is the install), plus the two scripts above
const idx = join(out, 'index.html');
let html = readFileSync(idx, 'utf8').replace(/\s*<link rel="manifest"[^>]*>/, '');
const hook = '<script src="firebase-config.js"></script>';
if (!html.includes(hook)) { console.error('index.html: firebase-config.js script tag not found'); process.exit(1); }
html = html.replace(hook, `<script src="vendor/capacitor-core.js"></script>\n  <script src="native.js"></script>\n  ${hook}`);
writeFileSync(idx, html);

const size = (p) => statSync(p).isDirectory() ? readdirSync(p).reduce((s, n) => s + size(join(p, n)), 0) : statSync(p).size;
console.log(`www/ ready: ${(size(out) / 1048576).toFixed(1)} MB`);
