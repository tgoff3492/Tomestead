import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Fuse the still pieces of a hand-built decoration (the Christmas tree, the wreath, the snowman…)
// into one mesh per material. Each separate mesh is its own draw call, twice over with shadows, and
// a few hundred of them made the opening glide stutter on phones.
// Pieces are left alone when they carry userData of their own (other than `dyn`), are hidden, or are
// instanced. A group that carries userData (e.g. `cut`, which lifts away in the dollhouse) keeps its
// own pieces: they fuse among themselves inside it, so it can still be shown, hidden or moved whole.
const KEEP = ['position', 'normal', 'uv', 'color'];
const own = (o) => Object.keys(o.userData).some((k) => k !== 'dyn');
export function fuseStill(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.visible || own(o)) return;
    if (o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length) return;
    let home = root;
    for (let p = o.parent; p && p !== root; p = p.parent) { if (!p.visible) return; if (own(p)) { home = p; break; } }
    const attrs = KEEP.filter((k) => o.geometry.attributes[k]).map((k) => k + o.geometry.attributes[k].itemSize).join();
    const key = [home.uuid, o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, attrs].join('|');
    if (!buckets.has(key)) buckets.set(key, { home, list: [] });
    buckets.get(key).list.push(o);
  });
  const rel = new THREE.Matrix4(), inv = new THREE.Matrix4();
  for (const { home, list } of buckets.values()) {
    if (list.length < 2) continue;
    inv.copy(home.matrixWorld).invert();
    const geos = list.map((o) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
      rel.multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(rel);
      if (rel.determinant() < 0) flip(g);     // a mirrored piece: keep its faces pointing out
      g.clearGroups();
      return g;
    });
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const m = new THREE.Mesh(merged, list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.renderOrder = list[0].renderOrder;
    if (root.userData.dyn) m.userData.dyn = true;
    home.add(m);
    for (const o of list) o.parent.remove(o);
  }
  // drop the groups that are now empty
  const empty = [];
  root.traverse((o) => { if (o !== root && !o.isMesh && !o.isLight && !o.isPoints && !o.isLine && !o.children.length && !own(o)) empty.push(o); });
  for (const o of empty) o.parent.remove(o);
  return root;
}
// swap the 2nd and 3rd corner of every triangle (non-indexed geometry)
function flip(g) {
  for (const a of Object.values(g.attributes)) {
    const n = a.itemSize, arr = a.array;
    for (let i = 0; i + 3 * n <= arr.length; i += 3 * n) for (let k = 0; k < n; k++) { const t = arr[i + n + k]; arr[i + n + k] = arr[i + 2 * n + k]; arr[i + 2 * n + k] = t; }
  }
}
