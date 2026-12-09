import * as THREE from 'three';
import { ShowBase, aimArrow, arrow } from './kit.ts';

/*
 * 応用編の入口「座屈照査の地図」の 3D。
 * 単純桁(I桁2本)の左を橋台、右を門形の橋脚で支える。脇に、橋脚の柱の輪切り(縦リブ付きの箱)を置く。
 * 部位を押すと選び(onPick)、選んだ項目の座屈の形を、誇張して手前の桁・柱で動かす。形は模式図(計算結果ではない)。
 */

export type Part = 'tf' | 'webMid' | 'webEnd' | 'support' | 'pier' | 'pierPlate' | 'frame';

// 寸法(m の目安)
const L = 10; // 支点は x = ±L
const XE = 10.5; // 桁の端
const H = 1.6; // 桁の高さ
const YB = 7.2; // 桁の下面
const YT = YB + H;
const ZG = 1.2; // 桁の位置 z = ±ZG
const BF = 0.5; // フランジ幅
const TF = 0.06;
const TW = 0.03;
const ST = 2; // 垂直補剛材の間隔
const PH = 6; // 橋脚の柱の高さ
const ZC = 2.2; // 柱の位置 z = ±ZC
const CW = 0.9; // 柱の幅
const XP = L; // 橋脚の位置
// 柱の輪切り(見本)
const SX = 15.5;
const SY0 = 2;
const SH = 2.4;
const SW = 1.6;

const STEEL = '#9fb0c6';
const CONC = '#c9d1dc';
/** 選んだ部位の目印(アプリ共通の「注目」の紫) */
const HOT = new THREE.Color('#6d28d9');

/** 変形する部品の種類(座屈の形はこれで決める) */
type Tag = 'tf' | 'bf' | 'web' | 'vst' | 'sst' | 'col' | 'beam' | 'wall' | 'rib' | 'none';
interface Ud {
  tag: Tag;
  /** 手前の桁・柱だけ動かす */
  live: boolean;
  /** 押したときの部位 */
  part?: Part;
  /** 輪切りの壁の外向きの向き(x か z)と符号、壁の中心 */
  n?: { ax: 'x' | 'z'; s: number };
  base?: Float32Array;
  side?: number; // 柱の左右(z の符号)
}

const sm = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

