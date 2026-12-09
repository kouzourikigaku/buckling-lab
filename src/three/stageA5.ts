import * as THREE from 'three';
import { plateStrength } from '../physics/plate.ts';
import { gammaReq, kF, kR, paramR, stiffenedStrength } from '../physics/stiffened.ts';
import { ShowBase, aimArrow, arrow, label, ramp } from './kit.ts';
import { compTint } from './common.ts';

/*
 * 応用編 A5「補剛板」。縦リブで区切った圧縮板。リブが硬いとリブの間(パネル)だけが波打ち、柔らかいとリブごと板全体が波打つ。
 * 場面: 0 現象 / 1 なぜリブ / 2 リブの硬さ / 3 必要な硬さ / 4 耐荷力の線 / 5 実験室。波の大きさは誇張した模式図。
 */

export interface LabA5 {
  /** 補剛板の全幅 ÷ 板厚 */
  bt: number;
  /** パネルの数(縦リブの数 + 1) */
  n: number;
  /** 縦リブの剛比 ÷ 必要剛比 */
  gr: number;
  sy: number;
}
/** 実験室で固定する値: 縦横比 α = a/b、縦リブ1本の断面積比 δl */
export const A5_ALPHA = 1;
export const A5_DL = 0.06;

export function labA5Values(l: LabA5) {
  const k = kR(l.n);
  const RR = paramR(l.bt, k, l.sy);
  const greq = gammaReq(A5_ALPHA, l.n, A5_DL);
  const kf = l.n === 1 ? k : kF(A5_ALPHA, l.n, l.gr * greq, A5_DL);
  const RF = paramR(l.bt, kf, l.sy);
  const overall = kf < k * 0.999;
  const R = Math.max(RR, RF);
  return { k, RR, greq, kf, RF, overall, R, ratio: l.n === 1 ? plateStrength(R) : stiffenedStrength(R), over: l.n > 1 && R > 1.4 };
}

const W = 3;
const H = 4;
const T = 0.05;
const RD = 0.28; // リブの出っ張り
const STEEL = new THREE.Color('#a9b8cc');

/** 板の面に描く方眼。板が面の外へ曲がると線も曲がって、波打ちが目で追える */
let gridTex: THREE.CanvasTexture | null = null;
function grid() {
  if (gridTex) return gridTex;
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#5b6b84';
  g.lineWidth = 3;
  for (let i = 0; i <= 12; i++) {
    const x = (c.width * i) / 12;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, c.height);
    g.stroke();
  }
  for (let j = 0; j <= 16; j++) {
    const y = (c.height * j) / 16;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(c.width, y);
    g.stroke();
  }
  gridTex = new THREE.CanvasTexture(c);
  gridTex.colorSpace = THREE.SRGBColorSpace;
  gridTex.anisotropy = 4;
  return gridTex;
}

