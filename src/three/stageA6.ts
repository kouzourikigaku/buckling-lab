import * as THREE from 'three';
import { dohshiOld } from '../physics/curves.ts';
import { SPAN, solveFrame } from '../physics/frame.ts';
import type { FrameInput, FrameResult } from '../physics/frame.ts';
import { ShowBase, arrow, label, ramp, setArrow } from './kit.ts';
import { compTint } from './common.ts';

/*
 * 応用編 A6「骨組の座屈と有効座屈長」。門形ラーメンの座屈の形は、physics/frame.ts の固有値解析の結果をそのまま描く(大きさだけ誇張)。
 * 場面: 0 現象 / 1 有効座屈長 / 2 はりの硬さ / 3 横に止める / 4 柱の脚 / 5 設計で使う / 6 実験室。
 */

export interface LabA6 {
  base: 'pin' | 'fix';
  braced: boolean;
  /** はりと柱の剛比 */
  r: number;
  /** 柱の細長比 h/r(断面二次半径) */
  hr: number;
  sy: number;
}

const cache = new Map<string, FrameResult>();
export function frameOf(inp: FrameInput): FrameResult {
  const k = `${inp.base}|${inp.braced}|${inp.r.toFixed(3)}`;
  let f = cache.get(k);
  if (!f) {
    f = solveFrame(inp);
    cache.set(k, f);
  }
  return f;
}

export function labA6Values(l: LabA6) {
  const f = frameOf({ base: l.base, braced: l.braced, r: l.r });
  const lam = (1 / Math.PI) * Math.sqrt(l.sy / 200000) * f.beta * l.hr;
  return { beta: f.beta, pRatio: f.pRatio, lam, ratio: dohshiOld(lam) };
}

const S = 3.2; // 柱の高さ(描画)
const TH = 0.22;
const STEEL = new THREE.Color('#9fb0c6');
const BOX = new THREE.BoxGeometry(1, TH, TH);

