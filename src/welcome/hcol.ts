// H形の柱1本(足元が原点)。両端が回れる棒として曲げる
import * as THREE from 'three';

const NT = 40;

export class HCol {
  group = new THREE.Group();
  /** 上端の位置 */
  top: [number, number] = [0, 0];
  private parts: { geo: THREE.BufferGeometry; base: Float32Array; side: number }[];
  private key = '';

  constructor(m: THREE.Material) {
    // フランジ2枚とウェブ
    this.parts = [1, -1, 0].map((side) => {
      const geo = new THREE.BoxGeometry(1, 1, 1, NT, 1, 1);
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      this.group.add(o);
      return { geo, base: new Float32Array(geo.attributes.position.array), side };
    });
  }

  /** th = 端の傾き、L = 長さ、b = フランジの幅、d = 全体の奥行き、tf・tw = フランジ・ウェブの厚み */
  set(th: number, L: number, b: number, d: number, tf: number, tw: number) {
    const key = [th, L, b, d].map((v) => v.toFixed(4)).join();
    if (key === this.key) return;
    this.key = key;
    const X = [0], Y = [0];
    for (let i = 1; i <= NT; i++) {
      const a = th * Math.cos((Math.PI * (i - 0.5)) / NT);
      X[i] = X[i - 1] + (Math.sin(a) * L) / NT;
      Y[i] = Y[i - 1] + (Math.cos(a) * L) / NT;
    }
    for (const { geo, base, side } of this.parts) {
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const j = Math.round((base[i * 3] + 0.5) * NT);
        const a = th * Math.cos((Math.PI * j) / NT);
        const o = base[i * 3 + 1] * (side ? b : tw);
        p.setXYZ(i, X[j] + o * Math.cos(a), Y[j] - o * Math.sin(a), side ? (side * (d - tf)) / 2 - base[i * 3 + 2] * tf : -base[i * 3 + 2] * (d - 2 * tf));
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    }
    this.top = [X[NT], Y[NT]];
  }
}