/** 縦リブ付きの板(縦に立てた壁)。x = 幅、y = 高さ、z = 板の面外 */
class Wall {
  group = new THREE.Group();
  private plate: THREE.Mesh;
  private base: Float32Array;
  private ribs: { mesh: THREE.Mesh; base: Float32Array }[] = [];
  private mat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide });
  private ribMat = new THREE.MeshStandardMaterial({ color: '#6d28d9', metalness: 0.3, roughness: 0.5 });
  n = 4;
  load = arrow('#1f2a44');
  tag: THREE.Sprite;

  constructor(text: string) {
    const g = new THREE.BoxGeometry(W, H, T, 60, 80, 1);
    g.translate(0, H / 2, 0);
    this.base = (g.attributes.position.array as Float32Array).slice();
    this.mat.map = grid();
    this.plate = new THREE.Mesh(g, this.mat);
    this.group.add(this.plate);
    for (let i = 0; i < 7; i++) {
      const rg = new THREE.BoxGeometry(0.035, H, RD, 1, 80, 1);
      rg.translate(0, H / 2, T / 2 + RD / 2);
      const m = new THREE.Mesh(rg, this.ribMat);
      this.ribs.push({ mesh: m, base: (rg.attributes.position.array as Float32Array).slice() });
      this.group.add(m);
    }
    // 上下の載荷板
    for (const y of [-0.08, H + 0.08]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.16, 0.9), new THREE.MeshStandardMaterial({ color: '#64748b' }));
      p.position.set(0, y, 0.1);
      this.group.add(p);
    }
    this.load.scale.set(1.8, 1, 1.8);
    this.group.add(this.load);
    this.tag = label(text, '#1f2a44', 2.2, true);
    this.tag.scale.multiplyScalar(0.8);
    this.tag.position.set(-0.95, H + 0.45, 0.3);
    this.group.add(this.tag);
  }

  /** go: 板全体の波(リブごと)、lo: パネルの波(リブは動かない)、ribs: リブを見せるか、load: 押す力の矢印の長さ */
  update(go: number, lo: number, ribs: boolean, load: number) {
    const n = this.n;
    const m = Math.max(1, Math.round((n * H) / W));
    const w = (x: number, y: number) => {
      const s = (x + W / 2) / W;
      const u = y / H;
      return go * Math.sin(Math.PI * u) * Math.sin(Math.PI * s) + (ribs ? lo * Math.sin(Math.PI * m * u) * Math.sin(Math.PI * n * s) : 0);
    };
    const p = this.plate.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = this.base[i * 3];
      const y = this.base[i * 3 + 1];
      p.setZ(i, this.base[i * 3 + 2] + w(x, y));
    }
    p.needsUpdate = true;
    this.plate.geometry.computeVertexNormals();
    this.ribs.forEach((r, k) => {
      const show = ribs && k < n - 1;
      r.mesh.visible = show;
      if (!show) return;
      const xr = -W / 2 + (W * (k + 1)) / n;
      r.mesh.position.x = xr;
      const rp = r.mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < rp.count; i++) rp.setZ(i, r.base[i * 3 + 2] + w(xr, r.base[i * 3 + 1]));
      rp.needsUpdate = true;
      r.mesh.geometry.computeVertexNormals();
    });
    // 色は押す力の大きさ(基本編と同じ圧縮の青)。座屈は形で見せる
    compTint(this.mat.color, STEEL, Math.min(1, Math.max(0, (load - 0.5) / 1.3)), 0.8);
    aimArrow(this.load, 0, H + 1.5, 0.1, 0, -Math.max(0.05, load) * 0.8, 0);
  }
}

