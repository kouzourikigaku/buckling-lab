import * as THREE from 'three';
import { dohshiOld } from '../physics/curves.ts';
import { alpha, loadFactor2 } from '../physics/beamcolumn.ts';
import { plateStrength } from '../physics/plate.ts';
import { SurfGrid, plateStressAt } from './stage5.ts';
import { writeStressColor } from './common.ts';
import { ShowBase, aimArrow, arrow, label, line, placeArrow, ramp, setLine, tube, axisGuide } from './kit.ts';

const STEEL = new THREE.Color('#9aa7ba');
const DARK = () => new THREE.MeshStandardMaterial({ color: '#6f7d94', metalness: 0.45, roughness: 0.5 });

function tag(text: string, color: string, size = 0.7, wide = 1) {
  const s = label(text, color, wide);
  s.scale.multiplyScalar(size);
  return s;
}

interface BoxState {
  /** 柱ごと曲がるずれ。Dx = 断面の狭い向き(弱軸まわりの曲げ・座屈)、Dz = 広い向き(強軸まわりの曲げ) */
  Dx: number;
  Dz?: number;
  /** 板の波の高さ(局部座屈) */
  Al: number;
  /** 縦の波の数 */
  m: number;
  /** 壁ごとの波の大きさの倍率(0: +z、1: +x、2: −z、3: −x)。省くと 1 */
  alw?: number[];
  /** panel: 板の幅に波を2つ。plate: 1つ */
  mode: 'panel' | 'plate';
  load: number;
  /**
   * 応力の色(σ/σy、圧縮を正)。省くと鋼の地色。
   * avg = 軸力による平均の圧縮。el = 板が波打つ応力(超えた分は角が受ける)。
   * bx・bz = 曲げによる、柱の中ほどの断面の端の応力。正なら +x・+z の側が伸びる(曲がりの外側)
   */
  sig?: { avg: number; el?: number; bx?: number; bz?: number };
}

/** 4枚の板でできた長方形の箱形の柱。x の向きが狭い(弱軸)、z の向きが広い(強軸) */
class Box6 {
  group = new THREE.Group();
  private walls: { mesh: THREE.Mesh; base: Float32Array; grid: SurfGrid; cos: number; sin: number; sgn: number; w: number; off: number }[] = [];
  private top: THREE.Mesh;
  private arrow: THREE.Group;
  private tmp = new Float32Array(3);