/** 門形ラーメン1つ */
class Portal {
  group = new THREE.Group();
  private segs: THREE.Mesh[] = [];
  private mat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.4, roughness: 0.45 });
  private beamMat = new THREE.MeshStandardMaterial({ color: '#7c8ba3', metalness: 0.4, roughness: 0.45 });
  private loads = [arrow('#1f2a44'), arrow('#1f2a44')];
  private pins: THREE.Object3D[] = [];
  private fixes: THREE.Object3D[] = [];
  private brace = new THREE.Group();
  private ghost: THREE.Line;
  private ghostTag = label('柱の有効座屈長 le', '#0b6fc2', 2.6, true);
  tag: THREE.Sprite = new THREE.Sprite();
  f: FrameResult;
  private sub = 4;

  constructor(inp: FrameInput) {
    this.f = frameOf(inp);
    const nseg = this.f.elems.length * this.sub;
    for (let i = 0; i < nseg; i++) {
      const isBeam = Math.floor(i / this.sub) >= this.f.elems.length / 3 && Math.floor(i / this.sub) < (2 * this.f.elems.length) / 3;
      const m = new THREE.Mesh(BOX, isBeam ? this.beamMat : this.mat);
      this.segs.push(m);
      this.group.add(m);
    }
    for (const x of [0, SPAN * S]) {
      const pin = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 3), new THREE.MeshStandardMaterial({ color: '#475569' }));
      cone.position.y = -0.2;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#1f2a44' }));
      pin.add(cone, ball);
      pin.position.x = x;
      const fix = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), new THREE.MeshStandardMaterial({ color: '#64748b' }));
      fix.position.set(x, -0.15, 0);
      this.pins.push(pin);
      this.fixes.push(fix);
      this.group.add(pin, fix);
    }
    const bm = new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.5 });
    const L = Math.hypot(SPAN * S, S);
    for (const sgn of [1, -1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 0.06), bm);
      b.position.set((SPAN * S) / 2, S / 2, -0.05);
      b.rotation.z = sgn * Math.atan2(S, SPAN * S);
      this.brace.add(b);
    }
    this.group.add(this.brace);
    for (const a of this.loads) {
      a.scale.set(1.6, 1, 1.6);
      this.group.add(a);
    }
    this.ghost = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: '#0b6fc2', dashSize: 0.14, gapSize: 0.09 }));
    this.group.add(this.ghost);
    this.ghostTag.scale.multiplyScalar(0.62);
    this.group.add(this.ghostTag);
    this.set(inp);
  }

  set(inp: FrameInput) {
    this.f = frameOf(inp);
    this.pins.forEach((p) => (p.visible = inp.base === 'pin'));
    this.fixes.forEach((p) => (p.visible = inp.base === 'fix'));
    this.brace.visible = inp.braced;
  }
  setTag(t: string) {
    this.group.remove(this.tag);
    this.tag = label(t, '#1f2a44', 2.4, true);
    this.tag.scale.multiplyScalar(0.8);
    this.tag.position.set((SPAN * S) / 2, -0.75, 0.4);
    this.tag.visible = !!t;
    this.group.add(this.tag);
  }

  /** amp: 座屈の形の大きさ(描画の長さ)、load: 矢印の長さ、ghost: 等価な両端ピンの柱を脇に描くか */
  update(amp: number, load: number, ghost = false) {
    const { nodes, mode, elems } = this.f;
    let k = 0;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    for (const [a, b] of elems) {
      const xa = nodes[a].x * S;
      const ya = nodes[a].y * S;
      const dx = nodes[b].x * S - xa;
      const dy = nodes[b].y * S - ya;
      const L = Math.hypot(dx, dy);
      const c = dx / L;
      const s = dy / L;
      const ma = mode[a];
      const mb = mode[b];
      // 局所の軸方向・横方向の変位と回転(回転は描画の長さに合わせて S 倍しない。形は 1 で正規化済み)
      const ua = c * ma.u + s * ma.v;
      const ub = c * mb.u + s * mb.v;
      const wa = -s * ma.u + c * ma.v;
      const wb = -s * mb.u + c * mb.v;
      const Ln = L / S;
      const at = (xi: number, out: THREE.Vector3) => {
        const n1 = 1 - 3 * xi * xi + 2 * xi ** 3;
        const n2 = Ln * (xi - 2 * xi * xi + xi ** 3);
        const n3 = 3 * xi * xi - 2 * xi ** 3;
        const n4 = Ln * (-xi * xi + xi ** 3);
        const w = n1 * wa + n2 * ma.t + n3 * wb + n4 * mb.t;
        const u = (1 - xi) * ua + xi * ub;
        out.set(xa + xi * dx + amp * (u * c - w * s), ya + xi * dy + amp * (u * s + w * c), 0);
      };
      for (let j = 0; j < this.sub; j++) {
        at(j / this.sub, p);
        at((j + 1) / this.sub, q);
        const m = this.segs[k++];
        m.position.copy(p).add(q).multiplyScalar(0.5);
        m.rotation.z = Math.atan2(q.y - p.y, q.x - p.x);
        m.scale.x = p.distanceTo(q) + TH * 0.6;
      }
    }
    compTint(this.mat.color, STEEL, Math.min(1, Math.max(0, (load - 0.4) / 1.0)), 0.8);
    const topL = nodes.findIndex((n) => n.x === 0 && n.y === 1);
    const topR = nodes.findIndex((n) => n.x === SPAN && n.y === 1);
    [topL, topR].forEach((i, j) => setArrow(this.loads[j], nodes[i].x * S + amp * mode[i].u, S + 0.2 + amp * mode[i].v + load, -load));
    // 等価な両端ピンの柱(長さ le = βh、半波の正弦)
    this.ghost.visible = this.ghostTag.visible = ghost;
    if (ghost) {
      const le = this.f.beta * S;
      const x0 = SPAN * S + 1.6;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) pts.push(new THREE.Vector3(x0 + Math.max(amp, 0.15) * Math.sin((Math.PI * i) / 40), (le * i) / 40, 0));
      this.ghost.geometry.setFromPoints(pts);
      this.ghost.computeLineDistances();
      this.ghostTag.position.set(x0 + 0.3, le + 0.35, 0);
    }
  }
}

