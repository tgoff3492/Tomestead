/* Tomestead · a portrait gallery of your top authors, on the free stretch of the right wall above the
   display case: gilt oval frames, each portrait painted in oils (the same treatment as the room's
   landscapes, which also keeps low-resolution photos looking right), a brass plate with the name and
   dates beneath. Tap a portrait for "About the author". No photo: a cameo silhouette.
   Cottage: four, two stacked over two (TJ, Dec 16). Study and up: two rows of three. The name plates
   are big enough to read from the room: the name on one line, the dates under it. */
export function buildPortraits(K, tier, authors) {
  const { THREE, M } = K;
  const G = new THREE.Group(); G.userData.dyn = true; K.scene.add(G);
  const X = 2.985, Z0 = 1.85;
  const four = tier === 'study';
  const gapZ = four ? 0.62 : 0.6, cols = four ? [-0.5, 0.5] : [-1, 0, 1];
  const rows = four ? [2.36, 1.5] : [2.34, 1.48];
  const W = 0.34, H = 0.44;
  const PW = 0.4, PH = 0.1;                  // the name plate (was 0.3 × 0.05 with name and dates on one line)
  const slots = [];
  rows.forEach((y) => cols.forEach((k) => slots.push({ y, z: Z0 + k * gapZ })));
  const list = authors.slice(0, slots.length);
  const items = [];
  const spots = [];
  // the inside of each picture light's hood: warm, glowing after dark
  const glowM = new THREE.MeshStandardMaterial({ color: '#3a2c1a', emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.6, });
  const faceMats = [];
  // the picture light's fan of light on the wall: brightest just under the hood, spreading and fading down
  const fanM = (() => {
    // drawn pixel by pixel as a cone: tight under the hood, widening and fading as it falls, and gone
    // well before every edge of the plane (no lit rectangle on the wall)
    const S = 256, hy = 40, [c, x] = K.mkCanvas(S, S), img = x.createImageData(S, S), d = img.data;
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
      const dx = Math.abs(px - S / 2), dy = py - hy;
      const v = dy < 0 ? Math.exp(-((dy / 9) ** 2)) : Math.max(0, 1 - dy / (S - hy - 8)) ** 1.6;
      const wdt = 22 + Math.max(0, dy) * 0.55;
      const edge = Math.max(0, 1 - (dx / (S / 2)) ** 4);
      const a = v * Math.exp(-((dx / wdt) ** 2)) * edge, o = (py * S + px) * 4;
      d[o] = 255; d[o + 1] = 200; d[o + 2] = 135; d[o + 3] = Math.round(255 * Math.min(1, a));
    }
    x.putImageData(img, 0, 0);
    return new THREE.MeshBasicMaterial({ map: K.canvasTex(c, { repeat: false }), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  })();
  // the frames' gilt: the room's gold, a little less mirror-like, so no frame flares white or goes black
  // depending on what it happens to reflect
  const frameGold = M.gold.clone(); frameGold.color.set('#9c7434'); frameGold.roughness = 0.4; frameGold.metalness = 0.9; frameGold.envMapIntensity = 0.65;
  // an oval, with texture coordinates running 0…1 across it
  const ovalGeo = (w, h) => {
    const s = new THREE.Shape(); s.absellipse(0, 0, w / 2, h / 2, 0, Math.PI * 2, false);
    const g = new THREE.ShapeGeometry(s, 48);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    uv.needsUpdate = true;
    return g;
  };
  list.forEach((a, i) => {
    const s = slots[i];
    const P = new THREE.Group(); G.add(P);
    P.position.set(X, s.y, s.z); P.rotation.y = -Math.PI / 2;     // facing into the room
    // the gilt frame: an oval ring with a bead inside
    const ring = new THREE.Shape(); ring.absellipse(0, 0, W / 2 + 0.045, H / 2 + 0.045, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absellipse(0, 0, W / 2, H / 2, 0, Math.PI * 2, true); ring.holes = [hole];
    K.mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 48 }), frameGold, P, { cast: false, recv: false });   // (the window's shadow edge never slices a frame in two)
    const bead = new THREE.Shape(); bead.absellipse(0, 0, W / 2 + 0.006, H / 2 + 0.006, 0, Math.PI * 2, false);
    const bh = new THREE.Path(); bh.absellipse(0, 0, W / 2 - 0.004, H / 2 - 0.004, 0, Math.PI * 2, true); bead.holes = [bh];
    const bm = K.mesh(new THREE.ExtrudeGeometry(bead, { depth: 0.042, bevelEnabled: false, curveSegments: 48 }), M.brass, P, { cast: false, recv: false }); bm.position.z = -0.002;
    // a small crest at the top
    const top = K.mesh(new THREE.SphereGeometry(0.018, 14, 10), frameGold, P, { cast: false, recv: false }); top.position.set(0, H / 2 + 0.06, 0.03);
    // the portrait
    const mat = K.std({ map: K.canvasTex(cameo(K, a.name), { repeat: false }), roughness: 0.62 });
    faceMats.push(mat);
    const face = K.mesh(ovalGeo(W, H), mat, P, { cast: false, recv: false });   // no window-light shadow cut across a face
    face.position.z = 0.012;
    face.userData = { author: a, dyn: true };
    // a brass plate with the name and dates
    const years = a.born ? `${a.born}–${a.died || ''}` : '';
    const plate = K.mesh(new THREE.PlaneGeometry(PW, PH), K.std({ map: K.canvasTex(namePlate(K, a.name, years), { repeat: false }), roughness: 0.6, metalness: 0.15 }), P, { cast: false, recv: false });
    // clear below the frame, and standing a little off the wall. (Its top edge used to run up behind the
    // oval, so the plate looked set into it: TJ, Dec 19)
    plate.position.set(0, -H / 2 - 0.053 - 0.022 - PH / 2, 0.012);
    plate.userData = { author: a, dyn: true };
    const back = K.mesh(new THREE.BoxGeometry(PW - 0.004, PH - 0.004, 0.011), M.brass, P, { cast: false, recv: false }); back.position.set(0, plate.position.y, 0.0058);
    items.push(face);
    // a brass picture light above the frame: a wall plate, a swan-neck arm and a hood with a warm strip
    // of light under it (lit after dark)
    const yL = H / 2 + 0.15;
    const plateM = K.mesh(new THREE.BoxGeometry(0.07, 0.045, 0.012), M.brass, P, { cast: false }); plateM.position.set(0, yL, 0.006);
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 8, 16, Math.PI / 2), M.brass); arm.rotation.y = -Math.PI / 2; arm.position.set(0, yL - 0.07, 0.012); arm.rotation.z = 0; P.add(arm);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 20), M.brass); hood.rotation.z = Math.PI / 2; hood.position.set(0, yL, 0.085);
    // the lit slot along the underside of the shade, seen as a thin warm line
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.022), glowM); slot.position.set(0, yL - 0.021, 0.085);
    P.add(hood, slot);
    for (const sx of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.006, 20), M.brass); cap.rotation.z = Math.PI / 2; cap.position.set(sx * 0.121, yL, 0.085); P.add(cap); }
    // (no real spotlight: one a few centimetres from the canvas burned a hot crescent into the top of each
    // face and a white blot on the wall under the hood. After dark the portrait glows evenly with its own
    // colours, and a soft fan of warm light spreads down the wall)
    const FH = 1.0, fan = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.55, FH), fanM); fan.position.set(0, yL - 0.02 - FH * (0.5 - 40 / 256), 0.003); fan.renderOrder = 2; P.add(fan);
    spots.push(fan);
    if (a.photo) K.loadImg(a.photo, true).then((img) => { if (!img) return; const old = mat.map; mat.map = K.canvasTex(oilPortrait(K, img), { repeat: false }); if (mat.emissiveMap === old) mat.emissiveMap = mat.map; mat.needsUpdate = true; old.dispose(); K.kick(); });
  });
  // one generous tap target over the whole gallery
  if (list.length) {
    const ys = list.map((_, i) => slots[i].y);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.1, Math.max(...ys) - Math.min(...ys) + H + 0.35, gapZ * cols.length), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(X - 0.05, (Math.max(...ys) + Math.min(...ys)) / 2, Z0); hit.userData.station = 'authors'; G.add(hit);
  }
  G.traverse((o) => { o.userData.dyn = true; });
  const yMid = rows.reduce((a, b) => a + b, 0) / rows.length;
  return {
    group: G, items, count: list.length,
    station: { p: [1.05, 1.7, Z0], t: [2.95, yMid - 0.03, Z0], w: gapZ * cols.length + 0.1, h: rows[0] - rows[1] + H + 0.5, max: 2.6 },
    pin: [2.9, Math.max(...rows) + 0.42, Z0],
    // picture lights: on after dark, off by day (the room is bright enough then)
    setLight(night) {
      for (const f of spots) f.visible = night;
      // the portrait itself, lit by the picture light: its own colours glowing softly and evenly
      for (const m of faceMats) {
        if (night) { m.emissive.set('#ffd9a8'); m.emissiveMap = m.map; m.emissiveIntensity = 0.42; }
        else { m.emissive.set('#000000'); m.emissiveIntensity = 0; }
        m.needsUpdate = true;
      }
      glowM.emissiveIntensity = night ? 2.2 : 0; glowM.color.set(night ? '#ffe2b0' : '#5a4428');
      K.kick && K.kick();
    },
    dispose() { K.scene.remove(G); glowM.dispose(); fanM.map.dispose(); fanM.dispose(); frameGold.dispose(); G.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material && o.material.map && o.material !== M.gold && o.material !== M.brass && o.material !== frameGold && o.material !== fanM) { o.material.map.dispose(); o.material.dispose(); } } }); },
  };
}