  constructor(private a: number, private wx: number, private wz: number) {
    // 壁の色は頂点ごとの応力の色(押す前は鋼の地色)
    const wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const th = (i * Math.PI) / 2;
      g.rotation.y = th;
      // 0・2 番は z の向きを向く壁(幅 wx)、1・3 番は x の向きを向く壁(幅 wz)
      const w = i % 2 ? wz : wx;
      const off = i % 2 ? wx / 2 : wz / 2;
      const geo = new THREE.PlaneGeometry(w, a, 32, 96);
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(0, a / 2, off);
      mesh.frustumCulled = false;
      const grid = new SurfGrid(w, a, Math.max(4, Math.round(w * 7)), Math.round((a / w) * Math.max(4, Math.round(w * 7))));
      mesh.add(grid.lines);
      g.add(mesh);
      this.walls.push({ mesh, base: new Float32Array(geo.attributes.position.array as Float32Array), grid, cos: Math.cos(th), sin: Math.sin(th), sgn: i % 2 ? -1 : 1, w, off });
      this.group.add(g);
    }
    const dark = DARK();
    const bot = new THREE.Mesh(new THREE.BoxGeometry(wx + 0.7, 0.18, wz + 0.7), dark);
    bot.position.y = -0.09;
    this.top = new THREE.Mesh(new THREE.BoxGeometry(wx + 0.7, 0.18, wz + 0.7), dark);
    this.arrow = arrow('#1f2a44');
    this.arrow.scale.set(2, 1, 2);
    this.group.add(bot, this.top, this.arrow);
  }

  update(o: BoxState) {
    const { a } = this;
    const n = o.mode === 'panel' ? 2 : 1;
    const Dz = o.Dz ?? 0;
    const sx = (o.Dx * Math.PI) / a;
    const sz = (Dz * Math.PI) / a;
    const shorten = (Math.PI * Math.PI * (o.Dx * o.Dx + Dz * Dz)) / (4 * a);
    const sg = o.sig;
    const across = sg ? plateStressAt(sg.avg, sg.el) : null;
    this.walls.forEach((w, wi) => {
      // 板の中の点(面内 x、面外 z)を、柱ごとのずれ(x・z の2方向)+板の波で動かす
      const al = o.Al * (o.alw?.[wi] ?? 1);
      const wave = (u: number, v: number) => w.sgn * al * Math.sin(o.m * Math.PI * v) * Math.sin(n * Math.PI * u);
      const gx = (v: number) => o.Dx * Math.sin(Math.PI * v);
      const gz = (v: number) => Dz * Math.sin(Math.PI * v);
      const dx = (_u: number, v: number) => gx(v) * w.cos - gz(v) * w.sin;
      const dz = (u: number, v: number) => wave(u, v) + gx(v) * w.sin + gz(v) * w.cos;
      // 柱が傾く分: 柱の軸から離れた点ほど上下に動く
      const dy = (u: number, v: number) => {
        const xl = (u - 0.5) * w.w;
        const X0 = xl * w.cos + w.off * w.sin;
        const Z0 = -xl * w.sin + w.off * w.cos;
        return -(X0 * sx + Z0 * sz) * Math.cos(Math.PI * v) - shorten * v;
      };
      const p = w.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const ca = (w.mesh.geometry.attributes.color as THREE.BufferAttribute).array as Float32Array;
      for (let k = 0; k < p.count; k++) {
        const u = w.base[k * 3] / w.w + 0.5;
        const v = w.base[k * 3 + 1] / a + 0.5;
        p.setXYZ(k, w.base[k * 3] + dx(u, v), w.base[k * 3 + 1] + dy(u, v), dz(u, v));
        if (sg && across) {
          // 断面の中での位置(柱の軸から、x・z の向きにどれだけ離れているか。端で ±1)
          const xl = (u - 0.5) * w.w;
          const xn = (xl * w.cos + w.off * w.sin) / (this.wx / 2);
          const zn = (-xl * w.sin + w.off * w.cos) / (this.wz / 2);
          const sv = across(u) - ((sg.bx ?? 0) * xn + (sg.bz ?? 0) * zn) * Math.sin(Math.PI * v);
          writeStressColor(this.tmp, 0, Math.max(-1, Math.min(1, sv)), 1, STEEL);
          ca[k * 3] = this.tmp[0];
          ca[k * 3 + 1] = this.tmp[1];
          ca[k * 3 + 2] = this.tmp[2];
        } else {
          ca[k * 3] = STEEL.r;
          ca[k * 3 + 1] = STEEL.g;
          ca[k * 3 + 2] = STEEL.b;
        }
      }
      p.needsUpdate = true;
      (w.mesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      w.mesh.geometry.computeVertexNormals();
      w.grid.update(dz, dx, dy);
    });
    this.top.position.y = a + 0.09 - shorten;
    const len = 0.3 + 0.8 * Math.min(1.2, o.load);
    placeArrow(this.arrow, 0, a + 0.24 - shorten + len, 0, 0, o.load > 0.005 ? -len : 0);
  }
}

/**
 * 柱の断面(上から見た形)の図。4枚の壁を、角に近い「働く幅(有効幅)」2本と、真ん中の「波打って働きにくい」部分に分けて描く。
 * 横 = 柱の x(左が −x)、縦 = 柱の z(下が手前 +z)。
 */
