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
/** せん断の場面の、重ねた板の長さ */
const LL = 3.6;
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

  /** 腹板を紫に光らせる(役目を指すとき) */
  webGlow(v: number) {
    this.webMat.emissive.set(MARK);
    this.webMat.emissiveIntensity = 0.45 * v;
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
  pt = { x: 0, y: 0, on: false, hit: false };
  private gir = new Girder(12);
  private arrows: THREE.Group[] = [];
  private nArrow = 0;
  private tags: Record<string, THREE.Sprite> = {};
  private outline: THREE.LineLoop;
  private elem: THREE.LineLoop;
  private bands: THREE.Mesh[] = [];
  private supports: THREE.Mesh[] = [];
  private point: THREE.Mesh;
  /** k を比べる場面の、残り2枚のパネルと棒 */
  private kGir = [new Girder(2), new Girder(2)];
  private kBars: THREE.Mesh[] = [];
  /** せん断(ずれ)の場面の、縦に切った薄切り */
  private slices = new THREE.Group();
  /** せん断の場面の、横に切って重ねた板(水平のせん断)。base は変形前の頂点、yc は各板の中心の高さ */
  private layers = new THREE.Group();
  private layerBase: { mesh: THREE.Mesh; base: Float32Array; yc: number }[] = [];
  /** ひし形の場面の対角線(伸びる・縮む) */
  private diagT: THREE.Mesh;
  private diagC: THREE.Mesh;
  /** 強度の照査の場面の、鋼の小さな塊 */
  private cube: THREE.Mesh;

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
    mk('ftop', '上のフランジ: 縮む', BLUE, 0.75, 2);
    mk('fbot', '下のフランジ: 伸びる', ORANGE, 0.75, 2.1);
    mk('webrole', '腹板: 上下をつなぎ、ずれを止める', MARK, 0.75, 3.4);
    mk('zure', '隣どうしが、上下にずれる', MARK, 0.75, 2.6);
    mk('sforce', 'ずらす力 = せん断力', MARK, 0.75, 2.4);
    mk('vcut', '縦に切る: 上下にずれる', MARK, 0.75, 2.6);
    mk('hcut', '横に切る: 前後にずれる', MARK, 0.75, 2.6);
    mk('vname', '鉛直のせん断', INK, 0.8, 1.7);
    mk('hname', '水平のせん断', INK, 0.8, 1.7);
    mk('up', '支える力', INK, 0.7, 1.4);
    mk('nobi', '伸びる(引張)', ORANGE, 0.75, 1.6);
    mk('chiji', '縮む(圧縮)', BLUE, 0.75, 1.6);
    mk('buckleC', '縮む向きに、細い柱のように波打つ', BLUE, 0.7, 3.4);
    mk('line', 'しわの山は、伸びる向きに', ORANGE, 0.7, 2.8);
    mk('kA', 'k = 4(長い板)', MARK, 0.85, 1.8);
    mk('kB', 'k = 23.9(長い板)', MARK, 0.85, 2.1);
    mk('kC', 'k = 9.34(正方形)', MARK, 0.85, 2.1);
    mk('lA', '一様な圧縮', BLUE, 0.7, 1.4);
    mk('lB', '曲げ', INK, 0.7, 0.8);
    mk('lC', 'せん断', '#6d28d9', 0.7, 1);
    mk('bk', '板が波打つか(座屈)', MARK, 0.8, 2.2);
    mk('st', '鋼が耐えるか(強度)', '#e11d48', 0.8, 2.2);
    mk('strut', '補剛材: 押される柱', BLUE, 0.7, 2.2);
    const loop = (color: string) => {
      const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color, depthTest: false }));
      l.renderOrder = 5;
      l.visible = false;
      this.scene.add(l);
      return l;
    };
    this.outline = loop(MARK);
    this.elem = loop(INK);
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 3), new THREE.MeshStandardMaterial({ color: '#64748b' }));
      this.supports.push(s);
      this.scene.add(s);
    }
    this.point = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshStandardMaterial({ color: MARK, emissive: MARK, emissiveIntensity: 0.7 }));
    this.scene.add(this.point);
    // k を比べる場面
    for (const g of this.kGir) {
      g.setStiff([-1, 1]);
      this.scene.add(g.group);
    }
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1, 0.3), new THREE.MeshStandardMaterial({ color: MARK, emissive: MARK, emissiveIntensity: 0.35 }));
      this.kBars.push(m);
      this.scene.add(m);
    }
    // せん断の場面: I形の薄切り 8枚
    const sm = new THREE.MeshStandardMaterial({ color: '#9aa7ba', metalness: 0.4, roughness: 0.5 });
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.46, B, 0.06), sm);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, TF, BF), sm);
      top.position.y = B / 2 + TF / 2;
      const bot = top.clone();
      bot.position.y = -B / 2 - TF / 2;
      g.add(web, top, bot);
      g.position.x = -1.75 + i * 0.5;
      this.slices.add(g);
    }
    this.scene.add(this.slices);
    // せん断の場面: 横に切って重ねた板 4枚(長さ LL、1枚の厚さ B/4)
    {
      const hl = B / 4;
      const pm = new THREE.MeshStandardMaterial({ color: '#b6c1d1', metalness: 0.3, roughness: 0.55 });
      for (let j = 0; j < 4; j++) {
        const yc = B / 2 - hl / 2 - j * hl;
        const geo = new THREE.BoxGeometry(LL, hl - 0.02, BF, 40, 1, 1);
        geo.translate(0, yc, 0);
        const mesh = new THREE.Mesh(geo, pm);
        mesh.frustumCulled = false;
        this.layers.add(mesh);
        this.layerBase.push({ mesh, base: new Float32Array(geo.attributes.position.array as Float32Array), yc });
      }
      this.layers.visible = false;
      this.scene.add(this.layers);
    }
    // ひし形の場面の対角線
    const bar = (color: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.02), new THREE.MeshBasicMaterial({ color, depthTest: false }));
      m.renderOrder = 6;
      this.scene.add(m);
      return m;
    };
    this.diagT = bar(ORANGE);
    this.diagC = bar(BLUE);
    this.cube = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshStandardMaterial({ color: '#9aa7ba', metalness: 0.4, roughness: 0.5 }));
    this.scene.add(this.cube);
    this.setScene(0);
  }

  /** 狭い画面(スマホの縦)では、横に長い桁を斜めから寄って見る */
  protected look(cx: number, cy: number, hw: number, hh: number, az = 10, el = 8) {
    if (this.aspect < 1.2 && hw > 3.5) super.look(cx, cy - 0.1, hw * 0.85, hh * 1.12, az + 16, el + 4);
    else if (this.aspect < 1.2) super.look(cx, cy + 0.15, hw, hh * 1.15, az, el);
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
  private edgeLoads(kind: 'comp' | 'bend' | 'shear', a: number, amt: number, ox = 0) {
    if (amt < 0.02) return;
    const n = 7;
    for (const side of [-1, 1]) {
      const xe = ox + (side * a) / 2;
      if (kind === 'shear') {
        // 右の縁は下向き、左は上向き、上の縁は左向き、下は右向き(「\」の向きに引張)
        this.arr(xe + side * 0.4, side > 0 ? 0.7 : -0.7, 0, 0, -side * 1.4 * amt, '#6d28d9');
        this.arr(ox + (side > 0 ? 0.6 : -0.6), side * (B / 2 + 0.32), 0, -side * 1.2 * amt, 0, '#6d28d9');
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
  private element(cx: number, cy: number, amt: number, dir = 1, r = 0.32) {
    const p = this.elem.geometry.attributes.position as THREE.BufferAttribute;
    p.setXYZ(0, cx - r, cy, 0.3);
    p.setXYZ(1, cx, cy + r, 0.3);
    p.setXYZ(2, cx + r, cy, 0.3);
    p.setXYZ(3, cx, cy - r, 0.3);
    p.needsUpdate = true;
    this.elem.visible = true;
    const L = 0.6 * amt * Math.sqrt(Math.max(1, r / 0.32));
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
    this.gir.webGlow(0);
    this.gir.group.visible = true;
    this.gir.group.position.x = 0;
    for (const g of this.kGir) g.group.visible = false;
    for (const m of this.kBars) m.visible = false;
    this.slices.visible = false;
    this.slices.position.x = 0;
    this.layers.visible = false;
    this.diagT.visible = false;
    this.diagC.visible = false;
    this.cube.visible = false;
  }
  /** 重ねた板を、たわみ d(中央、下向き)で曲げる。板どうしはつながっていないので、各板が自分の中心で曲がり、端で前後にずれる */
  private bendLayers(d: number) {
    for (const { mesh, base, yc } of this.layerBase) {
      const p = mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        const x = base[k * 3];
        const y = base[k * 3 + 1];
        const u = (x + LL / 2) / LL;
        const v = d * Math.sin(Math.PI * u);
        const th = ((d * Math.PI) / LL) * Math.cos(Math.PI * u);
        // 断面は曲がった軸に直角のまま回る: 中心より上は内側へ、下は外側へ(端で板どうしが前後にずれる)
        p.setXYZ(k, x + th * (y - yc), y - v, base[k * 3 + 2]);
      }
      p.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  }
  /** 細い板を (x0, y0) から (x1, y1) へ渡す(対角線) */
  private span(m: THREE.Mesh, x0: number, y0: number, x1: number, y1: number, z = 0.12) {
    m.visible = true;
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    m.scale.x = Math.hypot(x1 - x0, y1 - y0);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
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
    this.supports.slice(0, 2).forEach((s, i) => {
      s.visible = true;
      const x = i === 0 ? -L / 2 + 0.1 : L / 2 - 0.1;
      s.position.set(x, -B / 2 - TF - 0.18 - sag(x), 0);
    });
  }

  /**
   * A3 で足した場面: 14 = 補剛材の剛さ(場面6 の絵)、15 = 腹板の厚さ(場面5 の絵)。絵は借りて、説明文だけ替える
   */
  protected tick() {
    const real = this.sceneIndex;
    const borrow: Record<number, number> = { 14: 6, 15: 5 };
    if (!(real in borrow)) return this.tickScene();
    this.sceneIndex = borrow[real];
    this.tickScene();
    this.sceneIndex = real;
    const t = this.clock;
    if (real === 14)
      this.caption =
        t < 7
          ? '補剛材が柔らかいと、板と一緒に横へ動いてしまい、区切っていない長い板と同じように波打つ'
          : t < 17
            ? '十分に硬い補剛材なら、パネルの縁は動かない。区切った効果がそのまま出る'
            : 'そのため、補剛材には必要な硬さ(断面二次モーメントの下限)が決めてある';
    else
      this.caption =
        t < 4
          ? '曲げで波打つのは、押される上の方'
          : '曲げの応力が許容応力度いっぱいでも、ここが波打たない厚さを、腹板の厚さの下限にする';
  }

  private tickScene() {
    const s = this.sceneIndex;
    const c = this.clock;
    this.reset();
    const left = (x: number) => (x < 0 ? 1 : -1);
    const PURPLE = '#6d28d9';
    if (s === 0) {
      // 現象: 桁の中央を押す → 中ほどは上が波打ち(曲げ)、支点の近くは斜めのしわ(せん断)
      this.girder(12, 6);
      const t = this.cyc(18, c, 14);
      const fade = this.renew(t, 18);
      const p = ramp(t, 1, 5) * fade;
      const sag = (x: number) => 0.25 * p * Math.cos((Math.PI * x) / 12);
      this.gir.update({
        bend: (x) => (Math.abs(x) < 2 ? 0.3 * ramp(t, 6, 9) * fade : 0),
        shear: (x) => (Math.abs(x) > 4 ? 0.26 * ramp(t, 11, 14) * fade : 0),
        dirAt: left,
        sBend: (x) => 0.85 * p * (1 - Math.abs(x) / 6),
        sag,
      });
      this.supportsAt(12, sag);
      this.arr(0, B / 2 + TF + 1.5, 0, 0, -1.2 * Math.max(0.1, p), INK);
      this.put('load', 0.9, B / 2 + 1.2, 0.3, 2);
      this.gir.webGlow(t < 4 ? ramp(t, 0.3, 1) * (1 - ramp(t, 3.5, 4)) : 0);
      if (t > 0.5) this.put('web', -3.8, 0.1, 0.45, 2);
      if (t > 4) this.put('flange', -3.6, B / 2 + 0.6, 0.3, 2);
      this.caption =
        t < 4
          ? '今度は、橋を支える横長の桁。まず、真ん中の薄い板(腹板)を見る'
          : t < 6
            ? '桁の中央を押す。桁は下へたわむ'
          : t < 11
            ? '中ほどでは、腹板の上の方が波打つ'
            : '支点の近くでは、腹板に斜めのしわが寄る。2つの波打ち方の理由を、順に見ていく';
      this.look(0, 0, 6.6, 2.6, 18, 10);
    } else if (s === 1) {
      // 役割分担: フランジは曲げ(上が縮む・下が伸びる)、腹板は上下をつなぎ、ずれを止める
      this.girder(8, 1);
      const t = this.cyc(16, c, 11.4);
      const p = ramp(t, 0.5, 3);
      const sag = (x: number) => 0.2 * p * Math.cos((Math.PI * x) / 8);
      this.gir.update({ sBend: (x) => 0.8 * p * (1 - Math.abs(x) / 4), sag });
      this.supportsAt(8, sag);
      this.arr(0, B / 2 + TF + 1.4, 0, 0, -1.1 * Math.max(0.1, p), INK);
      if (t > 3) {
        const q = ramp(t, 3, 4.5);
        this.arr(-2.9, B / 2 + 0.45, 0, 0.9 * q, 0, BLUE);
        this.arr(2.9, B / 2 + 0.45, 0, -0.9 * q, 0, BLUE);
        this.arr(-1.6, -B / 2 - 0.5 - sag(-1.6), 0, -0.9 * q, 0, ORANGE);
        this.arr(1.6, -B / 2 - 0.5 - sag(1.6), 0, 0.9 * q, 0, ORANGE);
        this.put('ftop', -2.4, B / 2 + 0.95, 0.3, 1.3);
        this.put('fbot', 2.4, -B / 2 - 1.0, 0.3, 1.3);
      }
      if (t > 9) {
        this.gir.webGlow(0.6 + 0.4 * Math.sin(c * 4));
        this.put('webrole', 0, 0.1, 0.4, 1.3);
      }
      this.caption =
        t < 3
          ? '中央を押すと、桁は下へたわむ'
          : t < 9
            ? '上のフランジは縮み、下のフランジは伸びる。曲げは、主に上下のフランジが受け持つ(映像1 のテコ)'
            : '真ん中の腹板は、上下のフランジをつないでいる。腹板の役目は、桁が縦に「ずれる」のを止めること';
      this.look(0, 0, 4.8, 2.7, 18, 10);
    } else if (s === 2) {
      // せん断とは: 左 = 縦に薄く切った束(隣どうしが上下にずれる)、右 = 横に切って重ねた板(曲げると端で前後にずれる)
      this.gir.group.visible = false;
      this.slices.visible = true;
      this.layers.visible = true;
      const OX = -2.45;
      const RX = 2.75;
      this.slices.position.x = OX;
      this.layers.position.set(RX, 0.6, 0);
      const t = this.cyc(20, c, 13);
      const fade = this.renew(t, 20);
      const p = ramp(t, 1.5, 3.5) * fade;
      const slide = ramp(t, 4, 7) * (1 - ramp(t, 10, 12)) * fade;
      const Y0 = 0.6;
      const gap = ramp(t, 11, 12) * fade;
      this.slices.children.forEach((g, i) => {
        g.position.y = Y0 - 0.11 * i * slide;
        g.position.x = -1.75 + i * 0.5 + (i < 4 ? -0.3 : 0.3) * gap;
        const m = ((g as THREE.Group).children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.emissive.set(MARK);
        m.emissiveIntensity = 0;
      });
      // 左: 支点(左)は上へ、荷重(右)は下へ
      this.supports[0].visible = true;
      this.supports[0].position.set(OX - 1.75, Y0 - B / 2 - TF - 0.18, 0);
      this.arr(OX - 1.75, Y0 - B / 2 - TF - 0.4 - 0.9 * Math.max(0.1, p), 0.6, 0, 0.9 * Math.max(0.1, p), INK);
      this.arr(OX + 1.75, Y0 + B / 2 + TF + 0.95 - 0.77 * slide, 0, 0, -0.8 * Math.max(0.1, p), INK);
      // 右: 両端で支えた重ねた板の中央を押す。つながっていないので、曲げると端で板どうしが前後にずれる
      const d = 0.42 * slide;
      this.bendLayers(d);
      this.supports[1].visible = true;
      this.supports[1].position.set(RX + LL / 2 - 0.1, Y0 - B / 2 - 0.18, 0);
      this.supports[2].visible = true;
      this.supports[2].position.set(RX - LL / 2 + 0.1, Y0 - B / 2 - 0.18, 0);
      this.arr(RX, Y0 + B / 2 + 0.95 - d, 0, 0, -0.8 * Math.max(0.1, p), INK);
      this.put('vname', OX, Y0 + B / 2 + 1.55, 0.3, 1.2);
      this.put('hname', RX, Y0 + B / 2 + 1.55, 0.3, 1.2);
      if (t > 4 && t < 11) {
        this.put('vcut', OX, Y0 - B / 2 - 0.75, 0.6, 1.2);
        this.put('hcut', RX, Y0 - B / 2 - 0.75, 0.6, 1.2);
      }
      if (t > 11) {
        // 1か所の切れ目で、隣どうしを逆向きに押し合う力
        // 左: 左の片の右の面には下向き、右の片の左の面には上向き
        const q = ramp(t, 12, 13) * fade;
        this.arr(OX - 0.33, Y0 + 0.5, 0.35, 0, -1.0 * q, PURPLE);
        this.arr(OX + 0.33, Y0 - 0.5, 0.35, 0, 1.0 * q, PURPLE);
        // 右: 板の重なりの面(上から2枚目と3枚目の間)の左の端の近く。つながっていなければ、上の板の下面は外(左)へ、
        // 下の板の上面は内(右)へずれる。それを止めるので、上の板には右向き、下の板には左向きの力
        const xi = RX - LL / 2 + 0.9;
        this.arr(xi - 0.5, Y0 + 0.2, 0.5, 1.0 * q, 0, PURPLE);
        this.arr(xi + 0.5, Y0 - 0.2, 0.5, -1.0 * q, 0, PURPLE);
        this.put('sforce', 0.15, Y0 - B / 2 - 0.75, 0.4, 1.2);
      }
      this.caption =
        t < 4
          ? '桁の腹板を、縦に薄く切った束(左)と、横に薄く切って重ねた板(右)で考える'
          : t < 11
            ? '左: 支点の近くでは、隣どうしが上下にずれる。右: 曲げると、重ねた板の端が前後にずれる'
            : 'つながった腹板には、縦の切れ目にも横の切れ目にも、逆向きの力の対が働く。縦と横は同じ大きさで、必ず組になる';
      this.look(0.15, 0.55, 5.1, 2.7, 16, 10);
    } else if (s === 3) {
      // ずらされた四角はひし形になる: 斜めの一方は伸び、もう一方は縮む
      this.girder(4, 1);
      this.gir.update({});
      const t = this.cyc(15, c, 6.6);
      const fade = this.renew(t, 15);
      const g = 0.38 * ramp(t, 2.5, 6) * fade;
      const h = 0.62;
      const X = (x: number, y: number) => x - g * y;
      const p = this.elem.geometry.attributes.position as THREE.BufferAttribute;
      p.setXYZ(0, X(-h, h), h, 0.12);
      p.setXYZ(1, X(h, h), h, 0.12);
      p.setXYZ(2, X(h, -h), -h, 0.12);
      p.setXYZ(3, X(-h, -h), -h, 0.12);
      p.needsUpdate = true;
      this.elem.visible = true;
      if (t > 1) {
        const q = ramp(t, 1, 2.5) * fade;
        this.arr(0.45, h + 0.22, 0.12, -0.9 * q, 0, PURPLE);
        this.arr(-0.45, -h - 0.22, 0.12, 0.9 * q, 0, PURPLE);
        this.arr(h + 0.25 - g * 0.6, 0.45, 0.12, 0, -0.9 * q, PURPLE);
        this.arr(-h - 0.25 + g * 0.6, -0.45, 0.12, 0, 0.9 * q, PURPLE);
      }
      if (t > 6.5) {
        this.span(this.diagT, X(-h, h), h, X(h, -h), -h);
        this.span(this.diagC, X(h, h), h, X(-h, -h), -h);
        this.put('nobi', 1.5, -0.95, 0.4, 1.2);
        this.put('chiji', 1.45, 0.95, 0.4, 1.2);
      }
      this.caption =
        t < 2.5
          ? '腹板の上に、小さな四角を描いておく'
          : t < 6.5
            ? 'せん断は、四角の上の辺と下の辺を逆向きにずらす。四角は斜めにゆがむ(平行四辺形)'
            : '斜めの一方(オレンジ)は伸び、もう一方(青)は縮む。せん断は、斜めの引張と斜めの圧縮の組み合わせ';
      this.look(0, 0.1, 2.9, 2.0, 18, 8);
    } else if (s === 4) {
      // 縮む斜めの向きは、細い柱を押すのと同じ → 波打つ。しわは伸びる向きに並ぶ
      this.girder(4, 1);
      const t = this.cyc(17, c, 10.1);
      const fade = this.renew(t, 17);
      const grow = ramp(t, 5, 9) * fade;
      this.gir.update({ shear: 0.3 * grow, dirAt: () => 1 });
      this.edgeLoads('shear', 4, ramp(t, 0.3, 1.5) * fade);
      if (t < 9) {
        this.span(this.diagC, -0.8, -0.8, 0.8, 0.8, 0.35);
        this.span(this.diagT, -0.8, 0.8, 0.8, -0.8, 0.33);
        this.element(0, 0, ramp(t, 1, 2.5), 1, 0.75);
        this.elem.visible = false;
      }
      if (t > 3 && t < 10) this.put('buckleC', 0.2, B / 2 + 0.75, 0.4, 1.2);
      if (t > 10) this.put('line', 0.2, B / 2 + 0.75, 0.4, 1.2);
      this.caption =
        t < 3
          ? '腹板の中では、斜めに引っ張られ(オレンジ)、斜めに押されている(青)'
          : t < 10
            ? '押される向きは、細い柱を押すのと同じ(映像2)。薄い腹板は、ある所で横へ逃げて波打つ'
            : '引っ張られる向きには波ができにくく、しわの山はおおむねその向きに伸びる。これがせん断座屈';
      this.look(0, 0.25, 3.6, 2.3, 22, 10);
    } else if (s === 5) {
      // 曲げの座屈: 上は押され、下は引かれる → 上だけ波打つ
      this.girder(4, 1);
      const t = this.cyc(14, c, 9.1);
      const fade = this.renew(t, 14);
      const p = ramp(t, 0.5, 3) * fade;
      this.gir.update({ bend: 0.32 * ramp(t, 5, 9) * fade, sBend: 0.7 * p });
      this.edgeLoads('bend', 4, p);
      if (t > 3) {
        this.put('comp', -3.4, B / 2 - 0.1);
        this.put('tens', -3.4, -B / 2 + 0.1);
      }
      if (t > 9) this.put('flat', 0, -B / 2 + 0.35, 0.4);
      this.caption =
        t < 5
          ? '曲げでは、腹板の上の方は押され(青)、下の方は引っ張られる(オレンジ)。フランジと同じ向き'
          : t < 9
            ? '押される上の方は、映像5 の板と同じように波打つ'
            : '引っ張られる下の方は、波を抑える。だから波は、押される上の方に集中する';
      this.look(0, 0.1, 3.6, 2.1, 24, 10);
    } else if (s === 6) {
      // 区切ると強い: 同じ荷重では長い板だけが波打つ → 区切った板は、荷重を上げてやっと波打つ
      const t = this.cyc(24, c, 20);
      const n = t < 7 ? 1 : 3;
      this.girder(6, n);
      const fade = this.renew(t, 24);
      // 荷重 L(長い板が波打つ荷重 = 1)。3つに区切ると、波打ち始める荷重が約 1.6倍(a = 3b → a = b)
      const L = t < 7 ? ramp(t, 0.5, 4) : t < 12 ? ramp(t, 7.5, 10) : 1 + ramp(t, 12.5, 16);
      const start = n === 1 ? 0.85 : 1.6;
      const amp = (n === 1 ? 0.32 : 0.16) * ramp(L, start, start + 0.3) * fade;
      this.gir.update({ shear: amp, dirAt: () => 1 });
      this.edgeLoads('shear', 6, 0.5 * L * fade);
      this.gir.glow(n > 1 && t < 9 ? 1 : 0);
      if (n > 1 && t < 9) this.put('vst', 0.2, B / 2 + 0.6, 0.4, 1.4);
      this.setText('k', `荷重 ${L.toFixed(1)}(長い板の座屈 = 1)`);
      this.put('k', 0, B / 2 + 1.05, 0.3, 0.9);
      if (t > 17) {
        this.rect(this.outline, -1, -B / 2, 1, B / 2, 0.05);
        if (t < 20) this.put('panel', 0, 0.1, 0.4, 1.4);
        else {
          this.put('a', 0, -B / 2 - 0.5, 0.3, 1.4);
          this.put('b', 0, 0.3, 0.4, 1.4);
          this.put('t', 0, -0.35, 0.4, 1.4);
        }
      }
      this.caption =
        t < 7
          ? '長い腹板をせん断でずらす。荷重 1 で波打つ'
          : t < 12
            ? '垂直補剛材で3つに区切って、同じ荷重 1 をかける。今度は波打たない'
            : t < 17
              ? '荷重を上げていくと、約 1.6倍でやっと波打つ。柱は短いほど(映像2)、板は幅が狭いほど(映像5)座屈しにくいのと同じ'
              : t < 20
                ? '区切られた1つ1つの区画を「パネル」と呼ぶ。周りの補剛材とフランジが、枠になって支える'
                : 'a = 補剛材の間隔、b = 腹板の高さ(フランジの間)、t = 腹板の厚さ';
      this.look(0, 0.2, 4.2, 2.4, 22, 10);
    } else if (s === 7) {
      // 座屈しにくさの倍率 k: 同じパネルでも、押され方で違う
      const t = this.cyc(16, c, 13);
      const fade = this.renew(t, 16);
      const X = [-3.1, 0, 3.1];
      this.gir.build(2);
      this.gir.setStiff([-1, 1]);
      this.gir.group.position.x = X[0];
      this.gir.update({ comp: 0.2 * ramp(t, 1, 3) * fade, sComp: 0.5 * fade });
      this.kGir[0].group.visible = true;
      this.kGir[0].group.position.x = X[1];
      this.kGir[0].update({ bend: 0.24 * ramp(t, 4, 6) * fade, sBend: 0.6 * fade });
      this.kGir[1].group.visible = true;
      this.kGir[1].group.position.x = X[2];
      this.kGir[1].update({ shear: 0.22 * ramp(t, 7, 9) * fade, dirAt: () => 1 });
      this.edgeLoads('comp', 2, 0.45 * fade, X[0]);
      this.edgeLoads('bend', 2, 0.45 * fade, X[1]);
      this.edgeLoads('shear', 2, 0.5 * fade, X[2]);
      // せん断のパネルの応力: 面全体で同じ大きさなので、色の濃淡ではなく、斜めの引張(橙「\」)と斜めの圧縮(青「/」)の線で示す
      if (t > 7.5 && fade > 0.3) {
        const r = 0.9;
        this.span(this.diagT, X[2] - r, r, X[2] + r, -r, 0.2);
        this.span(this.diagC, X[2] - r, -r, X[2] + r, r, 0.2);
      }
      const ks = [4, 23.9, 9.34];
      const lab = ['lA', 'lB', 'lC'];
      const kt = ['kA', 'kB', 'kC'];
      ks.forEach((k, i) => {
        const h = 0.06 * k * ramp(t, 9.5 + i * 0.6, 11 + i * 0.6) * fade;
        const m = this.kBars[i];
        m.visible = h > 0.01;
        m.scale.y = Math.max(0.01, h);
        m.position.set(X[i], B / 2 + 0.75 + h / 2, -0.3);
        this.put(lab[i], X[i], -B / 2 - 0.45, 0.3, 1.2);
        if (h > 0.05) this.put(kt[i], X[i], B / 2 + 0.95 + h, 0.3, 1.0);
      });
      this.caption =
        t < 9.5
          ? '同じ大きさのパネルを、一様な圧縮・曲げ・せん断で押す。波の形が違う'
          : t < 13
            ? '波打ちにくさの倍率 k(座屈係数)。一様な圧縮 4・曲げ 23.9 は長い板、せん断 9.34 は正方形の板の値'
            : '曲げは、引っ張られる下半分が支えるので強い。座屈する応力は、映像5 の板と同じ式で k だけが変わる';
      this.look(0, 0.8, 4.9, 2.9, 14, 8);
    } else if (s === 8) {
      // 相関: 曲げだけ 0.9 → せん断を足すと四分円に届いて座屈
      this.girder(2, 1);
      const t = this.cyc(18, c, 13.5);
      const fade = this.renew(t, 18);
      const x = 0.9 * ramp(t, 1, 5) * fade;
      const y = Math.sqrt(1 - 0.81) * ramp(t, 7, 12) * fade;
      const r = x * x + y * y;
      // 点が線(四分円)に届いた所で波打たせる(この近似での座屈の目安)
      const hit = t >= 12 && fade > 0.5;
      const amp = 0.3 * ramp(t, 12, 13.5) * fade;
      this.gir.update({ bend: (amp * (x * x)) / Math.max(r, 1e-6), shear: (amp * (y * y)) / Math.max(r, 1e-6), dirAt: () => 1, sBend: 0.6 * x });
      this.edgeLoads('bend', 2, x);
      this.edgeLoads('shear', 2, y);
      this.pt = { x, y, on: true, hit };
      this.caption =
        t < 6
          ? '曲げだけを、座屈する大きさの 9割まで掛ける。まだ波打たない'
          : t < 12
            ? 'そこへ、それだけなら波打たない小さなせん断を足していく'
            : '点が線に届いた所で波打つ(この近似での座屈の目安)。曲げとせん断は、余裕を分け合っている';
      this.look(0, 0.1, 2.4, 2.0, 22, 10);
    } else if (s === 9) {
      // 道示: 腹板の厚さと、垂直補剛材の間隔・硬さを決めて、波打たないようにする
      this.girder(8, 4);
      const t = this.cyc(15, c, 10.1);
      this.gir.update({ sBend: 0.45 });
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
          ? '道路橋示方書(平成24年版)は、設計の荷重で、このパネルそのものが波打たないように寸法を決める'
          : t < 10
            ? '腹板の厚さ t の下限と、補剛材の間隔 a の上限。波打つ応力に 1.25倍の余裕を見て決める(右の図)'
            : '補剛材は、パネルの縁として動かない硬さにする。縁が動くと、区切った意味がなくなる';
      this.look(-0.5, 0, 4.6, 2.4, 24, 12);
    } else if (s === 10) {
      // 水平補剛材(圧縮側)
      const t = this.cyc(16, c, 13.3);
      const hs = t < 5.5 ? [] : t < 10.5 ? H_POS[1] : H_POS[2];
      this.girder(4, 2, hs);
      const fade = this.renew(t, 16);
      const ph = t < 5.5 ? t : t < 10.5 ? t - 5.5 : t - 10.5;
      this.gir.update({ bend: 0.34 * ramp(ph, 1, 3.5) * fade, sBend: 0.7 });
      this.gir.glow(0, hs.length ? 1 : 0);
      this.edgeLoads('bend', 4, 1);
      if (hs.length) {
        this.setText('k', hs.length === 1 ? '上から 0.20b' : '上から 0.14b と 0.36b');
        this.put('k', 0, B / 2 + 0.6);
        this.put('hst', -1.4, B / 2 - hs[hs.length - 1] * B - 0.35, -0.45, 1.2);
      }
      this.caption =
        t < 5.5
          ? '曲げで波打つのは、押される上の方だけ'
          : t < 10.5
            ? '上の方に横の板(水平補剛材)を付けて区切る(垂直補剛材の反対の面に付くので、裏から見る)。波は小さな区画に閉じこめられ、小さくなる'
            : '2段なら、さらに強い。そのぶん腹板を薄くできる';
      // 水平補剛材は腹板の裏(垂直補剛材の反対側)に付く。付けたら裏へ回り込む
      this.look(0, 0.15, 3.6, 2.2, hs.length ? 148 : 24, hs.length ? 16 : 10);
    } else if (s === 11) {
      // 座屈と強度は別: 左 = 板が波打つか、右 = 鋼が耐えるか
      const t = this.cyc(15, c, 10);
      const fade = this.renew(t, 15);
      this.girder(3, 1);
      this.gir.group.position.x = -2.2;
      this.gir.update({ bend: 0.18 * ramp(t, 1, 4) * fade, shear: 0.18 * ramp(t, 1, 4) * fade, dirAt: () => 1, sBend: 0.4 * fade });
      this.put('bk', -2.2, B / 2 + 0.7, 0.3, 1.2);
      this.cube.visible = true;
      this.cube.position.set(2.3, 0, 0);
      const r = ramp(t, 6, 10) * fade;
      (this.cube.material as THREE.MeshStandardMaterial).color.set('#9aa7ba').lerp(new THREE.Color('#e11d48'), r);
      if (t > 5) {
        const q = ramp(t, 5, 6) * fade;
        this.arr(2.3 - 0.75, 0, 0, -0.8 * q, 0, ORANGE);
        this.arr(2.3 + 0.75, 0, 0, 0.8 * q, 0, ORANGE);
        this.arr(2.3 + 0.75, 0.45, 0.2, 0, -0.8 * q, PURPLE);
        this.arr(2.3 - 0.75, -0.45, 0.2, 0, 0.8 * q, PURPLE);
        this.put('st', 2.3, B / 2 + 0.7, 0.3, 1.2);
      }
      this.caption =
        t < 5
          ? '座屈の照査: 薄い板が形を保てずに波打たないか。厚さと区切り方で決まる'
          : t < 10
            ? '強度の照査: 鋼そのものが、引張とずらす力を同時に受けても耐えるか。鋼の種類で決まる'
            : '道示の合成応力度(11.2.5)は右の強度の話。似た形の式でも、腹板の座屈の照査とは別';
      this.look(0, 0.3, 4.2, 2.3, 14, 8);
    } else if (s === 12) {
      // 座屈のあと: 斜めの引張の帯 + 補剛材(圧縮の柱)+ フランジ = トラス
      this.girder(8, 4);
      const t = this.cyc(21, c, 15);
      const fade = this.renew(t, 21);
      const p = ramp(t, 0.5, 3) * fade;
      const sag = (x: number) => 0.15 * p * Math.cos((Math.PI * x) / 8);
      this.gir.update({ shear: 0.26 * ramp(t, 2, 5) * fade, dirAt: left, sBend: (x) => 0.5 * p * (1 - Math.abs(x) / 4), sag });
      this.tensionBands(ramp(t, 5.5, 8.5) * fade, left);
      this.gir.glow(ramp(t, 9, 10.5) * fade);
      this.supportsAt(8, sag);
      this.arr(0, B / 2 + TF + 1.4, 0, 0, -1.1 * Math.max(0.1, p), INK);
      if (t > 6 && t < 20) this.put('band', -3, B / 2 + 0.55, 0.3, 1.4);
      if (t > 9.5 && t < 20) this.put('strut', 2, B / 2 + 0.55, 0.3, 1.4);
      this.caption =
        t < 5.5
          ? 'せん断で腹板が波打っても、桁はすぐには壊れない'
          : t < 9.5
            ? 'しわに沿った斜めの帯(オレンジ)が、引っ張られて荷重を運び続ける(張力場)'
            : t < 15
              ? '補剛材は押される柱、上下のフランジは弦。桁が、斜めの材をもつトラス橋のように働く(模式図)'
              : '道示の式に、この張力場の耐力を足す項はない。この余力を見込んで、波打つ応力に対する安全率を 1.25 と小さめにしている';
      this.look(0, 0, 4.8, 2.6, 18, 10);
    } else if (s === 13) {
      // 実験室
      const l = this.lab;
      const v = lab8Values(l);
      this.girder(l.ab * B, 1, l.nh ? H_POS[l.nh] : []);
      const tot = Math.max(1e-6, v.xs + v.xt);
      const amp = 0.32 * ramp(v.value, 1, 1.6); // 条件を超えた度合いの模式表示(座屈の発生の予測ではない)
      const sy = ALLOW[l.grade].sa * 1.7;
      this.gir.update({ bend: (amp * v.xs) / tot, shear: (amp * v.xt) / tot, dirAt: () => 1, sBend: l.sigma / sy });
      this.edgeLoads('bend', l.ab * B, Math.min(1.2, l.sigma / 200));
      this.edgeLoads('shear', l.ab * B, Math.min(1.2, l.tau / 100));
      this.gir.glow(0, l.nh ? 1 : 0);
      this.caption = v.value > 1 ? '11.4.3 の間隔の条件を満たさない(波は条件を超えた度合いを示す模式。座屈の予測ではない)' : '11.4.3 の間隔の条件を満たす(波は出さない)';
      // 水平補剛材があるときは、それが付く裏側から見る
      this.look(0, 0.15, Math.max(2.6, (l.ab * B) / 2 + 1.1), 2.2, l.nh ? 150 : 22, l.nh ? 16 : 10);
    }
    this.endArrows();
  }
}
