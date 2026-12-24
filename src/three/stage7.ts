import * as THREE from 'three';
import { alpha, corner2, loadFactor2 } from '../physics/beamcolumn.ts';
import { plateStrength } from '../physics/plate.ts';
import { writeStressColor } from './common.ts';
import { Box6, EXB, KB, exbValues, strengthGL } from './stage6.ts';
import { ShowBase, aimArrow, arrow, label, line, placeArrow, ramp, setLine, tube } from './kit.ts';

const STEEL = new THREE.Color('#9aa7ba');
const DARK = () => new THREE.MeshStandardMaterial({ color: '#6f7d94', metalness: 0.45, roughness: 0.5 });

function tag(text: string, color: string, size = 0.7, wide = 1, bg = false) {
  const s = label(text, color, wide, bg);
  s.scale.multiplyScalar(size);
  return s;
}

function dotMesh(color: string, r = 0.085) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 }));
}

/**
 * 照査② の例(板が薄く、柱が太短い)。cy = σbcy/σy、cz = σbcz/σy(α で割る前)。
 * 強軸の曲げの限界値は σy(箱形は横倒れで下げない。道示 H24 II 3.2.1)として、①の曲げの項にも同じ値を使う
 */
export const EX2 = { lamY: 0.35, lamZ: 0.5, R: 1.0, n: 0.15, cy: 0.25, cz: 0.05 };
export function ex2Values(e = EX2) {
  const pu = strengthGL(Math.max(e.lamY, e.lamZ), e.R);
  const pcl = plateStrength(e.R);
  const pey = 1 / (e.lamY * e.lamY);
  const pez = 1 / (e.lamZ * e.lamZ);
  const ay = alpha(e.n, pey);
  const az = alpha(e.n, pez);
  const u1 = e.n / pu + e.cy / ay + e.cz / az;
  return { pu, pcl, pey, pez, ay, az, u1, u2: corner2(e.n, e.cy, e.cz, pcl, pey, pez) };
}

// ---- 3軸のグラフ: 横(x)= 強軸の曲げ、縦(y)= 軸力、奥行き(z、手前向き)= 弱軸の曲げ。どれも使用割合 ----
const O3 = new THREE.Vector3(0.3, 0.85, -0.9);
const L3 = { x: 2.6, y: 2.5, z: 2.1 };
const P3 = (my: number, nr: number, mz: number) => new THREE.Vector3(O3.x + my * L3.x, O3.y + nr * L3.y, O3.z + mz * L3.z);

class Graph3 {
  group = new THREE.Group();
  plane: THREE.Mesh;
  private planeEdge: THREE.Line;
  surf: THREE.Mesh;
  edges: THREE.Mesh[] = [];
  private surfKey = '';
  private pt: THREE.Mesh;
  private hit: THREE.Mesh;
  private ray: THREE.Line;
  private drops: THREE.Line[] = [];
  /** 0: 和 = 1(増幅なし)、1: U = 1(α あり) */
  tags: THREE.Sprite[] = [];

