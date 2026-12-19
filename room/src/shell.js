/* Tomestead · the room's architecture, which grows when your shelves are full (growth.js, shelving.js).
   The cottage ('study') is the first room: 6 × 6.3 m, 3 m to the beams, one bookcase. The furniture
   lives against its walls and never moves; as the room grows it reaches forward and rises around it:
     study    the cottage: 6 × 6.3 m, 3 m high, beamed ceiling; its front wall has the front door (in
              line with the porch steps), a painting (Customize → Paintings → By the front door), wainscot
              and a doormat
     den      the study: 6 × 9 m, 3.3 m under the beams, two more bookcases along the left wall, tall doors
     library  6 × 9 m, two storeys (6.4 m): the study's ground floor, and a gallery with an iron railing
              at 3 m with bookcases along its back wall, a round window high on the back wall, arched
              windows on the left, a spiral stair, a coffered ceiling
     hall     6 × 13 m: a long run of bookcases down the left wall, two galleries (3 m and 5.5 m) shelved
              across the back under a barrel vault with ribs, a rose window in the back gable, three
              chandeliers down the nave and a long reading table
   Every bookcase starts empty: its bays come back as `slots` (in shelving order), and the room shelves
   your finished books on them (main.js). Everything here is one group, rebuilt when the room grows.
   Pieces that lift away in the dollhouse view (the ceiling, the right and front walls and what stands
   against them) are listed in `cut`; the stair, ladder and hall table are `cutaways` (they step aside
   while you browse the shelves behind them). */