class SecDiagram {
  group = new THREE.Group();
  private walls: { a: THREE.Mesh; b: THREE.Mesh; m: THREE.Mesh; len: number; vert: boolean; c: number }[] = [];
  constructor(W: number, H: number, private t: number) {
    const eff = new THREE.MeshStandardMaterial({ color: '#1d4ed8', emissive: '#1d4ed8', emissiveIntensity: 0.35, roughness: 0.5 });
    const mid = new THREE.MeshStandardMaterial({ color: '#94a3b8', transparent: true, opacity: 0.45, roughness: 0.6 });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.0, H + 1.45), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false }));
    board.position.set(0, -0.16, -0.05);
    this.group.add(board);
    const outline = line('#94a3b8', true);
    (outline.geometry as THREE.BufferGeometry).setFromPoints([
      new THREE.Vector3(-W / 2, -H / 2, 0),
      new THREE.Vector3(W / 2, -H / 2, 0),
      new THREE.Vector3(W / 2, H / 2, 0),
      new THREE.Vector3(-W / 2, H / 2, 0),
      new THREE.Vector3(-W / 2, -H / 2, 0),
    ]);
    outline.computeLineDistances();
    this.group.add(outline);
    // 左(−x)・右(+x)は縦の壁、上(奥 −z)・下(手前 +z)は横の壁
    for (const [vert, c, len] of [[true, -W / 2, H], [true, W / 2, H], [false, H / 2, W], [false, -H / 2, W]] as const) {
      const mk = (m: THREE.Material) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.05), m);
        this.group.add(b);
        return b;
      };
      this.walls.push({ a: mk(eff), b: mk(eff), m: mk(mid), len, vert, c });
    }
    const title = tag('柱の断面(上から見た形)', '#1f2a44', 0.95, 2.4);
    title.position.set(0, H / 2 + 0.38, 0.02);
    const k1 = tag('■ 働く幅(有効幅)', '#1d4ed8', 0.9, 2);
    k1.position.set(0, -H / 2 - 0.32, 0.02);
    const k2 = tag('■ 波打って働きにくい', '#475569', 0.9, 2.2);
    k2.position.set(0, -H / 2 - 0.66, 0.02);
    this.group.add(title, k1, k2);
    this.setEff([1, 1, 1, 1]);
  }
  /** 壁ごとの働く幅の割合(左 −x、右 +x、上 −z、下 +z) */
  setEff(be: number[]) {
    const t = this.t;
    this.walls.forEach((w, i) => {
      const e = Math.max(0.02, Math.min(1, be[i]));
      const seg = (w.len * e) / 2;
      const midLen = Math.max(0.001, w.len - 2 * seg);
      const put = (m: THREE.Mesh, pos: number, len: number) => {
        if (w.vert) {
          m.position.set(w.c, pos, 0);
          m.scale.set(t, len, 1);
        } else {
          m.position.set(pos, w.c, 0);
          m.scale.set(len, t, 1);
        }
      };
      put(w.a, w.len / 2 - seg / 2, seg);
      put(w.b, -w.len / 2 + seg / 2, seg);
      put(w.m, 0, midLen);
      w.m.visible = e < 0.995;
    });
  }
}
/** なぜ掛けるのかの場面で使う「使える断面の割合」(補足 Q8 の仮定値 150 ÷ 250 と同じ) */
const BE = 0.6;

// グラフ(横: 柱の細長さ λ̄、縦: 強さ)
const GX = (l: number) => 0.4 + l * 1.7;
const GY = (s: number) => 0.9 + s * 2.3;
const GZ = -0.3;
function curvePts(f: (l: number) => number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 70; i++) {
    const l = 0.01 + (2.1 * i) / 70;
    pts.push(new THREE.Vector3(GX(l), GY(f(l)), GZ));
  }
  return pts;
}

/** 曲げの色: 絵の上の曲がり 1 あたりの、断面の端の応力 σ/σy(曲がりは誇張しているので、色に合わせた換算) */
const KB = 0.95;

/** 局部座屈を考慮しない強さ(全体座屈だけ)と、考慮した強さ(掛け算)。旧道示の考え方 */
export const strengthG = (lam: number) => dohshiOld(lam);
export const strengthGL = (lam: number, R: number) => dohshiOld(lam) * plateStrength(R);
/**
 * 軸力と2方向の曲げの場面の例。lamY・lamZ = 強軸・弱軸まわりの細長比パラメータ(弱軸の方が細長い)。
 * n = σc/σy、my = σbcy/σbgy、mz = σbcz/σb0(α で割る前の曲げの使用割合)
 */
export const EXB = { lamY: 0.7, lamZ: 1.3, R: 0.6, n: 0.16, my: 0.2, mz: 0.13 };
/** 例の柱の値: pu = σcz/σy(細長い弱軸で決まる)、pey・pez = σe/σy */
export function exbValues(e = EXB) {
  return { pu: strengthGL(Math.max(e.lamY, e.lamZ), e.R), pey: 1 / (e.lamY * e.lamY), pez: 1 / (e.lamZ * e.lamZ) };
}

// 3軸のグラフ: 横(x)= 強軸の曲げ、縦(y)= 軸力、奥行き(z、手前向き)= 弱軸の曲げ。どれも使用割合
const O3 = new THREE.Vector3(0.3, 0.85, -0.9);
const L3 = { x: 2.6, y: 2.5, z: 2.1 };
const P3 = (my: number, nr: number, mz: number) => new THREE.Vector3(O3.x + my * L3.x, O3.y + nr * L3.y, O3.z + mz * L3.z);

function dotMesh(color: string, r = 0.085) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 }));
}

