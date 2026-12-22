// 映像5・6 へ: 薄い板の箱の柱を押す → 映像5(壁が波打つ)・映像6(曲がりも波打ちもする)の最初の場面。
// 箱の柱は、映像で使っているものをそのまま借りて、黄色く塗る
import * as THREE from 'three';
import { BoxCol, plateStressAt } from '../three/stage5.ts';
import { Box6 } from '../three/stage6.ts';
import { DARK, FULL, GOLD, PURPLE, T, V, World, back, clamp, ease, lerp, shade } from './world.ts';
import type { Frame, Parts, Spec } from './world.ts';

const WHITE_GOLD = { edge: new THREE.Color('#c98f00'), grid: new THREE.Color('#9a6f00'), cap: new THREE.Color(PURPLE) };

/** 借りた箱の色を、黄色から映像の色へ塗りかえる */
class Paint {
  private faces: THREE.Mesh[] = [];
  private mats = new Map<THREE.MeshStandardMaterial | THREE.LineBasicMaterial, { to: THREE.Color; from: THREE.Color; metal: number }>();
  private faceMats = new Map<THREE.MeshStandardMaterial, number>();

  constructor(box: THREE.Group) {
    box.traverse((o) => {
      if (o instanceof THREE.LineSegments) this.keep(o.material as THREE.LineBasicMaterial, WHITE_GOLD.grid);
      if (!(o instanceof THREE.Mesh)) return;
      if (o.geometry.attributes.color) this.faces.push(o);
      for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) {
        if (m.vertexColors) this.faceMats.set(m, m.metalness);
        else this.keep(m, Array.isArray(o.material) ? WHITE_GOLD.edge : `#${m.color.getHexString()}` === DARK ? WHITE_GOLD.cap : null);
      }
    });
  }
  private keep(m: THREE.MeshStandardMaterial | THREE.LineBasicMaterial, from: THREE.Color | null) {
    if (from && !this.mats.has(m)) this.mats.set(m, { to: m.color.clone(), from, metal: 'metalness' in m ? m.metalness : 0 });
  }
  /** face = 壁の色、rest = 縁・線・上下の板の色(0 = 黄色、1 = 映像の色) */
  set(face: number, rest: number, redo: boolean) {
    for (const [m, { to, from, metal }] of this.mats) {
      m.color.copy(from).lerp(to, rest);
      if ('metalness' in m) m.metalness = metal * rest;
    }
    for (const [m, metal] of this.faceMats) m.metalness = metal * face;
    if (!redo || face > 0.999) return;
    for (const f of this.faces) {
      const a = f.geometry.attributes.color;
      const c = a.array as Float32Array;
      for (let i = 0; i < c.length; i += 3) {
        c[i] = lerp(GOLD.r, c[i], face);
        c[i + 1] = lerp(GOLD.g, c[i + 1], face);
        c[i + 2] = lerp(GOLD.b, c[i + 2], face);
      }
      a.needsUpdate = true;
    }
  }
}
/** 借りた箱の、上下の板と矢印(箱の中での並びは 壁4枚・下の板・上の板・矢印) */
const rig = (g: THREE.Group) => ({ bot: g.children[4], top: g.children[5], arrow: g.children[6] });

// ───────── 映像5 へ
const K5 = 4.5 / 3.3;
export class Act5 extends World {
  readonly spec: Spec = {
    movie: 5,
    first: 'この鉄の箱を、',
    again: 'さっきの柱。もう1回、',
    word: 'ベコッ。',
    size: 21,
    arrow: ['この、押す力を', '矢印にすると。'],
    pair: ['壁にかかる力も、', '色にすると。'],
    note: '※波打ちは見やすく誇張しています',
    tags: ['押す力', '青 = 押されている'],
    pops: [T.arrow + 0.75, T.pair + 0.6],
    snap: true,
    swap: [],
    settle: [FULL, T.arrow],
    seek: 6.5 / 23.6, // 波打った所
    K: K5,
    at: V(0, 0, 0),
    lab: { cx: 0, cy: 1.75, hw: 2.6, hh: 3, az: 32, el: 14, fov: 30, floor: -0.2 },
    start: { x: 0, y: 2, az: 34, el: 15, dist: 27.5, down: 0.16, ground: -1.8 },
    mid: { dy: 0, hw: 3, min: 30, down: 0.07 },
    turn: [T.pair - 0.1, T.pair + 1.5],
  };
  private box = new BoxCol(3.3, 1.35);
  private paint = new Paint(this.box.group);
  private support: THREE.Group;
  private key = '';

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    shade(this.box.group);
    this.box.group.scale.setScalar(K5);
    this.s.add(this.box.group);
    this.support = this.stand(this.s, 3.2, -0.25, false);
  }

  protected pose(o: Frame, { leave, col }: Parts) {
    const { go } = o;
    const k = back(go, T.arrow + 0.6, T.arrow + 1.05);
    const face = ease(go, T.pair + 0.3, T.pair + 1.4);
    const A = 0.2 * (o.th / FULL);
    const key = [A, face, k > 0].join();
    const redo = key !== this.key;
    if (redo) {
      this.key = key;
      this.box.update(A, 3, k > 0 ? 1 : 0, plateStressAt(0.5, 0.5));
    }
    this.paint.set(face, col, redo);
    const { bot, top, arrow } = rig(this.box.group);
    const w = lerp(0.82, 1, leave);
    bot.scale.set(w, 1, w);
    top.scale.set(w, 1, w);
    arrow.visible = k > 0.01;
    arrow.scale.set(2 * k, Math.max(0.001, k), 2 * k);
    this.support.position.y = -14 * leave;
    this.support.visible = leave < 0.99;
    this.marks = [
      { v: V(0, 4.9 * K5, 0), o: clamp((go - T.arrow - 0.8) * 4) * (1 - clamp((go - T.pair) * 4)) },
      { v: V(0, -0.62 * K5, 0.9), o: ease(go, T.pair + 1.2, T.pair + 1.5) * (1 - ease(go, T.fly - 0.3, T.fly)) },
    ];
    this.press(o, 0, (3.3 + 0.18) * K5, false);
  }
}

