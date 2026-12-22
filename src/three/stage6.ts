import * as THREE from 'three';
import { dohshiOld, withProduct, withSubstitution } from '../physics/curves.ts';
import { plateStrength } from '../physics/plate.ts';
import { SurfGrid, plateStressAt } from './stage5.ts';
import { writeStressColor } from './common.ts';
import { ShowBase, aimArrow, arrow, drawTube, label, line, placeArrow, ramp, setLine, tube, axisGuide } from './kit.ts';

const STEEL = new THREE.Color('#9aa7ba');
const DARK = () => new THREE.MeshStandardMaterial({ color: '#6f7d94', metalness: 0.45, roughness: 0.5 });

function tag(text: string, color: string, size = 0.7, wide = 1, bg = false) {
  const s = label(text, color, wide, bg);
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
export class Box6 {
  group = new THREE.Group();
  private walls: { mesh: THREE.Mesh; base: Float32Array; grid: SurfGrid; cos: number; sin: number; sgn: number; w: number; off: number }[] = [];
  private top: THREE.Mesh;
  private arrow: THREE.Group;
  private tmp = new Float32Array(3);
  /** 輪切り: この高さより上を描かない(setCut) */
  private cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e3);
  /** 輪切りの切り口(板の厚み t の中空の長方形) */
  private section: THREE.Mesh;

  /** t = 切り口に描く板の厚み(絵の単位) */
  constructor(private a: number, private wx: number, private wz: number, t = 0.05) {
    // 壁の色は頂点ごとの応力の色(押す前は鋼の地色)
    const wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: [this.cutPlane] });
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
      (grid.lines.material as THREE.LineBasicMaterial).clippingPlanes = [this.cutPlane];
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
    // 切り口: 外形 (wx + t) × (wz + t)、穴 (wx − t) × (wz − t)。壁の面が板厚の真ん中
    const [ox, oz, ix, iz] = [(wx + t) / 2, (wz + t) / 2, (wx - t) / 2, (wz - t) / 2];
    const shape = new THREE.Shape([new THREE.Vector2(-ox, -oz), new THREE.Vector2(ox, -oz), new THREE.Vector2(ox, oz), new THREE.Vector2(-ox, oz)]);
    shape.holes.push(new THREE.Path([new THREE.Vector2(-ix, -iz), new THREE.Vector2(-ix, iz), new THREE.Vector2(ix, iz), new THREE.Vector2(ix, -iz)]));
    const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
    sg.rotateX(-Math.PI / 2);
    this.section = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#2b3a55', roughness: 0.6 }));
    this.section.visible = false;
    this.group.add(this.section);
  }

  /** 高さ h で輪切りにして切り口を見せる(上の板と押す矢印は隠す)。null で元に戻す。update の後に呼ぶ */
  setCut(h: number | null) {
    this.cutPlane.constant = h ?? 1e3;
    this.section.visible = h !== null;
    if (h !== null) {
      this.section.position.y = h - 0.05;
      this.arrow.visible = false;
    }
    this.top.visible = h === null;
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

/** 「なぜ下がる」のゲージの例(模式): 板が波打つ限界 σcl/σy、柱ごと曲がる限界 σcg/σy、平均の応力 σ/σy */
const WHY = { cl: 0.6, cg: 0.8, avg: 0.42 };
/** ゲージの高さ(σy = 1 にあたる)と足もと、2本の棒の位置(平均・凹む側の板) */
const GH = 3.6;
const GB = 0.35;
const BX = [0.6, 1.8];
/** 「なぜ下がる」で薄い板の柱を置く位置 */
const WHY_COL = -0.9;
/** 「置き換えか掛け算か」の例の σcl/σy と、止まって比べる λ */
const QC = 0.5;
const STOPS = [0.2, 1.0, 2.0];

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
export const KB = 0.95;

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

export class Stage6Show extends ShowBase {
  private gOne = new THREE.Group();
  /** なぜ下がるの場面: 柱の横の、平均と凹む側の板の応力のゲージ */
  private gWhy = new THREE.Group();
  private bars: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
  private whyTags: Record<string, THREE.Sprite> = {};
  /** 2本の柱の名前と、輪切りの切り口の札 */
  private pairTags: THREE.Sprite[] = [];
  private sectTags: THREE.Sprite[] = [];
  /** 置き換えか掛け算かの場面: グラフに足す2本の線・縦の目印・値の札 */
  private gCmp = new THREE.Group();
  private cSub: THREE.Mesh;
  private cProd: THREE.Mesh;
  private ceilQ: THREE.Line;
  private mark: THREE.Line;
  private markDots: THREE.Mesh[] = [];
  private stopTags: THREE.Sprite[][] = [];
  private cmpTags: Record<string, THREE.Sprite> = {};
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

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(-0.2);
    this.scene.add(this.gOne, this.gPair, this.gGraph, this.gWhy);
    // ゲージ(柱の右): 灰の地 = σy まで。横線 = σy(赤)・σcg(青)・σcl(紫)。棒 = 平均の応力と、凹む側の板の応力
    for (const x of BX) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, GH, 0.04), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.7 }));
      back.position.set(x, GB + GH / 2, 0);
      const mat = new THREE.MeshStandardMaterial({ color: '#0284c7', emissive: '#0284c7', emissiveIntensity: 0.35 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1, 0.07), mat);
      this.gWhy.add(back, mesh);
      this.bars.push({ mesh, mat });
    }
    const wt = (k: string, text: string, color: string, size: number, wide: number, x: number, y: number) => {
      const t = tag(text, color, size, wide, true);
      t.position.set(x, y, 0.1);
      this.gWhy.add(t);
      this.whyTags[k] = t;
    };
    const x0 = BX[0] - 0.4;
    const x1 = BX[1] + 0.4;
    for (const [v, c, k, text, wide] of [
      [1, '#e11d48', 'y', 'σy', 0.45],
      [WHY.cg, '#0284c7', 'cg', 'σcg 柱ごと曲がる', 1.25],
      [WHY.cl, '#6d28d9', 'cl', 'σcl 板が波打つ', 1.15],
    ] as const) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.045, 0.1), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4 }));
      bar.position.set((x0 + x1) / 2, GB + GH * v, 0.04);
      this.gWhy.add(bar);
      wt(k, text, c, 1.2, wide, x1 + 0.08 + 0.75 * wide * 1.2, GB + GH * v);
    }
    wt('avg', '平均', '#1f2a44', 1.3, 0.6, BX[0], GB + GH + 0.4);
    wt('side', '凹む側の板', '#1f2a44', 1.3, 1, BX[1] + 0.35, GB + GH + 0.4);
    wt('loop', '波打つ → 踏ん張りが落ちる → さらに曲がる', '#6d28d9', 1.15, 3.05, 1.4, GB + GH + 1.1);
    this.gPair.add(this.gWhy);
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

    // 切り口に描く板の厚み(見やすく誇張した模式)
    this.thick = new Box6(4.4, 0.8, 1.3, 0.11);
    this.thick.group.position.x = -1.7;
    this.thin = new Box6(4.4, 0.8, 1.3, 0.03);
    this.thin.group.position.x = 1.7;
    this.gPair.add(this.thick.group, this.thin.group);
    for (const [t, x] of [['板が厚い柱', -1.7], ['板が薄い柱', 1.7]] as const) {
      const s = tag(t, '#1f2a44', 1.35, 1.25, true);
      s.position.set(x, -0.45, 0.9);
      this.gPair.add(s);
      this.pairTags.push(s);
    }
    for (const [t, x] of [['厚い板', -1.7], ['薄い板', 1.7]] as const) {
      const s = tag(t, '#1f2a44', 1.3, 1, true);
      s.position.x = x;
      this.gPair.add(s);
      this.sectTags.push(s);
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

    // 置き換えと掛け算(σcl/σy = QC)
    this.cSub = tube(curvePts((l) => withSubstitution(l, QC)), 0.034, '#16a34a');
    this.cSub.position.z = 0.03;
    this.cProd = tube(curvePts((l) => withProduct(l, QC)), 0.034, '#6d28d9');
    this.cProd.position.z = 0.06;
    this.ceilQ = line('#6d28d9', true);
    setLine(this.ceilQ, GX(0), GY(QC), GX(2.15), GY(QC), GZ + 0.01);
    this.mark = line('#475569', true);
    this.gCmp.add(this.cSub, this.cProd, this.ceilQ, this.mark);
    const ct = (k: string, text: string, color: string, wide: number, x: number, y: number) => {
      const t = tag(text, color, 0.72, wide, true);
      t.position.set(x, y, GZ + 0.1);
      this.gCmp.add(t);
      this.cmpTags[k] = t;
    };
    ct('ceil', `天井 σcl = ${QC}σy`, '#6d28d9', 1.7, GX(0.62), GY(QC) + 0.2);
    ct('g', '青 σcg 局部座屈を考えない', '#0284c7', 2.6, GX(1.42), GY(1.14));
    ct('sub', '緑 置き換え', '#16a34a', 1.5, GX(1.42) - 0.35 * 1.1, GY(1.02));
    ct('prod', '紫 掛け算(道示)', '#6d28d9', 1.9, GX(1.42) - 0.35 * 0.7, GY(0.9));
    const dotGeo = new THREE.SphereGeometry(0.075, 16, 12);
    const fs = [strengthG, (l: number) => withSubstitution(l, QC), (l: number) => withProduct(l, QC)];
    const cols = ['#0284c7', '#16a34a', '#6d28d9'];
    cols.forEach((c) => {
      const d = new THREE.Mesh(dotGeo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5 }));
      this.gCmp.add(d);
      this.markDots.push(d);
    });
    // 止まる λ ごとの値の札(青は右、緑は左、紫は右下)
    for (const l of STOPS) {
      const row = fs.map((f, i) => {
        const v = f(l);
        const t = tag(v.toFixed(2), cols[i], 0.7, 0.62, true);
        // λ ≦ 0.2 では緑と紫が同じ値なので、緑は紫の上に置く
        const dx = i === 1 && l > 0.2 ? -0.42 : 0.42;
        const dy = l <= 0.2 && i === 1 ? 0.27 : l > 1.5 && i === 2 ? -0.1 : l > 1.5 && i === 0 ? 0.12 : 0;
        t.position.set(GX(l) + dx, GY(v) + dy, GZ + 0.12);
        this.gCmp.add(t);
        return t;
      });
      this.stopTags.push(row);
    }
    this.gGraph.add(this.gCmp);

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

  /** 縦長に近い画面(スマホ)か */
  private isNarrow() {
    const c = this.renderer.domElement;
    return c.clientWidth / Math.max(1, c.clientHeight) < 1.2;
  }

  private show(g: THREE.Group | null, graph: 'none' | 'lam' = 'none') {
    this.gOne.visible = g === this.gOne;
    this.gPair.visible = g === this.gPair;
    this.gGraph.visible = graph === 'lam';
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
    this.gCmp.visible = false;
    if (this.cGL) this.cGL.visible = true;
    this.thick.group.visible = true;
    this.thin.group.position.x = 1.7;
    this.pairTags[0].visible = true;
    this.pairTags[1].position.x = 1.7;
    this.sectTags.forEach((t) => (t.visible = false));
    this.thick.setCut(null);
    this.thin.setCut(null);
    this.gOne.position.set(0, 0, 0);
    this.gOne.scale.setScalar(1);
    this.gOne.rotation.y = 0;
    this.sideArrows(0, 0, 0, 0);
    const still: BoxState = { Dx: 0, Al: 0, m: 4, mode: 'plate', load: 0 };
    if (s === 0) {
      this.show(this.gOne);
      const t = this.cyc(24, c, 16);
      this.box.update(still);
      this.caption =
        t < 8
          ? '箱形の柱。薄い板を4枚、溶接して作る'
          : t < 16
            ? '柱ごと曲がる全体座屈と、板が波打つ局部座屈'
            : '①局部座屈 → ②全体座屈 → ③軸力と曲げの組合せ の順に照査する';
      this.look(0, 2.3, 2.6, 3.4, 28 + Math.sin(c * 0.3) * 10, 12);
    } else if (s === 1) {
      this.show(this.gOne);
      const t = this.cyc(19, c, 14);
      const fade = this.renew(t, 19);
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
              ? '大きく曲がると、内側は圧縮が増えて降伏(赤)。外側は圧縮が減り、ここでは引張(オレンジ)に変わる'
              : '断面の形は変わらない。決め手は、柱の細長さ';
      this.look(0.4, 2.3, 2.9, 3.4, 20, 8);
    } else if (s === 2) {
      this.show(this.gOne);
      const t = this.cyc(16, c, 10.5);
      const fade = this.renew(t, 16);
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
      // なぜ下がる(34 秒): 平均の応力が σcl にも σcg にも届かないうちに、連成で耐えられなくなる(模式)。
      // 柱は −x の向きへ曲がる → 凹む側は +x の壁(1 番)。凹む側の板の応力 = 平均 + 曲げ(KB × 曲がり)
      this.show(this.gPair);
      this.gWhy.visible = true;
      this.thick.group.visible = false;
      this.pairTags[0].visible = false;
      this.thin.group.position.x = WHY_COL;
      this.pairTags[1].position.x = WHY_COL;
      const t = this.once(29, c);
      const avg = WHY.avg * ramp(t, 1, 5);
      // 初期の曲がり → 押すと育つ → 板が波打った後は加速
      const D = 0.04 * ramp(t, 1, 5) + 0.15 * ramp(t, 5, 11) + 0.04 * ramp(t, 11, 16) + 0.55 * Math.pow(ramp(t, 16, 23), 1.6);
      const sc = avg + KB * D;
      // 板の波: どの板にも小さな初期たわみ。凹む側の板は σcl に近づくにつれ育ち、波打った後も曲がりとともに大きくなる
      const a0 = 0.012 * ramp(t, 1, 5);
      const ac = a0 + 0.09 * Math.pow(ramp(sc, 0.48, WHY.cl + 0.02), 2) + 0.05 * ramp(t, 16, 23);
      this.thin.update({ Dx: -D, Al: 1, m: 4, mode: 'plate', load: avg / 0.55, alw: [a0, ac, a0, a0], sig: { avg, bx: -KB * D } });
      const fills = [avg, Math.min(1, sc)];
      this.bars.forEach((g, i) => {
        const v = Math.max(0.001, fills[i]);
        g.mesh.scale.y = GH * v;
        g.mesh.position.set(BX[i], GB + (GH * v) / 2, 0.01);
        const col = i === 1 && sc >= WHY.cl ? '#6d28d9' : '#0284c7';
        g.mat.color.set(col);
        g.mat.emissive.set(col);
      });
      // 狭い画面では見出しと重なるので、悪循環の札は出さない(見出しの文に同じことを書いている)
      this.whyTags.loop.visible = t > 16 && t < 29 && !this.isNarrow();
      this.caption =
        t < 5
          ? '薄い板の柱を押す。平均の応力は、σcl にも σcg にも届かない大きさ'
          : t < 11
            ? '柱は、はじめからわずかに曲がっている。曲がると、凹む側の板に平均より大きな圧縮が偏る'
            : t < 16
              ? '凹む側の板が先に σcl に届き、波打つ。平均の応力は、まだ σcl より下'
              : t < 23
                ? '波打った板は力を受けにくい。柱の踏ん張りが落ちて曲がりが進み、板はさらに波打つ'
                : t < 29
                  ? '平均では、どちらの限界にも届かないまま耐えられなくなる。これが連成座屈'
                  : '2つの限界 σcl と σcg が近いほど、この影響は大きい';
      const zn = this.isNarrow() ? 1.12 : 1;
      this.look(1.3, 2.55 + (zn - 1) * 2, 3.7 * zn, 3.3 * zn, 22, 8);
    } else if (s === 12) {
      // 置き換えか掛け算か(36 秒): σcl/σy = QC の柱で、σcg・置き換え・掛け算の3本を比べる
      this.show(null, 'lam');
      this.gCmp.visible = true;
      if (this.cGL) this.cGL.visible = false;
      const t = this.once(31, c);
      drawTube(this.cSub, ramp(t, 4, 8));
      drawTube(this.cProd, ramp(t, 9, 13));
      this.ceilQ.visible = t > 1;
      const T = this.cmpTags;
      T.ceil.visible = t > 1 && t < 14;
      T.sub.visible = t > 4;
      T.prod.visible = t > 9;
      // 目印の λ: 0.2 → 1.0 → 2.0 と止まる
      const lm = STOPS[0] + (STOPS[1] - STOPS[0]) * ramp(t, 19, 20.5) + (STOPS[2] - STOPS[1]) * ramp(t, 25, 26.5);
      const on = t > 14;
      this.mark.visible = on;
      setLine(this.mark, GX(lm), GY(0), GX(lm), GY(1.08), GZ + 0.05);
      [strengthG(lm), withSubstitution(lm, QC), withProduct(lm, QC)].forEach((v, i) => {
        this.markDots[i].visible = on;
        this.markDots[i].position.set(GX(lm), GY(v), GZ + 0.09);
      });
      const stop = !on ? -1 : t < 19 ? 0 : t >= 20.5 && t < 25 ? 1 : t >= 26.5 ? 2 : -1;
      this.stopTags.forEach((row, k) => row.forEach((tg) => (tg.visible = k === stop)));
      this.caption =
        t < 4
          ? `青 = σcg(局部座屈を考えない)。板が薄く σcl/σy = ${QC} の柱で比べる`
          : t < 9
            ? '緑 = 置き換え: 柱の式の σy を σcl に替え、細長さ λ も計算し直す'
            : t < 14
              ? `紫 = 掛け算(道示): σcg に ${QC} をそのまま掛ける`
              : t < 20.5
                ? '短い柱(λ ≦ 0.2): どちらも 0.50σy。下がった天井 σcl で決まる'
                : t < 26.5
                  ? 'λ = 1: 置き換え 0.36σy、掛け算 0.28σy。掛け算が約2割低い'
                  : t < 31
                    ? '細長い柱: 置き換えはほとんど下がらない。掛け算は半分になる'
                    : 'どの長さでも掛け算が低い。連成の分を安全側に含めた形と考えられる';
      const zw = this.isNarrow() ? 1.2 : 1;
      this.look(GX(1.05) - 0.25, GY(0.55) - 0.3 + (zw - 1) * 1.5, 2.75 * zw, 2.4 * zw, 0, 4);
    } else if (s === 4) {
      // 影響し合う(38 秒): はじめに2本を輪切りにして板の厚みを見せ(0〜9 秒)、元に戻してから押す
      this.show(this.gPair);
      const t = this.cyc(38, c, 32);
      const fade = this.renew(t, 38);
      const p = ramp(t, 10, 32) * fade;
      const Al = 0.075 * ramp(p, 0.3, 0.37) * fade;
      const DgThin = 0.9 * ramp(p, 0.52, 0.6) * fade;
      const DgThick = 0.9 * ramp(p, 0.93, 1.0) * fade;
      // 押す応力は p = 1 で降伏の 80%。右の柱は p = 0.3 で波打つ(σel = 降伏の 24%)
      this.thick.update({ Dx: DgThick, Al: 0, m: 4, mode: 'plate', load: Math.min(p, 1), sig: { avg: 0.8 * Math.min(p, 1), bx: KB * DgThick } });
      this.thin.update({ Dx: DgThin, Al, m: 4, mode: 'plate', load: Math.min(p, 0.6), sig: { avg: 0.8 * Math.min(p, 0.6), el: 0.24, bx: KB * DgThin } });
      // 輪切り: 上から切り下げる → 止めて見せる → 元に戻す
      const cutK = ramp(t, 0.5, 2.5) * (1 - ramp(t, 6.5, 8.5));
      if (cutK > 0.001) {
        const h = 4.6 - (4.6 - 2.5) * cutK;
        this.thick.setCut(h);
        this.thin.setCut(h);
        this.sectTags.forEach((tg) => {
          tg.visible = cutK > 0.95;
          tg.position.y = h + 0.55;
        });
      }
      this.caption =
        t < 2.5
          ? '外形も長さも同じ2本。まず、輪切りにして断面を見る'
          : t < 7
            ? '左は板が厚く、右は板が薄い。違うのは、板の厚みだけ(厚みは誇張)'
            : t < 10
              ? '元に戻して、同じ力で押していく'
              : p < 0.3
                ? '同じ力で押していく'
                : p < 0.52
                  ? '右の柱: 先に板が波打った(局部座屈)'
                  : p < 0.93
                    ? '波打った板は働きが落ちる。柱ごと座屈し、曲がりの内側が降伏(赤)'
                    : '左の柱は、もっと大きな力まで耐えた。右は、局部座屈と全体座屈の連成';
      if (t < 8) this.look(0, 1.9, 2.4, 2.1, 12, 50);
      else this.look(0.4, 2.0, 4.0, 3.5, 22, 9);
    } else if (s === 5) {
      // 柱の絵を左に小さく置き、右に λ のグラフ
      // 座屈した柱は戻らない。12 秒ごとに左へ出ていき、新しい柱が入る
      this.gOne.position.set(-2.3 - 5 * (ramp(c % 12, 11.3, 12) + (c >= 12 ? 1 - ramp(c % 12, 0, 0.6) : 0)), 0.75, 0);
      this.gOne.scale.setScalar(0.62);
      this.look(0.55, 2.2, 4.1, 3.0, 12, 7);
      const t12 = c % 12;
      this.show(this.gOne, 'lam');
      let R: number;
      {
        const t = this.once(31, c);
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
      const p = ramp(t12, 1, 7);
      const thin = Math.max(0, Math.min(1, (R - 0.7) / 0.7));
      const Al = 0.08 * thin * ramp(p, 0.35, 0.5);
      const Dx = 0.85 * ramp(p, 0.85, 1);
      // 押す応力は降伏の 75% × 押す力。薄い板は p = 0.35 で波打つ
      const load = p * (1 - 0.6 * thin);
      this.box.update({ Dx, Al, m: 8, mode: 'panel', load, sig: { avg: 0.75 * load, el: thin > 0 ? 0.75 * 0.35 * (1 - 0.6 * thin) : undefined, bx: KB * Dx } });
    } else {
      // 計算へ(3D の場面10): 箱形の柱をゆっくり回して見せる。③軸力と曲げの組合せはA2
      this.show(this.gOne);
      this.box.update(still);
      this.caption = '①②の数字は計算ツールで。③ 軸力と曲げの組合せはA2';
      this.look(0, 2.3, 2.6, 3.4, 28 + Math.sin(c * 0.3) * 10, 12);
    }
  }
}