export class Stage6Show extends ShowBase {
  private gOne = new THREE.Group();
  /** なぜ掛けるのかの場面: 断面の図 */
  private gWhy = new THREE.Group();
  private sec: SecDiagram;
  /** なぜ掛けるのかの場面の段階(Stage6.tsx が式のカードに使う)。-1 = ほかの場面 */
  info = { phase: -1 };
  private box: Box6;
  private side: THREE.Group;
  private sideTag: THREE.Sprite;
  private sideZ: THREE.Group;
  private sideZTag: THREE.Sprite;
  private gPair = new THREE.Group();
  private thick: Box6;
  private thin: Box6;
  private gGraph = new THREE.Group();
  private cG: THREE.Mesh;
  private cGL: THREE.Mesh | null = null;
  private lastR = -1;
  private g3 = new THREE.Group();
  private surf: THREE.Mesh;
  private surfMat: THREE.MeshStandardMaterial;
  private edges: THREE.Mesh[] = [];
  private planeEdge: THREE.Line;
  private plane: THREE.Mesh;
  private surfKey = '';
  private pt: THREE.Mesh;
  private hit: THREE.Mesh;
  private ray: THREE.Line;
  private drops: THREE.Line[] = [];
  private tags3: THREE.Sprite[] = [];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(-0.2);
    this.scene.add(this.gOne, this.gPair, this.gGraph, this.g3, this.gWhy);
    this.sec = new SecDiagram(1.3, 2.1, 0.11);
    this.gWhy.add(this.sec.group);
    this.gWhy.position.set(3.05, 2.55, 0.2);
    this.gWhy.rotation.y = THREE.MathUtils.degToRad(22);
    // x の向きが狭い(弱軸)、z の向きが広い(強軸)
    this.box = new Box6(4.4, 0.8, 1.3);
    this.gOne.add(this.box.group);
    // 横から押す力(曲げを生む)。x の向き = 弱軸まわりの曲げ、z の向き = 強軸まわりの曲げ
    this.side = arrow('#ea580c');
    this.side.scale.set(2, 1, 2);
    this.sideTag = tag('弱軸の曲げ', '#ea580c', 1.9, 1.4);
    this.sideZ = arrow('#ea580c');
    this.sideZ.scale.set(2, 1, 2);
    this.sideZTag = tag('強軸の曲げ', '#ea580c', 1.9, 1.4);
    this.gOne.add(this.side, this.sideTag, this.sideZ, this.sideZTag);

    this.thick = new Box6(4.4, 0.8, 1.3);
    this.thick.group.position.x = -1.7;
    this.thin = new Box6(4.4, 0.8, 1.3);
    this.thin.group.position.x = 1.7;
    this.gPair.add(this.thick.group, this.thin.group);
    for (const [t, x] of [['板が厚い柱', -1.7], ['板が薄い柱', 1.7]] as const) {
      const s = tag(t, '#1f2a44', 0.8);
      s.position.set(x, -0.6, 0.9);
      this.gPair.add(s);
    }