export function buildShell(K, tier) {
  const { THREE, M, mats, MOD, rng } = K;
  const G = new THREE.Group(); G.userData.shell = true; K.scene.add(G);
  const cut = [], plinth = [], lights = [], glows = [];
  const X = 3.0, ZB = -2.7;
  const DIM = { study: { zF: 3.6, H: 3.0 }, den: { zF: 6.3, H: 3.3 }, library: { zF: 6.3, H: 6.4 }, hall: { zF: 10.3, H: 7.0, vault: 3.0 } }[tier] || { zF: 2.7, H: 3.0 };
  const { zF, H } = DIM;
  const top = H + (DIM.vault || 0);
  const big = tier !== 'study';
  const mark = (m, isCut) => { if (isCut) { m.userData.cut = true; cut.push(m); } return m; };
  const box = (w, h, d, mat, x, y, z, isCut, opts) => mark(K.box(w, h, d, mat, x, y, z, G, opts), isCut);
  const mesh = (geo, mat, isCut, opts) => mark(K.mesh(geo, mat, G, opts), isCut);
  const midZ = (ZB + zF) / 2, len = zF - ZB;

  // ---------------------------------------------------------------- floor, plinth
  const floor = mesh(new THREE.PlaneGeometry(6, len).rotateX(-Math.PI / 2).translate(0, 0, midZ), mats.floor, false, { cast: false });
  K.worldUV(floor.geometry);
  // (what the room stands on in the dollhouse, its stone foundation and porch, is the yard: forestyard.js)

  // ---------------------------------------------------------------- walls
  // an arched opening (a window or a door): straight sides with a round top
  const arch = (P, cx, y0, w, h) => { P.moveTo(cx - w / 2, y0); P.lineTo(cx + w / 2, y0); P.lineTo(cx + w / 2, y0 + h - w / 2); P.absarc(cx, y0 + h - w / 2, w / 2, 0, Math.PI, false); P.lineTo(cx - w / 2, y0); return P; };
  const rect = (P, x0, y0, x1, y1) => { P.moveTo(x0, y0); P.lineTo(x1, y0); P.lineTo(x1, y1); P.lineTo(x0, y1); P.lineTo(x0, y0); return P; };
  const circle = (P, cx, cy, r) => { P.absarc(cx, cy, r, 0, Math.PI * 2, false); return P; };
  // a flat wall (a shape in its own u, v plane) given 0.1 m of thickness
  const wallGeo = (outline, holes) => {
    const s = outline; s.holes = holes || [];
    return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 40 });
  };
  const gable = (w) => {    // a wall's outline: straight up to H, then (in the hall) the vault's half circle
    const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, H);
    if (DIM.vault) s.absarc(0, H, w, 0, Math.PI, false); else s.lineTo(-w, H);
    s.lineTo(-w, 0); return s;
  };
  const WIN = K.WIN;   // the desk window (z −1.3…0.1, y 0.85…2.45)
  // windows high on the left wall, above the gallery (u is z along the wall)
  const UPWIN = tier === 'library' ? [{ z: -0.6, w: 1.1, y0: 3.55, h: 2.3 }, { z: 3.9, w: 1.1, y0: 3.55, h: 2.3 }]
    : tier === 'hall' ? [{ z: -0.6, w: 1.0, y0: 3.45, h: 1.75 }, { z: 3.4, w: 1.0, y0: 3.45, h: 1.75 }, { z: 7.4, w: 1.0, y0: 3.45, h: 1.75 }] : [];
  {
    // left wall: u runs along z
    const s = new THREE.Shape(); rect(s, ZB - 0.1, 0, zF + 0.1, H);
    const holes = [rect(new THREE.Path(), WIN.z0, WIN.y0, WIN.z1, WIN.y1), ...UPWIN.map((w) => arch(new THREE.Path(), w.z, w.y0, w.w, w.h))];
    const g = wallGeo(s, holes).rotateY(-Math.PI / 2).translate(-X, 0, 0);
    K.worldUV(g); mesh(g, mats.wall);
    // the vault's springing on the left (the wall's top edge) is covered by the cornice below
  }
  // back wall (with a round window in the library, a rose window in the hall's gable)
  const ROSE = tier === 'library' ? { x: 0, y: 4.75, r: 0.62 } : tier === 'hall' ? { x: 0, y: 8.25, r: 1.15 } : null;
  {
    const g = wallGeo(gable(X + 0.1), ROSE ? [circle(new THREE.Path(), ROSE.x, ROSE.y, ROSE.r)] : []).translate(0, 0, ZB - 0.1);
    K.worldUV(g); mesh(g, mats.wall);
  }
  // right wall and front wall: lift away in the dollhouse
  box(0.1, H + 0.1, len + 0.2, mats.wall, X + 0.05, (H + 0.1) / 2, midZ, true);
  const FRONTWIN = tier === 'hall' ? { y0: 7.15, w: 2.2, h: 2.55 } : null;
  {
    const g = wallGeo(gable(X + 0.1), FRONTWIN ? [arch(new THREE.Path(), 0, FRONTWIN.y0, FRONTWIN.w, FRONTWIN.h)] : []).translate(0, 0, zF);
    K.worldUV(g); mesh(g, mats.wall, true);
  }
  // wainscot panels and the chair rail (left, back, right)
  box(6, 0.9, 0.03, mats.panel, 0, 0.45, ZB + 0.015);
  box(0.03, 0.82, len, mats.panel, -X + 0.015, 0.41, midZ);
  box(0.03, 0.9, len, mats.panel, X - 0.015, 0.45, midZ, true);
  // (the back rail stops at either side of the bookcase: it used to come through the case's back)
  for (const c of [-1, 1]) box(X - 0.8, 0.045, 0.06, mats.rail, c * (X + 0.8) / 2, 0.92, ZB + 0.03);
  box(0.06, 0.045, len, mats.rail, -X + 0.03, 0.84, midZ);
  box(0.06, 0.045, len, mats.rail, X - 0.03, 0.92, midZ, true);
  // ---- the door to the family parlour, on the front wall to the right (every room size): a six-panel
  // walnut door in a trim frame, a brass knob and a brass plate. Tapping it (main.js) walks you through.
  const famDoor = { x: 2.05, z: zF, w: 0.92, h: 2.08 };
  {
    const fz = zF - 0.012, x = famDoor.x, DW = famDoor.w, DH = famDoor.h;
    const walnut = K.std({ color: '#6e4426', roughness: 0.5, map: M.caseDark.map || null });
    const panelM = K.std({ color: '#5c3820', roughness: 0.55, map: M.caseDark.map || null });
    const brass = K.std({ color: '#c9a25a', metalness: 0.85, roughness: 0.28 });
    box(0.12, DH + 0.06, 0.07, M.trim, x - DW / 2 - 0.05, (DH + 0.06) / 2, fz - 0.03, true);
    box(0.12, DH + 0.06, 0.07, M.trim, x + DW / 2 + 0.05, (DH + 0.06) / 2, fz - 0.03, true);
    box(DW + 0.34, 0.12, 0.09, M.trim, x, DH + 0.05, fz - 0.04, true);   // (the head sits right on the leaf: no gap)
    box(DW + 0.02, DH + 0.01, 0.05, walnut, x, (DH + 0.01) / 2, fz - 0.03, true);
    for (const [y0, y1] of [[0.18, 0.62], [0.9, 1.3], [1.5, 1.95]]) for (const c of [-1, 1]) {
      box(DW / 2 - 0.16, y1 - y0, 0.02, panelM, x + c * (DW / 4 - 0.01), (y0 + y1) / 2, fz - 0.06, true);
      box(DW / 2 - 0.22, y1 - y0 - 0.06, 0.012, walnut, x + c * (DW / 4 - 0.01), (y0 + y1) / 2, fz - 0.072, true);
    }
    box(0.05, 0.13, 0.012, brass, x - DW / 2 + 0.12, 1.0, fz - 0.06, true);
    const knob = mesh(new THREE.SphereGeometry(0.03, 20, 14), brass, true); knob.position.set(x - DW / 2 + 0.12, 1.02, fz - 0.1);
    const plate = mesh(new THREE.PlaneGeometry(0.34, 0.07), K.std({ map: K.canvasTex(K.plateTex('Family parlour', 640, 128), { repeat: false }), roughness: 0.32, metalness: 0.65 }), true, { cast: false });
    plate.position.set(x, 1.4, fz - 0.09); plate.rotation.y = Math.PI;
    // a brass carriage lantern over the door, lit after dark: a warm pool washes down the wall and the
    // door, so the way through to the parlour reads at night (its own group, so it lifts away with the
    // front wall in the dollhouse; the glows are switched by setLight)
    const lan = mark(new THREE.Group(), true); G.add(lan);
    const lb = (w, h, d, mat, px, py, pz) => K.box(w, h, d, mat, px, py, pz, lan);
    const ly = Math.min(DH + 0.42, H - 0.3), lz = fz - 0.2;
    const dark = K.std({ color: '#3a2c1c', metalness: 0.7, roughness: 0.45 });
    lb(0.08, 0.2, 0.02, brass, x, ly + 0.02, fz - 0.07);                      // backplate
    lb(0.022, 0.022, 0.14, brass, x, ly + 0.12, fz - 0.14);                   // the arm out from the wall
    const glassM = K.std({ color: '#ffe0a0', emissive: '#ffb04a', emissiveIntensity: 0.2, roughness: 0.15, transparent: true, opacity: 0.85 });
    lb(0.1, 0.15, 0.1, glassM, x, ly, lz);                                    // the glass
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lb(0.012, 0.17, 0.012, dark, x + sx * 0.052, ly, lz + sz * 0.052);
    lb(0.13, 0.02, 0.13, dark, x, ly - 0.085, lz);                            // the tray
    const cap = K.mesh(new THREE.ConeGeometry(0.1, 0.08, 4).rotateY(Math.PI / 4), brass, lan); cap.position.set(x, ly + 0.125, lz);
    const fin = K.mesh(new THREE.SphereGeometry(0.016, 10, 8), brass, lan); fin.position.set(x, ly + 0.175, lz);
    const flameM = K.std({ color: '#ffcf80', emissive: '#ffb347', emissiveIntensity: 0.25, roughness: 1 });
    const fl = K.mesh(new THREE.SphereGeometry(0.014, 12, 8).scale(0.8, 1.8, 0.8), flameM, lan, { cast: false }); fl.position.set(x, ly - 0.01, lz);
    glows.push({ mat: flameM, k: 4 }, { mat: glassM, k: 1.6 });
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: '#ffb866', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
    halo.scale.set(0.6, 0.6, 1); halo.position.set(x, ly, lz - 0.02); halo.userData.dyn = true; lan.add(halo); glows.push({ sprite: halo });
    // the pool of light on the wall and the top of the door
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.2), new THREE.MeshBasicMaterial({ map: K.glowTex, color: '#ff9e4a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.42, toneMapped: false }));
    wash.rotation.y = Math.PI; wash.position.set(x, ly - 0.45, fz - 0.1); wash.renderOrder = 2; wash.userData.dyn = true; lan.add(wash); glows.push({ sprite: wash });
  }
  if (big) { box(6, 0.82, 0.03, mats.panel, 0, 0.41, zF - 0.015, true); box(6, 0.045, 0.06, mats.rail, 0, 0.84, zF - 0.03, true); }
  // the cottage's front wall: wainscot and chair rail either side of the front door, a painting
  let doorArt = null;
  if (!big) {
    const DX = 0.4, DW = 0.95, DH = 2.1;               // the door lines up with the porch steps outside
    const L0 = -X, L1 = DX - DW / 2 - 0.09, R0 = DX + DW / 2 + 0.09, R1 = X;
    for (const [a, b] of [[L0, L1], [R0, R1]]) {
      box(b - a, 0.9, 0.03, mats.panel, (a + b) / 2, 0.45, zF - 0.015, true);
      box(b - a, 0.045, 0.06, mats.rail, (a + b) / 2, 0.92, zF - 0.03, true);
    }
    // the door: a frame of trim, a leaf of vertical planks on two battens, iron strap hinges, a ring latch
    box(0.09, DH + 0.05, 0.07, M.trim, DX - DW / 2 - 0.04, (DH + 0.05) / 2, zF - 0.035, true);
    box(0.09, DH + 0.05, 0.07, M.trim, DX + DW / 2 + 0.04, (DH + 0.05) / 2, zF - 0.035, true);
    box(DW + 0.3, 0.1, 0.08, M.trim, DX, DH + 0.04, zF - 0.04, true);
    const planks = 5, pw = DW / planks, pr = rng(41);
    for (let i = 0; i < planks; i++) {
      const pm = K.std({ color: new THREE.Color('#5a3a22').multiplyScalar(0.85 + pr() * 0.3), roughness: 0.7, map: M.caseDark.map || null });
      box(pw - 0.004 + (i === 0 || i === planks - 1 ? 0.012 : 0), DH + 0.01, 0.04, pm, DX - DW / 2 + pw * (i + 0.5) + (i === 0 ? -0.006 : i === planks - 1 ? 0.006 : 0), (DH + 0.01) / 2, zF - 0.025, true);
    }
    for (const y of [0.4, DH - 0.4]) box(DW - 0.06, 0.12, 0.025, M.caseDark, DX, y, zF - 0.055, true);
    const iron = K.std({ color: '#1b1917', metalness: 0.6, roughness: 0.55 });
    for (const y of [0.4, DH - 0.4]) { box(0.42, 0.045, 0.012, iron, DX - DW / 2 + 0.23, y, zF - 0.072, true); box(0.05, 0.08, 0.02, iron, DX - DW / 2 + 0.02, y, zF - 0.07, true); }
    box(0.07, 0.16, 0.012, iron, DX + DW / 2 - 0.12, 1.02, zF - 0.06, true);
    const ring = mesh(new THREE.TorusGeometry(0.04, 0.007, 8, 24), iron, true, { cast: false }); ring.position.set(DX + DW / 2 - 0.12, 0.98, zF - 0.075);
    // a coir mat inside the door
    const [mc, mx] = K.mkCanvas(256, 128), mr = rng(5);
    mx.fillStyle = '#8a6a3e'; mx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 2600; i++) { mx.fillStyle = `rgba(${mr() < 0.5 ? '60,40,20' : '190,150,95'},${0.25 + mr() * 0.3})`; mx.fillRect(mr() * 256, mr() * 128, 1 + mr() * 3, 1); }
    mx.strokeStyle = '#4a3420'; mx.lineWidth = 8; mx.strokeRect(6, 6, 244, 116);
    box(0.85, 0.014, 0.5, K.std({ map: K.canvasTex(mc, { repeat: false }), roughness: 1 }), DX, 0.007, zF - 0.4, false, { cast: false });
    // a painting to the left of the door, in the same gilt frame as the others; its picture is chosen in
    // Customize (the room hangs it: main.js hangPainting('door'))
    if (MOD.painting) {
      const art = MOD.painting.clone(true);
      art.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = false; o.receiveShadow = true;
        if (/canvas/.test(o.material.name)) { o.material = o.material.clone(); o.material.map = null; o.material.color.set('#3a2a1c'); o.material.userData.key = null; doorArt = o.material; }
      });
      art.position.set(-1.55, 1.72, zF - 0.012); art.rotation.y = Math.PI; art.scale.setScalar(1.75);
      G.add(art); mark(art, true);
    }
  }

  // the sky behind every window (the same picture as the desk window's, so day and night follow)
  // (the windows now look out on the real wood around the house, so this is no longer drawn)
  const sky = () => null;
  // window frames: a moulded arch around the opening, a mullion and a transom
  const archFrame = (cx, y0, w, h, place, isCut) => {
    const o = arch(new THREE.Shape(), 0, 0, w + 0.16, h + 0.08);
    o.holes = [arch(new THREE.Path(), 0, 0, w, h)];
    const g = new THREE.ExtrudeGeometry(o, { depth: 0.06, bevelEnabled: false, curveSegments: 32 });
    g.translate(0, y0, 0); place(g); mesh(g, M.trim, isCut, { cast: false });
    const bars = [new THREE.BoxGeometry(0.035, h - w / 2 + w * 0.48, 0.03).translate(0, y0 + (h - w / 2 + w * 0.48) / 2, 0.01), new THREE.BoxGeometry(w, 0.035, 0.03).translate(0, y0 + h - w / 2, 0.01)];
    for (const b of bars) { place(b); mesh(b, M.trim, isCut, { cast: false }); }
  };
  for (const w of UPWIN) {
    archFrame(0, w.y0, w.w, w.h, (g) => g.rotateY(Math.PI / 2).translate(-X + 0.02, 0, w.z));
    sky(w.w + 0.6, w.h + 0.5, -3.6, w.y0 + w.h / 2, w.z, Math.PI / 2);
  }
  if (ROSE) {
    // round window: a ring, and tracery spokes (eight in the library, twelve petals in the hall's rose)
    const ring = new THREE.Shape(); circle(ring, 0, 0, ROSE.r + 0.09); ring.holes = [circle(new THREE.Path(), 0, 0, ROSE.r)];
    const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.07, bevelEnabled: false, curveSegments: 48 }).translate(ROSE.x, ROSE.y, ZB - 0.02);
    mesh(rg, M.trim, false, { cast: false });
    const n = tier === 'hall' ? 12 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI;
      const b = new THREE.BoxGeometry(ROSE.r * 2, 0.03, 0.03).rotateZ(a).translate(ROSE.x, ROSE.y, ZB + 0.01);
      mesh(b, M.trim, false, { cast: false });
    }
    const hub = new THREE.Shape(); circle(hub, 0, 0, ROSE.r * 0.42); hub.holes = [circle(new THREE.Path(), 0, 0, ROSE.r * 0.36)];
    mesh(new THREE.ExtrudeGeometry(hub, { depth: 0.05, bevelEnabled: false, curveSegments: 32 }).translate(ROSE.x, ROSE.y, ZB - 0.01), M.trim, false, { cast: false });
  }
  if (FRONTWIN) {
    archFrame(0, FRONTWIN.y0, FRONTWIN.w, FRONTWIN.h, (g) => g.rotateY(Math.PI).translate(0, 0, zF - 0.02), true);
  }

  // ---------------------------------------------------------------- ceiling
  if (!big || tier === 'den') {
    box(6.2, 0.1, len + 0.2, M.beam, 0, H + 0.05, midZ, true);
    for (const x of [-2.25, -0.75, 0.75, 2.25]) box(0.18, 0.22, len, M.beam, x, H - 0.11, midZ, true);
  } else if (tier === 'library') {
    // a coffered ceiling: panelled, with a grid of beams
    box(6.2, 0.1, len + 0.2, mats.wall, 0, H + 0.05, midZ, true);     // plaster between dark beams (a panelled ceiling read as a black hole from below)
    for (let z = ZB + 1.5; z < zF - 0.5; z += 1.5) box(6, 0.2, 0.16, M.beam, 0, H - 0.1, z, true);
    for (const x of [-1.5, 0, 1.5]) box(0.16, 0.2, len, M.beam, x, H - 0.1, midZ, true);
    box(6, 0.16, 0.2, M.trim, 0, H - 0.08, ZB + 0.1, true); box(6, 0.16, 0.2, M.trim, 0, H - 0.08, zF - 0.1, true);
    box(0.2, 0.16, len, M.trim, -X + 0.1, H - 0.08, midZ, true); box(0.2, 0.16, len, M.trim, X - 0.1, H - 0.08, midZ, true);
  } else {
    // the barrel vault: coffered plaster on a half cylinder, with ribs every two metres
    const R = DIM.vault;
    const vg = new THREE.CylinderGeometry(R, R, len, 48, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, H, midZ);
    const vt = K.canvasTex(cofferTex(K), { repeat: true }); vt.repeat.set(10, Math.round(len / 1.1));
    const vmat = K.std({ map: vt, roughness: 0.85, side: THREE.DoubleSide });
    mesh(vg, vmat, true, { cast: false });
    for (let z = ZB + 0.15; z <= zF - 0.1; z += 2.0) {
      const pts = []; for (let i = 0; i <= 32; i++) { const a = Math.PI - (i / 32) * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * (R - 0.04), H + Math.sin(a) * (R - 0.04), z)); }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.07, 8, false), M.trim, true, { cast: false });
    }
    // the cornice along the vault's springing
    box(0.22, 0.14, len, M.trim, -X + 0.11, H - 0.02, midZ);
    box(0.22, 0.14, len, M.trim, X - 0.11, H - 0.02, midZ, true);
  }

  // ---------------------------------------------------------------- books on decorative shelves
  // thousands of spines, one draw call: an instanced box per book, a shared gold-banded cloth
  // texture tinted by each book's colour. (Shelves on the right and front walls lift away in the
  // dollhouse, so they're in their own batch.)
  // every bay of shelves, empty, handed back so the room can shelve your books on them (main.js)
  const slots = [];
  const cutaways = [];
  const aside = (from) => {
    const sub = new THREE.Group(); sub.userData.cutaway = true;
    for (const o of G.children.slice(from)) sub.add(o);
    G.add(sub); cutaways.push(sub);
  };
  const SHELF = 0.44;
  let runNo = 0;
  function caseRun({ axis, a0, a1, wall, dir, y0, y1, depth = 0.34, isCut = false, rowH = 0.37 }) {
    const along = a1 - a0, mid = (a0 + a1) / 2, front = wall + dir * depth, cz = wall + dir * depth / 2;
    const run = runNo++, LR = (axis === 'x') === (dir > 0) ? 1 : -1;    // left to right, as you face it
    const put = (wA, h, wD, a, y, d) => axis === 'x' ? box(wA, h, wD, M.caseSide, a, y, d, isCut) : box(wD, h, wA, M.caseSide, d, y, a, isCut);
    const putM = (mat, wA, h, wD, a, y, d) => axis === 'x' ? box(wA, h, wD, mat, a, y, d, isCut) : box(wD, h, wA, mat, d, y, a, isCut);
    // the back, plinth and cornice
    // (the back stands a few centimetres off the wall, clear of the panelling and chair rail, so they
    // never show through behind the books)
    putM(M.recessWood || M.recess, along, y1 - y0, 0.02, mid, (y0 + y1) / 2, wall + dir * 0.085);
    putM(M.caseDark, along + 0.02, 0.1, depth + 0.02, mid, y0 + 0.05, cz);
    putM(M.trim, along + 0.06, 0.08, depth + 0.06, mid, y1 - 0.04, cz + dir * 0.02);
    // posts every metre or so
    const bays = Math.max(1, Math.round(along / 0.95));
    const bw = along / bays;
    for (let i = 0; i <= bays; i++) put(0.045, y1 - y0 - 0.08, depth, a0 + i * bw, y0 + (y1 - y0 - 0.08) / 2, cz);
    // planks
    const rows = Math.max(1, Math.floor((y1 - y0 - 0.18) / rowH));
    const rh = (y1 - y0 - 0.18) / rows;
    for (let r = 0; r <= rows; r++) putM(M.caseShelf, along, 0.025, depth - 0.02, mid, y0 + 0.1 + r * rh, cz);
    // the bays, each a stack of shelves (plank tops, top shelf first), in order left to right
    for (let k = 0; k < bays; k++) {
      const i = LR > 0 ? k : bays - 1 - k;
      const ys = []; for (let r = rows - 1; r >= 0; r--) ys.push(y0 + 0.1 + r * rh + 0.0125);
      slots.push({ run, bay: k, axis, dir, LR, wall, front, depth, a0: a0 + i * bw + 0.03, a1: a0 + (i + 1) * bw - 0.03, ys, clear: rh - 0.025, y0, y1, isCut,
        order: [y0 > 1 ? Math.round(y0 * 10) : 0, run, k] });
    }
  }

  // ---------------------------------------------------------------- galleries
  const GD = 0.85;
  const iron = M.iron, rail = M.trim;
  // the spiral stair in the front-left corner (built further down): it climbs in the open well and
  // arrives on a landing that fills the corner at the gallery's level, so nothing runs under the
  // walkway or pokes up through it. A is where its top step meets the left walkway, B where the
  // landing meets the front walkway (angles as the stair draws them: 0 into the room, π/2 to the back)
  const STAIR = (tier === 'library' || tier === 'hall') ? { x: -X + 1.16, z: zF - 1.15, r: 0.78 } : null;
  if (STAIR) {
    STAIR.A = Math.acos((-X + GD - STAIR.x) / STAIR.r);
    STAIR.B = 2 * Math.PI - Math.asin((zF - GD - STAIR.z) / STAIR.r);
  }
  const balusters = { keep: [], cut: [] };
  function gallery(yT, y1Cases) {
    const T = 0.14, yb = yT - T / 2;
    // the walkway: left, back, right, front (right and front lift away)
    // (the back walkway runs the full width, corners included, so its bookcases stand on something
    // when the right side lifts away in the dollhouse)
    box(GD, T, len - GD, M.beam, -X + GD / 2, yb, midZ + GD / 2);
    box(6, T, GD, M.beam, 0, yb, ZB + GD / 2);
    box(GD, T, len - GD, M.beam, X - GD / 2, yb, midZ + GD / 2, true);
    box(6 - 2 * GD, T, GD, M.beam, 0, yb, zF - GD / 2, true);
    // a moulded fascia along the edge
    const f = 0.2, fy = yT - f / 2;
    box(0.05, f, len - 2 * GD, rail, -X + GD, fy, midZ);
    box(6 - 2 * GD, f, 0.05, rail, 0, fy, ZB + GD);
    box(0.05, f, len - 2 * GD, rail, X - GD, fy, midZ, true);
    box(6 - 2 * GD, f, 0.05, rail, 0, fy, zF - GD, true);
    // the railing: a handrail on iron balusters
    const RH = 0.95;
    const edge = (x0, z0, x1, z1, isCut) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 0.15));
      for (let i = 0; i <= n; i++) (isCut ? balusters.cut : balusters.keep).push([x0 + (x1 - x0) * i / n, yT, z0 + (z1 - z0) * i / n]);
      const g = new THREE.BoxGeometry(Math.abs(x1 - x0) + 0.06, 0.05, Math.abs(z1 - z0) + 0.06).translate((x0 + x1) / 2, yT + RH, (z0 + z1) / 2);
      mesh(g, rail, isCut);
      const g2 = new THREE.BoxGeometry(Math.abs(x1 - x0) + 0.02, 0.025, Math.abs(z1 - z0) + 0.02).translate((x0 + x1) / 2, yT + 0.08, (z0 + z1) / 2);
      mesh(g2, iron, isCut, { cast: false });
    };
    const xl = -X + GD, xr = X - GD, zb = ZB + GD, zf = zF - GD;
    // (on the lower gallery the spiral stair comes up in the front-left corner, onto a landing)
    const landing = STAIR && yT < 3.5;
    if (landing) {
      const { x: cx, z: cz, r, A, B } = STAIR;
      const zA = cz - Math.sin(A) * r, xB = cx + Math.cos(B) * r;
      edge(xl, zb, xl, zA, false);
      edge(xB, zf, xr, zf, true);
      // the landing: a slice of floor from the top step round to the front walkway
      const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, r, A, B, false); s.lineTo(0, 0);
      const lg = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2).translate(cx, yT - T, cz);
      K.worldUV(mesh(lg, M.beam).geometry);
      // a railing along its open edge, from the newel to the front walkway
      const L = Math.hypot(xB - cx, zf - cz), n = Math.max(2, Math.round(L / 0.15)), ry = Math.atan2(-(zf - cz), xB - cx);
      for (let i = 1; i < n; i++) balusters.keep.push([cx + (xB - cx) * i / n, yT, cz + (zf - cz) * i / n]);
      for (const [hy, hh, hd] of [[yT + RH, 0.05, 0.06], [yT + 0.08, 0.025, 0.02]]) {
        const g = new THREE.BoxGeometry(L, hh, hd).rotateY(ry).translate((cx + xB) / 2, hy, (cz + zf) / 2);
        mesh(g, hy > yT + 0.5 ? rail : iron, false, hy > yT + 0.5 ? undefined : { cast: false });
      }
    } else {
      edge(xl, zb, xl, zf, false);
      edge(xl, zf, xr, zf, true);
    }
    edge(xl, zb, xr, zb, false); edge(xr, zb, xr, zf, true);
    // bookcases up here along the back wall (the side walls keep their windows and paintings)
    if (ROSE && ROSE.y - ROSE.r - 0.2 < y1Cases) {
      caseRun({ axis: 'x', a0: -X, a1: ROSE.x - ROSE.r - 0.3, wall: ZB, dir: 1, y0: yT, y1: y1Cases, rowH: SHELF });
      caseRun({ axis: 'x', a0: ROSE.x + ROSE.r + 0.3, a1: X, wall: ZB, dir: 1, y0: yT, y1: y1Cases, rowH: SHELF });
    } else caseRun({ axis: 'x', a0: -X, a1: X, wall: ZB, dir: 1, y0: yT, y1: y1Cases, rowH: SHELF });
  }
  if (tier === 'library') gallery(3.12, H - 0.15);
  if (tier === 'hall') { gallery(3.12, 5.45); gallery(5.62, H - 0.05); }

  // ---------------------------------------------------------------- the new front of the room
  if (big) {
    // the Great Hall: a long run of bookcases down the left wall, past the fireplace. The Study and
    // the Library: two bookcases like the first, side by side along the left wall
    if (tier === 'hall') caseRun({ axis: 'z', a0: 2.95, a1: zF - 0.1, wall: -X, dir: 1, y0: 0, y1: 2.9, rowH: SHELF });
    else {
      caseRun({ axis: 'z', a0: 4.75, a1: 6.2, wall: -X, dir: 1, y0: 0, y1: 2.05, rowH: 0.6 });
      caseRun({ axis: 'z', a0: 3.05, a1: 4.55, wall: -X, dir: 1, y0: 0, y1: 2.05, rowH: 0.6 });
    }
    // the doors
    const DW = 1.6, DH = tier === 'hall' ? 2.75 : 2.55;
    const door = arch(new THREE.Shape(), 0, 0, DW + 0.22, DH + 0.11); door.holes = [arch(new THREE.Path(), 0, 0, DW, DH)];
    mesh(new THREE.ExtrudeGeometry(door, { depth: 0.08, bevelEnabled: false, curveSegments: 24 }).rotateY(Math.PI).translate(0, 0, zF - 0.01), M.trim, true);
    const leaf = arch(new THREE.Shape(), 0, 0, DW, DH);
    mesh(new THREE.ExtrudeGeometry(leaf, { depth: 0.04, bevelEnabled: false, curveSegments: 24 }).rotateY(Math.PI).translate(0, 0, zF - 0.005), M.caseDark, true);
    for (const sx of [-1, 1]) {
      // raised panels and a brass ring pull on each leaf
      for (const [py, ph] of [[0.25, 0.9], [1.3, 0.85]]) box(DW / 2 - 0.2, ph, 0.03, M.caseSide, sx * DW / 4, py + ph / 2, zF - 0.05, true);
      const ring = mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 24), M.brass, true, { cast: false }); ring.position.set(sx * 0.12, 1.15, zF - 0.06);
    }
    box(0.02, DH - DW / 2, 0.035, M.trim, 0, (DH - DW / 2) / 2, zF - 0.05, true);

    // a rolling ladder on a brass rail along the left lower bookcase
    if (tier === 'hall') {
      const from = G.children.length;
      const zL = 3.55, rx = -X + 0.42;
      const rg = new THREE.CylinderGeometry(0.012, 0.012, zF - 3.0, 10).rotateX(Math.PI / 2).translate(rx, 2.62, (zF + 3.0) / 2);
      mesh(rg, M.brass, false, { cast: false });
      // (leaning back against the rail: its top hooks over the rail, its feet out on the floor)
      const L = new THREE.Group(); G.add(L); L.position.set(rx + 0.03 + 2.72 * Math.sin(0.24), 0, zL); L.rotation.z = 0.24;
      for (const sz of [-1, 1]) { const s = K.box(0.04, 2.72, 0.05, M.caseSide, 0.0, 1.36, sz * 0.22, L); s.castShadow = true; }
      for (let y = 0.28; y < 2.6; y += 0.29) { const r = K.box(0.05, 0.03, 0.44, M.caseShelf, 0.0, y, 0, L); r.castShadow = true; }
      for (const sz of [-1, 1]) { const w = K.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 14).rotateZ(Math.PI / 2), M.brass, L); w.position.set(0, 0.03, sz * 0.22); }
      L.updateMatrixWorld(true);
      aside(from);
    }

    // a spiral stair up to the gallery, in the front-left corner
    if (STAIR) {
      const from = G.children.length;
      const { x: cx, z: cz, r } = STAIR, n = 18, rise = 3.12 / n, a0 = STAIR.A - Math.PI * 1.75;
      // (the newel runs on up through the landing to carry its railing)
      const NH = 3.12 + 0.95;
      K.mesh(new THREE.CylinderGeometry(0.06, 0.07, NH, 14).translate(cx, NH / 2, cz), M.iron, G);
      K.mesh(new THREE.SphereGeometry(0.07, 14, 10).translate(cx, NH + 0.04, cz), M.brass, G);
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = a0 + i * (Math.PI * 1.75 / n);
        const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, r, 0, Math.PI * 1.75 / n + 0.02, false); s.lineTo(0, 0);
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).rotateY(a).translate(cx, (i + 1) * rise, cz);
        mesh(g, M.caseShelf);
        const ea = a + Math.PI * 1.75 / n / 2;
        pts.push(new THREE.Vector3(cx + Math.cos(ea) * (r - 0.03), (i + 1) * rise + 0.9, cz - Math.sin(ea) * (r - 0.03)));
        const post = new THREE.CylinderGeometry(0.008, 0.008, 0.9, 6).translate(cx + Math.cos(ea) * (r - 0.03), (i + 1) * rise + 0.45, cz - Math.sin(ea) * (r - 0.03));
        mesh(post, M.iron, false, { cast: false });
      }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.02, 8, false), M.brass, false, { cast: false });
      aside(from);
    }
  }

  // a long reading table down the hall's nave, with green banker's lamps
  if (tier === 'hall') {
    const from = G.children.length;
    const tz0 = 6.2, tz1 = 8.8, tw = 1.0;
    box(tw, 0.06, tz1 - tz0, M.caseShelf, 0, 0.76, (tz0 + tz1) / 2);
    box(tw - 0.12, 0.08, tz1 - tz0 - 0.12, M.caseDark, 0, 0.69, (tz0 + tz1) / 2);
    for (const [sx, z] of [[-1, tz0 + 0.12], [1, tz0 + 0.12], [-1, tz1 - 0.12], [1, tz1 - 0.12], [-1, (tz0 + tz1) / 2], [1, (tz0 + tz1) / 2]]) box(0.08, 0.68, 0.08, M.caseDark, sx * (tw / 2 - 0.08), 0.34, z);
    const shade = K.std({ color: '#1f5a3a', roughness: 0.25, metalness: 0.1, emissive: '#66d28f', emissiveIntensity: 0 });
    shade.userData.lampShade = true;
    for (const z of [6.75, 8.25]) {
      for (const sx of [-1, 1]) {
        const lx = sx * 0.22;
        K.mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.025, 20).translate(lx, 0.802, z), M.brass, G);
        K.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 8).translate(lx, 0.94, z), M.brass, G);
        const sh = K.mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(lx, 1.08, z), shade, G);
        sh.material.side = THREE.DoubleSide;
      }
      // a few books lying open between the lamps
      box(0.32, 0.03, 0.23, M.paper, 0, 0.805, z + 0.02);
    }
    glows.push({ mat: shade, k: 1.8 });
    // chairs along the table
    if (MOD.deskchair) for (const [x, z, ry] of [[-0.75, 6.9, Math.PI / 2], [0.75, 7.6, -Math.PI / 2], [-0.75, 8.2, Math.PI / 2]]) {
      const c = MOD.deskchair.clone(true); c.position.set(x, 0, z); c.rotation.y = ry; c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); G.add(c);
    }
    aside(from);
  }

  // ---------------------------------------------------------------- chandeliers
  // the study's chandelier hangs from a long chain in a taller room; more of them down a longer one
  const chain = (x, z, y0) => { const g = new THREE.CylinderGeometry(0.011, 0.011, top - y0, 6).translate(x, (top + y0) / 2, z); mesh(g, M.brass, true, { cast: false }); };
  if (big) chain(0, 0.05, 2.97);
  const hangs = tier === 'library' ? [[0, 4.6, 4.3]] : tier === 'hall' ? [[0, 3.6, 4.6], [0, 6.2, 4.6], [0, 8.8, 4.6]] : [];
  const glowTex = K.glowTex;
  for (const [x, z, y] of hangs) {
    if (MOD.chandelier) {
      const c = MOD.chandelier.clone(true); c.position.set(x, y, z); c.scale.setScalar(1.05); G.add(c);
      c.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    }
    chain(x, z, y + 0.908 * 1.05);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffcf8a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.scale.set(1.4, 1.4, 1); sp.position.set(x, y + 0.35, z); G.add(sp); sp.userData.dyn = true; glows.push({ sprite: sp });
  }
  // light for the new parts of the room: one lamp per two chandeliers (each light costs every
  // pixel a little), and a soft fill high up so the galleries aren't lost in the dark by day
  if (big) {
    const at = tier === 'library' ? [[0, 4.6, 4.6]] : [[0, 4.6, 5.0], [0, 8.6, 5.0]];
    for (const [x, z, y] of at) { const l = new THREE.PointLight('#ffc27a', 0, tier === 'hall' ? 9 : 8, 1.6); l.position.set(x, y, z); G.add(l); lights.push({ l, kind: 'chand' }); }
    const hi = new THREE.PointLight('#ffe2bd', 0, tier === 'hall' ? 16 : 11, 1.2); hi.position.set(0.4, H - 0.6, midZ); G.add(hi); lights.push({ l: hi, kind: 'high' });
  }

  // ---------------------------------------------------------------- the books on all those shelves
  const baluster = new THREE.LatheGeometry([[0.0, 0], [0.018, 0], [0.018, 0.04], [0.01, 0.06], [0.009, 0.4], [0.02, 0.5], [0.009, 0.6], [0.009, 0.9], [0.015, 0.92], [0.0, 0.95]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const instB = (list, isCut) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(baluster, iron, list.length);
    const m4 = new THREE.Matrix4();
    list.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); im.setMatrixAt(i, m4); });
    im.castShadow = false; im.receiveShadow = false; G.add(im); mark(im, isCut);
  };
  instB(balusters.keep, false); instB(balusters.cut, true);

  // ---------------------------------------------------------------- the bookcase wall, in the bigger rooms
  // (so the arched case doesn't stand alone on a long bare wall): a carved gilt cartouche over the arch,
  // and a pair of brass candle sconces either side of the case, lit after dark
  if (big) {
    const gilt = K.std({ color: '#c9a04f', metalness: 0.9, roughness: 0.3 });
    const wz = ZB + 0.012, cy = 2.5;
    const field = mesh(new THREE.CircleGeometry(0.2, 48).scale(1.35, 1, 1), K.std({ map: K.canvasTex(K.plateTex('Ex Libris', 512, 128), { repeat: false }), roughness: 0.4, metalness: 0.5 }), false, { cast: false });
    field.position.set(0, cy, wz + 0.02);
    const ring = mesh(new THREE.TorusGeometry(0.2, 0.016, 10, 64).scale(1.35, 1, 1), gilt, false); ring.position.set(0, cy, wz + 0.02);
    const ring2 = mesh(new THREE.TorusGeometry(0.228, 0.007, 8, 64).scale(1.35, 1, 1), gilt, false); ring2.position.set(0, cy, wz + 0.015);
    // scroll volutes either side, a shell crest on top and acanthus drops below
    for (const sx of [-1, 1]) {
      const vol = mesh(new THREE.TorusGeometry(0.055, 0.013, 8, 24, Math.PI * 1.6), gilt, false); vol.position.set(sx * 0.33, cy - 0.02, wz + 0.02); vol.rotation.z = sx > 0 ? -0.6 : Math.PI + 0.6;
      const pts = [[sx * 0.26, cy - 0.12], [sx * 0.33, cy - 0.2], [sx * 0.3, cy - 0.3], [sx * 0.24, cy - 0.33]].map(([x, y]) => new THREE.Vector3(x, y, wz + 0.02));
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.011, 8, false), gilt, false);
    }
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.15 + 0.7 * (i / 6));
      const rib = mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.12, 8), gilt, false);
      rib.position.set(Math.cos(a) * 0.07, cy + 0.22 + Math.sin(a) * 0.05, wz + 0.02); rib.rotation.z = a - Math.PI / 2;
    }
    // the sconces: a backplate, a curving arm, a drip cup, a candle and a flame
    const wax = K.std({ color: '#f1e8d6', roughness: 0.6 });
    for (const sx of [-1, 1]) {
      const x = sx * 1.16, y = 1.72;
      box(0.09, 0.2, 0.02, gilt, x, y, wz + 0.01, false);
      const arm = [[0, -0.04, 0.01], [0, -0.09, 0.07], [0, -0.03, 0.14], [0, 0.05, 0.15]].map(([dx, dy, dz]) => new THREE.Vector3(x + dx, y + dy, wz + dz));
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arm), 20, 0.009, 8, false), gilt, false);
      const cup = mesh(new THREE.CylinderGeometry(0.045, 0.02, 0.025, 24), gilt, false); cup.position.set(x, y + 0.06, wz + 0.15);
      const candle = mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.16, 16), wax, false); candle.position.set(x, y + 0.15, wz + 0.15);
      const flameM = K.std({ color: '#ffcf80', emissive: '#ffb347', emissiveIntensity: 0.25, roughness: 1 });
      const fl = mesh(new THREE.SphereGeometry(0.012, 12, 8).scale(0.8, 1.9, 0.8), flameM, false, { cast: false }); fl.position.set(x, y + 0.25, wz + 0.15);
      glows.push({ mat: flameM, k: 4 });
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: '#ffb866', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
      sp.scale.set(0.42, 0.42, 1); sp.position.set(x, y + 0.25, wz + 0.17); sp.userData.dyn = true; G.add(sp); glows.push({ sprite: sp });
    }
  }

  // ---------------------------------------------------------------- keeping the sun out of the corners
  // The walls throw their shadow from their inner faces, so along every edge where a lit wall met the
  // ceiling or the next wall the shadow started a hair too late and a bright orange seam of sun showed
  // (TJ, Dec 19). These sheets stand inside the thickness of the window wall, the front wall and the
  // ceiling and run past the corners. No camera draws them (layer 2 is for shadows only).
  {
    const sm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const seal = (g) => { const m = mesh(g, sm, false, { cast: true, recv: false }); m.layers.set(2); m.userData.seal = true; return m; };
    const s = new THREE.Shape(); rect(s, ZB - 0.2, -0.1, zF + 0.2, H + 0.06);
    s.holes = [rect(new THREE.Path(), WIN.z0, WIN.y0, WIN.z1, WIN.y1), ...UPWIN.map((w) => arch(new THREE.Path(), w.z, w.y0, w.w, w.h))];
    seal(new THREE.ShapeGeometry(s, 40).rotateY(-Math.PI / 2).translate(-X - 0.05, 0, 0));
    const f = gable(X + 0.2); if (FRONTWIN) f.holes = [arch(new THREE.Path(), 0, FRONTWIN.y0, FRONTWIN.w, FRONTWIN.h)];
    seal(new THREE.ShapeGeometry(f, 40).translate(0, 0, zF + 0.05));
    if (!DIM.vault) seal(new THREE.PlaneGeometry(X * 2 + 0.4, len + 0.4).rotateX(-Math.PI / 2).translate(0, H + 0.05, midZ));
  }

  // ---------------------------------------------------------------- fused, then handed back
  K.mergeGroup(G, cut);
  for (const sub of cutaways) K.mergeGroup(sub, []);
  return {
    group: G, cut, plinth, tier, cutaways, doorArt, famDoor, slots: slots.sort((p, q) => p.order[0] - q.order[0] || p.order[1] - q.order[1] || p.order[2] - q.order[2]),
    dims: { x: X, zB: ZB, zF, H, top },
    setLight(L, night) {
      for (const { l, kind } of lights) l.intensity = kind === 'chand' ? L.chand * 1.25 : (night ? 0.5 : 3.2) * (tier === 'hall' ? 1.5 : 1);
      for (const g of glows) {
        if (g.sprite) g.sprite.visible = L.chand > 0;
        if (g.mat) g.mat.emissiveIntensity = night ? g.k : 0.25;
      }
    },
    dispose() {
      K.scene.remove(G);
      G.traverse((o) => { if (o.isMesh || o.isInstancedMesh) { o.geometry.dispose(); } if (o.isLight && o.dispose) o.dispose(); });
    },
  };
}

