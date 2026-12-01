import * as THREE from 'three';
import { ALLOW, H_POS, spacingCheck } from '../physics/web.ts';
import type { Grade } from '../physics/web.ts';
import { writeStressColor } from './common.ts';
import { SurfGrid } from './stage5.ts';
import { ShowBase, arrow, label, placeArrow, ramp } from './kit.ts';

/** 腹板の高さ b(絵の単位)。桁は x の向きに長く、腹板は xy の面、z が面の外 */
export const B = 2;
const TF = 0.1;
const BF = 0.9;
const STEEL = new THREE.Color('#9aa7ba');
const BLUE = '#1d4ed8';
const ORANGE = '#ea580c';
const MARK = '#6d28d9';
const INK = '#1f2a44';

function tag(text: string, color: string, size = 0.7, wide = 1, bg = true) {
  const s = label(text, color, wide, bg);
  s.scale.multiplyScalar(size);
  return s;
}

/** 腹板の形と色の指定 */
export interface WebLook {
  /** 波の大きさ(絵の単位): 一様な圧縮・曲げ・せん断の形。関数ならパネルの中央の x で決める */
  comp?: number;
  bend?: number | ((x: number) => number);
  shear?: number | ((x: number) => number);
  /** せん断の向き: +1 は「\」の向きに引張(しわの山もこの向き)、-1 は「/」 */
  dirAt?: (x: number) => number;
  /** 応力の色: 一様な圧縮/σy、曲げの縁の応力/σy(x で変えるなら関数) */
  sComp?: number;
  sBend?: number | ((x: number) => number);
  /** 桁全体のたわみ(下向きを正) */
  sag?: (x: number) => number;
}

/** sin(πz)(1 − z)^p の最大値(形をそろえるため) */
const normP = (p: number) => {
  let m = 0;
  for (let i = 1; i < 60; i++) {
    const z = i / 60;
    m = Math.max(m, Math.sin(Math.PI * z) * (1 - z) ** p);
  }
  return m;
};
const N15 = normP(1.5);
const N05 = normP(0.5);

/**
 * I形の桁: 上下のフランジ、腹板(波打つ面と格子の線)、垂直補剛材(手前 +z)、水平補剛材(奥 −z)。
 * xs = 垂直補剛材の位置(両端を含む)、hs = 水平補剛材の位置(圧縮フランジからの b に対する割合)
 */
