// 映像3 へ: H形の鉄の柱を押す → 2本(理想の柱・現実の柱)に分かれ、試験機に入る(stage.ts の最初の場面)
import * as THREE from 'three';
import { HCol } from './hcol.ts';
import { DARK, GOLD, PURPLE, T, V, World, add, back, ease, lerp, mat, round } from './world.ts';
import type { Frame, Parts, Spec } from './world.ts';

const CL = 4.7;
const K = CL / 4; // 映像3 の柱の長さは 4
const BASE = 0.95, BEAM = BASE + 4 + 0.95, CX = 1.45; // 映像3 の柱の足元・梁の高さ・柱の位置
const SEC = 0.233 * K; // 映像3 の柱の太さ
const STEEL = new THREE.Color('#8794aa'), DARKC = new THREE.Color(DARK), PURPLEC = new THREE.Color(PURPLE);

/** 理想の柱のまわりのキラキラ: [左右(画面で見て。-1 = 左、1 = 右), 高さ, 大きさ, またたきのずれ(0〜1)] */
const STARS: [number, number, number, number][] = [
  [1.1, 4.2, 0.46, 0], [-1.1, 3.75, 0.36, 0.45], [1.2, 3.35, 0.27, 0.7], [-1.05, 2.7, 0.44, 0.2], [1.05, 2.55, 0.38, 0.55], [-1.25, 4.55, 0.24, 0.85],
];
/** 4つ角の星 */
function starShape() {
  const s = new THREE.Shape().moveTo(0, 1);
  for (let i = 1; i <= 4; i++) {
    const a = (i * Math.PI) / 2;
    s.quadraticCurveTo(0.13 * (Math.sin(a) + Math.sin(a - Math.PI / 2)), 0.13 * (Math.cos(a) + Math.cos(a - Math.PI / 2)), Math.sin(a), Math.cos(a));
  }
  return new THREE.ShapeGeometry(s, 10);
}

export class Act3 extends World {
  readonly spec: Spec = {
    movie: 3,
    first: 'この鉄の柱を、',
    again: 'さっきの柱。もう1回、',
    word: 'ぐにゃ。',
    size: 21,
    arrow: ['この柱を、もう1本。', '2本ならべて。'],
    pair: ['理想の柱と、現実の柱。', '機械で押し比べ。'],
    tags: ['理想の柱', '現実の柱'],
    pops: [T.arrow + 0.5, T.pair + 1.15],
    snap: true,
    swap: [T.arrow + 0.1],
    settle: [0.05, T.arrow], // 現実の柱の、はじめからの少しの曲がり
    K,
    at: V(0, -BASE * K, 0),
    lab: { cx: 0.3, cy: 3.05, hw: 3, hh: 2.95, az: 24, el: 9, fov: 32, floor: 0 },
    start: { x: CX * K - 0.5, y: 2.15, az: 38, el: 13, dist: 26.5, down: 0.12, ground: -2.1 },
    mid: { dy: 0.1, hw: 4.6, min: 33, down: 0.09 },
    turn: [T.arrow + 0.2, T.arrow + 2],
  };
  private yellow = mat('#f6b900', { roughness: 0.4 });
  private plate = mat(PURPLE, { roughness: 0.38 });
  private units = [-1, 1].map(() => {
    const g = new THREE.Group();
    const col = new HCol(this.yellow);
    const stand = this.stand(g, 2.5, -0.6, true);
    g.add(col.group);
    const foot = add(g, round(1, 1, 1, 0.08), this.plate);
    const cap = add(g, round(1, 1, 1, 0.08), this.plate);
    this.s.add(g);
    return { g, col, stand, foot, cap };
  });
  private glow = new THREE.MeshBasicMaterial({ color: '#ffb400', transparent: true, toneMapped: false, fog: false });
  private stars = STARS.map(() => add(this.units[0].g, starShape(), this.glow, 0, 0, 0, false));
  private low = new THREE.Group();
  private high = new THREE.Group();

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    // 試験機(映像3 の単位)。low = 床の台、high = 枠・梁・押す棒(上から降りてくる)
    const m = mat(DARK, { metalness: 0.45, roughness: 0.5 });
    const bright = mat('#c9d3e3', { metalness: 0.9, roughness: 0.25 });
    const box = (p: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number) => add(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
    const rod = (p: THREE.Group, x: number, y: number, r: number, h: number, mm: THREE.Material) => add(p, new THREE.CylinderGeometry(r, r, h, 28), mm, x, y, 0);
    box(this.low, 0, 0.1, -0.2, 6.6, 0.2, 2.2);
    for (const x of [-3, 3]) box(this.high, x, BEAM / 2, -0.95, 0.4, BEAM, 0.5);
    box(this.high, 0, BEAM + 0.25, -0.3, 6.6, 0.5, 1.9);
    for (const x of [-CX, CX]) {
      box(this.low, x, (BASE - 0.42) / 2 + 0.2, 0, 1, BASE - 0.42, 1.1);
      rod(this.low, x, BASE - 0.145, 0.075, 0.9, bright).rotation.x = Math.PI / 2;
      const top = BASE + 4;
      rod(this.high, x, top + 0.145, 0.075, 0.9, bright).rotation.x = Math.PI / 2;
      box(this.high, x, top + 0.315, 0, 0.7, 0.2, 0.95);
      rod(this.high, x, (top + 0.4 + BEAM) / 2, 0.17, BEAM - top - 0.4, bright);
      rod(this.high, x, BEAM - 0.25, 0.27, 0.5, m);
    }
    for (const g of [this.low, this.high]) {
      g.scale.setScalar(K);
      g.position.copy(this.spec.at);
      this.s.add(g);
    }
  }