export class StageA5Show extends ShowBase {
  lab: LabA5 = { bt: 160, n: 4, gr: 1, sy: 355 };
  private a = new Wall('');
  private b = new Wall('');
  private setTags(ta: string, tb: string) {
    const mk = (w: Wall, t: string) => {
      w.group.remove(w.tag);
      w.tag = label(t, '#1f2a44', 2.4, true);
      w.tag.scale.multiplyScalar(0.8);
      w.tag.position.set(-0.95, H + 0.45, 0.3);
      w.group.add(w.tag);
    };
    mk(this.a, ta);
    mk(this.b, tb);
  }

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(-0.16);
    this.scene.add(this.a.group, this.b.group);
  }

  protected onScene(i: number) {
    const T2: Record<number, [string, string]> = {
      1: ['リブなし', 'リブ付き'],
      2: ['柔らかいリブ', '硬いリブ'],
    };
    const t = T2[i] ?? ['', ''];
    this.setTags(t[0], t[1]);
    this.a.tag.visible = !!t[0];
    this.b.tag.visible = !!t[1];
  }

  private one() {
    this.a.group.position.set(0, 0, 0);
    this.b.group.visible = false;
    this.a.group.visible = true;
  }
  private two() {
    this.a.group.position.set(-2.2, 0, 0);
    this.b.group.position.set(2.2, 0, 0);
    this.a.group.visible = this.b.group.visible = true;
  }

  protected tick() {
    const s = this.sceneIndex;
    const c = this.clock;
    this.a.n = this.b.n = 4;
    const sway = 38 + Math.sin(c * 0.25) * 6;
    if (s === 0) {
      this.one();
      const t = this.cyc(14);
      const p = ramp(t, 1, 6) * (1 - ramp(t, 12, 13.5));
      this.a.update(0, 0.16 * ramp(t, 4, 7) * (1 - ramp(t, 12, 13.5)), true, 0.5 + 0.9 * p);
      this.caption = t < 4 ? '箱形の柱の壁や桁のフランジは、縦の板(縦リブ)で区切った「補剛板」' : t < 12 ? '押すと、リブの間の板(パネル)だけが波打つ。リブの線は動かない' : '';
      this.look(0, 2.7, 2.4, 3.4, 0 + sway, 16);
    } else if (s === 1) {
      this.two();
      const t = this.cyc(20);
      const L = t < 9 ? ramp(t, 1, 5) : 1 + ramp(t, 10, 15);
      const end = 1 - ramp(t, 18.5, 20);
      this.a.update(0.6 * ramp(L, 0.6, 1) * end, 0, false, 0.6 + 0.6 * L);
      this.b.update(0, 0.15 * ramp(L, 1.55, 1.95) * end, true, 0.6 + 0.6 * L);
      this.caption =
        t < 9 ? '同じ板を、同じ力で押す。リブのない広い板は、全体が大きく波打つ' : t < 18.5 ? 'リブで幅を4つに区切った板は、もっと押してもなかなか波打たない。波打つのはリブの間だけ' : '';
      this.look(0, 2.5, 4.6, 3.6, 4 + sway, 24);
    } else if (s === 2) {
      this.two();
      const t = this.cyc(16);
      const p = ramp(t, 2, 7) * (1 - ramp(t, 14, 15.5));
      this.a.update(0.3 * p, 0, true, 0.6 + 0.8 * p);
      this.b.update(0, 0.14 * p, true, 0.6 + 0.8 * p);
      this.caption = t < 2 ? 'リブの硬さだけが違う2枚の板' : t < 14 ? '柔らかいリブは、板と一緒に曲がる(全体座屈)。硬いリブは動かず、リブの間だけが波打つ(局部座屈)' : '';
      this.look(0, 2.7, 4.6, 3.4, 3 + sway, 16);
    } else if (s === 3) {
      this.one();
      const t = this.cyc(18);
      // リブの硬さを上げていく(必要剛比 = 1)
      const g = 0.2 + 1.6 * ramp(t, 1, 13);
      const go = Math.max(0, 1 - g) * 0.3;
      const lo = g >= 1 ? 0.15 : 0.15 * g * g;
      this.a.update(go, lo, true, 1.2);
      this.caption = g < 1 ? `リブの硬さ ${g.toFixed(1)}(必要な硬さ = 1)。リブも一緒に曲がる` : t < 13.5 ? `リブの硬さ ${g.toFixed(1)}。必要な硬さを超えると、リブの間だけが波打つ形になり、それ以上は強くならない` : '';
      this.look(0, 2.7, 2.4, 3.4, 5 + sway, 16);
    } else if (s === 4) {
      this.one();
      const t = this.cyc(12);
      const p = ramp(t, 1, 5) * (1 - ramp(t, 10.5, 12));
      this.a.update(0, 0.12 * p, true, 0.6 + 0.7 * p);
      this.caption = '耐荷力は、パネルの幅厚比パラメータ R で決める(右の図)。リブのない板より控えめな線';
      this.look(0, 2.7, 2.4, 3.4, 0 + sway, 16);
    } else {
      this.one();
      const l = this.lab;
      const v = labA5Values(l);
      this.a.n = l.n;
      const amp = (0.05 + 0.25 * (1 - v.ratio)) * (0.85 + 0.15 * Math.sin(c * 1.6));
      this.a.update(v.overall ? amp * 1.6 : 0, v.overall ? 0 : amp * (0.6 + 0.4 / l.n) * 0.7, l.n > 1, 1.2);
      this.caption = v.overall ? '全体座屈(リブごと)が先。リブの硬さが足りない' : l.n > 1 ? 'リブの間だけが波打つ(局部座屈)' : 'リブなし';
      this.look(0, 2.7, 2.4, 3.4, 0 + sway, 16);
    }
  }
}