  constructor() {
    const g = this.group;
    const ax3 = (to: THREE.Vector3, text: string, tagAt: THREE.Vector3, wide = 2) => {
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([O3, to]), new THREE.LineBasicMaterial({ color: '#1f2a44' }));
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 14), new THREE.MeshBasicMaterial({ color: '#1f2a44' }));
      head.position.copy(to);
      head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(O3).normalize());
      const t = tag(text, '#1f2a44', 0.95, wide);
      t.position.copy(tagAt);
      g.add(l, head, t);
    };
    ax3(P3(1.18, 0, 0), '強軸の曲げ', P3(0.78, -0.17, 0), 1.4);
    ax3(P3(0, 1.18, 0), '軸力', P3(0.12, 1.25, 0), 1);
    ax3(P3(0, 0, 1.25), '弱軸の曲げ', P3(0.18, -0.16, 1.2), 1.4);
    for (const [p, t] of [
      [P3(1, -0.06, 0), '1.0'],
      [P3(-0.08, 1, 0), '1.0'],
      [P3(-0.06, -0.05, 1), '1.0'],
      [P3(0.5, -0.06, 0), '0.5'],
      [P3(-0.08, 0.5, 0), '0.5'],
      [P3(-0.06, -0.05, 0.5), '0.5'],
    ] as const) {
      const s = tag(t, '#44536e', 0.8);
      s.position.copy(p);
      g.add(s);
    }
    // 床の格子(強軸と弱軸の面)
    const grid: THREE.Vector3[] = [];
    for (let i = 0; i <= 4; i++) {
      grid.push(P3(i / 4, 0, 0), P3(i / 4, 0, 1));
      grid.push(P3(0, 0, i / 4), P3(1, 0, i / 4));
    }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(grid), new THREE.LineBasicMaterial({ color: '#cbd5e1' })));
    // 増幅を考えない平面(3つの使用割合の和 = 1)
    const tri = new THREE.BufferGeometry().setFromPoints([P3(1, 0, 0), P3(0, 1, 0), P3(0, 0, 1)]);
    tri.computeVertexNormals();
    this.plane = new THREE.Mesh(tri, new THREE.MeshBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    this.planeEdge = new THREE.Line(new THREE.BufferGeometry().setFromPoints([P3(1, 0, 0), P3(0, 1, 0), P3(0, 0, 1), P3(1, 0, 0)]), new THREE.LineBasicMaterial({ color: '#64748b' }));
    g.add(this.plane, this.planeEdge);
    // U = 1 の面(α あり)
    const surfMat = new THREE.MeshStandardMaterial({ color: '#7c3aed', transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6 });
    this.surf = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
    this.surf.frustumCulled = false;
    g.add(this.surf);
    this.pt = dotMesh('#1f2a44', 0.075);
    this.hit = dotMesh('#6d28d9', 0.07);
    this.ray = line('#1f2a44');
    g.add(this.pt, this.hit, this.ray);
    for (let i = 0; i < 3; i++) {
      const l = line('#64748b', true);
      this.drops.push(l);
      g.add(l);
    }
    for (const [t, c] of [['和 = 1(増幅なし)', '#64748b'], ['U = 1(α あり)', '#6d28d9']] as const) {
      const s = tag(t, c, 0.85, 1.6);
      g.add(s);
      this.tags.push(s);
    }
    this.tags[0].position.copy(P3(0.62, 0.62, 0.05));
    this.tags[1].position.copy(P3(0.55, 0.32, 0.55));
    // 読み方: 原点 = 力なし。原点から遠いほど力が大きく、面の内側なら耐えられる
    const hint = tag('原点から遠いほど 力が大きい', '#475569', 0.7, 2.2);
    hint.position.copy(P3(0.62, 1.12, 0));
    g.add(hint);
  }

  /**
   * U = 1 の面を作る。軸力 n ごとに、2方向の曲げの限界は直線 my/αy + mz/αz = 1 − n/pu(三角形の切り口)。
   * amp: 0 で増幅なし(平面)、1 で α あり
   */
  setSurface(pu: number, pey: number, pez: number, amp: number) {
    const key = `${pu.toFixed(3)}|${pey.toFixed(3)}|${pez.toFixed(3)}|${amp.toFixed(2)}`;
    if (key === this.surfKey) return;
    this.surfKey = key;
    const al = (n: number, pe: number) => 1 - (amp * n) / (0.8 * pe);
    // 軸力の上限: 限界値か、どちらかの α が 0 になる所
    const nTop = Math.min(pu, (0.8 * Math.min(pey, pez)) / Math.max(amp, 1e-6)) * 0.999;
    const NI = 40;
    const NJ = 16;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= NI; i++) {
      const n = (nTop * i) / NI;
      const rest = Math.max(0, 1 - n / pu);
      const ay = Math.max(0, al(n, pey));
      const az = Math.max(0, al(n, pez));
      for (let j = 0; j <= NJ; j++) {
        const sj = j / NJ;
        const p = P3(sj * ay * rest, n / pu, (1 - sj) * az * rest);
        pos.push(p.x, p.y, p.z);
      }
    }
    for (let i = 0; i < NI; i++)
      for (let j = 0; j < NJ; j++) {
        const a = i * (NJ + 1) + j;
        const b = a + NJ + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.surf.geometry.dispose();
    this.surf.geometry = g;
    // 面の縁: 強軸だけ(mz = 0)・弱軸だけ(my = 0)の限界の線と、軸力 0 の線
    for (const e of this.edges) {
      this.group.remove(e);
      e.geometry.dispose();
    }
    const curveY: THREE.Vector3[] = [];
    const curveZ: THREE.Vector3[] = [];
    for (let i = 0; i <= NI; i++) {
      const n = (nTop * i) / NI;
      const rest = Math.max(0, 1 - n / pu);
      curveY.push(P3(Math.max(0, al(n, pey)) * rest, n / pu, 0));
      curveZ.push(P3(0, n / pu, Math.max(0, al(n, pez)) * rest));
    }
    this.edges = [tube(curveY, 0.026, '#6d28d9'), tube(curveZ, 0.026, '#6d28d9'), tube([P3(1, 0, 0), P3(0, 0, 1)], 0.02, '#6d28d9')];
    for (const e of this.edges) this.group.add(e);
  }

  /** 面の見せ方。amp は setSurface と同じ */
  showSurface(on: boolean, amp: number) {
    this.surf.visible = on && amp > 0.01;
    for (const e of this.edges) e.visible = this.surf.visible;
    this.tags[1].visible = this.surf.visible && amp > 0.9;
  }

  /** 黒い点(いまの使用割合。軸力 n/pu、曲げは α で割る前)と、面までの線 */
  setPoint(show: boolean, showRay: boolean, n: number, my: number, mz: number, pu: number, pey: number, pez: number) {
    const ptPos = P3(my, n / pu, mz);
    this.pt.visible = show;
    this.pt.position.copy(ptPos);
    const dropPts: [THREE.Vector3, THREE.Vector3][] = [
      [ptPos, P3(my, 0, mz)],
      [P3(my, 0, mz), P3(my, 0, 0)],
      [P3(my, 0, mz), P3(0, 0, mz)],
    ];
    this.drops.forEach((l, i) => {
      l.visible = show && n + my + mz > 0.01;
      (l.geometry as THREE.BufferGeometry).setFromPoints(dropPts[i]);
      l.computeLineDistances();
    });
    const g = loadFactor2(n, my, mz, pu, pey, pez);
    const ok = show && showRay && Number.isFinite(g) && g > 0;
    this.ray.visible = ok;
    this.hit.visible = ok;
    if (ok) {
      const h = P3(g * my, (g * n) / pu, g * mz);
      (this.ray.geometry as THREE.BufferGeometry).setFromPoints([O3, h]);
      this.hit.position.copy(h);
    }
  }
}

// ---- 増幅のグラフ: 横 = σc/σe、縦 = 曲がりの倍率 1/(1 − σc/σe) ----
const AX = (r: number) => 0.6 + r * 3.4;
const AY = (k: number) => 0.6 + (k - 1) * 0.62;
const AZ = -0.4;
const K_MAX = 6;
function ampPts(f: (r: number) => number, rMax: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 80; i++) {
    const r = (rMax * i) / 80;
    const k = f(r);
    if (k > K_MAX) break;
    pts.push(new THREE.Vector3(AX(r), AY(k), AZ));
  }
  return pts;
}

// ---- H形のはり(横倒れ座屈)。x の向きに長く、y が上、z が横 ----
export const HB = { L: 6, h: 0.9, bf: 0.7, y0: 1.5 };
export class HBeam {
  group = new THREE.Group();
  plates: { mesh: THREE.Mesh; base: Float32Array; map: (px: number, py: number) => [number, number, number] }[] = [];
  private tmp = new Float32Array(3);
  private load: THREE.Group;

