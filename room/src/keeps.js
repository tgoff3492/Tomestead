/* Tomestead · keepsakes, book nooks and the seasons, in 3D
   - Keepsakes (keepsakes.js says what earns them): the ones Poly Haven has (CC0) are loaded like the
     other shelf trinkets; the rest are made here from simple turned and bent shapes: a dragon egg on a
     brass claw stand, a rose under a glass cloche, a skeleton key on a velvet cushion, a brass orrery,
     a quill in an inkwell, an antique globe, an hourglass, a wax seal, a doorstop tome, a well-loved
     copy and a glass ornament (a new colour every year).
   - Book nooks: book-sized lit scenes that stand among the books (a lamplit alley, a tiny bookshop,
     a door in an oak, a snowy village). Their windows glow, more after dark.
   - The seasons: garland on the mantel, pumpkins on the hearth, blossom or lemonade on the window sill,
     frost on the glass, and snow, petals, leaves or fireflies drifting past outside.
   Everything stands on y = 0, centred, at real size (metres). */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const V2 = (r, y) => new THREE.Vector2(r, y);
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), seg);
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { srgb = true, repeat = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 >>> 0) / 4294967296); }
const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

// shared materials
const MAT = {};
function mats() {
  if (MAT.brass) return MAT;
  MAT.brass = std({ color: '#c9a15b', metalness: 1, roughness: 0.3 });
  MAT.oldBrass = std({ color: '#a8823f', metalness: 1, roughness: 0.42 });
  MAT.gold = std({ color: '#e3bb62', metalness: 1, roughness: 0.2 });
  MAT.walnut = std({ color: '#4a2c18', roughness: 0.45 });
  MAT.ebony = std({ color: '#1c1410', roughness: 0.4 });
  MAT.glass = phys({ color: '#ffffff', roughness: 0.02, metalness: 0, transmission: 0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.6, clearcoat: 1, side: THREE.DoubleSide });
  MAT.paper = std({ color: '#efe4c9', roughness: 0.92 });
  MAT.velvet = std({ color: '#5a1622', roughness: 0.95 });
  return MAT;
}

