import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
/* Tomestead · the dollhouse in the pine forest: what the room stands on when you see it from outside.
   A stone foundation, a plain wooden porch deck across the open front with three steps down, and a
   gravel path with stone edging that leaves the steps head-on and bends away through the ferns. It's
   sized from the shell, so it fits the study, the Library and the Great Hall. Around it, a pine wood
   built in 3D (trunks, forest floor, ferns) so it's all seen from the same angle as the house; the
   distance fades into haze (scene fog, set in main.js). */
export function buildForestYard(K, dims, tier, ground) {
  const { THREE, std, mkCanvas, canvasTex, rng, mergeGeometries } = K;
  const G = new THREE.Group(); G.userData.dyn = true; K.scene.add(G);
  const r = rng(7);
  const Y0 = -0.42;
  const zB = dims.zB, zF = dims.zF, len = zF - zB, midZ = (zB + zF) / 2;
  const geos = [], mats = [], texs = [];
  const own = (o) => { if (o.isTexture) texs.push(o); else if (o.isMaterial) mats.push(o); else geos.push(o); return o; };
  const m = (geo, mat, x, y, z, ry = 0) => { const o = new THREE.Mesh(own(geo), mat); o.position.set(x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const tex = (w, h, draw, rep) => { const [c, x] = mkCanvas(w, h); draw(x, w, h); const t = own(canvasTex(c, { repeat: !!rep })); if (rep) t.repeat.set(rep[0], rep[1]); return t; };

  // the foundation: rounded field stones in warm grays, set in mortar
  const stoneT = tex(512, 256, (x, w, h) => {
    x.fillStyle = '#6f675c'; x.fillRect(0, 0, w, h);
    for (let row = 0, y = 0; y < h; row++) {
      const sh = 34 + r() * 18;
      for (let px = (row % 2) * -30; px < w;) { const sw = 50 + r() * 60; x.fillStyle = `hsl(${28 + r() * 16},${8 + r() * 10}%,${52 + r() * 16}%)`; x.beginPath(); x.roundRect(px + 3, y + 3, sw - 6, sh - 6, 10); x.fill(); px += sw; }
      y += sh;
    }
  }, [3 * (len + 0.55) / 5.95, 1]);
  const stone = own(std({ map: stoneT, roughness: 0.95 }));
  m(new THREE.BoxGeometry(6.55, 0.4, len + 0.55), stone, -0.05, Y0 + 0.2, midZ).castShadow = true;

  // the porch: weathered boards across the open front, a timber skirt under it, three steps down
  const plankT = tex(512, 256, (x, w) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = `hsl(30,${26 + r() * 10}%,${38 + r() * 9}%)`; x.fillRect(0, i * 32, w, 31); x.fillStyle = 'rgba(30,15,5,.5)'; x.fillRect(0, i * 32 + 30, w, 2); for (let k = 0; k < 6; k++) { x.fillStyle = 'rgba(40,20,8,.12)'; x.fillRect(r() * w, i * 32 + 6 + r() * 18, 40 + r() * 80, 2); } }
  }, [2, 1]);
  const boards = own(std({ map: plankT, roughness: 0.85 }));
  const timber = own(std({ color: '#4e3424', roughness: 0.8 }));
  const PZ0 = zF + 0.28, PZ1 = zF + 1.35, PX0 = -3.12, PX1 = 3.02, stepX = tier === 'study' ? 0.4 : 1.7;
  m(new THREE.BoxGeometry(PX1 - PX0, 0.1, PZ1 - PZ0), boards, (PX0 + PX1) / 2, -0.05, (PZ0 + PZ1) / 2).castShadow = true;
  m(new THREE.BoxGeometry(PX1 - PX0 - 0.16, 0.34, PZ1 - PZ0 - 0.12), timber, (PX0 + PX1) / 2, Y0 + 0.17, (PZ0 + PZ1) / 2);
  for (let i = 0; i < 3; i++) m(new THREE.BoxGeometry(1.4, 0.12, 0.34), boards, stepX, -0.16 - i * 0.12, PZ1 + 0.17 + i * 0.32);

  // the path: straight off the bottom step, then a gentle bend away toward the viewer. The bigger rooms
  // sit lower in their view with the porch near the corner of the screen, so there the path turns sooner
  // and walks off across the ferns toward the bottom of the screen
  const s = tier === 'study' ? 1 : 1.25;
  const z0 = PZ1 + 0.95;
  const bend = tier === 'study'
    ? [[0, 0], [0.04, 0.7], [0.5, 1.5], [1.6, 2.2], [3.2, 2.9], [5.0, 3.8], [6.5, 5.0], [7.8, 6.6]]
    : [[0, 0], [0.04, 0.5], [0.6, 1.1], [1.8, 1.6], [3.6, 2.1], [5.6, 2.8], [7.6, 3.8], [9.4, 5.2]];
  const pts = bend.map(([dx, dz]) => new THREE.Vector3(stepX + dx, Y0 + 0.012, z0 + dz));
  const curve = new THREE.CatmullRomCurve3(pts);
  const half = 0.6;
  // flagstones: flat, irregular slabs of grey slate set into the ground, one or two abreast, with a few
  // small stones along the edges
  const flagT = tex(256, 256, (x, w, h) => {
    x.fillStyle = '#6a6761'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) { x.fillStyle = `hsl(${200 + r() * 40},${3 + r() * 6}%,${30 + r() * 24}%)`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 7; i++) { x.strokeStyle = 'rgba(40,36,32,.35)'; x.lineWidth = 1; x.beginPath(); let px = r() * w, py = r() * h; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 50; py += (r() - 0.5) * 50; x.lineTo(px, py); } x.stroke(); }
  }, [1, 1]);
  const slab = () => {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 9, 1), P = geo.attributes.position, f = Array.from({ length: 9 }, () => 0.78 + r() * 0.3);
    for (let k = 0; k < P.count; k++) { const x = P.getX(k), z = P.getZ(k); if (Math.hypot(x, z) < 0.01) continue; const a = Math.round(((Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / 9)) % 9; P.setX(k, x * f[a]); P.setZ(k, z * f[a]); }
    return geo;
  };
  const L = curve.getLength(), slabs = [], pebbles = [], o3 = new THREE.Object3D();
  for (let d = 0.32; d < L; d += 0.56 + r() * 0.12) {
    const t = d / L, p = curve.getPointAt(t), tg = curve.getTangentAt(t), side = new THREE.Vector3(-tg.z, 0, tg.x).normalize(), ry = Math.atan2(tg.x, tg.z);
    const two = r() < 0.55, row = two ? [[-0.24 + (r() - 0.5) * 0.06, 0.26], [0.25 + (r() - 0.5) * 0.06, 0.25]] : [[(r() - 0.5) * 0.14, 0.36]];
    for (const [off, rad] of row) {
      const q = p.clone().addScaledVector(side, off);
      o3.position.set(q.x, Y0 + 0.012, q.z); o3.rotation.set((r() - 0.5) * 0.04, ry + r() * 1.2, (r() - 0.5) * 0.04); o3.scale.set(rad * (0.92 + r() * 0.2), 0.05, rad * (0.8 + r() * 0.18)); o3.updateMatrix();
      slabs.push(slab().applyMatrix4(o3.matrix));
    }
  }
  for (let d = 0.2; d < L; d += 0.22) {
    const t = d / L, p = curve.getPointAt(t), tg = curve.getTangentAt(t), side = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
    for (const k of [-1, 1]) {
      if (r() < 0.45) continue;
      const q = p.clone().addScaledVector(side, k * (half + 0.02 + r() * 0.22));
      o3.position.set(q.x, Y0 + 0.005, q.z); o3.rotation.set(0, r() * 3, 0); const sc = 0.04 + r() * 0.05; o3.scale.set(sc * 1.3, sc * 0.6, sc); o3.updateMatrix();
      pebbles.push(new THREE.DodecahedronGeometry(1, 0).applyMatrix4(o3.matrix));
    }
  }
  const slabG = mergeGeometries(slabs); slabs.forEach((x) => x.dispose());
  m(slabG, own(std({ map: flagT, roughness: 0.9 })), 0, 0, 0).receiveShadow = true;
  const pebG = mergeGeometries(pebbles); pebbles.forEach((x) => x.dispose());
  m(pebG, own(std({ map: stoneT, roughness: 0.95 })), 0, 0, 0);

  const lambert = (o) => own(new THREE.MeshLambertMaterial(o));   // (matte, and far cheaper to draw than the room's materials)
  // ---- the porch and the walk up to it ----
  // iron lanterns on short posts along the walk, and a taller pair at the top of the steps; after dark
  // their glass glows and each throws a little warm pool on the ground (one real light for the porch)
  const iron = own(std({ color: '#2b2724', roughness: 0.55, metalness: 0.5 }));
  const glassM = own(new THREE.MeshStandardMaterial({ color: '#4a3a28', emissive: '#ffb45e', emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.85 }));
  const glowM = own(new THREE.SpriteMaterial({ map: K.glowTex, color: '#ffb060', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  const poolM = own(new THREE.MeshBasicMaterial({ map: K.glowTex, color: '#ff9e50', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const ironParts = [], glassParts = [], glows = [], caps = [];
  const put = (arr, geo, x, y, z, ry = 0) => { o3.position.set(x, y, z); o3.rotation.set(0, ry, 0); o3.scale.set(1, 1, 1); o3.updateMatrix(); arr.push(geo.applyMatrix4(o3.matrix)); };
  const lantern = (x, z, baseY, postH, k = 1) => {
    put(ironParts, new THREE.BoxGeometry(0.05 * k, postH, 0.05 * k), x, baseY + postH / 2, z);
    const y = baseY + postH;
    put(ironParts, new THREE.BoxGeometry(0.15 * k, 0.025 * k, 0.15 * k), x, y + 0.012 * k, z);
    put(glassParts, new THREE.BoxGeometry(0.1 * k, 0.15 * k, 0.1 * k), x, y + 0.1 * k, z);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(ironParts, new THREE.BoxGeometry(0.014 * k, 0.17 * k, 0.014 * k), x + sx * 0.055 * k, y + 0.1 * k, z + sz * 0.055 * k);
    put(ironParts, new THREE.ConeGeometry(0.11 * k, 0.09 * k, 4).rotateY(Math.PI / 4), x, y + 0.225 * k, z);
    put(ironParts, new THREE.SphereGeometry(0.018 * k, 8, 6), x, y + 0.28 * k, z);
    const gl = new THREE.Sprite(glowM); gl.position.set(x, y + 0.1 * k, z); gl.scale.setScalar(0.55 * k); gl.renderOrder = 3; G.add(gl); glows.push(gl);
    const pl = new THREE.Mesh(own(new THREE.PlaneGeometry(1.5 * k, 1.5 * k).rotateX(-Math.PI / 2)), poolM); pl.position.set(x, Math.max(baseY, Y0) + 0.025, z); pl.renderOrder = 2; G.add(pl); glows.push(pl);
    caps.push([x, y + 0.2 * k, z, 0.13 * k]);
  };
  // along the walk: alternating sides, the first few metres (what the views see)
  const lampAt = tier === 'study' ? [0.9, 2.1, 3.3, 4.5, 5.8, 7.1] : [0.9, 2.2, 3.5, 4.8, 6.1, 7.4];
  lampAt.forEach((d, i) => {
    const t = Math.min(0.98, d / L), p = curve.getPointAt(t), tg = curve.getTangentAt(t), side = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
    const q = p.clone().addScaledVector(side, (i % 2 ? -1 : 1) * 0.92);
    lantern(q.x, q.z, Y0, 0.48, 0.85);
  });
  // a taller pair on the porch either side of the steps
  for (const sx of [-1, 1]) lantern(stepX + sx * 0.85, PZ1 - 0.12, 0, 0.85, 1.15);
  const porchLight = new THREE.PointLight('#ffb468', 0, 5.5, 2); porchLight.position.set(stepX, 1.15, PZ1 - 0.1); G.add(porchLight);
  m(mergeGeometries(ironParts), iron, 0, 0, 0); ironParts.forEach((x) => x.dispose());
  m(mergeGeometries(glassParts), glassM, 0, 0, 0); glassParts.forEach((x) => x.dispose());

  // a rocking chair on the porch with a plaid blanket over it, and a little table with a mug of cocoa
  {
    const wood = lambert({ color: '#7a5232' });
    const plaidT = tex(128, 128, (x, w, h) => {
      x.fillStyle = '#8e1c22'; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(20,40,28,.55)'; for (let i = 0; i < 4; i++) { x.fillRect(i * 32 + 8, 0, 12, h); x.fillRect(0, i * 32 + 8, w, 12); }
      x.fillStyle = 'rgba(240,220,170,.6)'; for (let i = 0; i < 4; i++) { x.fillRect(i * 32 + 24, 0, 2, h); x.fillRect(0, i * 32 + 24, w, 2); }
    }, [1, 1]);
    const plaid = lambert({ map: plaidT });
    const C = new THREE.Group(); C.position.set(stepX + 1.75, 0, (PZ0 + PZ1) / 2 + 0.05); C.rotation.y = -0.45; G.add(C);
    const bx = (w, h, d, x, y, z, mat = wood, rx = 0) => { const o = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), mat); o.position.set(x, y, z); o.rotation.x = rx; C.add(o); return o; };
    bx(0.46, 0.04, 0.44, 0, 0.44, 0);                                                   // seat
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.035, 0.38, 0.035, sx * 0.2, 0.26, sz * 0.18);   // legs
    const rock = new THREE.TorusGeometry(1.1, 0.018, 6, 28, 0.72); rock.rotateZ(-Math.PI / 2 - 0.36); rock.rotateY(Math.PI / 2);
    for (const sx of [-1, 1]) { const o = new THREE.Mesh(own(rock), wood); o.position.set(sx * 0.2, 1.1 + 0.06, 0); C.add(o); }   // rockers
    for (const sx of [-1, 1]) bx(0.035, 0.7, 0.035, sx * 0.21, 0.78, -0.24, wood, -0.14);   // back uprights
    for (let k = 0; k < 5; k++) bx(0.045, 0.5, 0.015, -0.14 + k * 0.07, 0.76, -0.235, wood, -0.14);   // back spindles
    bx(0.48, 0.06, 0.035, 0, 1.12, -0.29, wood, -0.14);                                  // top rail
    for (const sx of [-1, 1]) { bx(0.05, 0.03, 0.46, sx * 0.25, 0.66, 0.0); bx(0.03, 0.22, 0.03, sx * 0.25, 0.55, 0.19); }   // arms
    bx(0.38, 0.5, 0.025, 0, 0.8, -0.2, plaid, -0.14);                                     // blanket over the back
    bx(0.4, 0.03, 0.3, 0, 0.475, 0.0, plaid);                                             // and folded on the seat
    bx(0.36, 0.2, 0.02, 0, 0.38, 0.22, plaid);                                            // hanging over the front
    // the side table and a mug
    const T = new THREE.Group(); T.position.set(0.5, 0, 0.05); C.add(T);
    const cyl = (rt, rb, h, y, mat, seg = 20) => { const o = new THREE.Mesh(own(new THREE.CylinderGeometry(rt, rb, h, seg)), mat); o.position.y = y; T.add(o); return o; };
    cyl(0.17, 0.17, 0.03, 0.5, wood); cyl(0.025, 0.03, 0.48, 0.25, wood); cyl(0.12, 0.13, 0.025, 0.012, wood);
    const mugM = lambert({ color: '#b8292f' });
    const mug = cyl(0.035, 0.032, 0.085, 0.557, mugM); mug.position.x = 0.03;
    const handle = new THREE.Mesh(own(new THREE.TorusGeometry(0.022, 0.007, 6, 12)), mugM); handle.position.set(0.07, 0.56, 0); T.add(handle);
    const cocoa = cyl(0.03, 0.03, 0.002, 0.598, lambert({ color: '#4a2a18' })); cocoa.position.x = 0.03;
  }

  // a mailbox where the walk leaves the clearing; its red flag goes up when today's Paper is waiting
  let flag = null;
  {
    const t = tier === 'study' ? 0.11 : 0.09, p = curve.getPointAt(t), tg = curve.getTangentAt(t), side = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
    const q = p.clone().addScaledVector(side, -1.2);
    const MB = new THREE.Group(); MB.position.set(q.x, Y0, q.z); MB.rotation.y = Math.atan2(side.x, side.z); G.add(MB);
    const post = lambert({ color: '#5a4030' }), box = own(std({ color: '#2f4a3a', roughness: 0.5, metalness: 0.3 }));
    const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(own(geo), mat); o.position.set(x, y, z); o.userData.station = 'paper'; MB.add(o); return o; };
    add(new THREE.BoxGeometry(0.08, 1.0, 0.08), post, 0, 0.5, 0);
    add(new THREE.BoxGeometry(0.12, 0.04, 0.4), post, 0, 1.0, 0);
    add(new THREE.BoxGeometry(0.2, 0.12, 0.46), box, 0, 1.08, 0);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.46, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), box, 0, 1.14, 0);
    add(new THREE.SphereGeometry(0.015, 8, 6), iron, 0, 1.12, 0.235);
    // the flag on its pivot: upright when there's a question waiting, down when it's been answered
    flag = new THREE.Group(); flag.position.set(0.11, 1.08, -0.1); MB.add(flag);
    const fm = lambert({ color: '#c0262d' });
    const arm = new THREE.Mesh(own(new THREE.BoxGeometry(0.012, 0.2, 0.025)), fm); arm.position.y = 0.1; arm.userData.station = 'paper'; flag.add(arm);
    const fl = new THREE.Mesh(own(new THREE.BoxGeometry(0.012, 0.07, 0.09)), fm); fl.position.set(0, 0.17, 0.05); fl.userData.station = 'paper'; flag.add(fl);
    flag.rotation.x = -Math.PI / 2;
    caps.push([q.x, Y0 + 1.25, q.z, 0.16, MB.rotation.y]);
  }

  // the forest floor: earth, needles and low clover at the house's own scale, with soft patches of moss
  // and shade and flecks of sunlight through the pines; it runs out into the woods and the haze takes it
  const patchT = tex(512, 512, (x, w, h) => {
    x.fillStyle = '#c4bca8'; x.fillRect(0, 0, w, h);
    const blob = (cx, cy, rad, col) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const g = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, rad); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx + ox - rad, cy + oy - rad, rad * 2, rad * 2); } };
    for (let i = 0; i < 44; i++) blob(r() * w, r() * h, 40 + r() * 100, `rgba(${70 + r() * 30},${120 + r() * 40},${45 + r() * 20},.6)`);   // moss
    for (let i = 0; i < 18; i++) blob(r() * w, r() * h, 30 + r() * 70, 'rgba(40,30,22,.4)');                                       // shade
    for (let i = 0; i < 12; i++) blob(r() * w, r() * h, 20 + r() * 50, 'rgba(200,170,130,.35)');                                  // bare earth
    for (let i = 0; i < 30; i++) blob(r() * w, r() * h, 8 + r() * 26, 'rgba(255,236,190,.55)');                                   // sun flecks
  }, [1, 1]);
  patchT.wrapS = patchT.wrapT = THREE.RepeatWrapping;
  const floorMat = lambert({ color: '#ffffff' });
  floorMat.userData.u = { uPatch: { value: patchT } };
  floorMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, floorMat.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFloorW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFloorW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFloorW; uniform sampler2D uPatch;')
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n        diffuseColor.rgb *= texture2D(uPatch, vFloorW.xz / 14.0).rgb * 1.25;');
  };
  floorMat.customProgramCacheKey = () => 'tomestead-floor';
  const floor = new THREE.Mesh(own(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2)), floorMat);
  floor.position.set(0, Y0 - 0.015, midZ); G.add(floor);
  // a soft contact shadow where the foundation and porch meet the ground
  {
    const [c, x] = mkCanvas(256, 256);
    x.filter = 'blur(14px)'; x.fillStyle = 'rgba(0,0,0,0.85)'; x.fillRect(34, 34, 188, 188);
    const t = own(canvasTex(c, { repeat: false }));
    const W = 6.55 + 1.6, D = (PZ1 + 0.95) - (zB - 0.28) + 1.6;
    const cs = new THREE.Mesh(own(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2)), own(new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.55, depthWrite: false })));
    cs.position.set(-0.05, Y0 - 0.005, ((PZ1 + 0.95) + (zB - 0.28)) / 2); cs.renderOrder = 1; G.add(cs);
  }
  const setGround = (g) => {
    if (!g || !g.diff) return;
    if (g.diff) { const t = g.diff; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(240 / 2.6, 240 / 2.6); floorMat.map = t; floorMat.needsUpdate = true; }
    if (g.bark) { const t = g.bark; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 9); barkMat.map = t; }
    if (g.bark) { barkMat.color.setScalar(1.22); barkMat.needsUpdate = true; }
  };

  // the pines: tall straight trunks all around and behind the house, rising out of the top of the view;
  // none stand between you and the room, and a few close ones frame the edges
  const barkMat = lambert({ color: '#4a3a2e' });
  const trees = [];
  {
    const cx = -0.05, cz = midZ, hx = 3.5, hz = (PZ1 + 1.2 - zB) / 2 + 0.3, ccz = (PZ1 + 1.2 + zB) / 2;
    const views = [-0.55, 0, 0.55].map((y) => new THREE.Vector2(0.67, 0.74).rotateAround(new THREE.Vector2(), -y));
    const blocks = (x, z) => views.some((c) => {
      const rel = new THREE.Vector2(x - cx, z - ccz), ahead = rel.dot(c), lat = Math.abs(rel.x * -c.y + rel.y * c.x);
      return ahead > -1.5 && lat < Math.max(hx, hz) + 1.0;
    });
    let tries = 0;
    const grid = new Map();
    while (trees.length < 260 && tries++ < 9000) {
      const a = r() * Math.PI * 2, d = 4 + Math.pow(r(), 0.85) * 48;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (Math.abs(x - cx) < hx + 1.2 && Math.abs(z - ccz) < hz + 1.2) continue;
      if (blocks(x, z)) continue;
      const key = Math.floor(x / 2) + ',' + Math.floor(z / 2);
      let close = false;
      for (let gx = -1; gx <= 1 && !close; gx++) for (let gz = -1; gz <= 1 && !close; gz++) for (const t of grid.get((Math.floor(x / 2) + gx) + ',' + (Math.floor(z / 2) + gz)) || []) if (Math.hypot(t[0] - x, t[1] - z) < 1.7) { close = true; break; }
      if (close) continue;
      const tr = [x, z, 0.28 + r() * 0.36]; trees.push(tr);
      if (!grid.has(key)) grid.set(key, []); grid.get(key).push(tr);
    }
    const tg = own(new THREE.CylinderGeometry(0.55, 1, 1, 12, 1, true).translate(0, 0.5, 0));
    const tm = new THREE.InstancedMesh(tg, barkMat, trees.length);
    const tint = new THREE.Color();
    trees.forEach(([x, z, rad], i) => { o3.position.set(x, Y0 - 0.2, z); o3.rotation.set((r() - 0.5) * 0.05, r() * 6.3, (r() - 0.5) * 0.05); o3.scale.set(rad, 34 + r() * 8, rad); o3.updateMatrix(); tm.setMatrixAt(i, o3.matrix); tm.setColorAt(i, tint.setHSL(0.07, 0.15 + r() * 0.15, 0.55 + r() * 0.3)); });
    G.add(tm);
    // a flared root collar at each trunk's foot, so they stand in the ground rather than on it
    const rg = own(new THREE.CylinderGeometry(1, 1.3, 0.3, 12, 1, true).translate(0, 0.15, 0));
    const rm = new THREE.InstancedMesh(rg, lambert({ color: '#4d3a2c' }), trees.length);
    trees.forEach(([x, z, rad], i) => { o3.position.set(x, Y0 - 0.25, z); o3.rotation.set(0, r() * 6.3, 0); o3.scale.set(rad, 1, rad); o3.updateMatrix(); rm.setMatrixAt(i, o3.matrix); });
    G.add(rm);
  }
  setGround(ground);
  let fernTint = () => {}, snow = null, winterG = null;
  // winter's extras: snow lying on the porch, the steps and the foundation's ledge, drifts banked round
  // every trunk, and a snowman just outside the desk window, looking in
  function buildWinter() {
    const W = new THREE.Group(); G.add(W);
    const snowM = lambert({ color: '#f4f7fc' });
    const soft = (w, d, h = 0.05) => own(new RoundedBoxGeometry(w, h, d, 3, Math.min(h / 2 - 0.001, 0.03)));
    // the porch boards: snow banked along the house wall and the open edges, the middle swept
    const pyTop = 0.0;
    const bank = (w, d, x, z, h) => { const o = new THREE.Mesh(soft(w, d, h), snowM); o.position.set(x, pyTop + h / 2 - 0.008, z); W.add(o); return o; };
    bank(PX1 - PX0 - 0.1, 0.22, (PX0 + PX1) / 2, PZ0 + 0.13, 0.07);
    bank(0.35, PZ1 - PZ0 - 0.3, PX0 + 0.2, (PZ0 + PZ1) / 2, 0.06);
    bank(0.35, PZ1 - PZ0 - 0.3, PX1 - 0.2, (PZ0 + PZ1) / 2, 0.06);
    bank(stepX - 0.75 - PX0 - 0.1, 0.18, (PX0 + stepX - 0.75) / 2, PZ1 - 0.1, 0.05);
    bank(PX1 - (stepX + 0.75) - 0.1, 0.18, (PX1 + stepX + 0.75) / 2, PZ1 - 0.1, 0.05);
    // the steps: a little at each end
    for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) { const o = new THREE.Mesh(soft(0.3, 0.3, 0.04), snowM); o.position.set(stepX + sx * 0.55, -0.1 - i * 0.12 + 0.012, PZ1 + 0.17 + i * 0.32); W.add(o); }
    // the stone foundation's top ledge, round the sides and back
    const ledgeY = Y0 + 0.4 + 0.012;
    for (const [w, d, x, z] of [[0.18, len + 0.5, -3.27, midZ], [0.14, len + 0.5, 3.2, midZ], [6.5, 0.16, -0.05, zB - 0.22]]) { const o = new THREE.Mesh(soft(w, d, 0.035), snowM); o.position.set(x, ledgeY, z); W.add(o); }
    // drifts round the trunks
    const mound = own(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2));
    const inst = new THREE.InstancedMesh(mound, snowM, trees.length), o3 = new THREE.Object3D();
    trees.forEach(([x, z, rad], i) => { o3.position.set(x, Y0 - 0.02, z); o3.scale.set(rad * 1.7 + 0.12, 0.05 + rad * 0.22, rad * 1.7 + 0.12); o3.rotation.y = r() * 3; o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix); });
    W.add(inst);
    // the snowman, built once and placed twice (below)
    const sm = new THREE.Group();
    const snowman = (x, z, ry, k = 1) => { const c = sm.clone(true); c.position.set(x, Y0, z); c.rotation.y = ry; c.scale.setScalar(k); W.add(c); return c; };
    const ball = (rad, y) => { const b = new THREE.Mesh(own(new THREE.SphereGeometry(rad, 28, 20)), snowM); b.position.y = y; b.scale.y = 0.92; sm.add(b); };
    ball(0.42, 0.36); ball(0.3, 0.98); ball(0.21, 1.42);
    const coal = lambert({ color: '#1b1a1d' });
    const dot = (x, y, z, rad = 0.025) => { const d = new THREE.Mesh(own(new THREE.SphereGeometry(rad, 10, 8)), coal); d.position.set(x, y, z); sm.add(d); };
    dot(-0.07, 1.49, 0.18); dot(0.07, 1.49, 0.18);
    for (let k = 0; k < 5; k++) { const a = -0.7 + k * 0.35; dot(Math.sin(a) * 0.1, 1.33 + Math.cos(a) * -0.04 - 0.02, 0.19, 0.016); }
    for (const y of [0.88, 1.0, 1.12]) dot(0, y, 0.29, 0.03);
    const nose = new THREE.Mesh(own(new THREE.ConeGeometry(0.03, 0.16, 12).rotateX(Math.PI / 2)), lambert({ color: '#e0701e' })); nose.position.set(0, 1.43, 0.26); sm.add(nose);
    const stick = lambert({ color: '#4a3424' });
    for (const sx of [-1, 1]) { const a = new THREE.Mesh(own(new THREE.CylinderGeometry(0.014, 0.02, 0.6, 6)), stick); a.position.set(sx * 0.48, 1.12, 0); a.rotation.z = sx * -1.05; sm.add(a); }
    // a red knitted scarf and a battered black hat
    const scarf = lambert({ color: '#a3202b' });
    const sc = new THREE.Mesh(own(new THREE.TorusGeometry(0.2, 0.05, 10, 24).rotateX(Math.PI / 2)), scarf); sc.position.y = 1.24; sm.add(sc);
    const tail = new THREE.Mesh(own(new THREE.BoxGeometry(0.1, 0.36, 0.03)), scarf); tail.position.set(0.13, 1.06, 0.22); tail.rotation.z = 0.18; sm.add(tail);
    const hatM = lambert({ color: '#1e1c1f' });
    const brim = new THREE.Mesh(own(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24)), hatM); brim.position.y = 1.6; sm.add(brim);
    const crown = new THREE.Mesh(own(new THREE.CylinderGeometry(0.13, 0.14, 0.22, 24)), hatM); crown.position.y = 1.72; sm.add(crown);
    const band = new THREE.Mesh(own(new THREE.CylinderGeometry(0.142, 0.142, 0.04, 24)), scarf); band.position.y = 1.64; sm.add(band);
    // one outside the desk window, looking in; one in the side yard, facing the front
    // (where he's seen from the dollhouse view)
    snowman(-7.2, -3.0, 1.03, 1.15);
    snowman(PX1 + 1.5, zF - 1.2, 0.6, 1.1);
    // a wooden sled left out on the snow by the path, runners curled up at the front
    const sled = new THREE.Group(); sled.position.set(stepX - 2.05, Y0 - 0.33, PZ1 + 1.15); sled.rotation.set(0, 0.75, 0); W.add(sled);
    const slat = lambert({ color: '#8a5a32' }), runner = lambert({ color: '#7a1d24' });
    for (let k = 0; k < 4; k++) { const sl = new THREE.Mesh(own(new THREE.BoxGeometry(0.09, 0.02, 0.85)), slat); sl.position.set(-0.15 + k * 0.1, 0.42, 0); sled.add(sl); }
    for (const sx of [-1, 1]) { const ru = new THREE.Mesh(own(new THREE.BoxGeometry(0.03, 0.06, 0.95)), runner); ru.position.set(sx * 0.17, 0.38, 0.02); sled.add(ru); }
    const curlG = new THREE.TorusGeometry(0.075, 0.016, 6, 14, Math.PI); curlG.rotateZ(-Math.PI / 2); curlG.rotateY(-Math.PI / 2);
    for (const sx of [-1, 1]) { const cu = new THREE.Mesh(own(curlG), runner); cu.position.set(sx * 0.17, 0.425, 0.47); sled.add(cu); }
    for (const z of [-0.3, 0.3]) { const cb = new THREE.Mesh(own(new THREE.BoxGeometry(0.4, 0.025, 0.05)), slat); cb.position.set(0, 0.405, z); sled.add(cb); }
    // snow on the lantern roofs and the mailbox
    for (const [x, y, z, w, ry = 0] of caps) { const o = new THREE.Mesh(soft(w, w > 0.15 ? 0.48 : w, 0.035), snowM); o.position.set(x, y, z); o.rotation.y = ry; W.add(o); }
    W.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    return W;
  }

  // ferns, knee high to the house, in loose drifts across the ground in front and to the sides (not on
  // the path, the porch or the foundation, and not out where the ground fades into the woods)
  {
    const frond = [], col = [];
    const F = 9, tri = (a, b, c, ca, cb, cc) => { frond.push(...a, ...b, ...c); col.push(ca, ca, ca, cb, cb, cb, cc, cc, cc); };
    for (let k = 0; k < F; k++) {
      const a = (k / F) * Math.PI * 2 + r() * 0.5, lean = 0.7 + r() * 0.4, L = 0.8 + r() * 0.35;
      const ca = Math.cos(a), sa = Math.sin(a), sx = -sa, sz = ca, seg = 8;
      const P = (t) => [ca * L * t * lean, Math.sin(t * Math.PI * 0.85) * 0.5 * (1.15 - lean * 0.45), sa * L * t * lean];
      for (let i = 1; i <= seg; i++) {
        const t = i / seg, p = P(t), q = P(Math.max(0, t - 0.7 / seg)), c = 0.45 + t * 0.55;
        const pl = 0.17 * Math.sin(Math.min(1, t * 1.1) * Math.PI) * (1 - 0.25 * t) + 0.02;
        // a leaflet each side of the stem, swept forward and drooping a little
        for (const sd of [1, -1]) {
          const tip = [p[0] + sx * pl * sd + ca * 0.05, p[1] - 0.05 * pl / 0.17, p[2] + sz * pl * sd + sa * 0.05];
          tri(q, p, tip, c * 0.8, c * 0.85, c);
        }
      }
    }
    const fg = own(new THREE.BufferGeometry()); fg.setAttribute('position', new THREE.Float32BufferAttribute(frond, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); fg.computeVertexNormals();
    const fernMat = lambert({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide }); fernMat.color.setRGB(1.75, 1.75, 2.1);
    fernTint = (season) => { const k = { winter: [3.3, 3.4, 3.6], autumn: [3.0, 1.55, 0.7], spring: [1.6, 2.15, 1.5] }[season] || [1.75, 1.75, 2.1]; fernMat.color.setRGB(...k); };
    const greens = ['#4a6a2c', '#56762f', '#3f5c27', '#628236', '#4c6630'].map((c) => new THREE.Color(c));
    const fw = new THREE.Vector2(-0.67, -0.74), fwL = fw.clone().rotateAround(new THREE.Vector2(), 0.5), fwR = fw.clone().rotateAround(new THREE.Vector2(), -0.5);
    const backOf = (f) => 3.4 * Math.abs(f.x) + (len / 2 + 0.5) * Math.abs(f.y);
    const pathPts = Array.from({ length: 41 }, (_, i) => curve.getPointAt(i / 40));
    const near = (x, z) => { let d = 99; for (const p of pathPts) { const e = Math.hypot(p.x - x, p.z - z); if (e < d) d = e; } return d; };
    const spots = [];
    const centers = []; for (let i = 0; i < 150; i++) { const a = r() * 6.3, d = 4 + r() * 24; centers.push([Math.cos(a) * d, midZ + Math.sin(a) * d]); }
    for (const [cx, cz] of centers) {
      const n = 4 + Math.floor(r() * 9);
      for (let i = 0; i < n; i++) {
        const x = cx + (r() - 0.5) * 2.4, z = cz + (r() - 0.5) * 2.4;
        if (x > -3.9 && x < 3.8 && z > zB - 0.8 && z < PZ1 + 0.6) continue;                 // foundation and porch
        if (near(x, z) < 1.25) continue;                                                     // the path
        if (Math.abs(x - stepX) < 1.3 && z > PZ1 - 0.2 && z < PZ1 + 2) continue;             // the steps
        if (trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] * 1.6 + 0.3)) continue;   // the trunks
        spots.push([x, z, 0.3 + r() * 0.35]);
      }
    }
    const ferns = new THREE.InstancedMesh(fg, fernMat, spots.length);
    spots.forEach(([x, z, sc], i) => { o3.position.set(x, Y0 - 0.01, z); o3.rotation.set((r() - 0.5) * 0.15, r() * 6.3, (r() - 0.5) * 0.15); o3.scale.set(sc, sc * (0.8 + r() * 0.4), sc); o3.updateMatrix(); ferns.setMatrixAt(i, o3.matrix); ferns.setColorAt(i, greens[Math.floor(r() * greens.length)]); });
    G.add(ferns);
  }

  // after dark, the lit room throws a warm pool of light onto the porch and the ground in front
  const pool = new THREE.Mesh(own(new THREE.PlaneGeometry(10, 6).rotateX(-Math.PI / 2)),
    own(new THREE.MeshBasicMaterial({ map: K.glowTex, color: '#ffa860', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  pool.position.set(0, Y0 + 0.02, zF + 2.4); pool.renderOrder = 2; G.add(pool);

  G.traverse((o) => { if (o.isMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  return {
    group: G,
    setGround,
    // the seasons (seasons.js): snow lies on the forest floor in winter, the ferns turn copper in autumn and
    // fresh green in spring
    setSeason(season) {
      this.season = season;
      fernTint(season);
      // winter: a blanket of snow over the forest floor, thinner in patches where the earth shows through
      // (it lies under the gravel path and the porch, which stay swept)
      if (season === 'winter' && !snow) {
        const at = tex(512, 512, (x, w, h) => {
          x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, w, h);
          // soft, shallow dips where the snow lies thinner (never bare black patches)
          for (let i = 0; i < 40; i++) { const px = r() * w, py = r() * h, rad = 30 + r() * 60; const al = 0.05 + r() * 0.08;
            // (drawn wrapped round the tile's edges so the tiles meet without a seam)
            for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rad); g.addColorStop(0, `rgba(0,0,0,${al})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px + ox - rad, py + oy - rad, rad * 2, rad * 2); } }
          for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.25})`; x.fillRect(r() * w, r() * h, 2, 2); }
        }, [240 / 7, 240 / 7]);
        at.wrapS = at.wrapT = THREE.RepeatWrapping;
        const sm = lambert({ color: '#ffffff', alphaMap: at, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
        snow = new THREE.Mesh(own(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2)), sm);
        snow.position.set(0, Y0 - 0.011, midZ); snow.renderOrder = 0; snow.updateMatrix(); snow.matrixAutoUpdate = false; G.add(snow);
      }
      if (snow) snow.visible = season === 'winter';
      if (season === 'winter' && !winterG) winterG = buildWinter();
      if (winterG) winterG.visible = season === 'winter';
      this.setLook(this.mode || 'day');
    },
    setLook(mode) { this.mode = mode; floorMat.color.set(mode === 'night' ? '#c8d0e0' : '#ecdfcf').multiplyScalar(1.55); if (snow) snow.material.color.set(mode === 'night' ? '#aab6d2' : '#ffffff').multiplyScalar(mode === 'night' ? 1 : 1.15); barkMat.emissive.set(mode === 'night' ? '#000000' : '#120a05'); pool.material.opacity = mode === 'night' ? 0.55 : 0; pool.visible = mode === 'night';
      const n = mode === 'night'; glassM.emissiveIntensity = n ? 2.4 : 0; glassM.color.set(n ? '#ffe2a8' : '#4a3a28'); glowM.opacity = n ? 0.9 : 0; poolM.opacity = n ? 0.45 : 0; glows.forEach((g) => { g.visible = n; }); porchLight.intensity = n ? 5 : 0; },
    // the mailbox flag: up while today's Paper is waiting
    setMail(up) { if (!flag) return; flag.rotation.x = up ? 0 : -Math.PI / 2; flag.updateMatrix(); flag.updateMatrixWorld(true); },
    dispose() { K.scene.remove(G); geos.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()); texs.forEach((x) => x.dispose()); },
  };
}