    // λ のグラフ
    const board = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 4.7), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false }));
    board.position.set(GX(1.05) - 0.35, GY(0.55) - 0.42, GZ - 0.1);
    this.gGraph.add(board);
    const axis = (x0: number, y0: number, x1: number, y1: number, c = '#64748b') => {
      const l = line(c);
      setLine(l, x0, y0, x1, y1, GZ - 0.02);
      this.gGraph.add(l);
    };
    axis(GX(0), GY(0), GX(2.15), GY(0));
    axis(GX(0), GY(0), GX(0), GY(1.25));
    const put = (t: string, x: number, y: number, c = '#44536e', size = 0.7, wide = 1) => {
      const s = tag(t, c, size, wide);
      s.position.set(x, y, GZ);
      this.gGraph.add(s);
    };
    for (const l of [0.5, 1, 1.5, 2]) put(l.toFixed(1), GX(l), GY(0) - 0.22);
    for (const [y, t] of [[GY(1), '1.0'], [GY(0.5), '0.5']] as const) {
      put(t, GX(0) - 0.36, y);
      axis(GX(0), y, GX(2.15), y, '#d5dce8');
    }
    put('σ/σy', GX(0) + 0.35, GY(1.33), '#1f2a44', 0.75, 2);
    this.gGraph.add(
      axisGuide({ x0: GX(0), x1: GX(2.15), y0: GY(0), y1: GY(1.2), z: GZ, below: 0.62, left: 0.62, xLeft: '← 太く短い', xRight: '細く長い →', xName: '細長比パラメータ λ', yText: '耐えられる力 →', glyph: 'column', size: 0.75 }),
    );
    this.cG = tube(curvePts(strengthG), 0.036, '#0284c7');
    this.gGraph.add(this.cG);

    // 3軸のグラフ
    const ax3 = (to: THREE.Vector3, text: string, tagAt: THREE.Vector3, wide = 2) => {
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([O3, to]), new THREE.LineBasicMaterial({ color: '#1f2a44' }));
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 14), new THREE.MeshBasicMaterial({ color: '#1f2a44' }));
      head.position.copy(to);
      head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(O3).normalize());
      const t = tag(text, '#1f2a44', 0.95, wide);
      t.position.copy(tagAt);
      this.g3.add(l, head, t);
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
      this.g3.add(s);
    }
    // 床の格子(強軸と弱軸の面)
    const grid: THREE.Vector3[] = [];
    for (let i = 0; i <= 4; i++) {
      grid.push(P3(i / 4, 0, 0), P3(i / 4, 0, 1));
      grid.push(P3(0, 0, i / 4), P3(1, 0, i / 4));
    }
    const gl = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(grid), new THREE.LineBasicMaterial({ color: '#cbd5e1' }));
    this.g3.add(gl);
    // 増幅を考えない平面(3つの使用割合の和 = 1)
    const tri = new THREE.BufferGeometry().setFromPoints([P3(1, 0, 0), P3(0, 1, 0), P3(0, 0, 1)]);
    tri.computeVertexNormals();
    this.plane = new THREE.Mesh(tri, new THREE.MeshBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    this.planeEdge = new THREE.Line(new THREE.BufferGeometry().setFromPoints([P3(1, 0, 0), P3(0, 1, 0), P3(0, 0, 1), P3(1, 0, 0)]), new THREE.LineBasicMaterial({ color: '#64748b' }));
    this.g3.add(this.plane, this.planeEdge);
    // U = 1 の面(α あり)
    this.surfMat = new THREE.MeshStandardMaterial({ color: '#7c3aed', transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6 });
    this.surf = new THREE.Mesh(new THREE.BufferGeometry(), this.surfMat);
    this.surf.frustumCulled = false;
    this.g3.add(this.surf);
    this.pt = dotMesh('#1f2a44', 0.075);
    this.hit = dotMesh('#6d28d9', 0.07);
    this.ray = line('#1f2a44');
    this.g3.add(this.pt, this.hit, this.ray);
    for (let i = 0; i < 3; i++) {
      const l = line('#64748b', true);
      this.drops.push(l);
      this.g3.add(l);
    }
    for (const [t, c] of [['和 = 1(増幅なし)', '#64748b'], ['U = 1(α あり)', '#6d28d9']] as const) {
      const s = tag(t, c, 0.85, 1.6);
      this.g3.add(s);
      this.tags3.push(s);
    }
    this.tags3[0].position.copy(P3(0.62, 0.62, 0.05));
    // 3軸のグラフの読み方: 原点 = 力なし。原点から遠いほど力が大きく、面の内側なら耐えられる
    const hint = tag('原点から遠いほど 力が大きい', '#475569', 0.7, 2.2);
    hint.position.copy(P3(0.62, 1.12, 0));
    this.g3.add(hint);
    this.tags3[1].position.copy(P3(0.55, 0.32, 0.55));
    this.setScene(0);
  }

  private setR(R: number) {
    if (Math.abs(R - this.lastR) < 0.004) return;
    this.lastR = R;
    if (this.cGL) {
      this.gGraph.remove(this.cGL);
      this.cGL.geometry.dispose();
    }
    this.cGL = tube(curvePts((l) => strengthGL(l, R)), 0.03, '#6d28d9');
    this.cGL.position.z = 0.03;
    this.gGraph.add(this.cGL);
  }

  /**
   * U = 1 の面を作る。軸力 n ごとに、2方向の曲げの限界は直線 my/αy + mz/αz = 1 − n/pu(三角形の切り口)。
   * amp: 0 で増幅なし(平面)、1 で α あり
   */
  private setSurface(pu: number, pey: number, pez: number, amp: number) {
    const key = `${pu.toFixed(3)}|${pey.toFixed(3)}|${pez.toFixed(3)}|${amp.toFixed(2)}`;
    if (key === this.surfKey) return;
    this.surfKey = key;
    const al = (n: number, pe: number) => 1 - (amp * n) / (0.8 * pe);
    // 軸力の上限: 許容値か、どちらかの α が 0 になる所
    const nTop = Math.min(pu, 0.8 * Math.min(pey, pez) / Math.max(amp, 1e-6)) * 0.999;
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
      this.g3.remove(e);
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
    for (const e of this.edges) this.g3.add(e);
  }

  private show(g: THREE.Group | null, graph: 'none' | 'lam' | '3d' = 'none') {
    this.gOne.visible = g === this.gOne;
    this.gPair.visible = g === this.gPair;
    this.gGraph.visible = graph === 'lam';
    this.g3.visible = graph === '3d';
  }

  /** 横からの力の矢印。x の向き(弱軸)は柱の左から、z の向き(強軸)は手前から、中ほどの高さを押す */
  private sideArrows(lx: number, lz: number, Dx: number, Dz: number) {
    placeArrow(this.side, -0.55 - lx + Dx, 2.2, 0, lx, 0);
    this.sideTag.visible = lx > 0.05;
    this.sideTag.position.set(-1.1 + Dx, 3.1, 0);
    aimArrow(this.sideZ, Dx, 2.2, 0.8 + lz + Dz, 0, 0, -lz);
    this.sideZTag.visible = lz > 0.05;
    this.sideZTag.position.set(0.6 + Dx, 1.2, 1.2 + Dz);
  }

  protected tick() {
    const s = this.sceneIndex;
    const c = this.clock;
    this.gWhy.visible = false;
    this.info.phase = -1;
    this.gOne.position.set(0, 0, 0);
    this.gOne.scale.setScalar(1);
    this.gOne.rotation.y = 0;
    this.sideArrows(0, 0, 0, 0);
    const still: BoxState = { Dx: 0, Al: 0, m: 4, mode: 'plate', load: 0 };
    if (s === 0) {
      this.show(this.gOne);
      const t = this.cyc(24, c);
      this.box.update(still);
      this.caption =
        t < 8
          ? '箱形の柱。薄い板を4枚、溶接して作る'
          : t < 16
            ? '柱ごと曲がる全体座屈と、板が波打つ局部座屈'
            : '①局部座屈 → ②全体座屈 → ③複合座屈 の順に照査する';
      this.look(0, 2.3, 2.6, 3.4, 28 + Math.sin(c * 0.3) * 10, 12);
    } else if (s === 1) {
      this.show(this.gOne);
      const t = this.cyc(19, c);
      const fade = 1 - ramp(t, 18, 19);
      const p = ramp(t, 1, 4.6) * fade;
      const D = 0.95 * ramp(t, 4.6, 6) * fade;
      // 細長い柱: 降伏の 35% で座屈。曲がると、内側は圧縮が増えて降伏、外側は引張に(曲げの応力は曲がりに比例)
      this.box.update({ ...still, Dx: D, load: p, sig: { avg: 0.35 * p, bx: KB * D } });
      this.caption =
        t < 4.6
          ? '柱を上から押していく(軸力だけ)。断面のどこも同じだけ縮む(青 = 圧縮)'
          : t < 9
            ? '全体座屈: 柱が、柱ごと弓なりに曲がる(断面の狭い向きへ)'
            : t < 14
              ? '曲がりの内側は圧縮が増えて降伏(赤)、外側は引張(オレンジ)'
              : '断面の形は変わらない。決め手は、柱の細長さ';
      this.look(0.4, 2.3, 2.9, 3.4, 20, 8);
    } else if (s === 2) {
      this.show(this.gOne);
      const t = this.cyc(16, c);
      const fade = 1 - ramp(t, 15, 16);
      const A = 0.15 * ramp(t, 4.6, 6) * fade;
      // 平均の応力: σel(降伏の 40%)まで一様 → 波打った後に増えた分は角が受ける
      const el = 0.4;
      const avg = (el * ramp(t, 1, 4.6) + 0.17 * ramp(t, 6.5, 10.5)) * fade;
      this.box.update({ ...still, Al: A, load: avg / 0.55, sig: { avg, el } });
      this.caption =
        t < 4.6
          ? '同じように押しても、板が薄いと…'
          : t < 10.5
            ? '局部座屈: 柱はまっすぐのまま、板だけが波打つ'
            : '角は動かない。力は角に集まる(濃い青)。決め手は R(映像5)';
      this.look(0, 2.3, 2.4, 3.2, 34, 12);
    } else if (s === 11) {
      // なぜ掛けるのか(36 秒): 板が波打つ → 働くのは角に近い幅だけ(断面の図)→ 使える断面の割合 A有効/A = σcl/σy
      // → 耐える力 = σcg × A有効 → 柱が曲がると内側の板がさらに波打ち、働く幅がもっと減る(連成)
      this.show(this.gOne);
      this.gWhy.visible = true;
      this.gOne.position.set(0.3, 0, 0);
      const t = this.once(36, c);
      const el = 0.3;
      const avg = el * ramp(t, 1, 4.2) + 0.12 * ramp(t, 6, 10);
      const Al = 0.13 * ramp(t, 4, 5.5);
      const bend = ramp(t, 24, 27.5);
      const D = 0.75 * bend;
      const be = 1 - (1 - BE) * ramp(t, 6, 9);
      // 曲がると、内側(−x、3 番の壁)はさらに押されて波打ち、外側(+x、1 番)は押す力が減って波が戻る
      this.box.update({ Dx: D, Al, m: 4, mode: 'plate', load: avg / 0.45, alw: [1, 1 - 0.7 * bend, 1, 1 + 0.9 * bend], sig: { avg, el, bx: KB * D } });
      this.sec.setEff([be - 0.3 * bend, be + (1 - be) * bend, be, be]);
      this.info.phase = t < 6 ? 0 : t < 12 ? 1 : t < 18 ? 2 : t < 24 ? 3 : t < 31 ? 4 : 5;
      this.caption =
        t < 6
          ? '薄い板でできた箱形の柱を押す。板が波打つ(局部座屈)'
          : t < 12
            ? '波打った中央は力を受けにくい。働くのは、角に近い幅だけ'
            : t < 18
              ? '使える断面は A有効。設計では、その割合を σcl/σy と読む'
              : t < 24
                ? '柱が耐える力 = σcg × A有効。全断面で割ると σcg × σcl/σy'
                : t < 31
                  ? '柱が曲がると、内側の板がさらに押されて波打ち、働く幅がもっと減る'
                  : 'この減り方と連成を、掛け算で簡便にまとめたのが σcz';
      this.look(0.5, 2.35, 3.85, 2.75, 22, 10);
    } else if (s === 4) {
      this.show(this.gPair);
      const t = this.cyc(30, c);
      const fade = 1 - ramp(t, 29, 30);
      const p = ramp(t, 2.5, 24) * fade;
      const Al = 0.075 * ramp(p, 0.3, 0.37) * fade;
      const DgThin = 0.9 * ramp(p, 0.52, 0.6) * fade;
      const DgThick = 0.9 * ramp(p, 0.93, 1.0) * fade;
      // 押す応力は p = 1 で降伏の 80%。右の柱は p = 0.3 で波打つ(σel = 降伏の 24%)
      this.thick.update({ Dx: DgThick, Al: 0, m: 4, mode: 'plate', load: Math.min(p, 1), sig: { avg: 0.8 * Math.min(p, 1), bx: KB * DgThick } });
      this.thin.update({ Dx: DgThin, Al, m: 4, mode: 'plate', load: Math.min(p, 0.6), sig: { avg: 0.8 * Math.min(p, 0.6), el: 0.24, bx: KB * DgThin } });
      this.caption =
        t < 2.5
          ? '外形も長さも同じ2本。違うのは、板の厚みだけ'
          : p < 0.3
            ? '同じ力で押していく'
            : p < 0.52
              ? '右の柱: 先に板が波打った(局部座屈)'
              : p < 0.93
                ? '波打った板は働きが落ちる。柱ごと座屈し、曲がりの内側が降伏(赤)'
                : '左の柱は、もっと大きな力まで耐えた。右は、局部座屈と全体座屈の連成';
      this.look(0.4, 2.2, 4.0, 3.5, 22, 9);
    } else if (s === 5) {
      // 柱の絵を左に小さく置き、右に λ のグラフ
      this.gOne.position.set(-2.3, 0.75, 0);
      this.gOne.scale.setScalar(0.62);
      this.look(0.55, 2.2, 4.1, 3.0, 12, 7);
      const t12 = c % 12;
      this.show(this.gOne, 'lam');
      let R: number;
      {
        const t = Math.min(this.once(28, c), 40);
        R = t < 12 ? 0.6 : t < 22 ? 0.6 + 0.4 * ramp(t, 12, 14) : 1.0 + 0.4 * ramp(t, 22, 24);
        this.caption =
          t < 5
            ? '青の線 = 全体座屈応力 σcg(映像4 の設計曲線)'
            : t < 12
              ? '板が厚い(R ≦ 0.7)と低減なし。線は重なる'
              : t < 22
                ? '板が薄い(R = 1.0)と × 0.5。線が丸ごと下がる'
                : 'もっと薄い(R = 1.4)と × 0.26。これが σcz';
      }
      this.setR(R);
      const p = ramp(t12, 1, 7) * (1 - ramp(t12, 11, 12));
      const thin = Math.max(0, Math.min(1, (R - 0.7) / 0.7));
      const Al = 0.08 * thin * ramp(p, 0.35, 0.5) * (1 - ramp(t12, 11, 12));
      const Dx = 0.85 * ramp(p, 0.85, 1) * (1 - ramp(t12, 11, 12));
      // 押す応力は降伏の 75% × 押す力。薄い板は p = 0.35 で波打つ
      const load = p * (1 - 0.6 * thin);
      this.box.update({ Dx, Al, m: 8, mode: 'panel', load, sig: { avg: 0.75 * load, el: thin > 0 ? 0.75 * 0.35 * (1 - 0.6 * thin) : undefined, bx: KB * Dx } });
    } else {
      // 軸力と2方向の曲げを同時に受ける柱。左に柱、右に3軸のグラフ
      this.gOne.position.set(-2.7, 0.55, 0.2);
      this.gOne.scale.setScalar(0.58);
      this.look(0.0, 2.0, 3.9, 2.7, 30, 16);
      this.show(this.gOne, '3d');
      const { pu, pey, pez } = exbValues();
      let n = EXB.n;
      let my = EXB.my;
      let mz = EXB.mz;
      let amp = 1;
      let showPt = true;
      let showRay = false;
      let showSurf = true;
      if (s === 7) {
        // 余力を分け合う(増幅なし)
        const t = this.cyc(26, c);
        amp = 0;
        showSurf = false;
        n = EXB.n * ramp(t, 2, 5);
        my = EXB.my * ramp(t, 7, 10);
        mz = EXB.mz * ramp(t, 12, 15);
        showPt = t > 2;
        this.caption =
          t < 2
            ? '柱は、上から押されるだけではない'
            : t < 7
              ? '上から押す力(軸力)。グラフの縦'
              : t < 12
                ? '断面の広い向きへ曲げる力 = 強軸まわりの曲げ。グラフの横'
                : t < 18
                  ? '狭い向きへ曲げる力 = 弱軸まわりの曲げ。グラフの奥行き'
                  : '3つの使用割合の和 = 1 の面。内側なら OK';
      } else if (s === 8) {
        // 軸力が曲げを増幅する(弱軸ほど大きく)
        const t = this.cyc(26, c);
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
                : '弱軸の側ほど、大きくへこむ';
      } else if (s === 9) {
        const t = this.cyc(22, c);
        showRay = t > 5;
        this.caption =
          t < 5
            ? '黒い点 = いまの軸力と、2方向の曲げ(点線で各軸の値)'
            : t < 12
              ? '3つを同じ割合で増やしていくと、紫の面にぶつかる'
              : '面までの倍率は、安全率 1/U とほぼ同じ(少し小さい)';
      } else {
        showRay = true;
        this.caption = '';
      }
      this.setSurface(pu, pey, pez, Math.max(amp, 0.001));
      this.surf.visible = showSurf && amp > 0.01;
      for (const e of this.edges) e.visible = this.surf.visible;
      this.tags3[1].visible = this.surf.visible && amp > 0.9;
      this.tags3[0].visible = s === 7 || (s === 8 && amp < 0.9);
      this.plane.visible = true;
      // 柱の絵: 横からの力でたわみ、軸力で増幅される(見やすく誇張)
      const ay = amp > 0 || s === 8 ? alpha(n, pey) : 1;
      const az = amp > 0 || s === 8 ? alpha(n, pez) : 1;
      const ky = ay > 0.05 ? 1 / ay : 20;
      const kz = az > 0.05 ? 1 / az : 20;
      const Dx = Math.min(0.9, 1.6 * mz * kz);
      const Dz = -Math.min(0.9, 1.2 * my * ky);
      // 色: 軸力の圧縮 + 2方向の曲げ(曲げの応力 ≒ 使用割合 × 増幅。曲がりの外側が引張)
      this.box.update({ Dx, Dz, Al: 0, m: 8, mode: 'panel', load: n * 2.5, sig: { avg: n, bx: mz * kz, bz: -my * ky } });
      this.sideArrows(mz > 0.005 ? 0.3 + 2.4 * mz : 0, my > 0.005 ? 0.3 + 2.4 * my : 0, Dx, Dz);
      // 点(使用割合: 軸力 n/pu、曲げは α で割る前の値)
      const ptPos = P3(my, n / pu, mz);
      this.pt.visible = showPt;
      this.pt.position.copy(ptPos);
      const dropPts: [THREE.Vector3, THREE.Vector3][] = [
        [ptPos, P3(my, 0, mz)],
        [P3(my, 0, mz), P3(my, 0, 0)],
        [P3(my, 0, mz), P3(0, 0, mz)],
      ];
      this.drops.forEach((l, i) => {
        l.visible = showPt && n + my + mz > 0.01;
        (l.geometry as THREE.BufferGeometry).setFromPoints(dropPts[i]);
        l.computeLineDistances();
      });
      const g = loadFactor2(n, my, mz, pu, pey, pez);
      const ok = showRay && Number.isFinite(g) && g > 0;
      this.ray.visible = ok;
      this.hit.visible = ok;
      if (ok) {
        const h = P3(g * my, (g * n) / pu, g * mz);
        (this.ray.geometry as THREE.BufferGeometry).setFromPoints([O3, h]);
        this.hit.position.copy(h);
      }
    }
  }
}