class Girder {
  group = new THREE.Group();
  L = 0;
  xs: number[] = [];
  hs: number[] = [];
  private web!: THREE.Mesh;
  private webBase!: Float32Array;
  private grid!: SurfGrid;
  private flanges: { m: THREE.Mesh; base: Float32Array; sign: number }[] = [];
  private vPool: THREE.Mesh[] = [];
  private hPool: THREE.Mesh[] = [];
  private vMat = new THREE.MeshStandardMaterial({ color: '#7d8aa3', metalness: 0.45, roughness: 0.5, emissive: '#1d4ed8', emissiveIntensity: 0 });
  private hMat = new THREE.MeshStandardMaterial({ color: '#7d8aa3', metalness: 0.45, roughness: 0.5, emissive: MARK, emissiveIntensity: 0 });
  private webMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.55, side: THREE.DoubleSide });
  private flMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.5 });

  constructor(L: number) {
    this.build(L);
  }

  build(L: number) {
    if (Math.abs(L - this.L) < 1e-6) return;
    this.L = L;
    for (const o of [this.web, this.grid?.lines, ...this.flanges.map((f) => f.m)]) if (o) this.group.remove(o);
    const nx = Math.max(24, Math.round(L * 16));
    const geo = new THREE.PlaneGeometry(L, B, nx, 32);
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    this.web = new THREE.Mesh(geo, this.webMat);
    this.webBase = (geo.attributes.position.array as Float32Array).slice();
    this.grid = new SurfGrid(L, B, Math.max(4, Math.round(L * 3)), 6);
    this.flanges = [];
    for (const sign of [1, -1]) {
      const g = new THREE.BoxGeometry(L + 0.04, TF, BF, nx, 1, 1);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
      const m = new THREE.Mesh(g, this.flMat);
      m.position.y = sign * (B / 2 + TF / 2);
      this.flanges.push({ m, base: (g.attributes.position.array as Float32Array).slice(), sign });
    }
    this.group.add(this.web, this.grid.lines, ...this.flanges.map((f) => f.m));
  }

  /** 垂直補剛材(両端を含む)と水平補剛材を置く */
  setStiff(xs: number[], hs: number[] = []) {
    this.xs = xs;
    this.hs = hs;
    while (this.vPool.length < xs.length) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.045, B, 0.32), this.vMat);
      this.vPool.push(m);
      this.group.add(m);
    }
    this.vPool.forEach((m, i) => {
      m.visible = i < xs.length;
      if (m.visible) m.position.set(xs[i], 0, 0.17);
    });
    while (this.hPool.length < 2) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.045, 0.26), this.hMat);
      this.hPool.push(m);
      this.group.add(m);
    }
    this.hPool.forEach((m, i) => {
      m.visible = i < hs.length;
      if (m.visible) {
        m.scale.x = this.L;
        m.position.set(0, B / 2 - hs[i] * B, -0.14);
      }
    });
  }

  /** 補剛材を光らせる(v: 垂直 = 圧縮の柱として、h: 水平) */
  glow(v: number, h = 0) {
    this.vMat.emissiveIntensity = 0.7 * v;
    this.hMat.emissiveIntensity = 0.7 * h;
  }

  /** パネル(垂直補剛材の間)と、水平補剛材で分けた区画 */
  private cell(x: number, y: number) {
    const xs = this.xs.length >= 2 ? this.xs : [-this.L / 2, this.L / 2];
    let i = 0;
    while (i < xs.length - 2 && x > xs[i + 1]) i++;
    const x0 = xs[i];
    const a = xs[i + 1] - x0;
    const eta = (B / 2 - y) / B;
    const hs = [0, ...this.hs, 1];
    let j = 0;
    while (j < hs.length - 2 && eta > hs[j + 1]) j++;
    const e0 = hs[j];
    const e1 = hs[j + 1];
    return { xi: Math.max(0, Math.min(1, (x - x0) / a)), a, xc: x0 + a / 2, eta, e0, e1, h: (e1 - e0) * B, z: Math.max(0, Math.min(1, (eta - e0) / (e1 - e0))) };
  }

  /** 面の外へのずれ w(x, y) */
  w(x: number, y: number, L: WebLook) {
    const c = this.cell(x, y);
    const PI = Math.PI;
    let w = 0;
    const sz = Math.sin(PI * c.z);
    const bend = typeof L.bend === 'function' ? L.bend(c.xc) : L.bend;
    const shear = typeof L.shear === 'function' ? L.shear(c.xc) : L.shear;
    if (L.comp) {
      const m = Math.max(1, Math.round(c.a / c.h));
      w += L.comp * sz * Math.sin(m * PI * c.xi);
    }
    if (bend) {
      const c0 = 1 - 2 * c.e0; // 区画の上の縁の応力(縁の応力に対する割合)
      if (c0 > 0) {
        const whole = c.e1 > 0.5;
        const f = whole ? (sz * (1 - c.z) ** 1.5) / N15 : (sz * (1 - c.z) ** 0.5) / N05;
        const g = this.hs.length === 0 ? 1 : this.hs.length === 1 ? 0.4 : 0.25;
        const m = Math.max(1, Math.round(c.a / (0.7 * (whole ? c.h : c.h * 1.6))));
        w += bend * g * f * Math.sin(m * PI * c.xi);
      }
    }
    if (shear) {
      const dir = L.dirAt ? L.dirAt(c.xc) : 1;
      const lam = 1.15 * Math.min(c.a, c.h);
      const g = this.hs.length === 0 ? 1 : 0.7;
      w += shear * g * Math.sin(PI * c.xi) * sz * Math.sin((2 * PI * (c.xi * c.a - dir * c.z * c.h)) / lam + PI / 2) * 1.3;
    }
    return w;
  }

  update(L: WebLook, mix = 1) {
    const sag = L.sag ?? (() => 0);
    const sb = (x: number) => (typeof L.sBend === 'function' ? L.sBend(x) : (L.sBend ?? 0));
    const sc = L.sComp ?? 0;
    // 腹板
    const p = this.web.geometry.attributes.position as THREE.BufferAttribute;
    const col = this.web.geometry.attributes.color as THREE.BufferAttribute;
    const arr = col.array as Float32Array;
    for (let i = 0; i < p.count; i++) {
      const x = this.webBase[i * 3];
      const y = this.webBase[i * 3 + 1];
      p.setXYZ(i, x, y - sag(x), this.w(x, y, L));
      writeStressColor(arr, i * 3, sc + sb(x) * ((2 * y) / B), mix, STEEL);
    }
    p.needsUpdate = true;
    col.needsUpdate = true;
    this.web.geometry.computeVertexNormals();
    this.grid.update(
      (u, v) => this.w((u - 0.5) * this.L, (v - 0.5) * B, L) + 0.004,
      undefined,
      (u) => -sag((u - 0.5) * this.L),
    );
    // フランジ(上 = 曲げの圧縮、下 = 引張)
    for (const f of this.flanges) {
      const fp = f.m.geometry.attributes.position as THREE.BufferAttribute;
      const fa = (f.m.geometry.attributes.color as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < fp.count; i++) {
        const x = f.base[i * 3];
        fp.setY(i, f.base[i * 3 + 1] - sag(x));
        writeStressColor(fa, i * 3, sc + f.sign * sb(x) * 1.05, mix, STEEL);
      }
      fp.needsUpdate = true;
      f.m.geometry.attributes.color.needsUpdate = true;
    }
    this.vPool.forEach((m) => (m.position.y = -sag(m.position.x)));
  }
}

