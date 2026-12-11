/* Tomestead · snow that looks like snow: one surface for every drift, cap and snowman (cool shading in
   the hollows, a fine grain, and glints that catch the light and twinkle as the view moves), soft drift
   shapes that thin and droop at their edges instead of white slabs, and lumpy packed-snow spheres. */

// one snow surface for everything: a matte Lambert (cheap) with the grain and glints added in the shader.
// `sparkle` is shared by every snow material, so day and night set it once (setSparkle).
const sparkle = { value: 1.1 };
export function setSparkle(night) { sparkle.value = night ? 0.55 : 1.1; }
export function snowMat(THREE, opts = {}) {
  const m = new THREE.MeshLambertMaterial(Object.assign({ color: '#eef2f8' }, opts));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSparkle = sparkle;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnowW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 snowW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          snowW = instanceMatrix * snowW;
        #endif
        vSnowW = (modelMatrix * snowW).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vSnowW; uniform float uSparkle;
        float snowHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float snowNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(snowHash(i), snowHash(i + vec3(1,0,0)), f.x), mix(snowHash(i + vec3(0,1,0)), snowHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(snowHash(i + vec3(0,0,1)), snowHash(i + vec3(1,0,1)), f.x), mix(snowHash(i + vec3(0,1,1)), snowHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // soft cool patches and a fine grain, so it isn't one flat white
          float n = snowNoise(vSnowW * 6.0) * 0.6 + snowNoise(vSnowW * 23.0) * 0.4;
          diffuseColor.rgb *= mix(vec3(0.86, 0.9, 0.98), vec3(1.0), smoothstep(0.25, 0.75, n));
          // glints: a few ice crystals in each small cell catch the light, and which ones changes as you move
          vec3 cell = floor(vSnowW * 220.0);
          vec3 V = normalize(cameraPosition - vSnowW);
          float g = snowHash(cell + floor(V * 9.0) * 7.31);
          totalEmissiveRadiance += vec3(0.95, 0.97, 1.0) * smoothstep(0.988, 0.998, g) * uSparkle;
        }`);
  };
  m.customProgramCacheKey = () => 'tomestead-snow' + (opts.alphaMap ? '-a' : '') + (opts.vertexColors ? '-c' : '');
  return m;
}

// a soft drift lying on a flat surface (or draped over a round top: `arc` = its radius), w × d, about h
// deep in the middle: it thickens in from the edges, rises and dips a little, and the very edge droops
// just over the side. Its base is y = 0 (the top of the arc for an arched one).
export function snowCap(THREE, w, d, h, seed = 1, arc = 0) {
  const nx = Math.max(6, Math.min(40, Math.round(w / 0.025))), nz = Math.max(6, Math.min(70, Math.round(d / 0.025)));
  const rad = Math.max(0.01, Math.min(w, d) * 0.38);
  const noise = (x, z) => 0.5 + 0.22 * Math.sin(x * 23 + seed * 3.1) * Math.cos(z * 19 + seed) + 0.16 * Math.sin((x - z) * 61 + seed * 5.3) + 0.08 * Math.sin(z * 113 + x * 7 + seed);
  const pos = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    // a rounded outline (a superellipse), wobbling a little, never a square with corners
    let a = 2 * (i / nx) - 1, b = 2 * (j / nz) - 1;
    const wob = 1 + 0.06 * Math.sin(Math.atan2(b, a) * 5 + seed * 2.3);
    const rr = Math.pow(Math.abs(a) ** 4 + Math.abs(b) ** 4, 0.25) * wob;
    if (rr > 1) { a /= rr; b /= rr; }
    const edgeR = Math.min(1, rr);
    const x = a * w / 2 * 1.04, z = b * d / 2 * 1.04;
    const m = (1 - edgeR) * Math.min(w, d) / 2 * 1.6;
    const t = Math.min(1, m / rad), prof = t * t * (3 - 2 * t);
    let y = h * (0.1 + 0.9 * prof) * (0.75 + 0.5 * noise(x, z));
    if (m < 1e-6) y = -h * 0.3;                                    // the lip droops just over the edge
    if (arc) {
      const ax = Math.min(Math.abs(x), arc * 0.85);
      const base = Math.sqrt(arc * arc - ax * ax) - arc;              // the curve of the top
      y = base + y * Math.max(0, 1 - (ax / arc) ** 2 * 1.3);          // thinner as it slides off the sides
    }
    pos.push(x, y, z);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1;
    idx.push(a, c, b, b, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// packed snow: a sphere (or dome) pushed in and out a little, so a snowball isn't a perfect ball.
// Only the part above `floor` (in the geometry's own units) moves, so a dome still sits flat.
export function lumpy(geo, amt = 0.04, seed = 1, floor = -Infinity) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y <= floor) continue;
    const l = Math.hypot(x, y, z) || 1, nx = x / l, ny = y / l, nz = z / l;
    const k = 1 + amt * (Math.sin(nx * 7 + seed) * Math.cos(nz * 6 + seed * 2) * 0.6 + Math.sin(ny * 11 + nx * 5 + seed * 3) * 0.4);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  p.needsUpdate = true; geo.computeVertexNormals();
  return geo;
}

// a drift heaped round a tree trunk or a post: a low bell that meets the ground at a flat angle (no rim)
export function snowMound(THREE, seed = 1) {
  const pts = [];
  for (let i = 0; i <= 14; i++) { const r = i / 14; pts.push(new THREE.Vector2(r, (1 - r * r) ** 2)); }
  const g = lumpy(new THREE.LatheGeometry(pts.reverse(), 24), 0.14, seed, 0.03);
  // shaded to meet the snow on the ground at its foot, brighter only where it heaps up
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = 0.74 + 0.16 * Math.min(1, Math.max(0, p.getY(i))); col[i * 3] = k * 0.97; col[i * 3 + 1] = k * 0.98; col[i * 3 + 2] = k; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