// cloth spines with gold bands at the head and foot (tinted per book): for books seen from afar
export function spineTex(K) {
  const [c, x] = K.mkCanvas(64, 256);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 256);
  const r = K.rng(3);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`; x.fillRect(r() * 64, r() * 256, 1 + r() * 2, 1); }
  const sh = x.createLinearGradient(0, 0, 64, 0);
  sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(0.25, 'rgba(255,255,255,.1)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.4)');
  x.fillStyle = sh; x.fillRect(0, 0, 64, 256);
  x.fillStyle = '#e9c97a';
  x.fillRect(0, 22, 64, 5); x.fillRect(0, 32, 64, 2); x.fillRect(0, 222, 64, 2); x.fillRect(0, 229, 64, 5);
  x.fillRect(22, 90, 20, 70);
  return c;
}
// the vault: deep square coffers with a gilt rosette in each
function cofferTex(K) {
  const [c, x] = K.mkCanvas(128, 128);
  x.fillStyle = '#d9c3a0'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#b89b74'; x.fillRect(14, 14, 100, 100);
  x.fillStyle = '#9a7d58'; x.fillRect(24, 24, 80, 80);
  x.fillStyle = '#7c6143'; x.fillRect(30, 30, 68, 68);
  const g = x.createLinearGradient(14, 14, 114, 114); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
  x.fillStyle = g; x.fillRect(14, 14, 100, 100);
  x.fillStyle = '#d8b25e'; x.beginPath(); x.arc(64, 64, 11, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#a8843c'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.beginPath(); x.arc(64 + Math.cos(a) * 12, 64 + Math.sin(a) * 12, 4, 0, Math.PI * 2); x.fill(); }
  return c;
}