/** 実験室の入力 */
export interface Lab8 {
  grade: Grade;
  bt: number;
  ab: number;
  nh: 0 | 1 | 2;
  sigma: number;
  tau: number;
}

/** 実験室の数値(腹板の高さ b = 2000mm として、t = b/bt) */
export function lab8Values(l: Lab8) {
  const b = 2000;
  const t = b / l.bt;
  const a = l.ab * b;
  return { b, t, a, ...spacingCheck(l.sigma, l.tau, a, b, t, l.nh) };
}

export const LAB8_0: Lab8 = { grade: 'SM490Y', bt: 120, ab: 1, nh: 0, sigma: 150, tau: 60 };

export class Stage8Show extends ShowBase {
  lab: Lab8 = LAB8_0;
  /** 相関の場面の点(σ/σcr, τ/τcr)。横の欄のグラフが毎フレーム読む */
  pt = { x: 0, y: 0, on: false };
  private gir = new Girder(12);
  private arrows: THREE.Group[] = [];
  private nArrow = 0;
  private tags: Record<string, THREE.Sprite> = {};
  private outline: THREE.LineLoop;
  private elem: THREE.LineLoop;
  private bands: THREE.Mesh[] = [];
  private supports: THREE.Mesh[] = [];
  private point: THREE.Mesh;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(-1.75);
    this.scene.add(this.gir.group);
    const mk = (k: string, text: string, color: string, size = 0.75, wide = 1.2) => {
      const s = tag(text, color, size, wide);
      s.visible = false;
      s.userData.base = s.scale.clone();
      this.tags[k] = s;
      this.scene.add(s);
    };
    mk('flange', 'フランジ', INK, 0.8, 1.2);
    mk('web', '腹板', INK, 0.8, 0.8);
    mk('vst', '垂直補剛材', INK, 0.8, 1.6);
    mk('hst', '水平補剛材', MARK, 0.8, 1.6);
    mk('a', 'a(補剛材の間隔)', MARK, 0.75, 2.2);
    mk('b', 'b(フランジの間)', MARK, 0.75, 2.2);
    mk('t', 't = 腹板の厚さ', INK, 0.7, 2);
    mk('panel', 'パネル', MARK, 1, 1);
    mk('comp', '圧縮', BLUE, 0.75, 0.8);
    mk('tens', '引張', ORANGE, 0.75, 0.8);
    mk('k', '', MARK, 0.9, 2.6);
    mk('load', '荷重', INK, 0.75, 0.8);
    mk('flat', '引張側は波打たない', ORANGE, 0.7, 2.4);
    mk('band', '斜めの引張の帯', ORANGE, 0.75, 2);
    mk('pt', '照査する点', MARK, 0.75, 1.6);
    const loop = (color: string) => {
      const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color, depthTest: false }));
      l.renderOrder = 5;
      l.visible = false;
      this.scene.add(l);
      return l;
    };
    this.outline = loop(MARK);
    this.elem = loop(INK);
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 3), new THREE.MeshStandardMaterial({ color: '#64748b' }));
      this.supports.push(s);
      this.scene.add(s);
    }
    this.point = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshStandardMaterial({ color: MARK, emissive: MARK, emissiveIntensity: 0.7 }));
    this.scene.add(this.point);
    this.setScene(0);
  }

  /** 狭い画面(スマホの縦)では、横に長い桁を斜めから寄って見る */
  protected look(cx: number, cy: number, hw: number, hh: number, az = 10, el = 8) {
    if (this.aspect < 1.2 && hw > 3.5) super.look(cx, cy - 0.2, hw * 0.85, hh, az + 16, el + 4);
    else super.look(cx, cy, hw, hh, az, el);
  }

  // ---- 部品の置き方 ----
  private arr(x: number, y: number, z: number, dx: number, dy: number, color: string) {
    if (this.nArrow >= this.arrows.length) {
      const g = arrow(color);
      g.scale.set(0.7, 1, 0.7);
      this.arrows.push(g);
      this.scene.add(g);
    }
    const g = this.arrows[this.nArrow++];
    const m = (g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    if (m.userData.c !== color) {
      m.color.set(color);
      m.emissive.set(color);
      m.userData.c = color;
    }
    placeArrow(g, x, y, z, dx, dy);
  }
  /** 札を置く。size = 札の大きさの倍率(引いた絵では大きく) */
  private put(k: string, x: number, y: number, z = 0.3, size = 1) {
    const s = this.tags[k];
    s.visible = true;
    s.scale.copy(s.userData.base).multiplyScalar(size * (this.aspect < 1.2 ? 1.3 : 1));
    s.position.set(x, y, z);
    return s;
  }
  private setText(k: string, text: string) {
    const s = this.tags[k];
    if (s.userData.text === text) return;
    const n = tag(text, MARK, 0.9, 2.6);
    n.visible = s.visible;
    this.scene.remove(s);
    this.scene.add(n);
    n.userData.text = text;
    n.userData.base = n.scale.clone();
    this.tags[k] = n;
  }
  private rect(l: THREE.LineLoop, x0: number, y0: number, x1: number, y1: number, z = 0.02) {
    const p = l.geometry.attributes.position as THREE.BufferAttribute;
    p.setXYZ(0, x0, y0, z);
    p.setXYZ(1, x1, y0, z);
    p.setXYZ(2, x1, y1, z);
    p.setXYZ(3, x0, y1, z);
    p.needsUpdate = true;
    l.visible = true;
  }

  /** 1枚のパネル(幅 a)の左右の縁に、力の分布の矢印。kind: 一様な圧縮・曲げ・せん断 */
  private edgeLoads(kind: 'comp' | 'bend' | 'shear', a: number, amt: number) {
    if (amt < 0.02) return;
    const n = 7;
    for (const side of [-1, 1]) {
      const xe = (side * a) / 2;
      if (kind === 'shear') {
        // 右の縁は下向き、左は上向き、上の縁は左向き、下は右向き(「\」の向きに引張)
        this.arr(xe + side * 0.4, side > 0 ? 0.7 : -0.7, 0, 0, -side * 1.4 * amt, '#6d28d9');
        this.arr(side > 0 ? 0.6 : -0.6, side * (B / 2 + 0.32), 0, -side * 1.2 * amt, 0, '#6d28d9');
        continue;
      }
      for (let i = 0; i < n; i++) {
        const y = B / 2 - ((i + 0.5) / n) * B;
        const s = kind === 'comp' ? 1 : (2 * y) / B; // 圧縮を正
        const len = 0.75 * amt * Math.abs(s);
        if (len < 0.05) continue;
        if (s > 0) this.arr(xe + side * (len + 0.08), y, 0, -side * len, 0, BLUE);
        else this.arr(xe + side * 0.08, y, 0, side * len, 0, ORANGE);
      }
    }
  }

  /** パネルの中の 45° の小さな四角と、主応力の矢印(dir = +1: 「\」が引張) */
  private element(cx: number, cy: number, amt: number, dir = 1) {
    const r = 0.32;
    const p = this.elem.geometry.attributes.position as THREE.BufferAttribute;
    p.setXYZ(0, cx - r, cy, 0.3);
    p.setXYZ(1, cx, cy + r, 0.3);
    p.setXYZ(2, cx + r, cy, 0.3);
    p.setXYZ(3, cx, cy - r, 0.3);
    p.needsUpdate = true;
    this.elem.visible = true;
    const L = 0.6 * amt;
    const d = Math.SQRT1_2;
    // 引張: 「\」(dir = 1)の向き、外向き
    const tx = d;
    const ty = -dir * d;
    for (const s of [-1, 1]) {
      this.arr(cx + s * tx * (r * 0.75), cy + s * ty * (r * 0.75), 0.3, s * tx * L, s * ty * L, ORANGE);
      // 圧縮: それと直交、内向き
      const ox = cx + s * ty * (r * 0.75 + L);
      const oy = cy - s * tx * (r * 0.75 + L);
      this.arr(ox, oy, 0.3, -s * ty * L, s * tx * L, BLUE);
    }
  }

  /** 斜めの引張の帯(座屈のあと)。パネルごと */
  tensionBands(amt: number, dirAt: (x: number) => number) {
    const xs = this.gir.xs;
    for (let i = 0; i < xs.length - 1; i++) {
      if (!this.bands[i]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.32), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
        this.bands.push(m);
        this.scene.add(m);
      }
      const m = this.bands[i];
      const a = xs[i + 1] - xs[i];
      const cx = (xs[i] + xs[i + 1]) / 2;
      const dir = dirAt(cx);
      m.visible = amt > 0.02;
      m.position.set(cx, 0, 0.12);
      m.scale.set(Math.hypot(a, B) * amt, 1, 1);
      m.rotation.z = -dir * Math.atan2(B, a);
    }
  }

  private reset() {
    this.nArrow = 0;
    for (const k in this.tags) this.tags[k].visible = false;
    this.outline.visible = false;
    this.elem.visible = false;
    for (const m of this.bands) m.visible = false;
    for (const s of this.supports) s.visible = false;
    this.point.visible = false;
    this.pt.on = false;
    this.gir.glow(0, 0);
  }
  private endArrows() {
    for (let i = this.nArrow; i < this.arrows.length; i++) this.arrows[i].visible = false;
  }

  /** 桁の場面: 長さ L、パネルの数 n、水平補剛材 hs */
  private girder(L: number, n: number, hs: number[] = []) {
    this.gir.build(L);
    const xs = Array.from({ length: n + 1 }, (_, i) => -L / 2 + (L * i) / n);
    this.gir.setStiff(xs, hs);
  }
  private supportsAt(L: number, sag: (x: number) => number) {
    this.supports.forEach((s, i) => {
      s.visible = true;
      const x = i === 0 ? -L / 2 + 0.1 : L / 2 - 0.1;
      s.position.set(x, -B / 2 - TF - 0.18 - sag(x), 0);
    });
  }

  protected tick() {
    const s = this.sceneIndex;
    const c = this.clock;
    this.reset();
    const left = (x: number) => (x < 0 ? 1 : -1);
    if (s === 0) {
      // 現象: 桁の中央を押す → 中ほどは上が波打ち(曲げ)、支点の近くは斜めのしわ(せん断)
      this.girder(12, 6);
      const t = this.cyc(16, c);
      const p = ramp(t, 1, 5) * (1 - ramp(t, 15, 16));
      const sag = (x: number) => 0.25 * p * Math.cos((Math.PI * x) / 12);
      this.gir.update({
        bend: (x) => (Math.abs(x) < 2 ? 0.3 * ramp(t, 5, 8) * (1 - ramp(t, 15, 16)) : 0),
        shear: (x) => (Math.abs(x) > 4 ? 0.26 * ramp(t, 9, 12) * (1 - ramp(t, 15, 16)) : 0),
        dirAt: left,
        sBend: (x) => 0.85 * p * (1 - Math.abs(x) / 6),
        sag,
      });
      this.supportsAt(12, sag);
      this.arr(0, B / 2 + TF + 1.5, 0, 0, -1.2 * Math.max(0.1, p), INK);
      this.put('load', 0.9, B / 2 + 1.2, 0.3, 2);
      if (t > 1.5) {
        this.put('flange', -3.6, B / 2 + 0.6, 0.3, 2);
        this.put('web', -3.8, 0.1, 0.45, 2);
      }
      this.caption =
        t < 5
          ? 'I形の桁(プレートガーダー)の中央を押す。上のフランジは圧縮、下は引張'
          : t < 9
            ? '曲げが大きい中ほどでは、腹板の上(圧縮側)が波打つ'
            : '支点の近くでは、せん断で腹板に斜めのしわが寄る';
      this.look(0, 0, 6.6, 2.6, 18, 10);
    } else if (s === 1) {
      // パネル: フランジと補剛材で囲まれた区画
      const t = this.cyc(16, c);
      this.girder(8, 4, t > 11 ? [0.2] : []);
      this.gir.update({});
      this.gir.glow(t > 1 && t < 4 ? 1 : 0, t > 11 ? 1 : 0);
      this.put('flange', -3, B / 2 + 0.5, 0.3, 1.5);
      this.put('vst', 2, B / 2 + 0.5, 0.4, 1.5);
      if (t > 4) {
        this.rect(this.outline, -2, t > 11 ? B / 2 - 0.2 * B : -B / 2, 0, B / 2, 0.05);
        if (t < 8) this.put('panel', -1, 0.1, 0.3, 1.4);
      }
      if (t > 8) {
        this.put('a', -1, -B / 2 - 0.5, 0.3, 1.5);
        this.put('b', -1, 0.3, 0.3, 1.5);
        this.put('t', -1, -0.4, 0.4, 1.5);
      }
      if (t > 11) this.put('hst', 1.2, B / 2 - 0.2 * B - 0.4, -0.3, 1.5);
      this.caption =
        t < 4
          ? '腹板には、ところどころに縦の板(垂直補剛材)が付いている'
          : t < 8
            ? '上下のフランジと垂直補剛材で囲まれた区画が「パネル」。周りが枠になって支える'
            : t < 11
              ? 'a = 補剛材の間隔、b = 上下のフランジの間(腹板の高さ)、t = 腹板の厚さ'
              : '圧縮側に水平補剛材を付けると、パネルはさらに小さく区切られる';
      this.look(-0.5, 0, 4.6, 2.4, 24, 12);
    } else if (s === 2) {
      // 一様な圧縮(k = 4)
      this.girder(4, 1);
      const t = this.cyc(12, c);
      const p = ramp(t, 0.5, 3) * (1 - ramp(t, 11, 12));
      this.gir.update({ comp: 0.28 * ramp(t, 3, 7) * (1 - ramp(t, 11, 12)), sComp: 0.55 * p });
      this.edgeLoads('comp', 4, p);
      if (t > 7) {
        this.setText('k', 'k = 4(一様な圧縮)');
        this.put('k', 0, B / 2 + 0.6);
      }
      this.caption = t < 3 ? 'まず映像5 の板と同じ、一様な圧縮で押す' : t < 7 ? '幅 b の正方形くらいの波が並んで、面の外へふくらむ' : '座屈応力 σcr = k × π²E/{12(1 − ν²)} × (t/b)²。一様な圧縮では k = 4';
      this.look(0, 0.1, 3.4, 2.1, 24, 10);
    } else if (s === 3) {
      // 曲げ(k = 23.9)
      this.girder(4, 1);
      const t = this.cyc(13, c);
      const p = ramp(t, 0.5, 3) * (1 - ramp(t, 12, 13));
      this.gir.update({ bend: 0.32 * ramp(t, 4, 8) * (1 - ramp(t, 12, 13)), sBend: 0.7 * p });
      this.edgeLoads('bend', 4, p);
      if (t > 3) {
        this.put('comp', -3.4, B / 2 - 0.1);
        this.put('tens', -3.4, -B / 2 + 0.1);
      }
      if (t > 8) {
        this.setText('k', 'k = 23.9(曲げ)');
        this.put('k', 0, B / 2 + 0.6);
        this.put('flat', 0, -B / 2 + 0.35, 0.4);
      }
      this.caption =
        t < 4
          ? '曲げでは、上の縁が圧縮、下の縁が引張。応力は高さの向きに直線で変わる'
          : t < 8
            ? '波打つのは圧縮側だけ。引張側は板を引き伸ばして、波を抑える'
            : 'k = 23.9(一様な圧縮の約6倍)。それでも腹板は薄いので、大事な照査になる';
      this.look(0, 0.1, 3.6, 2.1, 24, 10);
    } else if (s === 4) {
      // せん断(斜めのしわ)と、補剛材の間隔
      const t = this.cyc(20, c);
      const n = t < 13 ? 1 : t < 16.5 ? 2 : 4;
      this.girder(4, n);
      const p = ramp(t, 0.5, 3) * (1 - ramp(t, 19, 20));
      const grow = ramp(t, 6, 9) * (1 - ramp(t, 19, 20));
      // 間隔を狭めると座屈しにくくなる(同じ力でしわが小さい)
      const amp = n === 1 ? 0.28 : n === 2 ? 0.17 : 0.08;
      this.gir.update({ shear: amp * grow, dirAt: () => 1 });
      this.edgeLoads('shear', 4, p);
      if (t > 3 && t < 8) this.element(0, 0, ramp(t, 3, 4.5));
      const ab = 4 / n / B;
      const k = ab >= 1 ? 5.34 + 4 / (ab * ab) : 4 + 5.34 / (ab * ab);
      if (t > 9) {
        this.setText('k', `a/b = ${ab.toFixed(1)}: k = ${k.toFixed(1)}`);
        this.put('k', 0, B / 2 + 0.95);
      }
      this.caption =
        t < 3
          ? 'せん断: 縁に沿って、ずらす向きの力が働く'
          : t < 6
            ? '45°の向きに見ると、一方は引張、もう一方は圧縮'
            : t < 9
              ? '圧縮の向きに波打ち、斜めのしわが寄る(せん断座屈。τcr で表す)'
              : t < 13
                ? 'k = 5.34 + 4(b/a)²(a ≧ b)。b はフランジの間、a は補剛材の間隔'
                : '補剛材の間隔 a を狭めると k が上がり、しわは小さくなる';
      this.look(0, 0.2, 3.6, 2.3, 22, 10);
    } else if (s === 5) {
      // 相関: 曲げだけ 0.9 → せん断を足すと四分円に届いて座屈
      this.girder(2, 1);
      const t = this.cyc(18, c);
      const fade = 1 - ramp(t, 17, 18);
      const x = 0.9 * ramp(t, 1, 5) * fade;
      const y = 0.44 * ramp(t, 7, 12) * fade;
      const r = x * x + y * y;
      const amp = 0.3 * ramp(r, 0.85, 1.0);
      this.gir.update({ bend: amp * (x * x) / Math.max(r, 1e-6), shear: amp * (y * y) / Math.max(r, 1e-6), dirAt: () => 1, sBend: 0.6 * x });
      this.edgeLoads('bend', 2, x);
      this.edgeLoads('shear', 2, y);
      this.pt = { x, y, on: true };
      this.caption =
        t < 6
          ? '曲げだけで σ = 0.9 σcr。単独なら、まだ座屈しない'
          : t < 12
            ? 'そこへ、単独なら座屈しない小さなせん断を足していく'
            : '(σ/σcr)² + (τ/τcr)² = 1 の四分円に届いたところで座屈する';
      this.look(0, 0.1, 2.4, 2.0, 22, 10);
    } else if (s === 6) {
      // 道示①: 垂直補剛材の間隔(a)と腹板の厚さ(t)を決める
      this.girder(8, 4);
      const t = this.cyc(15, c);
      this.gir.update({ sBend: 0.45, bend: 0, shear: 0 });
      this.gir.glow(t < 5 ? 0.6 + 0.4 * Math.sin(c * 4) : t > 10 ? 1 : 0);
      if (t > 5) {
        this.rect(this.outline, -2, -B / 2, 0, B / 2, 0.05);
        this.put('a', -1, -B / 2 - 0.5, 0.3, 1.5);
        this.put('b', -1, 0.3, 0.3, 1.5);
        this.put('t', -1, -0.4, 0.4, 1.5);
      }
      if (t > 10) this.put('vst', 2, B / 2 + 0.5, 0.4, 1.5);
      this.caption =
        t < 5
          ? '道示は、腹板の厚さ t と、垂直補剛材の間隔 a を決める規定で座屈を防ぐ'
          : t < 10
            ? '間隔の式は、パネルの縁の圧縮応力 σ とせん断応力 τ の相関の形(右の欄)'
            : '補剛材は、枠として動かないだけの硬さ(必要剛比 γv)が要る';
      this.look(-0.5, 0, 4.6, 2.4, 24, 12);
    } else if (s === 7) {
      // 道示②: 水平補剛材(圧縮側)
      const t = this.cyc(16, c);
      const hs = t < 5.5 ? [] : t < 10.5 ? H_POS[1] : H_POS[2];
      this.girder(4, 2, hs);
      const fade = 1 - ramp(t, 15, 16);
      const ph = t < 5.5 ? t : t < 10.5 ? t - 5.5 : t - 10.5;
      this.gir.update({ bend: 0.34 * ramp(ph, 1, 3.5) * fade, sBend: 0.7 });
      this.gir.glow(0, hs.length ? 1 : 0);
      this.edgeLoads('bend', 4, 1);
      if (hs.length) {
        this.setText('k', hs.length === 1 ? '0.20b' : '0.14b と 0.36b');
        this.put('k', 0, B / 2 + 0.6);
        this.put('hst', 1.4, B / 2 - hs[hs.length - 1] * B - 0.35, -0.3, 1.2);
      }
      this.caption =
        t < 5.5
          ? '水平補剛材なし: 圧縮側の大きな区画が波打つ'
          : t < 10.5
            ? '圧縮フランジから 0.20b に1段: 波は小さな区画に閉じこめられ、小さくなる'
            : '2段なら 0.14b と 0.36b。曲げに対して、さらに強くなる';
      this.look(0, 0.15, 3.6, 2.2, 24, 10);
    } else if (s === 8) {
      // 合成応力度: 断面の1点で、曲げの応力とせん断の応力が重なる
      this.girder(8, 4);
      const t = this.cyc(12, c);
      const p = ramp(t, 1, 4);
      this.gir.update({ sBend: (x) => 0.75 * p * (1 - Math.abs(x + 4) / 8) });
      const px = -2.6;
      const py = B / 2 - 0.3;
      this.point.visible = true;
      this.point.position.set(px, py, 0.05);
      if (t > 4) {
        this.arr(px - 1.0, py, 0.25, 0.75, 0, BLUE);
        this.arr(px + 1.0, py, 0.25, -0.75, 0, BLUE);
        this.arr(px + 0.35, py - 0.45, 0.25, 0, 0.7, '#6d28d9');
        this.arr(px - 0.35, py + 0.25, 0.25, 0, -0.7, '#6d28d9');
        this.put('pt', px, py + 0.75, 0.3, 1.3);
      }
      this.caption =
        t < 4
          ? '中間支点の近くのように、曲げもせん断も大きい断面がある'
          : t < 8
            ? '照査するのは断面の1点。曲げの応力 σb と、せん断の応力 τb が重なる'
            : '鋼が降伏しないかを見る強度の照査。パネルが波打つかどうかではない';
      this.look(-1.5, 0, 4.2, 2.4, 22, 10);
    } else if (s === 9) {
      // 座屈のあと: 斜めの引張の帯 + 補剛材(圧縮の柱)+ フランジ = トラス
      this.girder(8, 4);
      const t = this.cyc(15, c);
      const fade = 1 - ramp(t, 14, 15);
      const p = ramp(t, 0.5, 3) * fade;
      const sag = (x: number) => 0.15 * p * Math.cos((Math.PI * x) / 8);
      this.gir.update({ shear: 0.26 * ramp(t, 2, 5) * fade, dirAt: left, sBend: (x) => 0.5 * p * (1 - Math.abs(x) / 4), sag });
      this.tensionBands(ramp(t, 5.5, 8.5) * fade, left);
      this.gir.glow(ramp(t, 8.5, 10) * fade);
      this.supportsAt(8, sag);
      this.arr(0, B / 2 + TF + 1.4, 0, 0, -1.1 * Math.max(0.1, p), INK);
      if (t > 7 && t < 14) this.put('band', -3, B / 2 + 0.55, 0.3, 1.4);
      this.caption =
        t < 5.5
          ? 'せん断で腹板が波打っても、桁はすぐには壊れない'
          : t < 9
            ? 'しわに沿った斜めの帯が、引張で荷重を運ぶ(張力場)'
            : '補剛材は押される柱、フランジは弦。桁がトラスのように働く';
      this.look(0, 0, 4.8, 2.6, 18, 10);
    } else if (s === 10) {
      // 実験室
      const l = this.lab;
      const v = lab8Values(l);
      this.girder(l.ab * B, 1, l.nh ? H_POS[l.nh] : []);
      const tot = Math.max(1e-6, v.xs + v.xt);
      const amp = 0.32 * ramp(v.value, 0.6, 1.3);
      const sy = ALLOW[l.grade].sa * 1.7;
      this.gir.update({ bend: (amp * v.xs) / tot, shear: (amp * v.xt) / tot, dirAt: () => 1, sBend: l.sigma / sy });
      this.edgeLoads('bend', l.ab * B, Math.min(1.2, l.sigma / 200));
      this.edgeLoads('shear', l.ab * B, Math.min(1.2, l.tau / 100));
      this.gir.glow(0, l.nh ? 1 : 0);
      this.caption = v.value > 1 ? '間隔の式が 1 を超えた: 波打つおそれがある' : '間隔の式は 1 以下';
      this.look(0, 0.15, Math.max(2.6, (l.ab * B) / 2 + 1.1), 2.2, 22, 10);
    }
    this.endArrows();
  }
}
