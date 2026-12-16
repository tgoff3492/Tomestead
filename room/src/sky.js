/* The reader's sky: the star chart over the tome, made a planisphere of your reading (TJ, Dec 16: "let's
   make the star chart do something. Can it be subtly animated?").
   - Every finished book is a star. Five-star reads burn gold and a little bigger; four-star ones are a
     touch bigger than the rest. Books by the same author sit together and are joined into a
     constellation, in the order you finished them.
   - The disk of stars turns inside a fixed ring of months (once every five minutes) with a faint milky
     band on it, the stars twinkle, the constellation lines shimmer, the newest star breathes, and a
     shooting star crosses the chart every 12–28 s (TJ: "a bit more movement").
     Less motion (the phone's setting): no turning and no shooting stars, only a gentle twinkle.
   Then (TJ: "a bit more animation and some more color, as it makes sense"):
   - Stars take the colour of their genre (fantasy lilac, science fiction ice blue, mystery mint,
     romance rose, horror ember, history amber, science teal, classics and the rest cream); five-star
     reads keep a gold halo and burn bigger.
   - Coloured nebulae drift on the disk, turning a little slower than the stars, and breathe.
   - Every few seconds one star glints, a brief flare with long spikes.
   - This month's stretch of the month ring glows softly.
   It costs nothing extra to draw: the room's frame loop already runs (slowly, at rest); this only sets
   a time uniform and turns a group.
   buildSky(K, { w, h }) → { group, hits, setBooks(books), tick(t, camera, renderer, calm), info() } */
import * as THREE from 'three';

