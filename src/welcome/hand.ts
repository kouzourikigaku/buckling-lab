// 指さす手。つるんとした人形のような形を、丸い棒をなめらかに溶け合わせて(距離関数)作る。
// 原点 = 人さし指の先の球の中心。+Y が手首の向き、+Z が手の甲の向き。右手
import * as THREE from 'three';

/** 指先の球の半径 */
export const TIP = 0.46;
type P3 = [number, number, number];
type Field = (x: number, y: number, z: number) => number;
/** 太さの変わる丸い棒 */
const cap = (a: P3, b: P3, ra: number, rb: number): Field => (x, y, z) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
};
const melt = (p: number, q: number, k: number) => {
  const h = Math.max(k - Math.abs(p - q), 0) / k;
  return Math.min(p, q) - h * h * k * 0.25;
};
const index = cap([0, 0, 0], [-0.12, 2.5, 0], TIP, 0.5);
const fist = [-0.82, -1.42, -1.95].map((x, i): Field => {
  const y = [2.3, 2.42, 2.68][i], r = [0.42, 0.41, 0.36][i];
  const f1 = cap([x, y, 0.02], [x * 0.9, 3.4, 0], r, 0.45);
  const f2 = cap([x, y, 0.02], [x, y + 0.1, -0.5], r, r);
  return (a, b, c) => melt(f1(a, b, c), f2(a, b, c), 0.15);
});
const palm1 = cap([-0.35, 3.1, 0], [-0.6, 4.1, -0.02], 0.56, 0.6);
const palm2 = cap([-1.35, 3.2, 0], [-0.95, 4.1, -0.02], 0.55, 0.58);
const thumb1 = cap([-0.1, 3.75, -0.02], [0.52, 3.15, -0.06], 0.45, 0.42);
const thumb2 = cap([0.52, 3.15, -0.06], [0.6, 2.35, -0.02], 0.42, 0.38);
const shape: Field = (x, y, z) => {
  let fs = fist[0](x, y, z);
  fs = melt(fs, fist[1](x, y, z), 0.14);
  fs = melt(fs, fist[2](x, y, z), 0.14);
  let d = melt(palm1(x, y, z), palm2(x, y, z), 0.5);
  d = melt(d, fs, 0.4);
  d = melt(d, index(x, y, z), 0.26);
  return melt(d, melt(thumb1(x, y, z), thumb2(x, y, z), 0.2), 0.3);
};

/** 距離関数を面に起こす(サーフェスネット) */
function surface(f: Field, lo: P3, hi: P3, s: number) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / s) + 1);
  const id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  const at = new Int32Array(v.length).fill(-1);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) v[id(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const g = C.map((c) => v[id(i + c[0], j + c[1], k + c[2])]);
        let m = 0;
        const p = [0, 0, 0];
        for (const [a, b] of E)
          if (g[a] < 0 !== g[b] < 0) {
            const t = g[a] / (g[a] - g[b]);
            m++;
            for (let q = 0; q < 3; q++) p[q] += C[a][q] + (C[b][q] - C[a][q]) * t;
          }
        if (!m) continue;
        at[id(i, j, k)] = pos.length / 3;
        pos.push(lo[0] + (i + p[0] / m) * s, lo[1] + (j + p[1] / m) * s, lo[2] + (k + p[2] / m) * s);
      }
  const D = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const c = id(i, j, k);
        for (let a = 0; a < 3; a++) {
          const u = v[c] < 0, w = v[c + D[a]] < 0;
          if (u === w) continue;
          const x = D[(a + 1) % 3], y = D[(a + 2) % 3];
          const q = [at[c], at[c - x], at[c - x - y], at[c - y]];
          if (!u) q.reverse();
          idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        }
      }
  const nor = new Float32Array(pos.length);
  const e = 0.01;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz);
    nor[i] = gx / l;
    nor[i + 1] = gy / l;
    nor[i + 2] = gz / l;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}
const lathe = (p: [number, number][]) => new THREE.LatheGeometry(p.map((a) => new THREE.Vector2(...a)), 64);

/** 白い手袋の手と、紫の袖 */
export function makeHand() {
  const ring: [number, number][] = [];
  for (let i = 0; i <= 32; i++) {
    const a = -Math.PI / 2 + (i / 32) * Math.PI;
    ring.push([0.72 + 0.3 * Math.cos(a), 4.62 + 0.3 * Math.sin(a)]);
  }
  const parts: [THREE.BufferGeometry, string][] = [
    [surface(shape, [-2.6, -0.6, -1.2], [1.3, 4.9, 0.9], 0.05), '#ffffff'],
    [lathe([[0.001, 4.32], ...ring, [0.001, 4.92]]), '#ffffff'],
    [lathe([[0.001, 4.8], [0.66, 4.8], [0.68, 5.2], [0.72, 8], [0.8, 24]]), '#6d28d9'],
  ];
  const g = new THREE.Group();
  parts.forEach(([geo, color], i) => {
    const o = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.45 }));
    o.castShadow = o.receiveShadow = true;
    if (i) {
      o.position.x = -0.78;
      o.scale.set(1.05, 1, 0.84);
    }
    g.add(o);
  });
  return g;
}