  private readonly a1: boolean;
  constructor(a1 = false) {
    this.a1 = a1;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide });
    const { L, h, bf } = HB;
    // 断面の中の位置 [長さ方向 x, 断面の上下 ys, 断面の横 zs]
    const defs: [number, number, (px: number, py: number) => [number, number, number]][] = [
      [L, bf, (px, py) => [px, h / 2, py]],
      [L, bf, (px, py) => [px, -h / 2, py]],
      [L, h, (px, py) => [px, py, 0]],
    ];
    for (const [w, d, map] of defs) {
      const geo = new THREE.PlaneGeometry(w, d, 72, 6);
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.plates.push({ mesh, base: new Float32Array(geo.attributes.position.array as Float32Array), map });
    }
    // 支点(両端)。ねじれは止めてある
    for (const x of [-L / 2, L / 2]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, HB.y0 - h / 2, bf + 0.3), DARK());
      s.position.set(x, (HB.y0 - h / 2) / 2 - (a1 ? 0 : 0.2), 0);
      this.group.add(s);
    }
    this.load = arrow('#1f2a44');
    this.load.scale.set(2, 1, 2);
    this.group.add(this.load);
  }

  /** v: 下へのたわみ、u: 横へのずれ、phi: ねじれ(中央の値、rad)。m: 曲げの応力の大きさ(σ/σy、上の縁が圧縮)。
   *  loc: 上のフランジの張り出しの局部座屈(中央付近で、フランジが腹板の線のまわりに交互にねじれる量) */
  update(v: number, u: number, phi: number, m: number, loadLen: number, waves = 1, loc = 0, uniform = false, warp = 0) {
    const { L, h, y0 } = HB;
    for (const pl of this.plates) {
      const p = pl.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const ca = (pl.mesh.geometry.attributes.color as THREE.BufferAttribute).array as Float32Array;
      for (let k = 0; k < p.count; k++) {
        const [x, ys, zs] = pl.map(pl.base[k * 3], pl.base[k * 3 + 1]);
        const sn = Math.sin(Math.PI * (x / L + 0.5));
        // 横へのずれ・ねじれは、横に止めた点の間ごとの山(waves 個)
        const sw = waves === 1 ? sn : Math.sin(Math.PI * waves * (x / L + 0.5));
        const f = phi * sw;
        // 張り出しの局部座屈: 縁ほど大きく、半波長 0.45 で交互に上下(腹板の線は動かない)
        const lb = loc && ys > 0 ? loc * Math.exp(-((x / 1.3) ** 2)) * Math.sin((Math.PI * x) / 0.45) * (zs / (HB.bf / 2)) : 0;
        const y = ys * Math.cos(f) - zs * Math.sin(f) - v * sn + lb;
        const z = ys * Math.sin(f) + zs * Math.cos(f) + u * sw;
        // A1 の等曲げでは断面を横たわみの接線に合わせる。反りは薄肉H形の断面座標に比例。
        const slope = uniform ? u * Math.PI / L * Math.cos(Math.PI * (x / L + 0.5)) : 0;
        const dx = -slope * (z - u * sw) - warp * ys * zs * Math.cos(Math.PI * (x / L + 0.5));
        p.setXYZ(k, x + dx, y0 + y, z);
        writeStressColor(this.tmp, 0, Math.max(-1, Math.min(1, m * (uniform ? 1 : this.a1 && loadLen > 0 ? 1 - 2 * Math.abs(x) / L : sn) * (ys / (h / 2)))), 1, STEEL);
        ca[k * 3] = this.tmp[0];
        ca[k * 3 + 1] = this.tmp[1];
        ca[k * 3 + 2] = this.tmp[2];
      }
      p.needsUpdate = true;
      (pl.mesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      pl.mesh.geometry.computeVertexNormals();
    }
    // 中央の上のフランジの中心に、上から載せる
    const middle = Math.sin(Math.PI * waves / 2);
    const top = y0 + (h / 2) * Math.cos(phi * middle) - v + 0.05;
    this.load.position.set(0, 0, 0);
    placeArrow(this.load, 0, top + (this.a1 ? 0 : 0.2) + loadLen, u * middle + (h / 2) * Math.sin(phi * middle), 0, loadLen > 0.01 ? -loadLen : 0);
  }
}

/** 実験室の値: 細長比パラメータ(強軸・弱軸)、幅厚比パラメータ R、軸力 n = σc/σy、曲げ cy・cz = σbc/σy(α で割る前) */
export interface Lab7 {
  lamY: number;
  lamZ: number;
  R: number;
  n: number;
  cy: number;
  cz: number;
}
export function lab7Values(l: Lab7) {
  const pu = strengthGL(Math.max(l.lamY, l.lamZ), l.R);
  const pcl = plateStrength(l.R);
  const pey = 1 / (l.lamY * l.lamY);
  const pez = 1 / (l.lamZ * l.lamZ);
  const ay = alpha(l.n, pey);
  const az = alpha(l.n, pez);
  const ok = ay > 0 && az > 0;
  const t = ok ? [l.n / pu, l.cy / ay, l.cz / az] : [NaN, NaN, NaN];
  return { pu, pcl, pey, pez, ay, az, ok, t, u1: t[0] + t[1] + t[2], u2: ok ? corner2(l.n, l.cy, l.cz, pcl, pey, pez) : NaN };
}