// the brass plate under a portrait: the name large on the first line (shrunk only if it won't fit), the
// dates smaller under it; engraved dark on polished brass with a fine border, so it reads on a phone
function namePlate(K, name, years) {
  const w = 1024, h = 256, [c, x] = K.mkCanvas(w, h);
  const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d9bb78'); gr.addColorStop(0.55, '#bd9550'); gr.addColorStop(1, '#8f6c30');
  x.fillStyle = gr; x.beginPath(); x.roundRect(3, 3, w - 6, h - 6, 22); x.fill();
  x.strokeStyle = 'rgba(70,45,15,.55)'; x.lineWidth = 4; x.beginPath(); x.roundRect(18, 18, w - 36, h - 36, 14); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 3; x.beginPath(); x.moveTo(30, 9); x.lineTo(w - 30, 9); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1e1105';
  let fs = years ? 118 : 128;
  const font = (n) => `${n}px "IM Fell English", Georgia, serif`;
  x.font = font(fs);
  while (fs > 56 && x.measureText(name).width > w - 90) { fs -= 4; x.font = font(fs); }
  x.shadowColor = 'rgba(255,240,200,.45)'; x.shadowOffsetY = 2;
  x.fillText(name, w / 2, years ? h * 0.42 : h / 2 + 4);
  if (years) { x.font = `italic ${72}px "IM Fell English", Georgia, serif`; x.fillStyle = '#3a2610'; x.fillText(years, w / 2, h * 0.76); }
  x.shadowColor = 'transparent';
  return c;
}