// ───────── 映像6 へ
const K6 = 4.5 / 4.4;
/** 映像6 の最初の場面の、つながる位置(秒。1回 24 秒) */
const S6 = 0.15;
/** 柱を入れ替える時刻(曲がった柱は戻らないので、ベコッの後も、ぐにゃの後も、新しい柱に) */
const SWAP6 = [T.arrow + 0.1, T.pair + 1.15, T.pair + 2.45];
const hit = (t: number, a: number, swap: number) => (t < swap + 0.35 ? ease(t, a, a + 0.28) : 0);
export class Act6 extends World {
  readonly spec: Spec = {
    movie: 6,
    first: '細長くて、壁も薄い柱。',
    again: 'さっきの柱。もう1回、',
    word: 'ベコぐにゃッ!',
    size: 13.6,
    arrow: ['いったん、新しい柱に', '替えてから。'],
    pair: ['ベコッと、ぐにゃを', '順番に調べる。'],
    note: '※変形は見やすく誇張しています',
    tags: ['ベコッ', 'ぐにゃ'],
    pops: [T.pair + 0.6, T.pair + 1.95],
    snap: true,
    swap: SWAP6,
    settle: [0, T.arrow],
    seek: S6 / 16,
    K: K6,
    at: V(0, 0, 0),
    lab: { cx: 0, cy: 2.3, hw: 2.6, hh: 3.4, az: 28, el: 12, fov: 30, floor: -0.2 },
    start: { x: 0, y: 2, az: 34, el: 15, dist: 27.5, down: 0.16, ground: -1.8 },
    mid: { dy: 0, hw: 2.8, min: 27, down: 0.09 },
    turn: [T.pair - 0.1, T.pair + 1.2],
  };
  private box = new Box6(4.4, 0.8, 1.3);
  private paint = new Paint(this.box.group);
  private support: THREE.Group;
  private key = '';

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    shade(this.box.group);
    this.box.group.scale.setScalar(K6);
    this.s.add(this.box.group);
    this.support = this.stand(this.s, 2.9, -0.2, false);
  }

  protected pose(o: Frame, { leave, col }: Parts) {
    const { go } = o;
    // ベコッ → ぐにゃ、と1つずつ見せる
    const b1 = hit(go, T.pair + 0.5, SWAP6[1]);
    const b2 = hit(go, T.pair + 1.85, SWAP6[2]);
    const q = o.th / FULL;
    const Al = 0.085 * clamp(Math.abs(q), 0, 1.3) + 0.1 * b1;
    const Dx = 0.55 * q + 0.5 * b2;
    const key = [Al, Dx, col].map((v) => v.toFixed(4)).join();
    const redo = key !== this.key;
    if (redo) {
      this.key = key;
      this.box.update({ Dx, Al, m: 7, mode: 'plate', load: 0 });
    }
    this.paint.set(col, col, redo);
    const { bot, top } = rig(this.box.group);
    const w = lerp(0.78, 1, leave);
    bot.scale.set(w, 1, w);
    top.scale.set(w, 1, w);
    this.box.group.position.x = this.support.position.x = o.slide;
    this.support.position.y = -14 * leave;
    this.support.visible = leave < 0.99;
    // 映像6 のカメラは、時計に合わせて左右にゆれる(stage6.ts)
    this.spec.lab.az = 28 + 10 * Math.sin((S6 + Math.max(0, go - T.fly - 0.25)) * 0.3);
    this.marks = [V(1.3, 1.6, 0), V(1.9, 2.7, 0)].map((v, i) => ({ v: v.multiplyScalar(K6), o: o.slide ? 0 : clamp(1.6 * (i ? b2 : b1)) }));
    this.press(o, 0, top.position.y * K6 + 0.09, true);
  }
}
