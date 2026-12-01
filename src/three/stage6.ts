import * as THREE from 'three';
import { dohshiOld } from '../physics/curves.ts';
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
export class Box6 {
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

/** 「なぜ掛ける」の例(補足 Q8 の仮定値): 局部座屈で下がった天井 σcl/σy と、細長さの割引率 σcg/σy */
const WHY = { cl: 0.6, cg: 0.8 };
/** ゲージの高さ(σy = 1 にあたる)と足もと */
const GH = 3.6;
const GB = 0.35;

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
  /** なぜ掛けるのかの場面: 2本の柱の横の、天井と使える強さのゲージ */
  private gWhy = new THREE.Group();
  private gauges: { fill: THREE.Mesh; ceil: THREE.Mesh; x: number }[] = [];
  private whyTags: Record<string, THREE.Sprite> = {};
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
    // ゲージ(厚い板の柱・薄い板の柱の右): 灰の地 = σy まで、赤 = 天井 σy、紫 = 下がった天井、青 = 使える強さ
    for (const x of [-1.7 + 0.85, 1.7 + 0.85]) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.24, GH, 0.04), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.7 }));
      back.position.set(x, GB + GH / 2, 0);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.08), new THREE.MeshStandardMaterial({ color: '#e11d48', emissive: '#e11d48', emissiveIntensity: 0.4 }));
      top.position.set(x, GB + GH, 0.02);
      const fill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1, 0.07), new THREE.MeshStandardMaterial({ color: '#0284c7', emissive: '#0284c7', emissiveIntensity: 0.35 }));
      const ceil = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: '#6d28d9', emissive: '#6d28d9', emissiveIntensity: 0.4 }));
      this.gWhy.add(back, top, fill, ceil);
      this.gauges.push({ fill, ceil, x });
    }
    const wt = (k: string, text: string, color: string, size: number, wide: number, x: number, y: number) => {
      const t = tag(text, color, size, wide);
      t.position.set(x, y, 0.1);
      this.gWhy.add(t);
      this.whyTags[k] = t;
    };
    const [ga, gb] = [-1.7 + 0.85, 1.7 + 0.85];
    wt('yA', '天井 σy', '#e11d48', 1.0, 1.3, ga + 0.7, GB + GH + 0.05);
    wt('yB', '天井 σy', '#e11d48', 1.0, 1.3, gb + 0.7, GB + GH + 0.05);
    wt('cl', `天井が σcl(${WHY.cl})に`, '#6d28d9', 1.0, 2.2, gb + 1.15, GB + GH * WHY.cl);
    wt('cg', `× ${WHY.cg} = σcg`, '#0284c7', 1.0, 1.8, ga + 0.95, GB + GH * WHY.cg);
    wt('cz', `× ${WHY.cg} = ${(WHY.cl * WHY.cg).toFixed(2)} = σcz`, '#0284c7', 1.0, 2.6, gb + 1.35, GB + GH * WHY.cl * WHY.cg);
    wt('disc', '同じ割引 σcg/σy', '#0284c7', 1.0, 2.2, 0, GB + GH + 1.0);
    wt('eq', 'σcz = σcl × σcg/σy', '#6d28d9', 1.25, 2.6, 0, GB + GH + 1.0);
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
            : '①局部座屈 → ②全体座屈 → ③軸力と曲げの組合せ の順に照査する';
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
              ? '大きく曲がると、内側は圧縮が増えて降伏(赤)。外側は圧縮が減り、ここでは引張(オレンジ)に変わる'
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
      // なぜ掛けるのか(34 秒): σcz = σcg × σcl/σy = σcl × σcg/σy。
      // 薄い板の柱は局部座屈で断面の天井が σy → σcl に下がる。細長さの割引率 σcg/σy は、どちらの柱にも同じだけ掛ける
      this.show(this.gPair);
      this.gWhy.visible = true;
      const t = this.once(34, c);
      const p = ramp(t, 1, 4);
      const Al = 0.11 * ramp(t, 6, 7.5);
      const ceilB = 1 - (1 - WHY.cl) * ramp(t, 7, 9.5);
      const fk = ramp(t, 12.5, 16);
      const bend = ramp(t, 25, 28);
      const Dx = 0.75 * bend;
      this.thick.update({ Dx: 0, Al: 0, m: 4, mode: 'plate', load: p, sig: { avg: 0.5 * p } });
      this.thin.update({ Dx, Al, m: 4, mode: 'plate', load: p, alw: [1, 1 - 0.6 * bend, 1, 1 + 0.8 * bend], sig: { avg: 0.3 * p + 0.12 * ramp(t, 6, 10), el: 0.3, bx: KB * Dx } });
      const fills = [WHY.cg * fk, ceilB * WHY.cg * fk];
      this.gauges.forEach((g, i) => {
        const v = Math.max(0.001, fills[i]);
        g.fill.scale.y = GH * v;
        g.fill.position.set(g.x, GB + (GH * v) / 2, 0.01);
        g.ceil.visible = i === 1 && ceilB < 0.995;
        g.ceil.position.set(g.x, GB + GH * ceilB, 0.03);
      });
      const T = this.whyTags;
      T.cl.visible = t > 9;
      T.cg.visible = fk > 0.95;
      T.cz.visible = fk > 0.95;
      T.disc.visible = t > 12.5 && t < 19;
      T.eq.visible = t >= 19;
      this.caption =
        t < 6
          ? '同じ長さ・同じ外形の柱。違うのは板の厚みだけ。断面の天井はどちらも σy'
          : t < 12
            ? '薄い板の柱は、板が先に波打つ。断面が出せる力の天井が σcl に下がる'
            : t < 19
              ? '柱の細長さによる割引 σcg/σy は、どちらの柱にも同じだけ掛ける'
              : t < 25
                ? 'だから σcz = σcl × σcg/σy。並べ替えれば σcg × σcl/σy'
                : t < 31
                  ? '低い方を取るだけでないのは、波打った断面のまま柱が曲がるから'
                  : '割引率を同じとみなすのは簡便な扱い。比べると安全側(補足 Q8)';
      this.look(0.7, 2.55, 3.7, 3.4, 14, 8);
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
      // 計算へ(3D の場面10): 箱形の柱をゆっくり回して見せる。③軸力と曲げの組合せは映像7
      this.show(this.gOne);
      this.box.update(still);
      this.caption = '①②の数字は計算ツールで。③ 軸力と曲げの組合せは映像7';
      this.look(0, 2.3, 2.6, 3.4, 28 + Math.sin(c * 0.3) * 10, 12);
    }
  }
}