// a photo turned into a small oil painting: soft underpainting, a few thousand brushstrokes in the
// photo's own colours, warm varnish, a vignette and the weave of the canvas
function oilPortrait(K, img) {
  // finer than before (the gallery is seen close up on phones): a bigger canvas, a sharper
  // underpainting and more, smaller strokes, so the face stays recognisable
  const w = 512, h = 662, SW = 128, SH = 166;
  const [c, x] = K.mkCanvas(w, h);
  const [s, sx] = K.mkCanvas(SW, SH);
  const fit = (ctx, cw, ch) => { const k = Math.max(cw / img.naturalWidth, ch / img.naturalHeight); const iw = img.naturalWidth * k, ih = img.naturalHeight * k; ctx.drawImage(img, (cw - iw) / 2, (ch - ih) / 2 - ch * 0.04, iw, ih); };
  fit(sx, SW, SH);
  let px = null; try { px = sx.getImageData(0, 0, SW, SH).data; } catch { px = null; }
  // underpainting: the picture itself, softened a little
  x.imageSmoothingQuality = 'high';
  if ('filter' in x) x.filter = 'blur(1.5px)';
  fit(x, w, h);
  if ('filter' in x) x.filter = 'none';
  if (px) {
    const r = K.rng(7);
    x.lineCap = 'round';
    for (let i = 0; i < 9000; i++) {
      const u = r(), v = r(), ix = Math.min(SW - 1, Math.floor(u * SW)), iy = Math.min(SH - 1, Math.floor(v * SH)), o = (iy * SW + ix) * 4;
      const lum = (px[o] + px[o + 1] + px[o + 2]) / 3;
      x.strokeStyle = `rgba(${px[o]},${px[o + 1]},${px[o + 2]},${0.42})`;
      x.lineWidth = 1.6 + r() * (lum > 140 ? 3 : 2.4);
      const a = (r() - 0.5) * 1.2 + (u - 0.5) * 0.8, L = 4 + r() * 9;
      const cx = u * w, cy = v * h;
      x.beginPath(); x.moveTo(cx - Math.cos(a) * L / 2, cy - Math.sin(a) * L / 2); x.lineTo(cx + Math.cos(a) * L / 2, cy + Math.sin(a) * L / 2); x.stroke();
    }
  }
  // warm varnish and a dark vignette, like an old portrait
  x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(214,176,120,0.32)'; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'source-over';
  const vg = x.createRadialGradient(w / 2, h * 0.42, w * 0.2, w / 2, h / 2, w * 0.72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(25,14,6,0.65)');
  x.fillStyle = vg; x.fillRect(0, 0, w, h);
  weave(K, x, w, h);
  return c;
}
// no photo: a painted monogram, the author's initials in gilt on a deep oil-dark ground (one of four
// library colours, chosen by the name), with a laurel of two sprays and a fine gilt rule, like a bookplate
function cameo(K, name) {
  const w = 320, h = 414;
  const [c, x] = K.mkCanvas(w, h);
  let hsh = 0; for (const ch of String(name || '')) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
  const grounds = [['#5a1a22', '#2a0a0e'], ['#1f3d2e', '#0c1c14'], ['#1d2a48', '#0b1222'], ['#3e1f3a', '#1a0c19']][hsh % 4];
  const bg = x.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h / 2, w * 0.75); bg.addColorStop(0, grounds[0]); bg.addColorStop(1, grounds[1]);
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  // brushy oil texture
  const r = K.rng(hsh % 97 + 1);
  for (let i = 0; i < 900; i++) { x.strokeStyle = `rgba(${r() < 0.5 ? '255,235,200' : '0,0,0'},${0.03 + r() * 0.04})`; x.lineWidth = 1 + r() * 3; const px = r() * w, py = r() * h, a = r() * 6.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 14, py + Math.sin(a) * 14); x.stroke(); }
  const gold = x.createLinearGradient(0, h * 0.25, 0, h * 0.6); gold.addColorStop(0, '#f3d892'); gold.addColorStop(0.5, '#c99a45'); gold.addColorStop(1, '#8a6224');
  const initials = String(name || '').split(/\s+/).filter(Boolean).map((p) => p[0]).filter((ch) => /\p{L}/u.test(ch)).slice(0, 2).join('').toUpperCase() || '·';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `${initials.length > 1 ? 124 : 160}px "IM Fell English", Georgia, serif`;
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 8; x.shadowOffsetY = 3;
  x.fillStyle = gold; x.fillText(initials, w / 2, h * 0.43);
  x.shadowColor = 'transparent';
  // the laurel: two curving sprays of leaves meeting under the letters
  x.fillStyle = '#c99a45'; x.strokeStyle = '#c99a45'; x.lineWidth = 2;
  for (const sx of [-1, 1]) {
    x.beginPath(); x.moveTo(w / 2 + sx * 6, h * 0.68); x.quadraticCurveTo(w / 2 + sx * 95, h * 0.66, w / 2 + sx * 118, h * 0.43); x.stroke();
    for (let i = 1; i <= 7; i++) {
      const t = i / 8, px = w / 2 + sx * (6 + t * 112 - t * t * 20), py = h * 0.68 - t * t * h * 0.24;
      for (const side of [-1, 1]) { x.save(); x.translate(px, py); x.rotate(sx * (-0.4 - t * 1.1) + side * 0.55); x.beginPath(); x.ellipse(0, -9, 3.5, 9, 0, 0, 7); x.fill(); x.restore(); }
    }
  }
  x.strokeStyle = 'rgba(214,170,90,.7)'; x.lineWidth = 2; x.strokeRect(14, 14, w - 28, h - 28);
  x.lineWidth = 1; x.strokeRect(21, 21, w - 42, h - 42);
  weave(K, x, w, h);
  return c;
}
function weave(K, x, w, h) {
  const r = K.rng(3);
  // faint and not too fine: a tight grid shimmers (moiré) when the portrait is small on a phone
  x.globalAlpha = 0.035; x.fillStyle = '#000';
  for (let y = 0; y < h; y += 5) x.fillRect(0, y, w, 1);
  for (let i = 0; i < w; i += 5) x.fillRect(i, 0, 1, h);
  x.globalAlpha = 0.05; for (let i = 0; i < 600; i++) { x.fillStyle = r() > 0.5 ? '#fff' : '#000'; x.fillRect(r() * w, r() * h, 2, 2); }
  x.globalAlpha = 1;
}