export class MapShow extends ShowBase {
  private meshes: THREE.Mesh[] = [];
  private live: THREE.Mesh[] = [];
  private item = 7;
  private part: Part | null = null;
  private amp = 0;
  private arrows = { a: arrow('#1f2a44'), b: arrow('#1f2a44') };
  private ray = new THREE.Raycaster();
  private v = new THREE.Vector3();
  private d = new THREE.Vector3();
  onPick: (p: Part) => void = () => {};
  private off: () => void;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(0);
    // 遠くまで見渡すので、霧で薄くしない
    this.scene.fog = null;
    this.build();
    for (const g of [this.arrows.a, this.arrows.b]) {
      // 橋の大きさに合わせて太く
      g.getObjectByName('shaft')!.scale.set(2.2, 1, 2.2);
      g.getObjectByName('head')!.scale.setScalar(2);
      this.scene.add(g);
    }
    // 短く押しただけ = 部位を選ぶ(回すためのドラッグとは分ける)
    let down: { x: number; y: number; t: number } | null = null;
    const pd = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY, t: performance.now() });
    const pu = (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 500) this.pickAt(e.clientX, e.clientY);
      down = null;
    };
    canvas.addEventListener('pointerdown', pd);
    canvas.addEventListener('pointerup', pu);
    this.off = () => {
      canvas.removeEventListener('pointerdown', pd);
      canvas.removeEventListener('pointerup', pu);
    };
    this.focus(null);
  }

  // ---- 組み立て ----
  private add(geo: THREE.BufferGeometry, color: string, ud: Ud, opts: THREE.MeshStandardMaterialParameters = {}) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.5, ...opts }));
    m.userData = ud;
    if (ud.live) {
      ud.base = (geo.attributes.position.array as Float32Array).slice();
      this.live.push(m);
    }
    this.meshes.push(m);
    this.scene.add(m);
    return m;
  }
  /** 中心 (x, y, z)・大きさ (sx, sy, sz)・分割 の箱(位置は形に焼き込む) */
  private box(c: [number, number, number], s: [number, number, number], n: [number, number, number], color: string, ud: Ud, opts?: THREE.MeshStandardMaterialParameters) {
    const g = new THREE.BoxGeometry(s[0], s[1], s[2], n[0], n[1], n[2]);
    g.translate(c[0], c[1], c[2]);
    return this.add(g, color, ud, opts);
  }

  private build() {
    const len = 2 * XE;
    for (const zs of [1, -1]) {
      const z = zs * ZG;
      const live = zs > 0;
      const nx = live ? 84 : 1;
      this.box([0, YT - TF / 2, z], [len, TF, BF], [nx, 1, live ? 4 : 1], STEEL, { tag: 'tf', live, part: 'tf' });
      this.box([0, YB + TF / 2, z], [len, TF, BF], [nx, 1, 1], STEEL, { tag: 'bf', live });
      // 腹板は、支点の近くのパネル(端から補剛材1つ分)と中ほどに分ける
      const xm = L - ST;
      for (const [x0, x1, part] of [[-XE, -xm, 'webEnd'], [-xm, xm, 'webMid'], [xm, XE, 'webEnd']] as const) {
        const w = x1 - x0;
        this.box([(x0 + x1) / 2, YB + H / 2, z], [w, H - 2 * TF, TW], [live ? Math.round(w * 8) : 1, live ? 24 : 1, 1], '#b4c2d4', { tag: 'web', live, part });
      }
      // 垂直補剛材(桁の外側)と、支点上補剛材(両側・厚い)
      for (let x = -L + ST; x < L - 0.1; x += ST) {
        this.box([x, YB + H / 2, z + zs * 0.09], [0.02, H - 2 * TF, 0.16], [1, live ? 12 : 1, 1], STEEL, { tag: 'vst', live, part: Math.abs(x) >= L - ST - 0.01 ? 'webEnd' : 'webMid' });
      }
      for (const xs of [-L, L]) {
        for (const side of [1, -1]) {
          this.box([xs, YB + H / 2, z + side * 0.12], [0.04, H - 2 * TF, 0.22], [1, live ? 16 : 1, 1], '#7f8fa6', { tag: 'sst', live: live && xs > 0, part: 'support' });
        }
        // 支承
        this.box([xs, YB - 0.1, z], [0.5, 0.2, 0.5], [1, 1, 1], '#64748b', { tag: 'none', live: false, part: 'support' });
      }
    }
    // 横桁(支点)
    for (const x of [-L, L]) this.box([x, YB + H / 2, 0], [0.05, H * 0.7, 2 * ZG - 0.1], [1, 1, 1], '#8796ab', { tag: 'none', live: false });
    // 橋台(左)
    this.box([-L - 0.2, (YB - 0.2) / 2, 0], [1.6, YB - 0.2, 4.4], [1, 1, 1], CONC, { tag: 'none', live: false }, { metalness: 0, roughness: 0.9 });
    // 門形の橋脚(右): 柱2本と、はり
    for (const s of [1, -1]) {
      this.box([XP, PH / 2, s * ZC], [CW, PH, CW], [4, 36, 4], STEEL, { tag: 'col', live: true, part: s > 0 ? 'pier' : 'frame', side: s });
    }
    this.box([XP, PH + 0.5, 0], [CW, 1, 2 * ZC + CW], [1, 1, 24], STEEL, { tag: 'beam', live: true, part: 'frame' });
    // 柱の輪切り(縦リブ付きの箱の見本)。壁は手前が少し透ける
    const t = 0.05;
    const walls: [Ud['n'], [number, number, number], [number, number, number], [number, number, number]][] = [
      [{ ax: 'z', s: 1 }, [SX, SY0 + SH / 2, SW / 2], [SW, SH, t], [24, 32, 1]],
      [{ ax: 'z', s: -1 }, [SX, SY0 + SH / 2, -SW / 2], [SW, SH, t], [24, 32, 1]],
      [{ ax: 'x', s: 1 }, [SX + SW / 2, SY0 + SH / 2, 0], [t, SH, SW], [1, 32, 24]],
      [{ ax: 'x', s: -1 }, [SX - SW / 2, SY0 + SH / 2, 0], [t, SH, SW], [1, 32, 24]],
    ];
    for (const [n, c, s, seg] of walls) {
      this.box(c, s, seg, STEEL, { tag: 'wall', live: true, part: 'pierPlate', n }, { transparent: true, opacity: n!.ax === 'z' && n!.s > 0 ? 0.55 : 1, side: THREE.DoubleSide });
      // 縦リブ3本(壁の内側)
      for (const k of [-1, 0, 1]) {
        const a = (k * SW) / 4;
        const r = 0.14;
        const pos: [number, number, number] = n!.ax === 'z' ? [SX + a, c[1], c[2] - n!.s * (r / 2 + t / 2)] : [c[0] - n!.s * (r / 2 + t / 2), c[1], a];
        const sz: [number, number, number] = n!.ax === 'z' ? [0.03, SH, r] : [r, SH, 0.03];
        this.box(pos, sz, [1, 32, 1], '#7f8fa6', { tag: 'rib', live: true, part: 'pierPlate', n });
      }
    }
  }

  // ---- 選ぶ・見せる ----
  private pickAt(cx: number, cy: number) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(this.meshes, false).find((h) => (h.object.userData as Ud).part);
    if (!hit) return;
    this.onPick((hit.object.userData as Ud).part!);
  }

  /** 選んだ項目(座屈の形)と部位(色・視点) */
  set(item: number, part: Part | null) {
    if (item !== this.item) this.clock = 0;
    this.item = item;
    if (part !== this.part) this.focus(part);
    this.part = part;
    for (const m of this.meshes) {
      const ud = m.userData as Ud;
      // 門形を正面から見るときは、手前に来る柱の輪切りを隠す
      if (ud.tag === 'wall' || ud.tag === 'rib') m.visible = part !== 'frame';
      const on = !!part && (ud.part === part || (part === 'frame' && (ud.tag === 'col' || ud.tag === 'beam')));
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.emissive.copy(on ? HOT : new THREE.Color(0));
      mat.emissiveIntensity = on ? 0.85 : 0;
    }
  }

  private focus(part: Part | null) {
    const F: Record<Part | 'all', [number, number, number, number, number, number]> = {
      all: [3, 4.6, 13, 5, 28, 14],
      tf: [0, 8, 8, 3.2, 22, 22],
      webMid: [0, 8, 6, 2.6, 18, 10],
      webEnd: [-8.6, 8, 3.2, 1.6, 30, 8],
      support: [9.4, 7.6, 2.6, 1.5, 42, 10],
      pier: [10, 4, 4.5, 4.5, 20, 8],
      frame: [10, 4.4, 5, 4.8, 72, 8],
      pierPlate: [SX, SY0 + SH / 2, 2.4, 2.2, 30, 22],
    };
    const f = F[part ?? 'all'];
    this.look(f[0], f[1], f[2], f[3], f[4], f[5]);
  }

  /** 部位の名札を出す点(画面の px)。見えなければ null */
  labelPos(part: Part): { x: number; y: number } | null {
    const P: Record<Part, [number, number, number]> = {
      tf: [-2, YT + 0.15, ZG],
      webMid: [3, YB + H * 0.55, ZG + 0.2],
      webEnd: [-8.9, YB - 0.15, ZG + 0.2],
      support: [L, YB - 0.25, ZG + 0.4],
      pier: [XP, 2.5, ZC + CW / 2],
      frame: [XP, PH * 0.72, -ZC - CW / 2],
      pierPlate: [SX, SY0 + SH + 0.2, 0],
    };
    const v = this.v.set(...P[part]).project(this.camera);
    if (part === 'pierPlate' && this.part === 'frame') return null;
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
    return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight };
  }

  frame(dt: number) {
    // 地図は一時停止の対象にしない(映像の一時停止ボタンとは別)
    this.paused = false;
    super.frame(dt);
  }

  dispose() {
    this.off();
    super.dispose();
  }

  // ---- 座屈の形 ----
  protected tick() {
    const T = 2.6;
    const c = this.cyc(T);
    // 0 → 1 → 0 と、ゆっくりふくらんで戻る
    this.amp = sm(clamp01(Math.sin((c / T) * Math.PI) * 1.25));
    const A = this.amp;
    for (const m of this.live) {
      const ud = m.userData as Ud;
      const pos = m.geometry.attributes.position;
      const arr = pos.array as Float32Array;
      const b = ud.base!;
      for (let i = 0; i < b.length; i += 3) {
        this.v.set(b[i], b[i + 1], b[i + 2]);
        this.disp(ud, this.v, A, this.d.set(0, 0, 0));
        arr[i] = b[i] + this.d.x;
        arr[i + 1] = b[i + 1] + this.d.y;
        arr[i + 2] = b[i + 2] + this.d.z;
      }
      pos.needsUpdate = true;
      m.geometry.computeVertexNormals();
      m.geometry.computeBoundingSphere();
    }
    // 力の矢印(根元の点と、向き・長さ)
    const { a, b } = this.arrows;
    a.visible = b.visible = false;
    const it = this.item;
    if (it === 2 || it === 3 || it === 7) {
      aimArrow(a, XP, PH + 2.6, ZC, 0, -1.5, 0);
      if (it === 7) aimArrow(b, XP - 2.2, PH * 0.5, ZC, 1.6, 0, 0);
    } else if (it === 9 || it === 10) {
      aimArrow(a, L, YB - 1.6, ZG, 0, 1.2, 0);
    } else if (it === 12) {
      aimArrow(b, XP, PH + 0.5, -ZC - 2.4, 0, 0, 1.6);
    } else if (it === 4 || it === 5 || it === 6) {
      aimArrow(a, 0, YT + 1.6, ZG, 0, -1.3, 0);
    } else if (it === 1 || it === 11) {
      aimArrow(a, SX, SY0 + SH + 1.6, 0, 0, -1.3, 0);
    }
  }

  /** 項目ごとの変位(誇張した模式) */
  private disp(ud: Ud, p: THREE.Vector3, A: number, d: THREE.Vector3) {
    const it = this.item;
    const g = ud.tag;
    const eta = (p.y - YB) / H; // 桁の下面 0 → 上面 1
    const inSpan = Math.abs(p.x) <= L;
    switch (it) {
      case 6: {
        // 横倒れ: 中央ほど横へ。上(圧縮)フランジほど大きく、ねじれる
        if (!['tf', 'bf', 'web', 'vst', 'sst'].includes(g) || !inSpan) return;
        d.z = 0.9 * A * Math.sin((Math.PI * (p.x + L)) / (2 * L)) * (0.15 + 0.85 * eta);
        return;
      }
      case 4: {
        // 圧縮フランジの張り出しが波打つ(中央付近)
        if (g !== 'tf' || Math.abs(p.x) > 6) return;
        const w = Math.cos((Math.PI * p.x) / 12);
        d.y = 0.14 * A * w * Math.sin((Math.PI * p.x) / 0.6) * ((p.z - ZG) / (BF / 2));
        return;
      }
      case 5: {
        // 腹板の上側(圧縮)が、補剛材の間で波打つ
        if (g !== 'web' || Math.abs(p.x) > 6 || eta < 0.5) return;
        const xi = (p.x + 6) / ST;
        d.z = 0.12 * A * Math.sin(Math.PI * xi) * Math.sin(Math.PI * ((eta - 0.5) / 0.5));
        return;
      }
      case 8: {
        // 支点の近くのパネルが斜めに波打つ(両端)
        if (g !== 'web') return;
        const ax = Math.abs(p.x);
        if (ax > L || ax < L - ST) return;
        const xi = (L - ax) / ST;
        const e = clamp01((eta * H - TF) / (H - 2 * TF));
        const diag = Math.sin(Math.PI * (2.2 * (xi * (ST / H)) + 2.2 * e * (Math.sign(p.x) || 1)));
        d.z = 0.1 * A * Math.sin(Math.PI * xi) * Math.sin(Math.PI * e) * diag;
        return;
      }
      case 10: {
        // 支点の反力の真上の腹板が、下の方でつぶれるように波打つ(補剛材がない場合の模式)
        if (g !== 'web') return;
        const dx = (p.x - (L - 0.55)) / 0.35;
        d.z = 0.13 * A * Math.exp(-dx * dx) * Math.sin(Math.PI * clamp01(eta / 0.6));
        return;
      }
      case 9: {
        // 支点上補剛材が柱のように曲がる(橋の向き)
        if (g !== 'sst') return;
        d.x = -0.12 * A * Math.sin(Math.PI * clamp01(eta));
        return;
      }
      case 2:
      case 3:
      case 7: {
        if (g !== 'col' || ud.side !== 1) return;
        const u = p.y / PH;
        d.x = (it === 7 ? 0.45 : 0.35) * A * Math.sin(Math.PI * u);
        if (it === 3) {
          // 壁の局部的な波打ちが重なる(外向き)
          const w = 0.06 * A * Math.sin(Math.PI * u * 10) * Math.sin(Math.PI * u);
          const lx = p.x - XP;
          const lz = p.z - ZC;
          if (Math.abs(lx) > Math.abs(lz)) d.x += Math.sign(lx) * w;
          else d.z += Math.sign(lz) * w;
        }
        return;
      }
      case 12: {
        // 門形が横(柱の並ぶ向き)へ揺れる。柱の根元は固定
        const s = 0.9 * A;
        if (g === 'col') d.z = s * (1 - Math.cos((Math.PI * p.y) / PH)) * 0.5;
        if (g === 'beam') d.z = s;
        return;
      }
      case 1:
      case 11: {
        // 柱の壁。1 は壁全体の幅で、11 はリブの間で波打つ
        if ((g !== 'wall' && g !== 'rib') || !ud.n) return;
        const n = ud.n;
        const a = n.ax === 'z' ? p.x - SX : p.z; // 壁の幅の向き
        const s = (a + SW / 2) / SW; // 0〜1
        const u = clamp01((p.y - SY0) / SH);
        const along = Math.sin(Math.PI * u * 3);
        let w = 0;
        if (it === 1) w = 0.09 * A * Math.sin(Math.PI * s) * along;
        else w = 0.05 * A * Math.sin(Math.PI * s * 4) * along * (g === 'rib' ? 0 : 1);
        if (it === 1 && g === 'rib') w = 0.09 * A * Math.sin(Math.PI * s) * along;
        if (n.ax === 'z') d.z = n.s * w;
        else d.x = n.s * w;
        return;
      }
    }
  }
}