export class StageA6Show extends ShowBase {
  lab: LabA6 = { base: 'fix', braced: false, r: 1, hr: 60, sy: 355 };
  private a = new Portal({ base: 'fix', braced: false, r: 1 });
  private b = new Portal({ base: 'fix', braced: true, r: 1 });

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(-0.3);
    this.scene.fog = null;
    this.scene.add(this.a.group, this.b.group);
  }

  protected onScene(i: number) {
    const T2: Record<number, [string, string]> = { 3: ['横に動ける', '横に止めた(筋かい)'], 4: ['ピンの脚', '固定の脚'] };
    const t = T2[i] ?? ['', ''];
    this.a.setTag(t[0]);
    this.b.setTag(t[1]);
    if (i === 3) {
      this.a.set({ base: 'fix', braced: false, r: 1 });
      this.b.set({ base: 'fix', braced: true, r: 1 });
    } else if (i === 4) {
      this.a.set({ base: 'pin', braced: false, r: 1 });
      this.b.set({ base: 'fix', braced: false, r: 1 });
    } else if (i !== 2 && i !== 6) this.a.set({ base: 'fix', braced: false, r: 1 });
  }

  private one(ghost = false) {
    this.b.group.visible = false;
    this.a.group.position.set(-(SPAN * S) / 2 - (ghost ? 0.9 : 0), 0, 0);
  }
  private two() {
    this.b.group.visible = true;
    this.a.group.position.set(-SPAN * S - 0.9, 0, 0);
    this.b.group.position.set(0.9, 0, 0);
  }

  protected tick() {
    const s = this.sceneIndex;
    const c = this.clock;
    const sway = Math.sin(c * 0.25) * 6;
    const fr = (x: number) => x.toFixed(2);
    if (s === 0) {
      this.one();
      const t = this.cyc(14);
      const p = ramp(t, 1, 7) * (1 - ramp(t, 12, 13.5));
      this.a.update(0.6 * ramp(t, 5, 8) * (1 - ramp(t, 12, 13.5)), 0.6 + 0.8 * p);
      this.caption = t < 5 ? '柱とはりを剛につないだ骨組(門形ラーメン)の柱の頭を、上から押す' : t < 12 ? '限界を超えると、骨組全体が横へ揺れるように曲がる(座屈)' : '';
      this.look(0, S * 0.62, SPAN * S * 0.7, S * 0.85, 8 + sway, 10);
    } else if (s === 1 || s === 5) {
      this.one(true);
      const t = this.cyc(14);
      const p = ramp(t, 1, 5) * (1 - ramp(t, 12.5, 13.8));
      this.a.update(0.55 * p, 1.2, true);
      this.caption =
        s === 1
          ? t < 7
            ? `この柱が座屈する力は、長さ le = ${fr(this.a.f.beta)}h の両端ピンの柱と同じ(右の点線)`
            : '柱の長さ h ではなく、有効座屈長 le = βh を柱の式に入れる'
          : `le = ${fr(this.a.f.beta)}h から細長比パラメータ λ を出し、基本編の柱の線で限界値を出す`;
      this.look(0.8, S * 0.68, SPAN * S * 0.8, S * 0.9, 6 + sway, 8);
    } else if (s === 2) {
      this.one();
      const rs = [0.1, 0.3, 1, 3, 10];
      const t = this.cyc(rs.length * 3);
      const i = Math.min(rs.length - 1, Math.floor(t / 3));
      this.a.set({ base: 'fix', braced: false, r: rs[i] });
      const lt = t - i * 3;
      this.a.update(0.55 * ramp(lt, 0.2, 1.2) * (1 - ramp(lt, 2.5, 3)), 1.2);
      this.caption = `はりと柱の剛比 ${rs[i]}: β = ${fr(this.a.f.beta)}`;
      this.look(0, S * 0.62, SPAN * S * 0.7, S * 0.85, 8 + sway, 10);
    } else if (s === 3 || s === 4) {
      this.two();
      const t = this.cyc(14);
      const p = ramp(t, 1, 6) * (1 - ramp(t, 12, 13.5));
      this.a.update(0.55 * p, 0.6 + 0.8 * p);
      this.b.update(0.55 * p, 0.6 + 0.8 * p);
      this.caption = `β = ${fr(this.a.f.beta)}(左)と ${fr(this.b.f.beta)}(右)`;
      this.look(0, S * 0.6, SPAN * S * 1.25, S * 0.9, 6 + sway, 10);
    } else {
      this.one();
      const l = this.lab;
      this.a.set({ base: l.base, braced: l.braced, r: l.r });
      this.a.update(0.45 * (0.85 + 0.15 * Math.sin(c * 1.6)), 1.2);
      this.caption = `β = ${fr(this.a.f.beta)}、有効座屈長 le = ${fr(this.a.f.beta)}h`;
      this.look(0, S * 0.62, SPAN * S * 0.7, S * 0.85, 8 + sway, 10);
    }
  }
}