// ---------------------------------------------------------------- textures
function scalesTex() {
  const [c, x] = mk(512, 512), r = rng(7);
  x.fillStyle = '#123a3c'; x.fillRect(0, 0, 512, 512);
  const R = 22;
  for (let row = -1; row < 512 / (R * 0.75) + 2; row++) {
    for (let col = -1; col < 512 / (R * 1.6) + 2; col++) {
      const cx = col * R * 1.6 + (row % 2) * R * 0.8, cy = row * R * 0.75;
      const g = x.createRadialGradient(cx, cy + R * 0.35, 2, cx, cy, R);
      // deep teal shot with bronze, each scale catching light at its edge
      const h = (r() < 0.75 ? 168 : 38) + (r() - 0.5) * 18;
      g.addColorStop(0, `hsl(${h}, 48%, ${30 + r() * 8}%)`);
      g.addColorStop(0.72, `hsl(${h}, 55%, ${18 + r() * 6}%)`);
      g.addColorStop(0.92, `hsl(${h - 10}, 60%, 46%)`);
      g.addColorStop(1, `hsl(${h - 10}, 40%, 12%)`);
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI); x.closePath(); x.fill();
    }
  }
  return tex(c, { repeat: true });
}
function mapTex() {
  // an antique map: parchment seas, sepia continents from a little value noise, lines of latitude and longitude
  const W = 1024, H = 512, [c, x] = mk(W, H);
  const P = []; const r = rng(42); for (let i = 0; i < 512; i++) P.push(r());
  const hashN = (i, j, k) => P[((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) & 511];
  const smooth = (t) => t * t * (3 - 2 * t);
  const noise = (px, py, pz) => {
    const i = Math.floor(px), j = Math.floor(py), k = Math.floor(pz), fx = smooth(px - i), fy = smooth(py - j), fz = smooth(pz - k);
    const L = (a, b, t) => a + (b - a) * t;
    return L(L(L(hashN(i, j, k), hashN(i + 1, j, k), fx), L(hashN(i, j + 1, k), hashN(i + 1, j + 1, k), fx), fy),
      L(L(hashN(i, j, k + 1), hashN(i + 1, j, k + 1), fx), L(hashN(i, j + 1, k + 1), hashN(i + 1, j + 1, k + 1), fx), fy), fz);
  };
  const img = x.createImageData(W, H), d = img.data;
  for (let v = 0; v < H; v++) {
    const lat = (0.5 - v / H) * Math.PI;
    for (let u = 0; u < W; u++) {
      const lon = (u / W) * Math.PI * 2;
      const px = Math.cos(lat) * Math.cos(lon), py = Math.sin(lat), pz = Math.cos(lat) * Math.sin(lon);
      let n = 0, a = 1, f = 1.6;
      for (let o = 0; o < 5; o++) { n += a * noise(px * f + 11, py * f + 3, pz * f + 7); a *= 0.5; f *= 2.1; }
      n /= 1.94;
      const land = n > 0.53, coast = Math.abs(n - 0.53) < 0.012;
      let R = 226, G = 205, B = 160;                         // parchment sea
      if (land) { const k = Math.min(1, (n - 0.53) * 6); R = 178 - k * 40; G = 140 - k * 34; B = 88 - k * 26; }
      if (coast) { R = 92; G = 62; B = 34; }
      const grain = (r() - 0.5) * 14, edge = Math.abs(v / H - 0.5) * 30;
      const i = (v * W + u) * 4; d[i] = R + grain - edge; d[i + 1] = G + grain - edge; d[i + 2] = B + grain - edge; d[i + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  x.strokeStyle = 'rgba(90,60,30,.45)'; x.lineWidth = 1;
  for (let k = 1; k < 12; k++) { x.beginPath(); x.moveTo((k * W) / 12, 0); x.lineTo((k * W) / 12, H); x.stroke(); }
  for (let k = 1; k < 6; k++) { x.beginPath(); x.moveTo(0, (k * H) / 6); x.lineTo(W, (k * H) / 6); x.stroke(); }
  x.strokeStyle = 'rgba(140,40,30,.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke();
  // a compass rose in one ocean
  x.save(); x.translate(W * 0.68, H * 0.62); x.fillStyle = 'rgba(110,40,30,.7)';
  for (let k = 0; k < 8; k++) { x.rotate(Math.PI / 4); x.beginPath(); x.moveTo(0, 0); x.lineTo(4, -4); x.lineTo(0, k % 2 ? -14 : -24); x.lineTo(-4, -4); x.fill(); }
  x.restore();
  return tex(c);
}
function featherTex() {
  const [c, x] = mk(128, 512);
  x.clearRect(0, 0, 128, 512);
  // the vane: soft barbs either side of the shaft, ivory shading to grey-brown at the tip
  for (let y = 30; y < 500; y += 2) {
    const t = (y - 30) / 470, w = 58 * Math.sin(Math.min(1, t * 1.05) * Math.PI) * (t < 0.15 ? t / 0.15 : 1);
    const col = `rgba(${236 - t * 60},${228 - t * 70},${210 - t * 80},${0.95 - (y % 6 === 0 ? 0.3 : 0)})`;
    x.strokeStyle = col; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(64, y); x.quadraticCurveTo(64 - w * 0.6, y - 6, 64 - w, y - 16); x.stroke();
    x.beginPath(); x.moveTo(64, y); x.quadraticCurveTo(64 + w * 0.5, y - 6, 64 + w * 0.85, y - 14); x.stroke();
  }
  x.strokeStyle = '#efe7d8'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 10); x.lineTo(64, 512); x.stroke();
  return tex(c);
}
function leatherTex(base = '#4a2716', gilt = true) {
  const [c, x] = mk(512, 512), r = rng(5);
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2200; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.12})`; x.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3); }
  for (let i = 0; i < 600; i++) { x.fillStyle = `rgba(255,220,180,${r() * 0.05})`; x.fillRect(r() * 512, r() * 512, 2, 2); }
  if (gilt) {
    x.strokeStyle = '#c9a15b'; x.lineWidth = 5; x.strokeRect(40, 40, 432, 432); x.lineWidth = 2; x.strokeRect(58, 58, 396, 396);
    x.save(); x.translate(256, 256); x.fillStyle = '#c9a15b';
    for (let k = 0; k < 8; k++) { x.rotate(Math.PI / 4); x.beginPath(); x.ellipse(0, -46, 12, 40, 0, 0, Math.PI * 2); x.fill(); }
    x.beginPath(); x.arc(0, 0, 18, 0, Math.PI * 2); x.fillStyle = base; x.fill(); x.beginPath(); x.arc(0, 0, 10, 0, Math.PI * 2); x.fillStyle = '#c9a15b'; x.fill();
    x.restore();
  }
  return tex(c);
}
function pageEdgeTex() {
  const [c, x] = mk(256, 64), r = rng(9);
  x.fillStyle = '#e8dcbc'; x.fillRect(0, 0, 256, 64);
  for (let y = 0; y < 64; y += 2) { x.fillStyle = `rgba(120,95,60,${0.08 + r() * 0.1})`; x.fillRect(0, y, 256, 1); }
  return tex(c);
}

// ---------------------------------------------------------------- the keepsakes made here
const BUILD = {
  dragonegg() {
    const M = mats(), g = new THREE.Group();
    // a three-clawed brass stand on a little walnut foot
    add(g, lathe([[0, 0], [0.034, 0], [0.036, 0.008], [0.03, 0.014], [0.012, 0.016], [0, 0.016]]), M.walnut);
    add(g, new THREE.TorusGeometry(0.026, 0.0025, 8, 40).rotateX(Math.PI / 2), M.brass, 0, 0.042, 0);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(ca * 0.01, 0.016, sa * 0.01), new THREE.Vector3(ca * 0.024, 0.026, sa * 0.024), new THREE.Vector3(ca * 0.027, 0.042, sa * 0.027), new THREE.Vector3(ca * 0.03, 0.06, sa * 0.03), new THREE.Vector3(ca * 0.024, 0.07, sa * 0.024)]);
      add(g, new THREE.TubeGeometry(curve, 20, 0.0022, 6), M.brass);
    }
    // the egg: scaled, iridescent, a little lopsided
    // an egg's outline: round at the base, narrower toward the top
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, y = t * 0.12, u = 2 * t - 1; pts.push([Math.max(0.0004, 0.04 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.22 * t) * (1 + 0.06 * (1 - t))), y]); }
    const egg = add(g, lathe(pts, 48), std({ map: scalesTex(), metalness: 0.55, roughness: 0.32, envMapIntensity: 1.4 }), 0, 0.036, 0);
    egg.material.map.repeat.set(5, 1.6); egg.rotation.z = 0.06;
    return g;
  },
  rosecloche() {
    const M = mats(), g = new THREE.Group();
    add(g, lathe([[0, 0], [0.062, 0], [0.064, 0.006], [0.06, 0.016], [0.056, 0.018], [0, 0.018]], 48), M.walnut);
    // the dome: a glass bell with a little knob on top
    const dome = []; for (let i = 0; i <= 24; i++) { const t = i / 24; dome.push(t < 0.6 ? [0.052, 0.018 + t / 0.6 * 0.11] : [0.052 * Math.cos(((t - 0.6) / 0.4) * Math.PI / 2), 0.128 + 0.05 * Math.sin(((t - 0.6) / 0.4) * Math.PI / 2)]); }
    const gl = add(g, lathe(dome, 48), M.glass); gl.castShadow = false; gl.renderOrder = 3;
    add(g, new THREE.SphereGeometry(0.008, 16, 12), M.glass, 0, 0.183, 0).renderOrder = 3;
    // the rose: a stem, two leaves, a cupped head of petals
    const stemM = std({ color: '#2f4a26', roughness: 0.7 }), petalM = std({ color: '#8a0f1e', roughness: 0.55, side: THREE.DoubleSide, emissive: '#2a0006', emissiveIntensity: 0.2 });
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.018, 0), new THREE.Vector3(0.004, 0.06, 0.002), new THREE.Vector3(-0.002, 0.1, 0)]), 16, 0.0018, 6), stemM);
    for (const s of [1, -1]) { const lf = add(g, new THREE.SphereGeometry(0.012, 10, 6, 0, Math.PI), stemM, s * 0.008, 0.06 + s * 0.01, 0); lf.scale.set(1, 0.25, 0.5); lf.rotation.set(0, s > 0 ? 0 : Math.PI, s * 0.5); }
    const head = new THREE.Group(); head.position.set(-0.002, 0.103, 0); g.add(head);
    const r = rng(3);
    head.scale.setScalar(1.45);
    for (let i = 0; i < 16; i++) {
      const t = i / 16, rad = 0.006 + t * 0.012, open = 0.25 + t * 0.9;
      const p = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 8, 0, Math.PI * 0.9, 0, Math.PI * (0.45 + 0.15 * t)), petalM);
      p.rotation.set(-open, i * 2.4 + r() * 0.3, 0, 'YXZ'); p.position.y = 0.004 - t * 0.004; p.castShadow = true;
      head.add(p);
    }
    // two fallen petals on the base
    for (const [px, pz, ry] of [[0.03, 0.012, 0.7], [-0.022, -0.026, 2.1]]) { const p = add(g, new THREE.SphereGeometry(0.008, 10, 6, 0, Math.PI, 0, Math.PI / 2), petalM, px, 0.019, pz); p.scale.set(1, 0.18, 1); p.rotation.y = ry; }
    return g;
  },
  key() {
    const M = mats(), g = new THREE.Group();
    const cushion = add(g, new RoundedBoxGeometry(0.11, 0.022, 0.07, 3, 0.009), std({ color: '#4b1a3a', roughness: 0.95 }), 0, 0.011, 0);
    cushion.scale.y = 1;
    // tassels at the corners
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { add(g, new THREE.SphereGeometry(0.004, 10, 8), M.gold, sx * 0.052, 0.012, sz * 0.032); add(g, new THREE.ConeGeometry(0.004, 0.012, 8), M.gold, sx * 0.055, 0.006, sz * 0.035); }
    const key = new THREE.Group(); key.position.set(0, 0.024, 0); key.rotation.set(-Math.PI / 2, 0, 0.3); g.add(key);
    const kb = M.oldBrass;
    // the bow: a ring with three lobes, the shaft, a collar, and the bit's teeth
    add(key, new THREE.TorusGeometry(0.011, 0.0022, 8, 28), kb, -0.034, 0, 0);
    for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k - 1) * 1.1; add(key, new THREE.TorusGeometry(0.004, 0.0016, 6, 16), kb, -0.034 - Math.cos(a) * 0.014, Math.sin(a) * 0.0, 0).position.y = Math.sin(a - Math.PI / 2) * 0.012; }
    add(key, new THREE.CylinderGeometry(0.0024, 0.0024, 0.06, 10).rotateZ(Math.PI / 2), kb, 0.005, 0, 0);
    add(key, new THREE.CylinderGeometry(0.0038, 0.0038, 0.004, 12).rotateZ(Math.PI / 2), kb, -0.02, 0, 0);
    add(key, new THREE.BoxGeometry(0.012, 0.014, 0.003), kb, 0.03, -0.008, 0);
    add(key, new THREE.BoxGeometry(0.004, 0.006, 0.003), kb, 0.026, -0.017, 0);
    add(key, new THREE.BoxGeometry(0.003, 0.005, 0.003), kb, 0.033, -0.017, 0);
    return g;
  },
  orrery() {
    const M = mats(), g = new THREE.Group();
    add(g, lathe([[0, 0], [0.055, 0], [0.057, 0.008], [0.05, 0.02], [0.046, 0.024], [0, 0.024]], 48), M.ebony);
    add(g, lathe([[0, 0.024], [0.01, 0.024], [0.006, 0.05], [0.004, 0.15], [0, 0.15]], 20), M.brass);
    add(g, new THREE.SphereGeometry(0.016, 24, 16), std({ color: '#f2c14e', metalness: 0.6, roughness: 0.25, emissive: '#ffb030', emissiveIntensity: 0.35 }), 0, 0.15, 0);
    // a meridian ring and the ecliptic around the sun
    add(g, new THREE.TorusGeometry(0.06, 0.0012, 6, 64), M.brass, 0, 0.15, 0).rotation.set(Math.PI / 2 - 0.4, 0, 0);
    const planets = [[0.03, 0.005, '#9a8f86', 0.4], [0.045, 0.007, '#e0b072', 2.2], [0.062, 0.0075, '#3f6fb5', 4.0], [0.08, 0.006, '#b8502f', 5.3], [0.1, 0.013, '#c9a06b', 1.1]];
    planets.forEach(([d, rad, col, a], i) => {
      const y = 0.126 - i * 0.011;
      const arm = add(g, new THREE.CylinderGeometry(0.0011, 0.0011, d, 6).rotateZ(Math.PI / 2), M.brass, Math.cos(a) * d / 2, y, Math.sin(a) * d / 2);
      arm.rotation.y = -a;
      add(g, new THREE.CylinderGeometry(0.0011, 0.0011, 0.15 - y + 0.0, 6), M.brass, Math.cos(a) * d, y + (0.15 - y) / 2 - 0.012, Math.sin(a) * d).scale.y = 0.2;
      const p = add(g, new THREE.SphereGeometry(rad, 18, 12), std({ color: col, roughness: 0.5, metalness: 0.1 }), Math.cos(a) * d, y + 0.012, Math.sin(a) * d);
      if (i === 4) add(g, new THREE.TorusGeometry(rad * 1.7, 0.0012, 4, 32), M.gold, p.position.x, p.position.y, p.position.z).rotation.set(Math.PI / 2 - 0.35, 0, 0.2);
    });
    return g;
  },
  quill() {
    const M = mats(), g = new THREE.Group();
    // a folded sheet of paper under it, an inkwell of dark glass with a brass collar, the quill in it
    const sheet = add(g, new THREE.PlaneGeometry(0.1, 0.13).rotateX(-Math.PI / 2), M.paper, 0.012, 0.001, 0.008); sheet.rotation.y = 0.25;
    const well = lathe([[0, 0], [0.028, 0], [0.03, 0.004], [0.03, 0.028], [0.022, 0.036], [0.012, 0.04], [0.012, 0.046], [0, 0.046]], 40);
    add(g, well, phys({ color: '#20242c', roughness: 0.08, metalness: 0.2, clearcoat: 1 }), -0.012, 0.001, 0);
    add(g, new THREE.CylinderGeometry(0.0135, 0.0135, 0.006, 24), M.brass, -0.012, 0.046, 0);
    const q = new THREE.Group(); q.position.set(-0.012, 0.04, 0); q.rotation.set(0, 0.6, -0.42); g.add(q);
    add(q, new THREE.CylinderGeometry(0.0016, 0.0008, 0.06, 8), std({ color: '#d9cdb5', roughness: 0.5 }), 0, 0.03, 0);
    const vane = new THREE.PlaneGeometry(0.05, 0.19, 1, 12); const pp = vane.attributes.position;
    for (let i = 0; i < pp.count; i++) { const y = pp.getY(i), x = pp.getX(i); pp.setZ(i, 0.01 * Math.sin(((y + 0.095) / 0.19) * Math.PI) + Math.abs(x) * 0.12); }
    vane.computeVertexNormals();
    const v = add(q, vane, std({ map: featherTex(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 }), 0, 0.15, 0); v.rotation.y = 0.3;
    return g;
  },
  globe() {
    const M = mats(), g = new THREE.Group();
    add(g, lathe([[0, 0], [0.045, 0], [0.046, 0.008], [0.03, 0.014], [0.012, 0.03], [0.009, 0.05], [0.014, 0.06], [0.006, 0.075], [0, 0.075]], 40), M.walnut);
    const tilt = new THREE.Group(); tilt.position.set(0, 0.155, 0); tilt.rotation.z = 0.41; g.add(tilt);
    const ball = add(tilt, new THREE.SphereGeometry(0.068, 48, 32), std({ map: mapTex(), roughness: 0.55 }));
    ball.rotation.y = 2.3;
    add(tilt, new THREE.TorusGeometry(0.073, 0.0028, 8, 64, Math.PI * 1.25), M.brass).rotation.set(0, Math.PI / 2, -Math.PI * 0.125 - Math.PI / 2);
    add(tilt, new THREE.CylinderGeometry(0.0018, 0.0018, 0.155, 8), M.brass);
    add(g, new THREE.CylinderGeometry(0.004, 0.004, 0.012, 10), M.brass, 0, 0.078, 0);
    return g;
  },
  hourglass() {
    const M = mats(), g = new THREE.Group();
    for (const y of [0, 0.14]) add(g, new THREE.CylinderGeometry(0.038, 0.038, 0.012, 32), M.walnut, 0, y + 0.006, 0);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5; add(g, lathe([[0.0035, 0], [0.005, 0.02], [0.0035, 0.045], [0.0055, 0.064], [0.0035, 0.085], [0.005, 0.108], [0.0035, 0.128]], 10), M.walnut, Math.cos(a) * 0.03, 0.012, Math.sin(a) * 0.03); }
    const bulb = []; for (let i = 0; i <= 28; i++) { const t = i / 28, y = 0.012 + t * 0.128; const s = Math.abs(t - 0.5) * 2; bulb.push([0.003 + 0.022 * Math.sin(Math.min(1, s) * Math.PI / 2) ** 0.7 * (1 - Math.max(0, s - 0.85) * 4), y]); }
    const gl = add(g, lathe(bulb, 32), M.glass); gl.castShadow = false; gl.renderOrder = 3;
    const sandM = std({ color: '#d9b77a', roughness: 0.95 });
    add(g, lathe([[0, 0.013], [0.02, 0.013], [0.016, 0.03], [0.008, 0.042], [0, 0.046]], 24), sandM);
    add(g, lathe([[0, 0.1], [0.014, 0.1], [0.019, 0.112], [0, 0.112]], 24), sandM);
    add(g, new THREE.CylinderGeometry(0.0008, 0.0008, 0.05, 6), sandM, 0, 0.073, 0);
    return g;
  },
  seal() {
    const M = mats(), g = new THREE.Group();
    // a folded letter with a red wax seal pressed on it, and the stamp standing beside it
    const letter = add(g, new THREE.BoxGeometry(0.1, 0.003, 0.065), M.paper, 0.012, 0.0015, 0); letter.rotation.y = -0.2;
    const wax = add(g, lathe([[0, 0], [0.013, 0], [0.015, 0.002], [0.012, 0.004], [0, 0.0045]], 18), std({ color: '#8c1a1f', roughness: 0.35 }), 0.02, 0.003, 0.004);
    wax.scale.set(1, 1, 0.9);
    add(g, lathe([[0, 0], [0.012, 0], [0.012, 0.012], [0.006, 0.02], [0.0055, 0.03], [0.01, 0.05], [0.012, 0.075], [0.008, 0.09], [0, 0.092]], 24), M.walnut, -0.035, 0, 0.005);
    add(g, new THREE.CylinderGeometry(0.0125, 0.0125, 0.012, 24), M.brass, -0.035, 0.006, 0.005);
    return g;
  },
  tome() {
    const M = mats(), g = new THREE.Group();
    const W = 0.2, D = 0.27, T = 0.085;
    const cover = std({ map: leatherTex('#3d1f12'), roughness: 0.55 });
    const plain = std({ color: '#3d1f12', roughness: 0.6 });
    add(g, new THREE.BoxGeometry(W, 0.006, D), [plain, plain, cover, plain, plain, plain], 0, T - 0.003, 0);
    add(g, new THREE.BoxGeometry(W, 0.006, D), plain, 0, 0.003, 0);
    const edge = std({ map: pageEdgeTex(), roughness: 0.9 });
    add(g, new THREE.BoxGeometry(W - 0.008, T - 0.012, D - 0.012), edge, 0.004, T / 2, 0);
    add(g, new THREE.BoxGeometry(0.012, T, D), plain, -W / 2 + 0.002, T / 2, 0);
    for (const z of [-0.08, -0.03, 0.03, 0.08]) add(g, new THREE.BoxGeometry(0.016, T + 0.002, 0.008), plain, -W / 2, T / 2, z);
    // brass corners and a clasp across the fore-edge
    for (const sz of [-1, 1]) for (const y of [-0.0005, T + 0.0005]) { const c = new THREE.Shape(); c.moveTo(0, 0); c.lineTo(0.034, 0); c.lineTo(0, 0.034 * sz); c.lineTo(0, 0); add(g, new THREE.ExtrudeGeometry(c, { depth: 0.0015, bevelEnabled: false }).rotateX(-Math.PI / 2 * (sz > 0 ? 1 : 1)), M.oldBrass, W / 2 - 0.034 + 0.034, y, sz * D / 2).scale.set(-1, 1, 1); }
    add(g, new THREE.BoxGeometry(0.05, 0.004, 0.026), M.oldBrass, W / 2 - 0.022, T + 0.001, 0);
    add(g, new THREE.BoxGeometry(0.004, T + 0.004, 0.026), M.oldBrass, W / 2 + 0.002, T / 2, 0);
    return g;
  },
  wellworn() {
    const M = mats(), g = new THREE.Group();
    // a much-read cloth copy lying a little open on its back, a pressed flower for a bookmark
    const cloth = std({ color: '#6b7a4e', roughness: 0.85 });
    const W = 0.13, D = 0.2, T = 0.03;
    add(g, new THREE.BoxGeometry(W, 0.004, D), cloth, 0, 0.002, 0);
    const top = add(g, new THREE.BoxGeometry(W, 0.004, D), cloth, 0, T, 0); top.rotation.z = 0.06; top.position.x = 0.002;
    add(g, new THREE.BoxGeometry(W - 0.006, T - 0.004, D - 0.008), std({ map: pageEdgeTex(), roughness: 0.9, color: '#e7d6ae' }), 0.003, T / 2, 0).rotation.z = 0.03;
    add(g, new THREE.BoxGeometry(0.01, T + 0.003, D), cloth, -W / 2, T / 2, 0);
    // a dog-eared corner and the flower's stem peeking out
    const ear = add(g, new THREE.CircleGeometry(0.014, 3).rotateX(-Math.PI / 2), M.paper, W / 2 - 0.01, T + 0.004, D / 2 - 0.01); ear.rotation.y = Math.PI / 4;
    add(g, new THREE.CylinderGeometry(0.0009, 0.0009, 0.05, 6).rotateX(Math.PI / 2), std({ color: '#5d6b37' }), 0.02, T * 0.6, D / 2 + 0.012);
    for (let k = 0; k < 5; k++) add(g, new THREE.CircleGeometry(0.005, 10).rotateX(-Math.PI / 2), std({ color: '#c9b3d9', roughness: 0.7, side: THREE.DoubleSide }), 0.02 + Math.cos(k * 1.26) * 0.006, T * 0.6 + 0.001, D / 2 + 0.036 + Math.sin(k * 1.26) * 0.006);
    return g;
  },
  ornament(year) {
    const M = mats(), g = new THREE.Group();
    const COLS = ['#9e1b24', '#1f5a3a', '#1d3a7a', '#c99a3c', '#6b2a6b', '#a8b6c4'];
    const col = COLS[(Number(year) || 2026) % COLS.length];
    // a small brass cradle and the glass bauble resting in it
    add(g, new THREE.TorusGeometry(0.02, 0.0025, 8, 32).rotateX(Math.PI / 2), M.brass, 0, 0.006, 0);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.0015, 0.0015, 0.008, 6), M.brass, Math.cos(a) * 0.017, 0.003, Math.sin(a) * 0.017); }
    add(g, new THREE.SphereGeometry(0.034, 40, 28), phys({ color: col, metalness: 0.65, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 }), 0, 0.034 + 0.004, 0);
    add(g, new THREE.CylinderGeometry(0.007, 0.008, 0.008, 16), M.gold, 0, 0.075, 0);
    add(g, new THREE.TorusGeometry(0.004, 0.0012, 6, 16), M.gold, 0, 0.082, 0);
    // a band of gold leaf around its middle
    add(g, new THREE.TorusGeometry(0.0342, 0.0012, 6, 48).rotateX(Math.PI / 2), M.gold, 0, 0.038, 0);
    return g;
  },
};
// the ones that come from Poly Haven (prepared into models/trinkets/ by tools/trinkets-prep.mjs)
export const KEEP3D = {
  goblets: { file: 'trinkets/goblets', h: 0.12, turn: 0.3 },
  moonrock: { file: 'trinkets/moonrock', h: 0.04, plinth: true, small: true },
  statue: { file: 'trinkets/statue', h: 0.24, turn: 0.25, centre: true },
  suitcase: { file: 'trinkets/suitcase', h: 0.1, turn: 0.25 },
  spinningwheel: { file: 'trinkets/spinningwheel', h: 0.2, turn: 0.5 },
  chess: { file: 'trinkets/chess', h: 0.05, turn: 0.15 },
  whale: { file: 'trinkets/whale', h: 0.18, turn: 0.4, centre: true },
  clock: { file: 'trinkets/clock', h: 0.11, turn: 0.1, centre: true },
  chest: { file: 'trinkets/chest', h: 0.12, turn: 0.2 },
  // made here
  dragonegg: { made: true, turn: 0.2 }, rosecloche: { made: true, turn: 0.1, centre: true }, key: { made: true, small: true, turn: 0.2 },
  orrery: { made: true, turn: 0.4, centre: true }, quill: { made: true, turn: 0.3 }, globe: { made: true, turn: 0.4, centre: true },
  hourglass: { made: true, turn: 0.2, small: true }, seal: { made: true, turn: 0.3, small: true }, tome: { made: true, turn: 0.15 },
  wellworn: { made: true, turn: 0.25, small: true }, ornament: { made: true, small: true },
};
// a keepsake made here, normalised like loadPiece's pieces: { obj, w, h, d }
const madeCache = new Map();
export function madePiece(key, year) {
  const id = key + (year ? ':' + year : '');
  if (!madeCache.has(id)) {
    const inner = BUILD[key](year);
    inner.traverse((o) => { if (o.isMesh) { o.userData.dyn = true; if (o.castShadow === undefined) o.castShadow = true; } });
    const b = new THREE.Box3().setFromObject(inner), c = b.getCenter(new THREE.Vector3());
    inner.position.set(-c.x, -b.min.y, -c.z);
    const obj = new THREE.Group(); obj.add(inner); obj.userData.dyn = true;
    const sz = b.getSize(new THREE.Vector3());
    madeCache.set(id, { obj, w: sz.x, h: sz.y, d: sz.z });
  }
  return madeCache.get(id);
}
// a small brass-capped ebony plinth under a keepsake (the moon rock)
export function onPlinth(p) {
  const M = mats(), g = new THREE.Group();
  const w = Math.max(p.w, p.d) * 0.62 + 0.012;
  add(g, lathe([[0, 0], [w, 0], [w, 0.012], [w * 0.92, 0.016], [w * 0.92, 0.028], [w, 0.032], [0, 0.032]], 32), M.ebony);
  add(g, new THREE.TorusGeometry(w * 0.93, 0.0015, 6, 40).rotateX(Math.PI / 2), M.brass, 0, 0.022, 0);
  const o = p.obj.clone(true); o.position.y = 0.032; g.add(o);
  const out = new THREE.Group(); out.add(g); out.userData.dyn = true;
  return { obj: out, w: Math.max(p.w, w * 2), h: p.h + 0.032, d: Math.max(p.d, w * 2) };
}

// ---------------------------------------------------------------- book nooks
// Book-sized lit scenes for the shelf: a dark wooden case open at the front, the scene inside running
// back into the shelf. Their windows and lamps glow (much more after dark): NOOK_GLOW holds those
// materials so the room can turn them up at night.
export const NOOK_GLOW = new Set();
export const NOOK_SIZE = { w: 0.11, h: 0.255, d: 0.19 };
function glowMat(color, k = 1) { const m = std({ color: '#2a1a0c', emissive: color, emissiveIntensity: 0.6 * k, roughness: 0.6 }); m.userData.glow = k; NOOK_GLOW.add(m); return m; }
function brickTex(base = '#8a4a34', mortar = '#3a2a22', bw = 16, bh = 8, W = 128, H = 256) {
  const [c, x] = mk(W, H), r = rng(11);
  x.fillStyle = mortar; x.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += bh) for (let xx = -bw; xx < W; xx += bw) {
    const off = (y / bh) % 2 ? bw / 2 : 0, l = 0.8 + r() * 0.35;
    const col = new THREE.Color(base).multiplyScalar(l);
    x.fillStyle = `#${col.getHexString()}`; x.fillRect(xx + off + 1, y + 1, bw - 2, bh - 2);
  }
  return tex(c, { repeat: true });
}
function cobbleTex() {
  const [c, x] = mk(128, 256), r = rng(4);
  x.fillStyle = '#2a2622'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 220; i++) { const g = 70 + r() * 40; x.fillStyle = `rgb(${g},${g - 6},${g - 12})`; x.beginPath(); x.ellipse(r() * 128, r() * 256, 6 + r() * 4, 4 + r() * 3, r() * 3, 0, Math.PI * 2); x.fill(); }
  return tex(c);
}
function skyNookTex(kind) {
  const [c, x] = mk(128, 256), r = rng(kind.length);
  const g = x.createLinearGradient(0, 0, 0, 256);
  if (kind === 'snow') { g.addColorStop(0, '#0d1630'); g.addColorStop(1, '#3b4a78'); } else { g.addColorStop(0, '#120c24'); g.addColorStop(0.7, '#3a2448'); g.addColorStop(1, '#b0613a'); }
  x.fillStyle = g; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,245,220,${0.4 + r() * 0.6})`; x.fillRect(r() * 128, r() * 170, 1, 1); }
  x.fillStyle = '#f3e6c0'; x.beginPath(); x.arc(88, 46, 11, 0, Math.PI * 2); x.fill();
  x.fillStyle = kind === 'snow' ? '#16204a' : '#1a1230'; x.beginPath(); x.arc(84, 43, 10, 0, Math.PI * 2); x.fill();
  return tex(c);
}
function windowTex(rows = 1, cols = 2, warm = '#ffc46b') {
  const [c, x] = mk(64, 64);
  x.fillStyle = warm; x.fillRect(0, 0, 64, 64);
  const g = x.createRadialGradient(32, 40, 4, 32, 32, 44); g.addColorStop(0, 'rgba(255,240,200,.9)'); g.addColorStop(1, 'rgba(160,70,20,.4)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#2a1a0c';
  for (let k = 1; k < cols; k++) x.fillRect((k * 64) / cols - 2, 0, 4, 64);
  for (let k = 1; k < rows + 1; k++) x.fillRect(0, (k * 64) / (rows + 1) - 2, 64, 4);
  return tex(c);
}
function litWindow(parent, w, h, x, y, z, ry = 0, k = 1) {
  const m = std({ color: '#000000', emissive: '#ffffff', emissiveMap: windowTex(1, 2), emissiveIntensity: 0.6 * k, roughness: 0.4 }); m.userData.glow = k; NOOK_GLOW.add(m);
  const p = add(parent, new THREE.PlaneGeometry(w, h), m, x, y, z); p.rotation.y = ry; p.castShadow = false; return p;
}
function nookCase(scene) {
  const M = mats(), g = new THREE.Group(), { w, h, d } = NOOK_SIZE, T = 0.008;
  const wood = std({ color: '#2b1a10', roughness: 0.6 });
  add(g, new THREE.BoxGeometry(w, T, d), wood, 0, T / 2, 0);
  add(g, new THREE.BoxGeometry(w, T, d), wood, 0, h - T / 2, 0);
  add(g, new THREE.BoxGeometry(T, h, d), wood, -w / 2 + T / 2, h / 2, 0);
  add(g, new THREE.BoxGeometry(T, h, d), wood, w / 2 - T / 2, h / 2, 0);
  add(g, new THREE.BoxGeometry(w, h, T), wood, 0, h / 2, -d / 2 + T / 2);
  // a thin brass edge around the opening
  for (const [ww, hh, x, y] of [[w, 0.004, 0, T], [w, 0.004, 0, h - T], [0.004, h, -w / 2 + T, h / 2], [0.004, h, w / 2 - T, h / 2]]) add(g, new THREE.BoxGeometry(ww, hh, 0.003), M.brass, x, y, d / 2 - 0.001);
  return { g, w, h, d, T, inW: w - 2 * T, inH: h - 2 * T, back: -d / 2 + T };
}
const NOOKS = {
  alley() {
    const N = nookCase(), { g, inW, h, d, T, back } = N;
    const floor = add(g, new THREE.PlaneGeometry(inW, d - T).rotateX(-Math.PI / 2), std({ map: cobbleTex(), roughness: 0.8 }), 0, T + 0.001, T / 2);
    floor.receiveShadow = true;
    add(g, new THREE.PlaneGeometry(inW, h - 2 * T), std({ map: skyNookTex('alley'), emissive: '#ffffff', emissiveMap: skyNookTex('alley'), emissiveIntensity: 0.25 }), 0, h / 2, back + 0.001);
    // the two facades, leaning in a little, with lit windows, a balcony, a hanging sign
    const brick = std({ map: brickTex('#7a4632'), roughness: 0.9 }), plaster = std({ map: brickTex('#9b8a6a', '#5a4a3a', 20, 10), roughness: 0.9 });
    for (const s of [-1, 1]) {
      const wall = add(g, new THREE.PlaneGeometry(d - T, h - 2 * T), s < 0 ? brick : plaster, s * (inW / 2 - 0.001), h / 2, T / 2);
      wall.rotation.y = -s * Math.PI / 2;
      for (const [y, z] of [[0.06, 0.04], [0.13, -0.02], [0.2, 0.05], [0.16, 0.07], [0.09, -0.05]]) litWindow(g, 0.022, 0.03, s * (inW / 2 - 0.003), y, z, -s * Math.PI / 2, 0.8 + (y * 7 % 1) * 0.6);
      add(g, new THREE.BoxGeometry(0.014, 0.003, 0.04), std({ color: '#1a1412', metalness: 0.6, roughness: 0.5 }), s * (inW / 2 - 0.008), 0.115, 0.04);
    }
    // a string of lights across the alley and a lamp post
    for (let k = 0; k < 9; k++) { const t = k / 8, x = -inW / 2 + t * inW, y = 0.2 - Math.sin(t * Math.PI) * 0.018; add(g, new THREE.SphereGeometry(0.0022, 6, 4), glowMat('#ffd27a', 1.6), x, y, 0.03).castShadow = false; }
    add(g, new THREE.CylinderGeometry(0.0016, 0.002, 0.13, 6), std({ color: '#111' }), 0.02, T + 0.065, -0.03);
    add(g, new THREE.SphereGeometry(0.007, 10, 8), glowMat('#ffc46b', 2.2), 0.02, T + 0.135, -0.03).castShadow = false;
    add(g, new THREE.BoxGeometry(0.03, 0.012, 0.002), std({ color: '#5a2a1a' }), -inW / 2 + 0.017, 0.15, 0.02).rotation.y = Math.PI / 2;
    return N;
  },
  shop() {
    const N = nookCase(), { g, inW, h, d, T, back } = N;
    add(g, new THREE.PlaneGeometry(inW, d - T).rotateX(-Math.PI / 2), std({ map: cobbleTex(), roughness: 0.8 }), 0, T + 0.001, T / 2);
    add(g, new THREE.PlaneGeometry(inW, h - 2 * T), std({ map: skyNookTex('shop'), emissive: '#ffffff', emissiveMap: skyNookTex('shop'), emissiveIntensity: 0.25 }), 0, h / 2, back + 0.001);
    // the bookshop: a green shopfront along the left with a big bay window full of tiny books
    const green = std({ color: '#2f4a3a', roughness: 0.55 }), M = mats();
    add(g, new THREE.BoxGeometry(0.012, h - 2 * T, d - T), green, -inW / 2 + 0.006, h / 2, T / 2);
    const bay = add(g, new THREE.BoxGeometry(0.02, 0.07, 0.11), std({ color: '#2a1a0c', emissive: '#ffb860', emissiveIntensity: 0.4 }), -inW / 2 + 0.022, T + 0.07, 0.02);
    NOOK_GLOW.add(bay.material); bay.material.userData.glow = 1;
    const r = rng(21), cols = ['#7b1e2b', '#2f5a3a', '#1f2a52', '#c99a3c', '#6b4a2a', '#9c8cc9'];
    for (let row = 0; row < 2; row++) for (let i = 0; i < 12; i++) add(g, new THREE.BoxGeometry(0.008, 0.016 + r() * 0.008, 0.006), std({ color: cols[Math.floor(r() * cols.length)], roughness: 0.7 }), -inW / 2 + 0.034, T + 0.045 + row * 0.03, -0.03 + i * 0.0085).castShadow = false;
    add(g, new THREE.PlaneGeometry(0.11, 0.07), M.glass, -inW / 2 + 0.0335, T + 0.07, 0.02).rotation.y = Math.PI / 2;
    const sign = add(g, new THREE.BoxGeometry(0.004, 0.016, 0.07), M.gold, -inW / 2 + 0.014, T + 0.125, 0.02);
    sign.castShadow = false;
    // the street side: brick, a lit upstairs window, a book cart outside the door
    const brick = std({ map: brickTex('#8a5a40'), roughness: 0.9 });
    add(g, new THREE.PlaneGeometry(d - T, h - 2 * T), brick, inW / 2 - 0.001, h / 2, T / 2).rotation.y = -Math.PI / 2;
    for (const [y, z] of [[0.17, 0.0], [0.17, 0.05], [0.21, -0.04]]) litWindow(g, 0.02, 0.028, inW / 2 - 0.003, y, z, -Math.PI / 2);
    litWindow(g, 0.025, 0.035, -inW / 2 + 0.0125, 0.18, 0.02, Math.PI / 2, 1.3);
    add(g, new THREE.BoxGeometry(0.03, 0.025, 0.018), std({ color: '#5a3a22' }), 0.018, T + 0.02, 0.06);
    for (let i = 0; i < 6; i++) add(g, new THREE.BoxGeometry(0.004, 0.012, 0.012), std({ color: cols[i % cols.length] }), 0.006 + i * 0.005, T + 0.038, 0.06);
    return N;
  },
  oak() {
    const N = nookCase(), { g, inW, h, d, T, back } = N;
    // a hollow in an old oak: bark all round, moss underfoot, a round green door at the back with a lit
    // window, a lantern beside it, red-capped mushrooms and fireflies
    const bark = std({ map: brickTex('#5a4030', '#2a1c12', 10, 30), roughness: 0.95 });
    for (const s of [-1, 1]) add(g, new THREE.PlaneGeometry(d - T, h - 2 * T), bark, s * (inW / 2 - 0.001), h / 2, T / 2).rotation.y = -s * Math.PI / 2;
    add(g, new THREE.PlaneGeometry(inW, d - T).rotateX(-Math.PI / 2), std({ color: '#3f5a2a', roughness: 1 }), 0, T + 0.001, T / 2);
    add(g, new THREE.PlaneGeometry(inW, h - 2 * T), bark, 0, h / 2, back + 0.001);
    const arch = new THREE.Shape(); arch.moveTo(-0.028, 0); arch.lineTo(-0.028, 0.05); arch.absarc(0, 0.05, 0.028, Math.PI, 0, true); arch.lineTo(0.028, 0); arch.lineTo(-0.028, 0);
    add(g, new THREE.ShapeGeometry(arch, 24), std({ color: '#2f5a3a', roughness: 0.5 }), 0, T, back + 0.003);
    add(g, new THREE.CircleGeometry(0.009, 20), glowMat('#ffc46b', 1.4), 0, T + 0.055, back + 0.004).castShadow = false;
    add(g, new THREE.SphereGeometry(0.003, 8, 6), mats().brass, 0.016, T + 0.035, back + 0.006);
    add(g, new THREE.BoxGeometry(0.01, 0.016, 0.01), glowMat('#ffb050', 2), 0.04, T + 0.09, back + 0.012).castShadow = false;
    const cap = std({ color: '#b02a1f', roughness: 0.6 }), stalk = std({ color: '#eadfcb' });
    for (const [x, z, s] of [[-0.03, 0.04, 1], [-0.022, 0.055, 0.7], [0.03, 0.02, 0.85]]) { add(g, new THREE.CylinderGeometry(0.002 * s, 0.0025 * s, 0.012 * s, 8), stalk, x, T + 0.006 * s, z); add(g, new THREE.SphereGeometry(0.007 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cap, x, T + 0.011 * s, z); }
    const r = rng(8); for (let i = 0; i < 14; i++) add(g, new THREE.SphereGeometry(0.0014, 6, 4), glowMat('#e8ff8a', 2.4), (r() - 0.5) * inW * 0.8, T + 0.06 + r() * 0.13, (r() - 0.5) * d * 0.7).castShadow = false;
    return N;
  },
  village() {
    const N = nookCase(), { g, inW, h, d, T, back } = N;
    add(g, new THREE.PlaneGeometry(inW, h - 2 * T), std({ map: skyNookTex('snow'), emissive: '#ffffff', emissiveMap: skyNookTex('snow'), emissiveIntensity: 0.3 }), 0, h / 2, back + 0.001);
    const snow = std({ color: '#f4f6fb', roughness: 0.9 });
    add(g, new THREE.PlaneGeometry(inW, d - T).rotateX(-Math.PI / 2), snow, 0, T + 0.001, T / 2);
    // cottages stepping back up a little hill, snow on their roofs, every window lit; fir trees
    const walls = ['#7a5a3a', '#8a4a34', '#a08a6a', '#5a4a3a'];
    [[-0.022, 0.035, 0.034, 0.04], [0.024, -0.01, 0.03, 0.05], [-0.018, -0.05, 0.028, 0.06], [0.022, 0.05, 0.026, 0.03]].forEach(([x, z, s, y0], i) => {
      const hgt = s * 1.1, base = T + y0 * 0.25;
      add(g, new THREE.BoxGeometry(s, hgt, s * 0.9), std({ color: walls[i], roughness: 0.85 }), x, base + hgt / 2, z);
      const roof = add(g, new THREE.CylinderGeometry(0.001, s * 0.78, s * 0.55, 4, 1), snow, x, base + hgt + s * 0.27, z); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.85;
      litWindow(g, s * 0.28, s * 0.3, x, base + hgt * 0.55, z + s * 0.45 + 0.0005, 0, 1.2);
    });
    const fir = std({ color: '#1f3a2a', roughness: 0.9 });
    for (const [x, z, s] of [[0.035, 0.07, 1], [-0.038, -0.02, 0.8], [0.0, -0.075, 1.1], [0.04, -0.06, 0.7]]) {
      add(g, new THREE.ConeGeometry(0.012 * s, 0.045 * s, 8), fir, x, T + 0.03 * s, z);
      add(g, new THREE.ConeGeometry(0.009 * s, 0.02 * s, 8), snow, x, T + 0.046 * s, z);
    }
    const r = rng(14); for (let i = 0; i < 40; i++) add(g, new THREE.SphereGeometry(0.0008, 4, 3), std({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.3 }), (r() - 0.5) * inW * 0.9, T + 0.02 + r() * 0.2, (r() - 0.5) * d * 0.8).castShadow = false;
    return N;
  },
};
const nookCache = new Map();
export function nookPiece(key) {
  const kind = key.replace(/^nook-/, '');
  if (!NOOKS[kind]) return null;
  if (!nookCache.has(kind)) {
    const N = NOOKS[kind]();
    const obj = new THREE.Group(); obj.add(N.g); N.g.position.z = 0;
    obj.traverse((o) => { if (o.isMesh) o.userData.dyn = true; });
    obj.userData.dyn = true;
    nookCache.set(kind, { obj, w: N.w, h: N.h, d: N.d });
  }
  return nookCache.get(kind);
}
export function setNookLight(night) { for (const m of NOOK_GLOW) m.emissiveIntensity = (night ? 2.2 : 0.55) * (m.userData.glow || 1); }

// ---------------------------------------------------------------- the seasons
// What's built here is placed by the room (it knows where the mantel, hearth and sill are).
function needleTex() {
  const [c, x] = mk(128, 128), r = rng(2);
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, L = 30 + r() * 30, g = 60 + r() * 50;
    x.strokeStyle = `rgb(${g * 0.35},${g},${g * 0.5})`; x.lineWidth = 2 + r() * 1.5;
    x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * L, 64 + Math.sin(a) * L); x.stroke();
  }
  return tex(c);
}
// an evergreen garland in swags along the mantel's front edge, with velvet bows and glass baubles.
// from (x, y, z0) to (x, y, z1); it hangs toward +x (the room)
export function garland({ x, y, z0, z1, swags = 3, drop = 0.11, bow = '#8a1420', baubles = ['#9e1b24', '#c99a3c', '#e3bb62', '#1d3a7a'] }) {
  const g = new THREE.Group(), r = rng(31);
  const pts = [];
  for (let i = 0; i <= swags * 16; i++) {
    const t = i / (swags * 16), z = z0 + (z1 - z0) * t, ph = (t * swags) % 1;
    pts.push(new THREE.Vector3(x + 0.015, y - Math.sin(ph * Math.PI) * drop, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const needM = std({ map: needleTex(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  const N = 900, geo = new THREE.PlaneGeometry(0.07, 0.07), inst = new THREE.InstancedMesh(geo, needM, N);
  const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const p = curve.getPointAt(r());
    o.position.set(p.x + (r() - 0.3) * 0.04, p.y + (r() - 0.5) * 0.04, p.z + (r() - 0.5) * 0.03);
    o.rotation.set(r() * 6.3, r() * 6.3, r() * 6.3); o.scale.setScalar(0.6 + r() * 0.6); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
  }
  inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
  const cols = baubles;
  for (let k = 0; k <= swags; k++) {
    const z = z0 + ((z1 - z0) * k) / swags;
    const bw = ribbonBow(bow, { sheen: bow !== '#1a1a1d' }); bw.scale.setScalar(0.42); bw.rotation.y = Math.PI / 2; bw.position.set(x + 0.045, y - 0.005, z); g.add(bw);
  }
  for (let i = 0; i < swags * 4; i++) {
    const p = curve.getPointAt((i + 0.5) / (swags * 4));
    add(g, new THREE.SphereGeometry(0.012, 16, 12), phys({ color: cols[i % cols.length], metalness: 0.7, roughness: 0.15, clearcoat: 1 }), p.x + 0.03, p.y - 0.015, p.z);
  }
  return g;
}
// a Christmas tree for the corner: tiers of branches thick with needles, glass baubles, a ribbon of
// fairy lights (they glow, more after dark: NOOK_GLOW), a gilt star on top, in a brass planter.
// H: its height in metres
export function christmasTree(H = 1.45) {
  const g = new THREE.Group(), r = rng(2512), M = mats();
  // the planter and a stout trunk
  const PH = 0.24;
  add(g, lathe([[0, 0], [0.16, 0], [0.17, 0.02], [0.2, PH - 0.02], [0.215, PH], [0.2, PH], [0, PH - 0.03]], 40), std({ color: '#b8893f', metalness: 0.9, roughness: 0.35 }));
  for (const y of [0.05, PH - 0.05]) add(g, new THREE.TorusGeometry(0.18 + y * 0.12, 0.006, 6, 48).rotateX(Math.PI / 2), M.gold, 0, y, 0);
  add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.01, 32), std({ color: '#3a2a1c', roughness: 1 }), 0, PH - 0.02, 0);
  add(g, new THREE.CylinderGeometry(0.025, 0.035, H * 0.92, 10), std({ color: '#4a3424', roughness: 0.9 }), 0, PH + H * 0.46, 0);
  // the boughs: needle cards on a cone, in tiers that droop a little at their tips
  const needle = std({ map: needleTex(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85, color: '#9ac08a' });
  const N = 3400, inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.11), needle, N), o = new THREE.Object3D();
  const R0 = 0.5, base = PH + 0.08, h = H - 0.1;
  const radiusAt = (t) => R0 * (1 - t) * (0.82 + 0.18 * Math.abs(Math.sin(t * Math.PI * 6)));      // tiers
  for (let i = 0; i < N; i++) {
    const t = Math.pow(r(), 0.85), a = r() * Math.PI * 2, rr = radiusAt(t) * Math.sqrt(0.25 + 0.75 * r());
    o.position.set(Math.cos(a) * rr, base + t * h - (rr / R0) * 0.06, Math.sin(a) * rr);
    o.rotation.set(r() * 6.3, r() * 6.3, r() * 6.3); o.scale.setScalar(0.7 + r() * 0.6 * (1 - t * 0.5)); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
  }
  inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
  // baubles on the outside of the boughs
  const cols = ['#9e1b24', '#c99a3c', '#1d3a7a', '#e3bb62', '#1f5a3a', '#efe7d8'];
  const baubleMats = cols.map((c) => phys({ color: c, metalness: 0.7, roughness: 0.12, clearcoat: 1 }));
  for (let i = 0; i < 46; i++) {
    const t = 0.05 + r() * 0.85, a = r() * Math.PI * 2, rr = radiusAt(t) * 0.97;
    const b = add(g, new THREE.SphereGeometry(0.022 + r() * 0.014, 16, 12), baubleMats[i % cols.length], Math.cos(a) * rr, base + t * h - 0.04, Math.sin(a) * rr);
    b.castShadow = false;
  }
  // a spiral of warm fairy lights
  const lightM = std({ color: '#2a1a0c', emissive: '#ffd27a', emissiveIntensity: 1, roughness: 0.4 }); lightM.userData.glow = 2.2; NOOK_GLOW.add(lightM);
  const bulbGeo = new THREE.SphereGeometry(0.009, 6, 4);
  for (let i = 0; i < 150; i++) {
    const t = i / 150, a = t * Math.PI * 2 * 7.5, rr = radiusAt(t) * 0.95 + 0.01;
    const b = add(g, bulbGeo, lightM, Math.cos(a) * rr, base + t * h * 0.95 - 0.02, Math.sin(a) * rr); b.castShadow = false;
  }
  // a gilt star on top
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.03 : 0.07; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const star = add(g, new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), std({ color: '#e8c46a', metalness: 1, roughness: 0.2, emissive: '#ffcf6a', emissiveIntensity: 0.15 }), 0, base + h + 0.05, -0.006);
  star.castShadow = false;
  // a few wrapped presents at its foot
  const paper = [['#7b1e2b', '#e3bb62'], ['#1f5a3a', '#efe7d8'], ['#1d3a7a', '#c99a3c']];
  [[0.32, 0.12, 0.2, 0.16, 0.18, 0.5], [0.4, -0.18, 0.16, 0.12, 0.14, -0.3], [0.18, 0.34, 0.14, 0.1, 0.12, 0.2]].forEach(([x, z, w, hh, d, ry], i) => {
    const pb = new THREE.Group(); pb.position.set(x, 0, z); pb.rotation.y = ry; g.add(pb);
    add(pb, new THREE.BoxGeometry(w, hh, d), std({ color: paper[i][0], roughness: 0.5 }), 0, hh / 2, 0);
    const rib = std({ color: paper[i][1], roughness: 0.35, metalness: 0.3 });
    add(pb, new THREE.BoxGeometry(w + 0.002, hh + 0.002, 0.018), rib, 0, hh / 2, 0);
    add(pb, new THREE.BoxGeometry(0.018, hh + 0.002, d + 0.002), rib, 0, hh / 2, 0);
    for (const s2 of [-1, 1]) { const l = add(pb, new THREE.TorusGeometry(0.022, 0.007, 6, 14), rib, s2 * 0.018, hh + 0.012, 0); l.rotation.set(0, Math.PI / 2, s2 * 0.6); l.scale.set(1, 0.6, 1); }
  });
  return g;
}
// a felt stocking hanging from a little brass hook (it hangs along -y, its toe toward +z)
export function stocking(col = '#9e1b24', cuff = '#f2ece0', pattern = false) {
  const g = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(-0.055, 0); sh.lineTo(0.055, 0); sh.lineTo(0.055, -0.2); sh.quadraticCurveTo(0.06, -0.27, 0.13, -0.28); sh.quadraticCurveTo(0.17, -0.3, 0.15, -0.34);
  sh.quadraticCurveTo(0.12, -0.37, 0.02, -0.36); sh.quadraticCurveTo(-0.06, -0.34, -0.055, -0.25); sh.lineTo(-0.055, 0);
  let map = null;
  if (pattern) {
    const [c, x] = mk(128, 128); x.fillStyle = col; x.fillRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(20,40,25,.55)'; for (let k = 0; k < 128; k += 32) { x.fillRect(k, 0, 12, 128); x.fillRect(0, k, 128, 12); }
    x.fillStyle = 'rgba(230,200,120,.4)'; for (let k = 16; k < 128; k += 32) { x.fillRect(k, 0, 3, 128); x.fillRect(0, k, 128, 3); }
    map = tex(c, { repeat: true }); map.repeat.set(8, 8);
  }
  const sock = add(g, new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 16 }), std({ color: map ? '#ffffff' : col, map, roughness: 0.95 }), 0, 0, -0.02);
  sock.rotation.y = -Math.PI / 2;
  const cf = add(g, new RoundedBoxGeometry(0.075, 0.07, 0.14, 3, 0.02), std({ color: cuff, roughness: 1 }), 0, -0.03, 0);
  cf.castShadow = true;
  const M = mats();
  add(g, new THREE.TorusGeometry(0.012, 0.0025, 6, 14, Math.PI), M.brass, 0, 0.012, 0).rotation.y = Math.PI / 2;
  return g;
}
// ---- New Year's
// gold medallions hanging from the garland, one figure on each: the year being welcomed
export function yearMedallions(year, { x, y, z0, z1 }) {
  const g = new THREE.Group(), digits = String(year).split(''), M = mats();
  digits.forEach((dg, i) => {
    const [c, cx] = mk(128, 128);
    cx.fillStyle = '#1a1a1d'; cx.beginPath(); cx.arc(64, 64, 62, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = '#e3bb62'; cx.lineWidth = 6; cx.beginPath(); cx.arc(64, 64, 54, 0, Math.PI * 2); cx.stroke();
    cx.fillStyle = '#f2d27a'; cx.font = 'bold 76px Georgia, serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(dg, 64, 70);
    const ft = tex(c); ft.center.set(0.5, 0.5); ft.rotation = Math.PI / 2;
    const face = std({ map: ft, roughness: 0.35, metalness: 0.3 });
    const z = z1 - ((z1 - z0) * (i + 0.5)) / digits.length;     // (read left to right from the room)
    // a disc facing the room (+x), the figure upright on its face
    const disc = add(g, new THREE.CylinderGeometry(0.055, 0.055, 0.006, 40).rotateX(Math.PI / 2).rotateY(Math.PI / 2), [M.gold, face, face], x + 0.03, y - 0.15 - (i % 2) * 0.03, z);
    disc.castShadow = true;
    // its ribbon up to the garland
    add(g, new THREE.BoxGeometry(0.002, 0.1 + (i % 2) * 0.03, 0.008), std({ color: '#1a1a1d', roughness: 0.5 }), x + 0.03, y - 0.06 - (i % 2) * 0.015, z).castShadow = false;
  });
  return g;
}
// champagne in a brass ice bucket and two coupes
export function champagne() {
  const g = new THREE.Group(), M = mats();
  add(g, lathe([[0, 0], [0.07, 0], [0.075, 0.01], [0.09, 0.2], [0.095, 0.21], [0.088, 0.21], [0.07, 0.03], [0, 0.03]], 40), std({ color: '#c9a15b', metalness: 1, roughness: 0.22 }));
  for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.02, 0.003, 6, 16, Math.PI), M.gold, s * 0.092, 0.17, 0).rotation.set(0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
  // ice
  const ice = phys({ color: '#e8f2ff', roughness: 0.05, transparent: true, opacity: 0.7, clearcoat: 1 }), r = rng(19);
  for (let i = 0; i < 14; i++) { const a = r() * 6.3, rr = 0.03 + r() * 0.045; add(g, new THREE.BoxGeometry(0.03, 0.03, 0.03), ice, Math.cos(a) * rr, 0.185 + r() * 0.02, Math.sin(a) * rr).rotation.set(r() * 3, r() * 3, r() * 3); }
  // the bottle, tipped in the bucket
  const b = new THREE.Group(); b.position.set(0.01, 0.03, 0); b.rotation.z = -0.32; g.add(b);
  add(b, lathe([[0, 0], [0.037, 0], [0.038, 0.18], [0.03, 0.22], [0.014, 0.25], [0.013, 0.3], [0, 0.3]], 32), phys({ color: '#1f3a22', roughness: 0.1, metalness: 0.1, clearcoat: 1 }));
  add(b, lathe([[0.0141, 0.235], [0.017, 0.25], [0.0145, 0.305], [0, 0.31]], 24), std({ color: '#d9b25c', metalness: 1, roughness: 0.3 }));
  add(b, new THREE.CylinderGeometry(0.0385, 0.0385, 0.06, 32, 1, true), std({ color: '#efe6d0', roughness: 0.6, side: THREE.DoubleSide }), 0, 0.11, 0);
  // two coupes beside it, one with a little left in it
  const glassM = M.glass, wine = phys({ color: '#f1d98a', roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1 });
  for (const [x, z, full] of [[0.17, 0.04, true], [0.15, -0.1, false]]) {
    add(g, lathe([[0, 0], [0.03, 0], [0.032, 0.003], [0.004, 0.01], [0.003, 0.1], [0.02, 0.105], [0.05, 0.12], [0.052, 0.125], [0.003, 0.104]], 32), glassM, x, 0, z).renderOrder = 3;
    add(g, lathe([[0, 0.106], [0.03, 0.111], [full ? 0.044 : 0.03, full ? 0.118 : 0.111], [0, full ? 0.118 : 0.111]], 24), wine, x, 0, z);
  }
  return g;
}
// confetti scattered on a floor (gold, silver, rose, black), in an ellipse rx × rz
export function confetti(rx, rz, n = 260) {
  const r = rng(2027), cols = ['#e3bb62', '#d8dde4', '#e8a0b4', '#1a1a1d', '#c99a3c'];
  const g = new THREE.Group();
  cols.forEach((c, ci) => {
    const m = std({ color: c, roughness: 0.35, metalness: ci === 3 ? 0.1 : 0.7, side: THREE.DoubleSide });
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.012, 0.007).rotateX(-Math.PI / 2), m, Math.ceil(n / cols.length)), o = new THREE.Object3D();
    for (let i = 0; i < inst.count; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      o.position.set(Math.cos(a) * rx * d, 0.002 + r() * 0.002, Math.sin(a) * rz * d); o.rotation.set((r() - 0.5) * 0.5, r() * 6.3, (r() - 0.5) * 0.5); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    }
    inst.receiveShadow = true; g.add(inst);
  });
  return g;
}
// fireworks: bursts that bloom, droop and fade, one after another, only after dark. A burst's centre is
// placed in a box [x0,x1] × [y0,y1] × [z0,z1]; R is its size. (Inside the window's frame they're drawn
// on a thin sheet just in front of the painted sky; over the dollhouse, high above the wood.)
export function fireworks({ box: [x0, x1, y0, y1, z0, z1], R = 2, bursts = 5, per = 90, pt = 0.12 }) {
  const N = bursts * per, pos = new Float32Array(N * 3), dir = new Float32Array(N * 3), info = new Float32Array(N * 2), r = rng(1231);
  for (let b = 0; b < bursts; b++) for (let k = 0; k < per; k++) {
    const i = b * per + k, u = r() * 2 - 1, a = r() * Math.PI * 2, s2 = Math.sqrt(1 - u * u);
    dir[i * 3] = s2 * Math.cos(a); dir[i * 3 + 1] = u; dir[i * 3 + 2] = s2 * Math.sin(a);
    info[i * 2] = b; info[i * 2 + 1] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('dir', new THREE.BufferAttribute(dir, 3)); geo.setAttribute('info', new THREE.BufferAttribute(info, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uMin: { value: new THREE.Vector3(x0, y0, z0) }, uMax: { value: new THREE.Vector3(x1, y1, z1) }, uR: { value: R }, uN: { value: bursts }, uPt: { value: pt }, uScale: { value: 600 } },
    vertexShader: `
      attribute vec3 dir; attribute vec2 info; uniform float uTime, uNight, uR, uN, uPt, uScale; uniform vec3 uMin, uMax;
      varying vec3 vCol; varying float vA;
      float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      void main() {
        float b = info.x, period = 3.2, life = 2.4;
        float t = uTime + b * period / uN * 1.0 + b * 0.37;
        float cyc = floor(t / period), age = mod(t, period);
        float sd = b * 17.0 + cyc * 3.1;
        vec3 c = mix(uMin, uMax, vec3(h(sd), h(sd + 1.3), h(sd + 2.7)));
        float k = age / life;
        float sp = 1.0 - exp(-age * 3.2);
        vec3 p = c + dir * uR * sp * (0.75 + 0.25 * info.y) - vec3(0.0, 0.25 * uR * k * k, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uPt * uScale / -mv.z, 1.0, 24.0);
        float hue = h(sd + 5.0);
        vCol = hue < 0.33 ? vec3(1.0, 0.82, 0.4) : hue < 0.55 ? vec3(0.95, 0.95, 1.0) : hue < 0.75 ? vec3(1.0, 0.45, 0.55) : vec3(0.55, 0.75, 1.0);
        vA = uNight * (age < life ? (1.0 - k) * (1.0 - k) : 0.0) * (0.6 + 0.4 * sin(uTime * 25.0 + info.y * 40.0));
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vCol * a, a); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.userData.dyn = true;
  return { pts, tick(t) { mat.uniforms.uTime.value = t; }, night(n) { mat.uniforms.uNight.value = n ? 1 : 0; } };
}
// a pumpkin (carved and glowing for Halloween)
export function pumpkin(s = 1, carved = false) {
  const g = new THREE.Group();
  const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push([Math.max(0.001, 0.09 * Math.sin(Math.PI * t) ** 0.8), t * 0.11]); }
  const geo = lathe(pts, 64); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.06 * Math.cos(a * 10); p.setX(i, x * k); p.setZ(i, z * k); }
  geo.computeVertexNormals();
  let mat;
  if (carved) {
    const [c, x] = mk(512, 256); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#ffb040';
    for (const fx of [128, 384]) {
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(fx + s * 30, 100); x.lineTo(fx + s * 12, 130); x.lineTo(fx + s * 48, 130); x.fill(); }
    x.beginPath(); x.moveTo(fx - 40, 160); for (let k = 0; k <= 8; k++) x.lineTo(fx - 40 + k * 10, 160 + (k % 2 ? 14 : 0)); x.lineTo(fx + 40, 185); x.quadraticCurveTo(fx, 205, fx - 40, 185); x.fill();
    }
    const em = tex(c); em.flipY = true;
    mat = std({ color: '#d9661c', roughness: 0.55, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 1.2 }); mat.userData.glow = 1.4; NOOK_GLOW.add(mat);
  } else mat = std({ color: '#d9661c', roughness: 0.55 });
  add(g, geo, mat);
  add(g, new THREE.CylinderGeometry(0.008, 0.012, 0.04, 8), std({ color: '#5a6a2a', roughness: 0.8 }), 0, 0.12, 0).rotation.z = 0.3;
  g.scale.setScalar(s);
  return g;
}
// a stoneware jug of blossom branches (spring) or a jug of lemonade and a glass (summer)
export function sillPiece(kind) {
  const M = mats(), g = new THREE.Group();
  if (kind === 'spring') {
    add(g, lathe([[0, 0], [0.04, 0], [0.045, 0.04], [0.035, 0.1], [0.022, 0.13], [0.026, 0.145], [0, 0.145]], 32), std({ color: '#d8d2c2', roughness: 0.4 }));
    const branchM = std({ color: '#3a2a1e', roughness: 0.9 }), blossom = std({ color: '#f4c7d2', roughness: 0.7, emissive: '#3a1018', emissiveIntensity: 0.15 }), r = rng(6);
    for (let b = 0; b < 4; b++) {
      const a = b * 1.6 + r(), lean = 0.25 + r() * 0.3;
      const pts = [new THREE.Vector3(0, 0.12, 0)]; for (let k = 1; k <= 4; k++) pts.push(new THREE.Vector3(Math.cos(a) * lean * k * 0.04 + (r() - 0.5) * 0.02, 0.12 + k * 0.07, Math.sin(a) * lean * k * 0.04 + (r() - 0.5) * 0.02));
      const curve = new THREE.CatmullRomCurve3(pts);
      add(g, new THREE.TubeGeometry(curve, 16, 0.003, 5), branchM);
      for (let k = 0; k < 14; k++) { const p = curve.getPointAt(0.25 + r() * 0.75); add(g, new THREE.IcosahedronGeometry(0.007 + r() * 0.004, 0), blossom, p.x + (r() - 0.5) * 0.02, p.y + (r() - 0.5) * 0.02, p.z + (r() - 0.5) * 0.02); }
    }
  } else {
    const lemon = phys({ color: '#f3dd7a', roughness: 0.1, transparent: true, opacity: 0.75, clearcoat: 1 });
    add(g, lathe([[0, 0], [0.045, 0], [0.05, 0.1], [0.04, 0.16], [0.045, 0.17], [0, 0.17]], 32), M.glass).renderOrder = 3;
    add(g, lathe([[0, 0.003], [0.043, 0.003], [0.047, 0.1], [0, 0.1]], 32), lemon);
    add(g, lathe([[0, 0], [0.026, 0], [0.03, 0.09], [0, 0.09]], 24), M.glass, 0.08, 0, 0.03).renderOrder = 3;
    add(g, lathe([[0, 0.003], [0.024, 0.003], [0.027, 0.065], [0, 0.065]], 24), lemon, 0.08, 0, 0.03);
    const slice = add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.004, 20), std({ color: '#f6e07a', roughness: 0.5 }), 0.08 + 0.022, 0.085, 0.03); slice.rotation.z = Math.PI / 2;
  }
  return g;
}
// frost creeping in from the window's edges (winter)
export function frostTex() {
  const [c, x] = mk(512, 512), r = rng(12);
  x.clearRect(0, 0, 512, 512);
  // soft rime thickest in the corners and along the edges, fading toward the middle of the pane
  for (let i = 0; i < 5200; i++) {
    const edge = r() * 4 | 0, t = r(), depth = Math.pow(r(), 2.6) * 130;
    let px, py;
    if (edge === 0) { px = t * 512; py = depth; } else if (edge === 1) { px = t * 512; py = 512 - depth; } else if (edge === 2) { px = depth; py = t * 512; } else { px = 512 - depth; py = t * 512; }
    const corner = Math.max(0, 1 - Math.min(Math.hypot(px, py), Math.hypot(512 - px, py), Math.hypot(px, 512 - py), Math.hypot(512 - px, 512 - py)) / 260);
    const rad = 1 + r() * 3.5, a = (0.04 + 0.1 * corner) * (1 - depth / 160);
    const g = x.createRadialGradient(px, py, 0, px, py, rad); g.addColorStop(0, `rgba(236,244,255,${a})`); g.addColorStop(1, 'rgba(236,244,255,0)');
    x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  const g = x.createRadialGradient(256, 256, 150, 256, 256, 380); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(235,242,255,.08)'); g.addColorStop(1, 'rgba(230,240,255,.35)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  return tex(c);
}
// icicles along a window's head outside (they hang along -y; run along z from z0 to z1), and the
// window's outside sill with snow piled on it
export function windowWinter({ x, yTop, yBot, z0, z1 }) {
  const g = new THREE.Group(), r = rng(1207);
  const ice = phys({ color: '#e6f2ff', roughness: 0.08, transparent: true, opacity: 0.85, clearcoat: 1, envMapIntensity: 1.4 });
  for (let z = z0 + 0.02; z < z1; z += 0.03 + r() * 0.05) {
    const L = 0.04 + Math.pow(r(), 1.6) * 0.26, w = 0.008 + r() * 0.01;
    const ic = add(g, new THREE.ConeGeometry(w, L, 6).rotateX(Math.PI), ice, x, yTop - L / 2, z);
    ic.castShadow = false;
  }
  add(g, new RoundedBoxGeometry(0.05, 0.03, z1 - z0 + 0.06, 2, 0.012), std({ color: '#f4f7fc', roughness: 0.9 }), x, yTop + 0.01, (z0 + z1) / 2).castShadow = false;
  // the sill: a wooden ledge, a soft bank of snow on it
  add(g, new THREE.BoxGeometry(0.12, 0.05, z1 - z0 + 0.16), std({ color: '#5a3a22', roughness: 0.7 }), x - 0.03, yBot - 0.03, (z0 + z1) / 2);
  const bank = add(g, new RoundedBoxGeometry(0.13, 0.07, z1 - z0 + 0.14, 3, 0.03), std({ color: '#f4f7fc', roughness: 0.9 }), x - 0.035, yBot + 0.02, (z0 + z1) / 2);
  bank.castShadow = false;
  return g;
}
// things drifting past outside: snow, petals, leaves or fireflies. One field of points around the house,
// kept out of the room itself; the window sees the near part of it, the dollhouse all of it.
export function drift({ box: [x0, x1, z0, z1, H], keepOut: [kx0, kx1, kz0, kz1, kh], N = 2600 }) {
  const r = rng(77), pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    // half of them close around the house (and past the window), the rest further out
    // most of them close round the house (and past the window), the rest further out
    const near = i % 5 < 3;
    let x = near ? kx0 - 3 + r() * (kx1 - kx0 + 6) : x0 + r() * (x1 - x0);
    let z = near ? kz0 - 3 + r() * (kz1 - kz0 + 6) : z0 + r() * (z1 - z0);
    pos[i * 3] = x; pos[i * 3 + 1] = r() * H; pos[i * 3 + 2] = z; seed[i] = r();
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uKind: { value: 0 }, uH: { value: H }, uKeep: { value: new THREE.Vector4(kx0, kx1, kz0, kz1) }, uKH: { value: kh }, uNight: { value: 0 }, uScale: { value: 600 } },
    vertexShader: `
      attribute float seed; uniform float uTime, uKind, uH, uKH, uNight, uScale; uniform vec4 uKeep;
      varying float vA; varying float vSeed;
      void main() {
        vec3 p = position; vSeed = seed;
        float sp = uKind < 0.5 ? 0.55 : uKind < 1.5 ? 0.25 : uKind < 2.5 ? 0.45 : 0.0;   // snow, petals, leaves, fireflies
        float y = p.y - uTime * sp * (0.6 + seed * 0.8);
        if (uKind > 2.5) y = p.y * 0.25 + 0.3 + sin(uTime * 0.7 + seed * 40.0) * 0.25;
        p.y = mod(y, uH);
        float sway = uKind < 0.5 ? 0.35 : 0.6;
        // (snow drifts on a slow wind that gusts now and then)
        float gust = uKind < 0.5 ? 1.0 + 0.8 * max(0.0, sin(uTime * 0.21)) : 1.0;
        p.x += sin(uTime * (0.5 + seed) + seed * 30.0) * sway * gust + (gust - 1.0) * 0.6;
        p.z += cos(uTime * (0.4 + seed * 0.7) + seed * 17.0) * sway * gust;
        // never inside the house
        if (p.x > uKeep.x && p.x < uKeep.y && p.z > uKeep.z && p.z < uKeep.w && p.y < uKH) p.y += 1000.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float sz = uKind < 0.5 ? 0.03 + seed * 0.04 : uKind < 2.5 ? 0.05 : 0.03;
        gl_PointSize = clamp(sz * uScale / -mv.z, 1.0, 40.0);
        vA = uKind > 2.5 ? uNight * (0.5 + 0.5 * sin(uTime * 2.0 + seed * 60.0)) : 1.0;
      }`,
    fragmentShader: `
      uniform float uKind; varying float vA; varying float vSeed;
      void main() {
        vec2 c = gl_PointCoord - 0.5; float d = length(c);
        vec3 col; float a;
        if (uKind < 0.5) { col = vec3(1.0); a = smoothstep(0.5, 0.15, d) * 0.9; }
        else if (uKind < 1.5) { col = mix(vec3(1.0, 0.82, 0.87), vec3(1.0, 0.95, 0.96), vSeed); a = smoothstep(0.5, 0.3, length(c * vec2(1.0, 1.8))) * 0.9; }
        else if (uKind < 2.5) { col = mix(vec3(0.85, 0.35, 0.08), vec3(0.75, 0.55, 0.12), vSeed); a = smoothstep(0.5, 0.35, length(c * vec2(1.0, 1.6))) ; }
        else { col = vec3(0.9, 1.0, 0.5); a = smoothstep(0.5, 0.0, d); }
        if (a * vA < 0.01) discard;
        gl_FragColor = vec4(col, a * vA);
      }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.userData.dyn = true;
  return { pts, set(kind) { mat.uniforms.uKind.value = { snow: 0, petals: 1, leaves: 2, fireflies: 3 }[kind] ?? 0; }, tick(t) { mat.uniforms.uTime.value = t; }, night(n) { mat.uniforms.uNight.value = n ? 1 : 0; } };
}

// a velvet bow, facing +z and centred on its knot, about 0.19 m across: two loops and two tails with
// V-notched ends, each a ribbon swept along a curve (shared by the door wreath and the mantel garland)
export function ribbonBow(color = '#8e1420', { sheen = true } = {}) {
  const g = new THREE.Group();
  const velvet = new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, sheen: sheen ? 1 : 0, sheenColor: new THREE.Color('#ff8a8a'), sheenRoughness: 0.45, side: THREE.DoubleSide });
  const up = new THREE.Vector3(0, 0, 1);
  const ribbon = (curve, w, notch = false, n = 40) => {
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = curve.getPointAt(t), T = curve.getTangentAt(t), side = new THREE.Vector3().crossVectors(T, up);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize().multiplyScalar(w / 2 * (0.92 + 0.08 * Math.sin(t * 9)));
      const mid = notch && i === n ? p.clone().addScaledVector(T, -w * 0.45) : p;
      pos.push(p.x + side.x, p.y + side.y, p.z + side.z, mid.x, mid.y, mid.z, p.x - side.x, p.y - side.y, p.z - side.z);
      if (i < n) { const o = i * 3; idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    return new THREE.Mesh(geo, velvet);
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const sx of [-1, 1]) {
    g.add(ribbon(new THREE.CatmullRomCurve3([V(0, 0, 0.012), V(sx * 0.04, 0.038, 0.022), V(sx * 0.085, 0.032, 0.004), V(sx * 0.092, -0.004, -0.008), V(sx * 0.05, -0.02, 0.002)], true), 0.034));
    g.add(ribbon(new THREE.CatmullRomCurve3([V(0, -0.005, 0.012), V(sx * 0.02, -0.05, 0.01), V(sx * 0.035, -0.1, 0.0), V(sx * 0.03, -0.15, -0.005), V(sx * 0.045, -0.19, -0.01)]), 0.03, true));
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12).scale(1, 1.15, 0.6), velvet); knot.position.set(0, 0, 0.02); g.add(knot);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// a Christmas wreath for the front door, about 0.55 m across, facing +z and centred on its middle: a ring of
// fir sprigs (thousands of instanced needles, laid clockwise in three tiers the way a real wreath is wired),
// holly with clustered berries, pine cones, a few gold baubles, and a velvet bow with notched tails.
export function doorWreath() {
  const g = new THREE.Group(), r = rng(57);
  const R = 0.2;
  g.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.045, 10, 40), new THREE.MeshStandardMaterial({ color: '#1c3020', roughness: 1 })));
  // ---- fir sprigs: twigs with needles both sides, curving a little; every needle in one InstancedMesh
  const needles = [];
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const tiers = [[R - 0.035, 0.035, 46], [R + 0.035, 0.03, 46], [R, 0.06, 54]];      // inner, outer, top: radius, z, count
  for (const [tr, tz, n] of tiers) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.12, rad = tr + (r() - 0.5) * 0.03;
    const len = 0.11 + r() * 0.05;
    const dir = a - Math.PI / 2 + (rad - R) * 4 + (r() - 0.5) * 0.3;                   // clockwise along the ring, fanned by tier
    const base = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, tz + (r() - 0.5) * 0.015);
    const steps = 12, bendS = r() < 0.5 ? 1 : -1;
    for (let k = 0; k < steps; k++) {
      const t = k / (steps - 1), d = dir + t * t * 0.25 * bendS;
      const pos = base.clone().add(new THREE.Vector3(Math.cos(d) * len * t, Math.sin(d) * len * t, -t * len * 0.12));
      const nl = 0.028 * (1 - t * 0.45);
      for (const side of [-1, 1]) for (const up of [0.45, 0.05, -0.3]) {
        E.set(up + (r() - 0.5) * 0.3, 0, d + side * (0.85 + (r() - 0.5) * 0.35)); Q.setFromEuler(E);
        P.copy(pos).add(new THREE.Vector3(nl / 2, 0, 0).applyQuaternion(Q)); S.set(nl, 0.0019, 0.0013);
        needles.push({ m: M4.clone().compose(P, Q.clone(), S), c: r() });
      }
    }
  }
  const nm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }), needles.length);
  const greens = ['#1f3d24', '#2a4d2b', '#335c31', '#284a33', '#3d6a3a', '#1a3322'].map((c) => new THREE.Color(c));
  needles.forEach((n, i) => { nm.setMatrixAt(i, n.m); nm.setColorAt(i, greens[Math.floor(n.c * greens.length)].clone().multiplyScalar(0.85 + n.c * 0.3)); });
  nm.instanceMatrix.needsUpdate = true; g.add(nm);
  // ---- holly: spiky glossy leaves in pairs, each with a cluster of berries
  const leaf = new THREE.Shape(), pts = 5, L = 0.075, W = 0.022; leaf.moveTo(0, 0);
  for (let i = 1; i <= pts; i++) { const x = (i / pts) * L, y = Math.sin((i / pts) * Math.PI) * W; leaf.quadraticCurveTo(x - L / pts / 2, y * 0.55, x, y + (i < pts ? 0.006 : 0)); }
  for (let i = pts - 1; i >= 0; i--) { const x = (i / pts) * L, y = -Math.sin((i / pts) * Math.PI) * W; leaf.quadraticCurveTo(x + L / pts / 2, y * 0.55, x, y - (i > 0 ? 0.006 : 0)); }
  const leafGeo = new THREE.ExtrudeGeometry(leaf, { depth: 0.002, bevelEnabled: false });
  const holly = new THREE.MeshStandardMaterial({ color: '#1d4424', roughness: 0.42, envMapIntensity: 0.4 });
  const berry = new THREE.MeshPhysicalMaterial({ color: '#b0101a', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  const bGeo = new THREE.SphereGeometry(0.011, 12, 10);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.55; if (Math.abs((a % (Math.PI * 2)) - Math.PI * 1.5) < 0.45) continue;   // (not under the bow)
    const cx = Math.cos(a) * (R + 0.01), cy = Math.sin(a) * (R + 0.01);
    for (const s of [-1, 1]) { const lf = new THREE.Mesh(leafGeo, holly); lf.position.set(cx, cy, 0.088); lf.rotation.set(0.12 * s, 0.08, a + Math.PI / 2 + s * 0.7 + (r() - 0.5) * 0.3); g.add(lf); }
    for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(bGeo, berry); b.scale.setScalar(0.8 + r() * 0.4); b.position.set(cx + (r() - 0.5) * 0.028, cy + (r() - 0.5) * 0.028, 0.095 + r() * 0.01); g.add(b); }
  }
  // ---- pine cones: spirals of woody scales round a little core
  const coneMat = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.9 }), tipMat = new THREE.MeshStandardMaterial({ color: '#8a6440', roughness: 0.9 });
  const scaleGeo = new THREE.SphereGeometry(0.5, 8, 6).scale(0.013, 0.0045, 0.01).translate(0.005, 0, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 1.15, c = new THREE.Group(); g.add(c);
    c.position.set(Math.cos(a) * (R + 0.015), Math.sin(a) * (R + 0.015), 0.08); c.rotation.set(1.25, 0, a + Math.PI * 0.6);
    c.add(new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8).scale(1, 2.1, 1), coneMat));
    for (let k = 0; k < 40; k++) {
      const t = k / 40, y = -0.024 + t * 0.05, rr = Math.sin(t * Math.PI) * 0.014 + 0.004, ang = k * 2.4;
      const sc = new THREE.Mesh(scaleGeo, k % 3 ? coneMat : tipMat); sc.position.set(Math.cos(ang) * rr, y, Math.sin(ang) * rr); sc.rotation.set(0, -ang, -0.6); c.add(sc);
    }
  }
  // ---- a few small gold baubles tucked in
  const gold = new THREE.MeshStandardMaterial({ color: '#d9ad55', metalness: 0.9, roughness: 0.22 }), gGeo = new THREE.SphereGeometry(0.016, 16, 12);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.05; const b = new THREE.Mesh(gGeo, gold); b.position.set(Math.cos(a) * (R - 0.02), Math.sin(a) * (R - 0.02), 0.075); g.add(b); }
  // ---- the bow at the bottom
  const bw = ribbonBow('#8e1420'); bw.position.set(0, -R - 0.005, 0.1); g.add(bw);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------- a suit of armour (a floor piece)
// Full plate on an oak stand, life-size (1.9 m to the plume), facing +z: sabatons, greaves, fanned knee
// cops, cuisses, tassets over a laminated skirt, a ridged breastplate with a brass-edged lower lame,
// layered pauldrons, articulated arms with the gauntlets resting on a sword's cross-guard (point down
// between the feet), a gorget, and a close helm with a pierced visor and a claret plume.
export function suitOfArmour() {
  const M = mats(), g = new THREE.Group();
  const steel = phys({ color: '#c4c8cd', metalness: 1, roughness: 0.24, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const dark = phys({ color: '#8d9298', metalness: 1, roughness: 0.38 });
  const trim = std({ color: '#c9a04f', metalness: 1, roughness: 0.28 });
  const leather = std({ color: '#3a2416', roughness: 0.8 });
  const plume = std({ color: '#7e1520', roughness: 0.9 });
  const tasset = steel.clone(); tasset.side = THREE.DoubleSide;
  const L = (pts, seg = 40) => lathe(pts, seg);
  const at = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, s = null) => { const m = add(g, geo, mat, x, y, z); m.rotation.set(rx, ry, rz); if (s) m.scale.set(...s); return m; };
  // the stand: an oak plinth with a moulded edge and an iron post up the back
  const oak = std({ color: '#5a3a22', roughness: 0.55 });
  add(g, new RoundedBoxGeometry(0.62, 0.07, 0.5, 2, 0.012), oak, 0, 0.035, 0);
  add(g, new RoundedBoxGeometry(0.56, 0.03, 0.44, 2, 0.008), M.walnut, 0, 0.085, 0);
  add(g, new THREE.CylinderGeometry(0.014, 0.014, 1.15, 10), M.ebony, 0, 0.67, -0.13);   // (hidden behind the back plate)
  const y0 = 0.1;
  for (const sx of [-1, 1]) {
    const x = sx * 0.1;
    // sabaton: overlapping lames over the foot, a rounded toe
    for (let i = 0; i < 5; i++) at(new THREE.CylinderGeometry(0.048 - i * 0.002, 0.05 - i * 0.002, 0.03, 20, 1, false, 0, Math.PI), steel, x, y0 + 0.035, 0.03 + i * 0.03, Math.PI / 2 - 0.25, 0, Math.PI / 2, [1, 1, 0.7]);
    at(new THREE.SphereGeometry(0.048, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), steel, x, y0 + 0.012, 0.17, 0, 0, 0, [1, 0.6, 1.25]);
    // greave: a tapered shell round the calf with a ridge down the shin
    at(L([[0.034, 0], [0.044, 0.05], [0.055, 0.2], [0.05, 0.36], [0.046, 0.4]]), steel, x, y0 + 0.06, 0, 0, 0, 0, [1, 1, 1.12]);
    at(new THREE.CylinderGeometry(0.004, 0.004, 0.34, 6), trim, x, y0 + 0.25, 0.058, 0.05);
    // poleyn: a knee cop with a fan on the outside
    const ky = y0 + 0.5;
    at(new THREE.SphereGeometry(0.058, 24, 16), steel, x, ky, 0.01, 0, 0, 0, [1, 1.15, 0.95]);
    at(new THREE.CylinderGeometry(0.06, 0.06, 0.006, 24, 1, false, 0, Math.PI), steel, x + sx * 0.05, ky, 0.0, 0, 0, Math.PI / 2, [1, 1, 0.9]);
    for (const dy of [-0.07, 0.07]) at(new THREE.TorusGeometry(0.052, 0.012, 8, 24), steel, x, ky + dy, 0, Math.PI / 2, 0, 0, [1, 1.1, 1]);
    // cuisse: the thigh plate
    at(L([[0.052, 0], [0.062, 0.12], [0.072, 0.3], [0.07, 0.34]]), steel, x, ky + 0.08, -0.005, 0, 0, 0, [1, 1, 1.05]);
  }
  // the waist: a laminated fauld (overlapping hoops), tassets hanging over the thighs
  const wy = y0 + 0.93;
  for (let i = 0; i < 4; i++) at(L([[0.17 + i * 0.006, 0], [0.165 + i * 0.006, 0.045]], 48), i % 2 ? dark : steel, 0, wy - i * 0.035, 0, 0, 0, 0, [1, 1, 0.72]);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    at(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 24, 1, true, -0.7, 1.4), tasset, sx * 0.1, wy - 0.12 - i * 0.05, 0.035, -0.12, 0, 0, [0.95, 1, 0.8]);
  }
  // breastplate: a rounded shell with a medial ridge and a brass-edged lower lame
  const cy = wy + 0.06;
  at(L([[0.165, 0], [0.19, 0.08], [0.205, 0.2], [0.19, 0.32], [0.13, 0.38], [0.07, 0.4]], 56), steel, 0, cy, 0, 0, 0, 0, [1, 1, 0.62]);
  at(new THREE.CylinderGeometry(0.004, 0.004, 0.36, 6), steel, 0, cy + 0.2, 0.128, -0.12);
  at(new THREE.TorusGeometry(0.17, 0.006, 6, 64), trim, 0, cy + 0.01, 0, Math.PI / 2, 0, 0, [1, 0.62, 1]);
  at(new THREE.TorusGeometry(0.196, 0.005, 6, 64, Math.PI), trim, 0, cy + 0.25, 0.0, Math.PI / 2 + 0.2, 0, Math.PI, [1, 0.64, 1]);
  // gorget: stacked collars at the neck
  const ny = cy + 0.4;
  for (let i = 0; i < 3; i++) at(L([[0.085 - i * 0.012, 0], [0.075 - i * 0.012, 0.03]], 40), i % 2 ? dark : steel, 0, ny + i * 0.025, 0, 0, 0, 0, [1.1, 1, 1]);
  // arms: pauldrons (layered caps), upper arm, a couter at the elbow, forearm angled in, gauntlets
  for (const sx of [-1, 1]) {
    const shx = sx * 0.235, shy = cy + 0.33;
    for (let i = 0; i < 4; i++) at(new THREE.SphereGeometry(0.1 - i * 0.008, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), i % 2 ? dark : steel, shx + sx * i * 0.012, shy - i * 0.045, 0, 0, 0, -sx * (0.35 + i * 0.1), [1, 0.7, 1.05]);
    at(new THREE.TorusGeometry(0.09, 0.005, 6, 40), trim, shx, shy + 0.005, 0, Math.PI / 2, 0, -sx * 0.35, [1, 1.05, 1]);
    const el = new THREE.Vector3(sx * 0.26, cy + 0.03, 0.02);
    at(L([[0.042, 0], [0.046, 0.12], [0.05, 0.22]]), steel, el.x, el.y, el.z, 0, 0, sx * 0.08);
    at(new THREE.SphereGeometry(0.05, 20, 14), steel, el.x, el.y, el.z, 0, 0, 0, [1, 1, 1.1]);
    at(new THREE.CylinderGeometry(0.055, 0.055, 0.005, 24, 1, false, 0, Math.PI), steel, el.x + sx * 0.035, el.y, el.z - 0.01, 0, 0, Math.PI / 2);
    // forearm: from the elbow down and in toward the sword hilt in front of the waist
    const hand = new THREE.Vector3(sx * 0.05, cy - 0.12, 0.2);
    const dir = hand.clone().sub(el), len = dir.length(); dir.normalize();
    const fa = add(g, L([[0.05, 0], [0.045, len * 0.5], [0.04, len * 0.85], [0.046, len]]), steel, el.x, el.y, el.z);
    fa.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    // gauntlet: a flared cuff and a mitten of lames closed over the guard
    const cuff = add(g, L([[0.04, 0], [0.06, 0.06]]), steel, hand.x - dir.x * 0.06, hand.y - dir.y * 0.06, hand.z - dir.z * 0.06); cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    for (let i = 0; i < 4; i++) at(new THREE.SphereGeometry(0.038 - i * 0.003, 16, 10), i % 2 ? dark : steel, hand.x + sx * 0.012, hand.y - 0.01 - i * 0.012, hand.z + 0.012 + i * 0.006, 0, 0, 0, [1.05, 0.6, 1.1]);
  }
  // the sword, point down in front between the feet, the hands on the cross-guard
  const sy = cy - 0.14, sz = 0.22;
  at(new THREE.SphereGeometry(0.022, 16, 12), trim, 0, sy + 0.2, sz);
  at(new THREE.CylinderGeometry(0.014, 0.016, 0.17, 12), leather, 0, sy + 0.1, sz);
  at(new THREE.BoxGeometry(0.3, 0.022, 0.026), trim, 0, sy, sz);
  for (const sx of [-1, 1]) at(new THREE.SphereGeometry(0.016, 12, 8), trim, sx * 0.15, sy, sz);
  const blade = new THREE.Shape(); blade.moveTo(-0.026, 0); blade.lineTo(0.026, 0); blade.lineTo(0.02, -0.72); blade.lineTo(0, -0.8); blade.lineTo(-0.02, -0.72); blade.lineTo(-0.026, 0);
  const bl = at(new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 1 }), phys({ color: '#d7dade', metalness: 1, roughness: 0.15 }), 0, sy - 0.012, sz - 0.003);
  bl.scale.y = (sy - 0.012 - (y0 + 0.02)) / 0.8;
  at(new THREE.BoxGeometry(0.004, (sy - y0) * 0.6, 0.012), dark, 0, sy - (sy - y0) * 0.33, sz + 0.004);
  // the close helm: a skull with a comb, a pointed visor with sights and breaths, a bevor, a plume
  const hy = ny + 0.155, helm = new THREE.Group(); helm.position.set(0, hy, 0); g.add(helm);
  const h = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, s = null) => { const m = add(helm, geo, mat, x, y, z); m.rotation.set(rx, ry, rz); if (s) m.scale.set(...s); return m; };
  h(new THREE.SphereGeometry(0.115, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.62), steel, 0, 0.01, -0.005, 0, 0, 0, [0.92, 1.12, 1.05]);
  const comb = new THREE.Shape(); comb.absarc(0, 0, 0.12, 0.25, Math.PI - 0.25, false); comb.absarc(0, 0, 0.105, Math.PI - 0.25, 0.25, true);
  h(new THREE.ExtrudeGeometry(comb, { depth: 0.008, bevelEnabled: false, curveSegments: 32 }), steel, -0.004, 0.025, 0, 0, Math.PI / 2, 0, [1, 1.05, 1]);
  // bevor (chin and jaw) and the visor over it, with eye slits and breathing holes
  h(new THREE.SphereGeometry(0.11, 32, 20, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.4), steel, 0, 0.015, 0.0, 0, 0, 0, [0.9, 1.05, 1.08]);
  h(new THREE.SphereGeometry(0.118, 40, 20, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.28, Math.PI * 0.3), steel, 0, 0.012, 0.004, 0, 0, 0, [0.95, 1, 1.12]);
  // the sights and breaths are cut into the visor's own curve (arcs and holes on its surface), not stuck on
  const slitM = std({ color: '#060606', roughness: 1 }), VR = 0.1195, VS = [0.95, 1, 1.12];
  const onVisor = (th, ph, out = 1) => new THREE.Vector3(Math.sin(th) * Math.cos(ph) * VR * VS[0] * out, Math.sin(ph) * VR * out + 0.012, Math.cos(th) * Math.cos(ph) * VR * VS[2] * out + 0.004);
  for (const [ph, A] of [[0.2, 1.15], [0.1, 1.0]]) {
    const geo = new THREE.TorusGeometry(VR * Math.cos(ph), 0.0042, 6, 40, A).rotateX(Math.PI / 2).rotateY(A / 2 - Math.PI / 2).scale(VS[0], 1, VS[2]).translate(0, Math.sin(ph) * VR + 0.012, 0.004);
    add(helm, geo, slitM);
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const p = onVisor(sx * (0.28 + (i % 3) * 0.13), -0.12 - Math.floor(i / 3) * 0.09, 1.0); h(new THREE.SphereGeometry(0.0042, 8, 6), slitM, p.x, p.y, p.z); }
  // a medial ridge down the visor
  const rg = []; for (let i = 0; i <= 12; i++) rg.push(onVisor(0, 0.5 - i * 0.075, 1.02));
  add(helm, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rg), 24, 0.004, 6, false), steel);
  for (const sx of [-1, 1]) h(new THREE.SphereGeometry(0.011, 12, 8), trim, sx * 0.1, 0.012, 0.0);
  // the plume: a sweep of soft feathers from a brass holder at the back
  h(new THREE.CylinderGeometry(0.009, 0.012, 0.05, 10), trim, 0, 0.1, -0.08, -0.5);
  const fr = rng(8);
  for (let i = 0; i < 14; i++) {
    const a = -0.4 + fr() * 0.8, len = 0.16 + fr() * 0.08;
    const pts = [[0, 0.12, -0.09], [Math.sin(a) * 0.04, 0.2, -0.14], [Math.sin(a) * 0.08, 0.2 - len * 0.2, -0.2 - len * 0.4], [Math.sin(a) * 0.1, 0.12 - len * 0.6, -0.24 - len * 0.5]].map((p) => new THREE.Vector3(...p));
    const f = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.014 - i * 0.0004, 6, false), plume); f.castShadow = true; helm.add(f);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