const R_RING = 0.47, R_DISK = 0.425, R_STARS = 0.385;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function hash01(s, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const GENRE_HUES = [
  [/fantas|myth|fairy|dragon/, '#c7a8ff'], [/sci|space|dystop|cyber/, '#9fd2ff'], [/myster|thrill|crime|detect|suspense/, '#a4f0cc'],
  [/roman|love/, '#ffb3cb'], [/horror|gothic|ghost|dark/, '#ff9a80'], [/histor|biog|memoir|war/, '#ffcf8f'],
  [/science|nature|math|tech|nonfic|business|self|philos|relig|psych/, '#8eeee4'], [/poet|drama|play/, '#f6b0ff'],
];
function genreHue(g) { const k = String(g || '').toLowerCase(); for (const [re, c] of GENRE_HUES) if (re.test(k)) return c; return '#f1e6cc'; }
const finished = (b) => b.status === 'read' || (!b.status && b.finished);

export function buildSky(K, { w = 1.0, h = 1.25 } = {}) {
  const group = new THREE.Group();
  const PX = 512 / w;                        // canvas pixels per metre (base canvas is 512 × 640)
  const cw = 512, ch = Math.round(h * PX);

  // ---- the fixed chart: night-blue paper, faint far stars, the month ring, a title and the count
  const [bc, bx] = K.mkCanvas(cw, ch);
  const baseTex = new THREE.CanvasTexture(bc); baseTex.colorSpace = THREE.SRGBColorSpace; baseTex.anisotropy = 4;
  const r0 = K.rng(9);
  const dust = Array.from({ length: 300 }, () => [r0() * cw, r0() * ch, r0() < 0.06 ? 1.5 : 0.4 + r0() * 0.8, 0.18 + r0() * 0.35]);
  function drawBase(count, consts) {
    const x = bx, cx = cw / 2, cy = ch / 2, rr = R_RING * PX, rd = R_DISK * PX;
    x.fillStyle = '#0e1828'; x.fillRect(0, 0, cw, ch);
    const g = x.createRadialGradient(cx, cy, 10, cx, cy, cw * 0.85);
    g.addColorStop(0, 'rgba(58,78,124,.42)'); g.addColorStop(1, 'rgba(0,0,0,.32)');
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    for (const [px, py, s, a] of dust) { x.fillStyle = `rgba(232,222,198,${a})`; x.beginPath(); x.arc(px, py, s, 0, Math.PI * 2); x.fill(); }
    // a double gold rule just inside the frame
    x.strokeStyle = 'rgba(201,161,91,.55)'; x.lineWidth = 2; x.strokeRect(14, 14, cw - 28, ch - 28);
    x.strokeStyle = 'rgba(201,161,91,.25)'; x.lineWidth = 1; x.strokeRect(21, 21, cw - 42, ch - 42);
    // the month ring: two circles, a tick for every few days, the months lettered round it
    x.strokeStyle = 'rgba(214,176,104,.7)'; x.lineWidth = 1.6;
    x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(cx, cy, rd, 0, Math.PI * 2); x.stroke();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2 - Math.PI / 2, long = i % 6 === 0;
      x.lineWidth = long ? 1.5 : 0.8;
      x.beginPath(); x.moveTo(cx + Math.cos(a) * rd, cy + Math.sin(a) * rd);
      x.lineTo(cx + Math.cos(a) * (rd + (long ? 9 : 5)), cy + Math.sin(a) * (rd + (long ? 9 : 5))); x.stroke();
    }
    x.fillStyle = 'rgba(226,192,124,.85)'; x.font = '600 11px "IM Fell English", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const now = new Date().getMonth();
    MONTHS.forEach((m, i) => {
      const a = ((i + 0.5) / 12) * Math.PI * 2 - Math.PI / 2, rm = (rr + rd) / 2 + 3;
      x.save(); x.translate(cx + Math.cos(a) * rm, cy + Math.sin(a) * rm); x.rotate(a + Math.PI / 2);
      if (i === now) { x.fillStyle = '#ffe2a0'; x.shadowColor = 'rgba(255,210,120,.9)'; x.shadowBlur = 8; }
      x.fillText(m, 0, 0); x.restore();
    });
    // title and count in the margins above and below the ring
    x.fillStyle = 'rgba(230,200,134,.92)';
    x.font = 'italic 30px "IM Fell English", Georgia, serif'; x.fillText('The Reader’s Sky', cx, (cy - rr) / 2 + 12);
    // a small compass rose of four points at each corner of the ring
    for (const [px, py] of [[44, 44], [cw - 44, 44], [44, ch - 44], [cw - 44, ch - 44]]) {
      x.save(); x.translate(px, py); x.fillStyle = 'rgba(214,176,104,.5)';
      for (let k = 0; k < 4; k++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(0, -11); x.lineTo(3, 0); x.lineTo(-3, 0); x.fill(); }
      x.restore();
    }
    baseTex.needsUpdate = true;
  }
  drawBase(0, 0);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: baseTex, roughness: 0.85, metalness: 0 }));
  base.receiveShadow = true;
  group.add(base);

  // ---- coloured nebulae, drifting a little slower than the stars (so the two layers slide past each other)
  const [nc, nx] = K.mkCanvas(512, 512);
  {
    const rn = K.rng(33);
    nx.globalCompositeOperation = 'lighter';
    for (const [col, n] of [['rgba(124,84,190,', 3], ['rgba(52,140,160,', 3], ['rgba(186,84,128,', 2], ['rgba(70,96,190,', 2]]) {
      for (let i = 0; i < n; i++) {
        const a = rn() * Math.PI * 2, rr = 40 + rn() * 150, cx = 256 + Math.cos(a) * rr, cy = 256 + Math.sin(a) * rr, rad = 50 + rn() * 70;
        const g = nx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, col + '.30)'); g.addColorStop(0.5, col + '.12)'); g.addColorStop(1, col + '0)');
        nx.fillStyle = g; nx.beginPath(); nx.ellipse(cx, cy, rad * (1.2 + rn() * 0.6), rad, rn() * Math.PI, 0, Math.PI * 2); nx.fill();
      }
    }
    // (kept inside the disk)
    nx.globalCompositeOperation = 'destination-in';
    const m = nx.createRadialGradient(256, 256, 180, 256, 256, 256); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
    nx.fillStyle = m; nx.fillRect(0, 0, 512, 512);
  }
  const nebTex = new THREE.CanvasTexture(nc); nebTex.colorSpace = THREE.SRGBColorSpace;
  const nebMat = new THREE.MeshBasicMaterial({ map: nebTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.9 });
  const neb = new THREE.Mesh(new THREE.CircleGeometry(R_DISK, 64), nebMat); neb.position.z = 0.0012; group.add(neb);
  // ---- this month's stretch of the month ring, glowing softly
  const monthMat = new THREE.MeshBasicMaterial({ color: '#f0c46e', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.16 });
  const span = Math.PI * 2 / 12, mi = new Date().getMonth();
  const monthGlow = new THREE.Mesh(new THREE.RingGeometry(R_DISK + 0.002, R_RING - 0.002, 24, 1, Math.PI / 2 - (mi + 1) * span, span), monthMat);
  monthGlow.position.z = 0.001; group.add(monthGlow);

  // ---- the turning disk: faint rings, spokes and the ecliptic, then the stars and their lines
  const disk = new THREE.Group(); disk.position.z = 0.002; group.add(disk);
  const [dc, dx] = K.mkCanvas(512, 512);
  {
    const c = 256, s = 512 / (R_DISK * 2);
    dx.strokeStyle = 'rgba(201,161,91,.22)'; dx.lineWidth = 1.2;
    for (const f of [0.33, 0.66]) { dx.beginPath(); dx.arc(c, c, R_DISK * s * f, 0, Math.PI * 2); dx.stroke(); }
    for (let a = 0; a < 12; a++) { dx.beginPath(); dx.moveTo(c, c); dx.lineTo(c + Math.cos(a * Math.PI / 6) * R_DISK * s * 0.98, c + Math.sin(a * Math.PI / 6) * R_DISK * s * 0.98); dx.stroke(); }
    dx.setLineDash([5, 6]); dx.strokeStyle = 'rgba(214,176,104,.32)';
    dx.beginPath(); dx.ellipse(c + 22, c - 10, R_DISK * s * 0.78, R_DISK * s * 0.52, 0.35, 0, Math.PI * 2); dx.stroke();
    dx.setLineDash([]);
    // a faint milky band across the disk, so its turning reads
    dx.save(); dx.translate(c, c); dx.rotate(-0.6); dx.filter = 'blur(14px)';
    const mb = dx.createLinearGradient(0, -60, 0, 60);
    mb.addColorStop(0, 'rgba(150,170,220,0)'); mb.addColorStop(0.5, 'rgba(170,185,230,.16)'); mb.addColorStop(1, 'rgba(150,170,220,0)');
    dx.fillStyle = mb; dx.beginPath(); dx.ellipse(0, 0, R_DISK * s * 0.95, 46, 0, 0, Math.PI * 2); dx.fill();
    dx.filter = 'none';
    const rb = K.rng(21);
    for (let i = 0; i < 160; i++) { const u = (rb() - 0.5) * 2 * R_DISK * s * 0.9, v = (rb() + rb() + rb() - 1.5) * 26; dx.fillStyle = `rgba(225,230,250,${0.12 + rb() * 0.3})`; dx.fillRect(u, v, 1.4, 1.4); }
    dx.restore();
  }
  const diskTex = new THREE.CanvasTexture(dc); diskTex.colorSpace = THREE.SRGBColorSpace;
  disk.add(new THREE.Mesh(new THREE.CircleGeometry(R_DISK, 64), new THREE.MeshBasicMaterial({ map: diskTex, transparent: true, depthWrite: false, toneMapped: false })));

  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uGlint: { value: -1 }, uGlintK: { value: 0 } },
    vertexShader: `
      attribute float aSize; attribute float aPhase; attribute float aNew; attribute float aGold; attribute float aIdx; attribute vec3 aColor;
      uniform float uTime, uScale, uGlint, uGlintK; varying vec3 vC; varying float vA; varying float vG; varying float vF;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float tw = 0.62 + 0.25 * sin(uTime * (1.4 + aPhase * 1.8) + aPhase * 6.2831) + 0.13 * sin(uTime * (3.1 + aPhase * 2.3) + aPhase * 17.0);
        float breathe = aNew * (0.5 + 0.5 * sin(uTime * 1.6));
        float flare = abs(aIdx - uGlint) < 0.5 ? sin(3.14159 * uGlintK) : 0.0;
        gl_PointSize = aSize * (1.0 + 0.8 * breathe + 1.6 * flare) * uScale / -mv.z;
        vC = aColor; vA = tw * (1.0 + 0.4 * breathe) + flare * 0.8; vG = aGold; vF = flare;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA; varying float vG; varying float vF;
      void main() {
        vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0;
        float core = smoothstep(0.3 - 0.12 * vF, 0.0, r);
        float halo = smoothstep(1.0, 0.0, r) * (0.3 + 0.25 * vG);
        float sw = 16.0 - 8.0 * vF;
        float spikes = (max(0.0, 1.0 - abs(d.x) * sw) * smoothstep(0.5, 0.0, abs(d.y)) + max(0.0, 1.0 - abs(d.y) * sw) * smoothstep(0.5, 0.0, abs(d.x))) * (0.32 + 0.5 * vF);
        float a = (core + halo + spikes) * vA;
        if (a < 0.01) discard;
        vec3 gold = vec3(1.0, 0.8, 0.42);
        vec3 haloC = mix(vC, gold, vG * 0.85);
        gl_FragColor = vec4((vC * core * 1.25 + haloC * (halo + spikes)) * vA, 1.0);
      }`,
  });
  let stars = null, lines = null;
  const lineMat = new THREE.LineBasicMaterial({ color: '#d9b46c', transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false });
  let summary = { count: 0, consts: 0, newest: null, biggest: null }, nStars = 0;

  function setBooks(books) {
    const done = books.filter(finished);
    const byAuthor = new Map();
    for (const b of done) { const a = String(b.author || '').trim().toLowerCase() || '—'; if (!byAuthor.has(a)) byAuthor.set(a, []); byAuthor.get(a).push(b); }
    const pos = [], size = [], phase = [], col = [], fresh = [], seg = [], goldA = [], idx = [];
    const when = (b) => String(b.finished || b.added || '');
    const newest = done.slice().sort((p, q) => when(q).localeCompare(when(p)))[0] || null;
    let consts = 0, biggest = null;
    for (const [a, list] of byAuthor) {
      list.sort((p, q) => when(p).localeCompare(when(q)));
      // the author's patch of sky, and each of their books a short hop from the last
      const ang = hash01(a, 1) * Math.PI * 2, rad = Math.sqrt(hash01(a, 2)) * (R_STARS - (list.length > 1 ? 0.08 : 0.0));
      let px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      const first = pos.length / 3;
      list.forEach((b, i) => {
        if (i > 0) {
          const id = String(b.id || b.title), da = hash01(id, 3) * Math.PI * 2, step = 0.035 + hash01(id, 4) * 0.035;
          px += Math.cos(da) * step; py += Math.sin(da) * step;
          const r = Math.hypot(px, py); if (r > R_STARS) { px *= R_STARS / r; py *= R_STARS / r; }
        }
        const rating = Number(b.rating) || 0, id = String(b.id || b.title);
        pos.push(px, py, 0.003);
        size.push(rating >= 5 ? 0.032 : rating >= 4 ? 0.026 : 0.021);
        phase.push(hash01(id, 5));
        const c = new THREE.Color(genreHue(b.genre));
        col.push(c.r, c.g, c.b);
        goldA.push(rating >= 5 ? 1 : 0); idx.push(idx.length);
        fresh.push(b === newest ? 1 : 0);
        if (i > 0) seg.push(first + i - 1, first + i);
      });
      if (list.length > 1) { consts++; if (!biggest || list.length > biggest.n) biggest = { name: list[0].author, n: list.length }; }
    }
    if (stars) { disk.remove(stars); stars.geometry.dispose(); stars = null; }
    if (lines) { disk.remove(lines); lines.geometry.dispose(); lines = null; }
    if (pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
      g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
      g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aNew', new THREE.Float32BufferAttribute(fresh, 1));
      g.setAttribute('aGold', new THREE.Float32BufferAttribute(goldA, 1));
      g.setAttribute('aIdx', new THREE.Float32BufferAttribute(idx, 1));
      stars = new THREE.Points(g, starMat); stars.frustumCulled = false; disk.add(stars);
      if (seg.length) {
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 2 ? 0.0025 : v)), 3));
        lg.setIndex(seg);
        lines = new THREE.LineSegments(lg, lineMat); disk.add(lines);
      }
    }
    summary = { count: done.length, consts, newest, biggest }; nStars = done.length;
    drawBase(done.length, consts);
  }

  // ---- a shooting star now and then: a short gold streak that fades as it crosses
  const [sc, sx] = K.mkCanvas(256, 8);
  { const g = sx.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(0.85, 'rgba(255,236,190,.85)'); g.addColorStop(1, 'rgba(255,255,240,1)'); sx.fillStyle = g; sx.fillRect(0, 2, 256, 4); }
  const shoot = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.008), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
  shoot.position.z = 0.005; shoot.visible = false; group.add(shoot);
  let nextShoot = 6 + Math.random() * 8, shooting = null;

  let lastT = 0, nextGlint = 2, glint = null;
  function tick(t, camera, renderer, calm) {
    const dt = Math.min(0.5, Math.max(0, t - lastT)); lastT = t;
    starMat.uniforms.uTime.value = t;
    if (camera && renderer) {
      const hgt = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
      starMat.uniforms.uScale.value = hgt / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    }
    if (!calm) {
      disk.rotation.z = (t / 300) * Math.PI * 2;                     // once round every five minutes
      neb.rotation.z = (t / 520) * Math.PI * 2;                      // the nebulae a little slower
      nebMat.opacity = 0.75 + 0.25 * Math.sin(t * 0.35);
      lineMat.opacity = 0.32 + 0.14 * Math.sin(t * 0.9);
      monthMat.opacity = 0.13 + 0.09 * Math.sin(t * 1.1);
      // a glint: one star at a time flares for 0.9 s, every 3–6 s
      if (nStars && t > nextGlint) { glint = { i: Math.floor(Math.random() * nStars), t0: t }; nextGlint = t + 3 + Math.random() * 3; }
      if (glint) { const k = (t - glint.t0) / 0.9; starMat.uniforms.uGlint.value = k < 1 ? glint.i : -1; starMat.uniforms.uGlintK.value = Math.min(1, k); if (k >= 1) glint = null; }
    } else starMat.uniforms.uGlint.value = -1;
    if (calm) { shoot.visible = false; shooting = null; return; }
    if (!shooting && t > nextShoot) {
      // (it starts and ends well inside the chart: up and left, falling down and to the right)
      const a = -0.35 - Math.random() * 0.45, r = 0.26;
      const sx0 = -0.36 + Math.random() * 0.3, sy0 = 0.08 + Math.random() * 0.3;
      shooting = { t: 0, from: new THREE.Vector2(sx0, sy0), dir: new THREE.Vector2(Math.cos(a), Math.sin(a)), len: r };
      shoot.rotation.z = a; shoot.visible = true;
    }
    if (shooting) {
      shooting.t += dt / 1.1;
      const k = shooting.t, p = shooting.from.clone().addScaledVector(shooting.dir, shooting.len * k);
      shoot.position.set(p.x, p.y, 0.005);
      shoot.material.opacity = Math.sin(Math.PI * Math.min(1, k)) * 0.9;
      if (k >= 1) { shooting = null; shoot.visible = false; nextShoot = t + 12 + Math.random() * 16; }
    }
  }
  return { group, hits: [base], setBooks, tick, info: () => summary, shooting: () => !!shooting };
}