  protected pose(o: Frame, { turn, leave, col }: Parts) {
    const { go } = o;
    const split = ease(go, T.arrow + 0.8, T.arrow + 1.7);
    const thin = ease(go, T.pair, T.pair + 1.2);
    this.yellow.color.copy(GOLD).lerp(STEEL, col);
    this.yellow.metalness = 0.45 * col;
    this.plate.color.copy(PURPLEC).lerp(DARKC, col);
    const b = lerp(1, SEC, thin);
    this.units.forEach((u, i) => {
      u.g.visible = i === 1 || split > 0.002;
      u.g.position.x = i ? CX * K + o.slide : lerp(CX, -CX, split) * K;
      u.col.set(i ? o.th : 0, CL, b, b, lerp(0.1, 0.0146, thin), lerp(0.09, 0.0092, thin));
      const [x, y] = u.col.top;
      const t = lerp(0.2, 0.07 * K, thin);
      const w = lerp(1.36, 0.55 * K, thin), d = lerp(1.3, 0.6 * K, thin);
      const th = i ? o.th : 0;
      u.foot.scale.set(w, t, d);
      u.foot.position.y = -t / 2;
      u.foot.rotation.z = -th;
      u.cap.scale.set(w, t, d);
      u.cap.position.set(x, y + t / 2, 0);
      u.cap.rotation.z = th;
      u.stand.position.y = -14 * leave;
      u.stand.visible = leave < 0.99;
    });
    this.sparkle(o, thin);
    const come = ease(go, T.pair + 0.2, T.pair + 1.2);
    this.high.visible = this.low.visible = come > 0.01;
    this.high.position.y = this.spec.at.y + 12 * (1 - come);
    this.low.position.y = this.spec.at.y - 10 * (1 - come);
    const tag = ease(go, T.pair + 0.5, T.pair + 0.9) * (1 - ease(go, T.fly - 0.2, T.fly + 0.1));
    this.marks = [-CX, CX].map((x) => ({ v: V(x * K, 0.9, 0.6), o: tag * turn }));
    this.press(o, CX * K + this.units[1].col.top[0], this.units[1].col.top[1] + 0.2, true);
  }

  /** 理想の柱だけを、キラキラさせる。2本に分かれたら順に現れ、映像につながる前に消える */
  private sparkle({ go, time }: Frame, thin: number) {
    this.glow.opacity = 1 - ease(go, T.fly - 0.2, T.fly + 0.1);
    this.stars.forEach((m, i) => {
      const [x, y, size, ph] = STARS[i];
      const from = T.arrow + 1.3 + i * 0.08;
      // 動きを減らす設定では time が 0 のまま。またたかずに、出たままにする
      const twinkle = time ? 0.2 + 0.8 * Math.sin(Math.PI * (time / 1.5 + ph)) ** 2 : 1;
      const k = size * back(go, from, from + 0.35) * twinkle;
      m.visible = k > 0.01 && this.glow.opacity > 0.01;
      m.scale.setScalar(Math.max(k, 0.001));
      // カメラから見て、柱の左右に置く(柱と同じ黄色なので、重ねない)
      m.quaternion.copy(this.cam.quaternion);
      m.position.set(x * lerp(1.12, 0.62, thin), 0, 0.9).applyQuaternion(m.quaternion);
      m.position.y += y;
    });
  }
}