export class Stage7Show extends ShowBase {
  lab: Lab7 = { lamY: 0.6, lamZ: 1.0, R: 0.9, n: 0.2, cy: 0.2, cz: 0.08 };
  private gOne = new THREE.Group();
  private box: Box6;
  private side: THREE.Group;
  private sideTag: THREE.Sprite;
  private sideZ: THREE.Group;
  private sideZTag: THREE.Sprite;
  private axisLine: THREE.Line;
  /** 曲がった柱の中心線(点線)と、もとの軸・中心線の札 */
  private midLine: THREE.Line;
  private axisTags: THREE.Sprite[] = [];
  private dLine: THREE.Line;
  private dTag: THREE.Sprite;
  private pdTag: THREE.Sprite;
  private up: THREE.Group;
  private corner: THREE.Mesh;
  private cornerTag: THREE.Sprite;
  private g3 = new Graph3();
  private gAmp = new THREE.Group();
  private ampDot: THREE.Mesh;
  private ampDot2: THREE.Mesh;
  private ampTags: THREE.Sprite[] = [];
  /** 狭い画面(スマホ)用の曲線の札、目盛り、軸の名前(広い画面用・狭い画面用) */
  private ampTagsN: THREE.Sprite[] = [];
  private ampTicks: THREE.Sprite[] = [];
  private ampWide: THREE.Sprite[] = [];
  private ampNarrow: THREE.Sprite[] = [];
  private gBeam = new THREE.Group();
  private beam = new HBeam();
  /** 横倒れの物差し l/b の寸法(固定点の間隔 l と、圧縮フランジの幅 b) */
  private ltDims = new THREE.Group();
  private gBar = new THREE.Group();
  private bars: THREE.Mesh[] = [];
  private ceil: THREE.Mesh;
  private barTags: THREE.Sprite[] = [];
  /** 積み上げ棒の各段の名前(軸力・強軸の曲げ・弱軸の曲げ) */
  private segTags: THREE.Sprite[] = [];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(-0.2);
    this.scene.add(this.gOne, this.g3.group, this.gAmp, this.gBeam);
    // x の向きが狭い(弱軸)、z の向きが広い(強軸)
    this.box = new Box6(4.4, 0.8, 1.3);
    this.gOne.add(this.box.group);
    this.side = arrow('#0d9488');
    this.side.scale.set(2, 1, 2);
    this.sideTag = tag('横からの力', '#0d9488', 1.5, 1.4, true);
    this.sideZ = arrow('#0d9488');
    this.sideZ.scale.set(2, 1, 2);
    this.sideZTag = tag('強軸の曲げ', '#0d9488', 1.9, 1.4, true);
    this.gOne.add(this.side, this.sideTag, this.sideZ, this.sideZTag);
    // 付加曲げ: もとの軸(点線)と、中ほどのずれ δ
    this.axisLine = line('#475569', true);
    setLine(this.axisLine, 0, 0, 0, 4.4, 0.75);
    this.axisLine.computeLineDistances();
    const mid = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 41 }, () => new THREE.Vector3()));
    this.midLine = new THREE.Line(mid, new THREE.LineDashedMaterial({ color: '#6d28d9', dashSize: 0.12, gapSize: 0.08 }));
    this.midLine.frustumCulled = false;
    this.gOne.add(this.midLine);
    for (const [t, c] of [['もとの軸', '#475569'], ['柱の中心線', '#6d28d9']] as const) {
      const s = tag(t, c, 1.15, 1.2, true);
      this.gOne.add(s);
      this.axisTags.push(s);
    }
    this.dLine = line('#6d28d9');
    this.dTag = tag('δ', '#6d28d9', 1.6, 0.6);
    this.pdTag = tag('P × δ が足される', '#6d28d9', 1.3, 2.2, true);
    this.up = arrow('#ea580c');
    this.up.scale.set(2, 1, 2);
    this.gOne.add(this.axisLine, this.dLine, this.dTag, this.pdTag, this.up);
    // 照査②: 最も圧縮される角
    this.corner = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 12), new THREE.MeshStandardMaterial({ color: '#e11d48', emissive: '#e11d48', emissiveIntensity: 0.6 }));
    this.cornerTag = tag('最も圧縮される角', '#e11d48', 1.8, 2.2, true);
    this.gOne.add(this.corner, this.cornerTag);

    // 増幅のグラフ
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.9), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false }));
    board.position.set(AX(0.5) - 0.1, AY(3.6) - 0.3, AZ - 0.1);
    this.gAmp.add(board);
    const axis = (x0: number, y0: number, x1: number, y1: number, c = '#64748b') => {
      const l = line(c);
      setLine(l, x0, y0, x1, y1, AZ - 0.02);
      this.gAmp.add(l);
    };
    axis(AX(0), AY(1), AX(1.02), AY(1));
    axis(AX(0), AY(1), AX(0), AY(6.2));
    axis(AX(1), AY(1), AX(1), AY(6.2), '#d5dce8');
    const put = (t: string, x: number, y: number, c = '#44536e', size = 0.7, wide = 1) => {
      const s = tag(t, c, size, wide);
      s.position.set(x, y, AZ);
      this.gAmp.add(s);
      return s;
    };
    for (const r of [0, 0.5, 0.8, 1]) this.ampTicks.push(put(r.toFixed(1), AX(r), AY(1) - 0.22));
    for (const k of [1, 2, 4, 6]) {
      this.ampTicks.push(put(`${k}倍`, AX(0) - 0.34, AY(k)));
      if (k > 1) axis(AX(0), AY(k), AX(1), AY(k), '#e2e8f0');
    }
    for (const t of this.ampTicks) t.userData.base = t.scale.clone();
    this.ampWide.push(put('σc / σe(押す応力 ÷ オイラー座屈応力)', AX(0.5), AY(1) - 0.55, '#1f2a44', 0.75, 4));
    this.ampWide.push(put('曲がりの倍率', AX(0) + 0.45, AY(6.55), '#1f2a44', 0.75, 1.8));
    this.ampNarrow.push(put('σc / σe', AX(0.5), AY(1) - 0.62, '#1f2a44', 1.15, 1.6));
    this.ampNarrow.push(put('曲がりの倍率', AX(0) + 0.75, AY(6.6), '#1f2a44', 1.15, 2));
    this.gAmp.add(tube(ampPts((r) => 1 / (1 - r), 0.999), 0.034, '#6d28d9'));
    this.gAmp.add(tube(ampPts((r) => 1 / (1 - r / 0.8), 0.8), 0.026, '#475569'));
    this.ampTags.push(put('理論 1/(1 − σc/σe)', AX(0.7), AY(5.4), '#6d28d9', 0.8, 2.6));
    this.ampTags.push(put('設計 1/α(0.8σe で割る)', AX(0.42), AY(4.4), '#475569', 0.8, 2.8));
    // 狭い画面: 曲線の名前は短くして大きく(曲線の上端の脇)
    this.ampTagsN.push(put('理論', AX(0.93), AY(4.6), '#6d28d9', 1.25, 1));
    this.ampTagsN.push(put('設計(0.8σe)', AX(0.3), AY(5.6), '#475569', 1.15, 2.2));
    this.ampDot = dotMesh('#6d28d9');
    this.ampDot2 = dotMesh('#475569', 0.07);
    this.gAmp.add(this.ampDot, this.ampDot2);

    // 横倒れ座屈
    this.gBeam.add(this.beam.group);
    {
      const { L, h, bf, y0 } = HB;
      const yl = y0 + h / 2 + 0.45;
      const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
      // l: 両端の支点(ねじれと横ずれを止めた点)の間
      this.ltDims.add(tube([V(-L / 2, yl, 0), V(L / 2, yl, 0)], 0.025, '#6d28d9'));
      for (const x of [-L / 2, L / 2]) this.ltDims.add(tube([V(x, y0 + h / 2 + 0.05, 0), V(x, yl + 0.15, 0)], 0.018, '#6d28d9'));
      const lt = tag('l(横に止めた点の間隔)', '#6d28d9', 1.05, 4.2, true);
      lt.position.set(0, yl + 0.32, 0);
      // b: 圧縮フランジ(上)の幅。右の端の近く
      const xb = L / 2 - 0.7;
      const yb = y0 + h / 2 + 0.06;
      const yb2 = yb + 0.12;
      this.ltDims.add(tube([V(xb, yb2, -bf / 2), V(xb, yb2, bf / 2)], 0.04, '#1f2a44', 0.9));
      for (const z of [-bf / 2, bf / 2]) this.ltDims.add(tube([V(xb, yb - 0.04, z), V(xb, yb2 + 0.12, z)], 0.025, '#1f2a44', 0.9));
      const bt = tag('b(フランジ幅)', '#1f2a44', 1.05, 2.8, true);
      bt.position.set(xb + 0.1, yb2 - 0.1, bf / 2 + 1.1);
      this.ltDims.add(lt, bt);
      this.ltDims.visible = false;
      this.gBeam.add(this.ltDims);
    }

    // 照査② の積み上げ棒: 軸力 + 強軸の曲げ/αy + 弱軸の曲げ/αz と、天井 σcl
    const colors = ['#1f2a44', '#0d9488', '#0284c7'];
    for (const c of colors) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1, 0.2), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.3 }));
      this.gBar.add(m);
      this.bars.push(m);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, BH, 0.05), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
    back.position.set(0, BH / 2, -0.12);
    this.ceil = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.25), new THREE.MeshStandardMaterial({ color: '#6d28d9', emissive: '#6d28d9', emissiveIntensity: 0.5 }));
    this.gBar.add(back, this.ceil);
    for (const [t, c] of [
      ['σy', '#64748b'],
      ['限界の線 σcal', '#6d28d9'],
      ['角の応力(合計)', '#1f2a44'],
    ] as const) {
      const s = tag(t, c, 1.0, t.length > 6 ? 3.4 : 1.4);
      this.gBar.add(s);
      this.barTags.push(s);
    }
    this.barTags[0].position.set(-0.45, BH, 0);
    for (const [t, c] of [
      ['軸力 σc', '#1f2a44'],
      ['強軸の曲げ σbcy/αy', '#0d9488'],
      ['弱軸の曲げ σbcz/αz', '#0284c7'],
    ] as const) {
      const s = tag(t, c, 0.85, 3.6, true);
      this.gBar.add(s);
      this.segTags.push(s);
    }
    const yTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.1), new THREE.MeshBasicMaterial({ color: '#64748b' }));
    yTop.position.set(0, BH, 0);
    this.gBar.add(yTop);
    this.gOne.add(this.gBar);
    this.setScene(0);
  }

  private show(one: boolean, what: 'none' | '3d' | 'amp' | 'beam' = 'none') {
    this.gOne.visible = one;
    this.g3.group.visible = what === '3d';
    this.gAmp.visible = what === 'amp';
    this.gBeam.visible = what === 'beam';
  }

  /** 横からの力の矢印。x の向き(弱軸)は柱の左から、z の向き(強軸)は手前から、中ほどの高さを押す */
  private sideArrows(lx: number, lz: number, Dx: number, Dz: number, xText = '横からの力') {
    placeArrow(this.side, -0.55 - lx + Dx, 2.2, 0, lx, 0);
    this.sideTag.visible = lx > 0.05;
    if (this.sideTag.userData.text !== xText) {
      // 弱軸の曲げは、照査② の積み上げ棒の段と同じ青にそろえる
      const col = xText === '弱軸の曲げ' ? '#0284c7' : '#0d9488';
      const m = (this.side.getObjectByName('shaft') as THREE.Mesh).material as THREE.MeshStandardMaterial;
      m.color.set(col);
      m.emissive.set(col);
      this.gOne.remove(this.sideTag);
      this.sideTag = tag(xText, col, 1.5, 1.4, true);
      this.sideTag.userData.text = xText;
      this.gOne.add(this.sideTag);
    }
    this.sideTag.position.set(-1.9 + 0.8 * Dx, 2.85, 0);
    aimArrow(this.sideZ, Dx, 2.2, 0.8 + lz + Dz, 0, 0, -lz);
    this.sideZTag.visible = lz > 0.05;
    this.sideZTag.position.set(0.6 + Dx, 1.2, 1.2 + Dz);
  }

  /** 照査② の棒(柱の右)。値は σ/σy */
  private setBars(parts: number[], pcl: number) {
    let y = 0;
    this.bars.forEach((b, i) => {
      const h = Math.max(0.001, parts[i] * BH);
      b.scale.y = h;
      b.position.set(0, y + h / 2, 0);
      y += h;
    });
    this.ceil.position.set(0, pcl * BH, 0);
    this.barTags[1].position.set(1.45, pcl * BH + 0.32, -0.75);
    // 名前は画面の左右へずらす(カメラは az 30° から見るので、x だけずらすと手前に寄って下がって見える)
    this.barTags[2].position.set(-0.35, y + 0.5, 0.3);
    // 各段の名前は段の中ほど(右)。薄い段でも重ならないように、下の名前から 0.32 以上あける
    let yb = 0;
    let prev = -1;
    this.segTags.forEach((t, i) => {
      const h = parts[i] * BH;
      const yy = Math.max(yb + h / 2, prev + 0.32);
      t.position.set(1.55, yy, -0.75);
      t.visible = h > 0.02;
      prev = yy;
      yb += h;
    });
  }

  protected tick() {
    const s = this.sceneIndex;
    const c = this.clock;
    this.gOne.position.set(0, 0, 0);
    this.gOne.scale.setScalar(1);
    this.sideArrows(0, 0, 0, 0);
    this.ltDims.visible = false;
    for (const o of [this.axisLine, this.midLine, ...this.axisTags, this.dLine, this.dTag, this.pdTag, this.up, this.corner, this.cornerTag, this.gBar]) o.visible = false;
    placeArrow(this.up, 0, 0, 0, 0, 0);
    const still = { Dx: 0, Al: 0, m: 4, mode: 'plate' as const, load: 0 };
    if (s === 0) {
      // 現象: 押しながら横から押す
      this.show(true);
      const t = this.cyc(20, c, 12);
      const fade = this.renew(t, 20);
      const p = ramp(t, 1, 4) * fade;
      const q = ramp(t, 5, 8) * fade;
      const D = (0.3 * q) / (1 - 0.5 * p * q);
      this.box.update({ ...still, Dx: D, load: p, sig: { avg: 0.3 * p, bx: KB * D } });
      this.sideArrows(q > 0.01 ? 0.3 + 0.8 * q : 0, 0, D, 0);
      this.caption =
        t < 5
          ? '柱を上から押す(軸力)'
          : t < 12
            ? '同時に、横からも押される(風・地震・荷重のずれ)'
            : '押されながら曲げられる柱。これを「はり柱」と呼ぶ';
      this.look(0, 2.3, 2.7, 3.4, 24 + Math.sin(c * 0.3) * 8, 10);
    } else if (s === 1) {
      // 付加曲げ: 先に横から押して δ₀、次に上から押すと P × δ が足されて δ が増える
      this.show(true);
      const t = this.cyc(22, c, 13);
      const fade = this.renew(t, 22);
      const q = ramp(t, 1, 4) * fade;
      const p = ramp(t, 6, 13) * fade;
      const r = 0.6 * p; // σc/σe
      const D = (0.3 * q) / (1 - r);
      this.box.update({ ...still, Dx: D, load: p, sig: { avg: 0.3 * p, bx: KB * D } });
      this.sideArrows(q > 0.01 ? 0.6 : 0, 0, D, 0);
      this.axisLine.visible = true;
      // 柱の中心線(点線): 柱の中ほどが δ だけずれた弓なり。もとの軸との間の距離が δ
      const mp = this.midLine.geometry.attributes.position as THREE.BufferAttribute;
      const shorten = (Math.PI * Math.PI * D * D) / (4 * 4.4);
      for (let i = 0; i <= 40; i++) {
        const v = i / 40;
        mp.setXYZ(i, D * Math.sin(Math.PI * v), v * (4.4 - shorten), 0.75);
      }
      mp.needsUpdate = true;
      this.midLine.computeLineDistances();
      this.midLine.visible = true;
      this.axisTags[0].visible = true;
      this.axisTags[0].position.set(-0.75, 0.55, 0.8);
      this.axisTags[1].visible = D > 0.05;
      this.axisTags[1].position.set(0.95 + D * 0.7, 3.5, 0.8);
      this.dLine.visible = D > 0.02;
      setLine(this.dLine, 0, 2.2, D, 2.2, 0.75);
      this.dTag.visible = this.dLine.visible;
      this.dTag.position.set(D / 2, 2.45, 0.8);
      this.pdTag.visible = p > 0.05;
      this.pdTag.position.set(2.15, 0.55, 0.3);
      this.caption =
        t < 5
          ? '横から押すと、柱は少し曲がる(δ₀)'
          : t < 13
            ? '上から押すと、力 P は曲がった柱を、さらに曲げる向きに働く'
            : '中ほどで P × δ の曲げが足され、δ が増える → 曲げがまた足される';
      this.look(0.3, 2.3, 2.8, 3.4, 12, 6);
    } else if (s === 2) {
      // 増幅のグラフと柱
      this.show(true, 'amp');
      this.gOne.position.set(-1.6, 0.2, 0);
      this.gOne.scale.setScalar(0.7);
      const t = this.cyc(24, c, 18);
      const fade = this.renew(t, 24);
      const r = 0.92 * ramp(t, 2, 18) * fade;
      const k = 1 / (1 - r);
      const D = Math.min(1.2, 0.15 * k);
      this.box.update({ ...still, Dx: D, load: r, sig: { avg: 0.4 * r, bx: KB * D } });
      this.sideArrows(0.5, 0, D, 0);
      this.ampDot.position.set(AX(r), AY(Math.min(K_MAX, k)), AZ + 0.05);
      this.ampDot.visible = k <= K_MAX;
      const k2 = r < 0.8 ? 1 / (1 - r / 0.8) : Infinity;
      this.ampDot2.visible = t > 10 && k2 <= K_MAX;
      this.ampDot2.position.set(AX(r), AY(Math.min(K_MAX, k2)), AZ + 0.05);
      // 狭い画面では、札を短く大きくし、柱の札は出さない(語りに書いてある)
      const narrow = this.aspect < 1.2;
      const tagsOn = narrow ? this.ampTagsN : this.ampTags;
      for (const g of [this.ampTags, this.ampTagsN]) g.forEach((x) => (x.visible = g === tagsOn));
      tagsOn[1].visible = t > 10;
      for (const x of this.ampWide) x.visible = !narrow;
      for (const x of this.ampNarrow) x.visible = narrow;
      for (const x of this.ampTicks) x.scale.copy(x.userData.base).multiplyScalar(narrow ? 1.5 : 1);
      this.sideTag.visible = !narrow;
      this.caption =
        t < 6
          ? '押す応力 σc が小さいうちは、曲がりはほとんど増えない'
          : t < 10
            ? 'σc がオイラー座屈応力 σe に近づくと、曲がりは急に大きくなる'
            : t < 17
              ? '設計の式は 0.8σe で割る(灰色)。早めに大きく見積もる'
              : '曲がりの倍率は 1/α。α = 1 − σc/(0.8σe)';
      this.look(0.9, 2.4, 3.6, 3.0, 8, 6);
    } else if (s === 3 && c % 34 < 8) {
      // 先に柱だけで、曲げる向きを1つずつ見せる(強軸 → 弱軸)。同じ大きさの曲げでも、弱軸の方が大きく曲がる
      const t = this.cyc(34, c, 26);
      this.show(true);
      const qy = ramp(t, 1, 2.5) * (1 - ramp(t, 3.8, 4.4));
      const qz = ramp(t, 4.6, 6) * (1 - ramp(t, 7.4, 8));
      this.boxBeamColumn(0, 0.3 * qy, 0.3 * qz, 1, 1);
      this.caption =
        t < 1
          ? '曲げる向きは2つある'
          : t < 4.4
            ? '断面の広い向きに曲げる = 強軸まわりの曲げ。曲がりにくい'
            : '断面の狭い向きに曲げる = 弱軸まわりの曲げ。同じ大きさでも、ずっと曲がりやすい';
      this.look(0, 2.3, 2.6, 3.3, 30, 14);
    } else if (s === 3 || s === 4 || s === 6) {
      // 3軸のグラフ(2方向の曲げ・増幅・照査①)
      this.gOne.position.set(-2.7, 0.55, 0.2);
      this.gOne.scale.setScalar(0.58);
      this.look(0.0, 2.0, 3.9, 2.7, 30, 16);
      this.show(true, '3d');
      const { pu, pey, pez } = exbValues();
      let n = EXB.n;
      let my = EXB.my;
      let mz = EXB.mz;
      let amp = 1;
      let showPt = true;
      let showRay = false;
      let showSurf = true;
      if (s === 3) {
        const t = this.cyc(34, c, 26) - 8;
        amp = 0;
        showSurf = false;
        n = EXB.n * ramp(t, 2, 5);
        my = EXB.my * ramp(t, 7, 10);
        mz = EXB.mz * ramp(t, 12, 15);
        showPt = t > 2;
        this.caption =
          t < 2
            ? '曲げの向きは2つある'
            : t < 7
              ? '上から押す力(軸力)。グラフの縦'
              : t < 12
                ? '断面の広い向きへ曲げる力 = 強軸まわりの曲げ。グラフの横'
                : t < 18
                  ? '狭い向きへ曲げる力 = 弱軸まわりの曲げ。グラフの奥行き'
                  : '3つの使用割合の和 = 1 の面(照査①だけ)。内側なら①は限界内(増幅を考えない場合)';
      } else if (s === 4) {
        const t = this.cyc(26, c, 19);
        amp = ramp(t, 12, 16);
        n = EXB.n * ramp(t, 2, 9);
        const ay = alpha(n, pey);
        const az = alpha(n, pez);
        this.caption =
          t < 2
            ? '横から曲げられた柱'
            : t < 12
              ? `押すと曲がりが増える(強軸 ${(1 / ay).toFixed(2)} 倍、弱軸 ${(1 / az).toFixed(2)} 倍)`
              : t < 19
                ? '耐えられる範囲は、三角の面から内側へへこむ(紫の面)'
                : '弱軸の側ほど、大きくへこむ(弱軸は σe が小さい)';
      } else {
        const t = this.cyc(22, c, 12);
        showRay = t > 5;
        this.caption =
          t < 5
            ? '黒い点 = いまの軸力と、2方向の曲げ(点線で各軸の値)'
            : t < 12
              ? '3つを同じ割合で増やしていくと、紫の面にぶつかる'
              : '面に届く倍率は 1/U より少し小さい(荷重を増やすと、曲げの増幅も大きくなるため)';
      }
      this.g3.setSurface(pu, pey, pez, Math.max(amp, 0.001));
      this.g3.showSurface(showSurf, amp);
      this.g3.tags[0].visible = s === 3 || (s === 4 && amp < 0.9);
      this.boxBeamColumn(n, my, mz, amp > 0 || s === 4 ? alpha(n, pey) : 1, amp > 0 || s === 4 ? alpha(n, pez) : 1);
      this.g3.setPoint(showPt, showRay, n, my, mz, pu, pey, pez);
    } else if (s === 5) {
      // 横倒れ座屈: H形のはりを強軸まわりに曲げると、圧縮側のフランジが横へはらみ、ねじれて倒れる
      this.show(false, 'beam');
      const t = this.cyc(26, c, 20);
      const fade = this.renew(t, 26);
      const p = ramp(t, 1, 6) * fade;
      // 倒れたあと、物差し(l と b)を見せる前に、まっすぐに戻す
      const lt = ramp(t, 6.5, 10) * (1 - ramp(t, 13, 14.5));
      this.beam.update(0.12 * p, 0.5 * lt, 0.7 * lt, 0.55 * p + 0.25 * lt, 0.3 + 0.6 * p);
      this.ltDims.visible = t > 14.5 && t < 25;
      this.caption =
        t < 6
          ? 'H形のはりを、強軸まわり(背の高い向き)に曲げる。上のフランジは圧縮(青)'
          : t < 13
            ? '圧縮されたフランジが横へはらみ、はりがねじれて倒れる = 横倒れ座屈'
            : t < 14.5
              ? 'だから強軸の曲げの限界値 σbagy は、横倒れを考えて下げる'
              : t < 20
                ? '倒れやすさの物差しは l/b。横に止めた点の間隔 l が長く、フランジ幅 b が狭いほど倒れやすい'
                : t < 25
                  ? 'l/b から λb を出し、柱と同じ形の曲線で下げる(右の式)。弱軸の曲げと箱形断面では下げない'
                  : '';
      this.look(0, 1.2, 4.6, 2.6, 40 + Math.sin(c * 0.25) * 8, 30);
    } else if (s === 7 || s === 9) {
      // 照査②: 2方向の曲げで、1つの角に圧縮が集まる。角の応力 ≦ σcl
      this.show(true);
      this.gOne.position.set(-0.6, 0, 0);
      const e = ex2Values();
      const t = s === 9 ? 24 : this.cyc(24, c, 18.1);
      const g = s === 9 ? 1 : ramp(t, 1, 6);
      const n = EX2.n * g;
      const ay = alpha(n, e.pey);
      const az = alpha(n, e.pez);
      const Dx = Math.min(0.9, 1.6 * EX2.cz * g / az);
      const Dz = -Math.min(0.9, 1.2 * EX2.cy * g / ay);
      this.box.update({ Dx, Dz, Al: 0, m: 8, mode: 'panel', load: n * 2.5, sig: { avg: n, bx: (EX2.cz * g) / az, bz: -(EX2.cy * g) / ay } });
      this.sideArrows(0.3 + 2.4 * EX2.cz * g, 0.3 + 2.4 * EX2.cy * g, Dx, Dz, '弱軸の曲げ');
      // 角(−x、+z)を赤い線で示す。柱の中ほどの位置に合わせて傾ける代わりに、中ほどのずれだけ足す
      this.corner.visible = t > 7 || s === 9;
      this.corner.position.set(-0.4 + Dx * 0.66, 2.2, 0.65 + Dz * 0.66);
      this.cornerTag.visible = this.corner.visible;
      this.cornerTag.position.set(-1.4 + Dx, 4.0, 0.9 + Dz);
      this.gBar.visible = s === 7 && t > 11;
      this.gBar.position.set(2.0, 0, 0);
      const parts = [n, (EX2.cy * g) / ay, (EX2.cz * g) / az];
      const grow = ramp(t, 11, 15);
      this.setBars([parts[0], parts[1] * ramp(grow, 0.3, 0.65), parts[2] * ramp(grow, 0.65, 1)], e.pcl);
      // 限界の線は、積み上げた後に出す(名前はその後)
      this.ceil.visible = s === 9 || t > 16;
      this.barTags[1].visible = s === 9 || t > 18;
      this.caption =
        s === 9
          ? ''
          : t < 7
            ? '軸力と、強軸・弱軸の2方向の曲げを同時に受ける柱'
            : t < 11
              ? '曲げの圧縮が重なる1つの角に、圧縮が集まる(赤い線)'
              : t < 16
                ? '角の応力を積み上げる: 軸力 + 強軸の曲げ(増幅後)+ 弱軸の曲げ(増幅後)'
                : t < 18
                  ? 'この角の板が、局部座屈しないで耐えられる限界の線(紫)'
                  : '限界の線を σcal(局部座屈に対する許容応力度)と呼ぶ。角の応力が超えないこと = 照査②';
      this.look(0.4, 2.3, 2.9, 3.4, 30 + (s === 9 ? Math.sin(c * 0.3) * 10 : 0), 14);
    } else if (s === 8) {
      // 引張のとき: 引っ張ると、曲げの圧縮を打ち消す。曲がりは増えないので α は使わない
      this.show(true);
      const t = this.cyc(20, c, 12);
      const fade = this.renew(t, 20);
      const q = ramp(t, 1, 4) * fade;
      const p = ramp(t, 5, 9) * fade;
      const D = 0.4 * q;
      this.box.update({ ...still, Dx: D, load: 0, sig: { avg: -0.35 * p, bx: KB * D } });
      this.sideArrows(q > 0.01 ? 0.6 : 0, 0, D, 0);
      placeArrow(this.up, 0, 4.7, 0, 0, p > 0.01 ? 0.4 + 0.6 * p : 0);
      this.up.visible = p > 0.01;
      this.caption =
        t < 5
          ? '横から押されて曲がった柱'
          : t < 12
            ? '上へ引っ張ると、全体が伸びる(オレンジ = 引張)。曲げの圧縮は打ち消される'
            : '曲がりは増えない(付加曲げは曲がりを戻す向き)。だから α で割らない';
      this.look(0.2, 2.4, 2.7, 3.4, 18, 8);
    } else {
      // 実験室: 3軸のグラフの上に、いまの柱の点
      const l = this.lab;
      const v = lab7Values(l);
      this.gOne.position.set(-2.7, 0.55, 0.2);
      this.gOne.scale.setScalar(0.58);
      this.look(0.0, 2.0, 3.9, 2.7, 30, 16);
      this.show(true, '3d');
      this.g3.setSurface(v.pu, v.pey, v.pez, 1);
      this.g3.showSurface(true, 1);
      this.g3.tags[0].visible = false;
      // 3軸のグラフの曲げは、曲げの限界値(σy とする)に対する割合 = cy・cz
      this.boxBeamColumn(l.n, l.cy, l.cz, v.ay, v.az);
      this.g3.setPoint(true, v.ok, l.n, l.cy, l.cz, v.pu, v.pey, v.pez);
      this.caption = '';
    }
  }

  /** 3軸のグラフの横の柱: 横からの力でたわみ、軸力で増幅される(見やすく誇張) */
  private boxBeamColumn(n: number, my: number, mz: number, ay: number, az: number) {
    const ky = ay > 0.05 ? 1 / ay : 20;
    const kz = az > 0.05 ? 1 / az : 20;
    const Dx = Math.min(0.9, 1.6 * mz * kz);
    const Dz = -Math.min(0.9, 1.2 * my * ky);
    this.box.update({ Dx, Dz, Al: 0, m: 8, mode: 'panel', load: n * 2.5, sig: { avg: n, bx: mz * kz, bz: -my * ky } });
    this.sideArrows(mz > 0.005 ? 0.3 + 2.4 * mz : 0, my > 0.005 ? 0.3 + 2.4 * my : 0, Dx, Dz, '弱軸の曲げ');
  }
}

/** 照査② の棒の高さ(σy = 1 にあたる) */
const BH = 3.6;
