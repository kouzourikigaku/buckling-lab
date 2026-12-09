import * as THREE from 'three';
import { bearingStiffener } from '../physics/bearing.ts';
import type { BearingInput } from '../physics/bearing.ts';
import { ShowBase, arrow, label, ramp, setArrow } from './kit.ts';

/*
 * 応用編 A4「集中荷重と支点上補剛材」。I桁の端の支点まわり。
 * 場面: 0 現象(補剛材なしで腹板が支点の上でつぶれる)/ 1 補剛材を柱とみる / 2 有効断面 / 3 有効座屈長と断面二次半径 / 4 決まりごと / 5 実験室。形は誇張した模式図。
 */

export type LabA4 = BearingInput;

const X0 = -1.2;
const X1 = 6;
const HW = 2.6;
const TW = 0.05;
const TF = 0.1;
const BF = 1.4;
const TS = 0.07;
const BS = (BF - TW) / 2;
const STRIP = 0.36; // 有効な腹板の幅(片側、誇張)
const STEEL = new THREE.Color('#a9b8cc');
const HOT = new THREE.Color('#e11d48');

export class StageA4Show extends ShowBase {
  lab: LabA4 = { h: 2000, tw: 11, bs: 200, ts: 19, sy: 235, P: 1500 };
  private webMat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.35, roughness: 0.5, side: THREE.DoubleSide });
  private web: THREE.Mesh;
  private webBase: Float32Array;
  private stiffs: { m: THREE.Mesh; base: Float32Array; side: number }[] = [];
  private stiffMat = new THREE.MeshStandardMaterial({ color: '#6d28d9', metalness: 0.3, roughness: 0.5 });
  private strip = new THREE.Group();
  private stripMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', transparent: true, opacity: 0.55, depthWrite: false });
  private reaction = arrow('#0b6fc2');
  private flanges: THREE.Mesh[] = [];
  /** 実験室の寸法の倍率(既定の寸法 h 2000・tw 11・bs 200・ts 19 で 1) */
  private k = { hy: 1, tw: 1 };
  private topMat = new THREE.MeshStandardMaterial({ color: '#8392a8', metalness: 0.35, roughness: 0.5, transparent: true });
  private loads = [0.8, 2.2, 3.6, 5].map(() => arrow('#1f2a44'));
  private tags: THREE.Sprite[] = [];
  private tagLe = label('le = 桁高の 1/2', '#0b6fc2', 2.2, true);

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(-1.9);
    this.scene.fog = null;
    const g = new THREE.BoxGeometry(X1 - X0, HW, TW, 120, 50, 1);
    g.translate((X0 + X1) / 2, HW / 2, 0);
    this.webBase = (g.attributes.position.array as Float32Array).slice();
    this.web = new THREE.Mesh(g, this.webMat);
    this.scene.add(this.web);
    const fm = new THREE.MeshStandardMaterial({ color: '#8392a8', metalness: 0.35, roughness: 0.5 });
    for (const y of [-TF / 2, HW + TF / 2]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, TF, BF), y > 0 ? this.topMat : fm);
      this.flanges.push(f);
      f.position.set((X0 + X1) / 2, y, 0);
      this.scene.add(f);
    }
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 1.1), new THREE.MeshStandardMaterial({ color: '#334155' }));
    shoe.position.set(0, -TF - 0.125, 0);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.55, 1.6), new THREE.MeshStandardMaterial({ color: '#b8c2d0' }));
    pier.position.set(0, -0.35 - 0.775, 0);
    this.scene.add(shoe, pier);
    for (const side of [1, -1]) {
      const sg = new THREE.BoxGeometry(TS, HW, BS, 1, 50, 1);
      sg.translate(0, HW / 2, side * (TW / 2 + BS / 2));
      const m = new THREE.Mesh(sg, this.stiffMat);
      this.stiffs.push({ m, base: (sg.attributes.position.array as Float32Array).slice(), side });
      this.scene.add(m);
      const s = new THREE.Mesh(new THREE.BoxGeometry(STRIP * 2, HW, 0.012), this.stripMat);
      s.position.set(0, HW / 2, side * (TW / 2 + 0.008));
      this.strip.add(s);
    }
    this.scene.add(this.strip);
    this.reaction.scale.set(2, 1, 2);
    this.scene.add(this.reaction);
    for (const a of this.loads) {
      a.scale.set(1.3, 1, 1.3);
      this.scene.add(a);
    }
    for (const [t, x] of [
      ['12t', -STRIP / 2],
      ['12t', STRIP / 2],
    ] as const) {
      const s = label(t, '#b45309', 0.8, true);
      s.scale.multiplyScalar(0.7);
      s.position.set(x * 1.6, HW + 0.35, 0.55);
      this.tags.push(s);
      this.scene.add(s);
    }
    this.tagLe.scale.multiplyScalar(0.7);
    this.tagLe.position.set(-0.9, HW * 0.75, 0.9);
    this.scene.add(this.tagLe);
  }

  /** crip: 補剛材なしの腹板のつぶれ、col: 補剛材と有効な腹板が柱として面の外へ曲がる量 */
  private shape(crip: number, col: number, stiff: boolean) {
    const p = this.web.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = this.webBase[i * 3];
      const y = this.webBase[i * 3 + 1];
      const u = y / HW;
      const near = Math.exp(-((x / 0.7) ** 2));
      const w = crip * near * Math.sin(Math.PI * u) * (1.3 - u) + col * Math.exp(-((x / 0.9) ** 2)) * Math.sin(Math.PI * u);
      p.setZ(i, this.webBase[i * 3 + 2] + w);
    }
    p.needsUpdate = true;
    this.web.geometry.computeVertexNormals();
    for (const s of this.stiffs) {
      s.m.visible = stiff;
      const q = s.m.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < q.count; i++) q.setZ(i, s.base[i * 3 + 2] + col * Math.sin((Math.PI * s.base[i * 3 + 1]) / HW));
      q.needsUpdate = true;
      s.m.geometry.computeVertexNormals();
    }
    this.strip.children.forEach((c) => (c.position.z = Math.sign(c.position.z) * ((TW * this.k.tw) / 2 + 0.008) + col));
    const a = Math.min(1, (Math.abs(crip) + Math.abs(col)) / 0.25);
    this.webMat.color.copy(STEEL).lerp(HOT, a * 0.4);
  }

  private forces(P: number) {
    const L = 0.4 + 0.9 * P;
    setArrow(this.reaction, 0, -0.3 - L, L, 1.05);
    const top = HW * this.k.hy;
    [0.8, 2.2, 3.6, 5].forEach((x, i) => setArrow(this.loads[i], x, top + TF + 0.2 + 0.25 + 0.35 * P, -(0.25 + 0.35 * P), 0));
  }

  /** 寸法を絵に反映する(厚さ・幅は誇張したまま、既定の寸法との比で伸び縮み) */
  private dims(l?: LabA4) {
    const hy = l ? l.h / 2000 : 1;
    const tw = l ? l.tw / 11 : 1;
    const bs = l ? l.bs / 200 : 1;
    const ts = l ? l.ts / 19 : 1;
    const lw = l ? bearingStiffener(l).lw / 264 : 1;
    this.k = { hy, tw };
    this.web.scale.set(1, hy, tw);
    for (const st of this.stiffs) st.m.scale.set(ts, hy, bs);
    this.strip.children.forEach((c) => {
      c.scale.set(lw, hy, 1);
      c.position.y = (HW * hy) / 2;
    });
    const fz = l ? (2 * l.bs + l.tw) / 411 : 1;
    this.flanges.forEach((f) => (f.scale.z = fz));
    this.flanges[1].position.y = HW * hy + TF / 2;
  }

  protected tick() {
    const s = this.sceneIndex;
    const c = this.clock;
    const sway = Math.sin(c * 0.25) * 6;
    this.strip.visible = false;
    this.tags.forEach((t) => (t.visible = false));
    this.tagLe.visible = false;
    this.dims(s === 5 ? this.lab : undefined);
    this.topMat.opacity = s === 2 ? 0.25 : 1;
    this.topMat.depthWrite = s !== 2;
    if (s === 0) {
      const t = this.cyc(14);
      const P = ramp(t, 1, 7) * (1 - ramp(t, 12, 13.5));
      this.shape(0.45 * ramp(t, 5, 8) * (1 - ramp(t, 12, 13.5)), 0, false);
      this.forces(P);
      this.caption = t < 5 ? '桁の端は支承の上に載る。桁が受けた荷重は、支点の反力としてこの一点に集まる' : t < 12 ? '補剛材がないと、支点の真上の腹板が局所的につぶれるように波打つ' : '';
      this.look(2.2, 1.0, 5.2, 3.0, 28 + sway, 14);
    } else if (s === 1) {
      const t = this.cyc(14);
      const P = ramp(t, 3, 8) * (1 - ramp(t, 12, 13.5));
      this.shape(0, 0, true);
      this.strip.visible = t > 8;
      this.forces(P);
      this.caption = t < 3 ? '支点の真上に、腹板の両側から垂直補剛材を溶接する' : t < 8 ? '反力は補剛材に流れ込む。補剛材は、上下に押される短い柱' : '柱の断面は、補剛材と、そのまわりの腹板の一部(黄色)';
      this.look(1.6, 1.0, 4.4, 2.8, 30 + sway, 14);
    } else if (s === 2) {
      this.shape(0, 0, true);
      this.strip.visible = true;
      this.tags.forEach((t) => (t.visible = true));
      this.forces(0);
      this.loads.forEach((a) => (a.visible = false));
      this.reaction.visible = false;
      this.caption = '柱として数える腹板は、補剛材の取付部から両側に腹板厚の 12 倍まで';
      this.look(0, 1.6, 2.2, 2.0, 30 + sway * 0.5, 62);
    } else if (s === 3) {
      const t = this.cyc(14);
      const p = ramp(t, 2, 7) * (1 - ramp(t, 12, 13.5));
      this.shape(0, 0.22 * p, true);
      this.strip.visible = true;
      this.tagLe.visible = true;
      this.forces(0.5 + 0.6 * p);
      this.caption = t < 12 ? '柱が座屈するなら、腹板の面の外へ曲がる。曲がりは腹板の中心線まわり' : '';
      this.look(0.6, 1.1, 3.6, 2.8, 70 + sway * 0.5, 12);
    } else if (s === 4) {
      this.shape(0, 0, true);
      this.forces(0.6);
      this.caption = '支点上の補剛材は両側に対称に、フランジの両縁まで延ばし、フランジと溶接する';
      this.look(1.2, 1.0, 4.0, 2.8, 36 + sway, 18);
    } else {
      const v = bearingStiffener(this.lab);
      const u = Math.min(1.5, v.use);
      this.strip.visible = true;
      this.shape(0, u > 1 ? 0.15 + 0.1 * Math.sin(c * 1.6) : 0.03 * u, true);
      this.forces(Math.min(1.2, u));
      this.caption = u > 1 ? '支点反力が、補剛材の柱の限界を超えている' : `支点反力は、補剛材の柱の限界の ${Math.round(u * 100)}%`;
      const hh = HW * this.k.hy;
      this.look(1.6, hh * 0.4, 4.4, Math.max(2.8, hh * 1.05), 30 + sway, 14);
    }
  }
}
