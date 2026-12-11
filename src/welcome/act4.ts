// 映像4 へ: H形の柱を押す → 長さだけが違う柱が10本並ぶ(stage4.ts の最初の場面)
import * as THREE from 'three';
import { LAMS } from '../three/stage4.ts';
import { HCol } from './hcol.ts';
import { DARK, GOLD, PURPLE, T, V, World, add, back, ease, lerp, mat, round } from './world.ts';
import type { Frame, Parts, Spec } from './world.ts';

const CL = 4.7, HL = (lam: number) => 1.45 * lam, XL = (lam: number) => (lam - 1.1) * 3.1; // 映像4 の柱の高さ・位置
const K = CL / HL(2);
const PX = XL(2) * K; // はじめに押す柱(いちばん長い柱)
const SEC = 0.191 * K; // 映像4 の柱の太さ
const ZC = 0.7;
const STEEL = new THREE.Color('#8794aa'), DARKC = new THREE.Color(DARK), PURPLEC = new THREE.Color(PURPLE);
/** 短い柱が出てくる時刻(長いほうから順に) */
const POP = (i: number) => T.pair - 0.5 + (8 - i) * 0.17;

export class Act4 extends World {
  readonly spec: Spec = {
    movie: 4,
    first: 'この鉄の柱を、',
    again: 'さっきの柱。もう1回、',
    word: 'ぐにゃ。',
    size: 21,
    arrow: ['この柱の、長さだけ', '変えてみると。'],
    pair: ['短い柱から、', '長い柱まで。'],
    tags: [],
    pops: LAMS.slice(0, 9).map((_, i) => POP(i)),
    snap: true,
    swap: [T.arrow + 0.1],
    settle: [0, T.arrow],
    seek: 0.06,
    K,
    at: V(0, 0, -ZC * K),
    lab: { cx: 0, cy: 1.45, hw: 4, hh: 2.1, az: 14, el: 10, fov: 30, floor: -0.12 },
    start: { x: PX - 0.3, y: 2.15, az: 38, el: 13, dist: 26.5, down: 0.12, ground: -2.1 },
    mid: { dy: 0, hw: 6.6, min: 28, down: 0.05 },
    turn: [T.pair - 1.3, T.pair + 0.6],
  };
  private yellow = mat('#f6b900', { roughness: 0.4 });
  private plate = mat(PURPLE, { roughness: 0.38 });
  private cols: { g: THREE.Group; col: HCol; cap: THREE.Mesh }[] = [];
  private hold0 = new THREE.Group();
  private support: THREE.Group;
  private foot: THREE.Mesh;
  private slab: THREE.Mesh;
  private board: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    const s = this.s;
    LAMS.forEach((lam) => {
      const g = new THREE.Group();
      g.position.x = XL(lam) * K;
      const col = new HCol(this.yellow);
      g.add(col.group);
      const cap = add(g, round(1, 1, 1, 0.08), this.plate);
      s.add(g);
      this.cols.push({ g, col, cap });
    });
    const hold = this.hold0;
    hold.position.x = PX;
    s.add(hold);
    this.support = this.stand(hold, 2.5, -0.6, true);
    this.foot = add(hold, round(1.36, 0.2, 1.3, 0.08), this.plate, 0, -0.1);
    this.slab = add(s, new THREE.BoxGeometry(7.4 * K, 0.12 * K, K), mat(DARK, { metalness: 0.45, roughness: 0.5 }), 0, -0.06 * K, 0);
    // 奥の、グラフの白い壁
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(9.3 * K, 5.6 * K), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false, transparent: true }));
    this.board.position.set(-0.45 * K, 5 * K, (-0.52 - ZC) * K);
    s.add(this.board);
  }

  protected pose(o: Frame, { leave, col, fly }: Parts) {
    const { go } = o;
    const thin = ease(go, T.pair - 1.2, T.pair);
    this.yellow.color.copy(GOLD).lerp(STEEL, col);
    this.yellow.metalness = 0.45 * col;
    this.plate.color.copy(PURPLEC).lerp(DARKC, col);
    this.cols.forEach((c, i) => {
      const last = i === LAMS.length - 1;
      if (last) c.g.position.x = PX + o.slide;
      const k = last ? 1 : back(go, POP(i), POP(i) + 0.35);
      const q = last ? thin : 1;
      c.g.visible = k > 0.01;
      if (!c.g.visible) return;
      const b = lerp(1, SEC, q);
      c.col.set(last ? o.th : 0, HL(LAMS[i]) * K * k, b, b, lerp(0.1, 0.0165, q), lerp(0.09, 0.0103, q));
      const [x, y] = c.col.top;
      const t = lerp(0.18, 0.08 * K, q);
      c.cap.scale.set(lerp(1.26, 0.36 * K, q), t, lerp(1.2, 0.4 * K, q));
      c.cap.position.set(x, y + t / 2, 0);
      c.cap.rotation.z = last ? o.th : 0;
    });
    this.hold0.position.x = PX + o.slide;
    this.support.position.y = -14 * leave;
    this.support.visible = leave < 0.99;
    const shrink = 1 - ease(go, T.pair - 0.6, T.pair);
    this.foot.visible = shrink > 0.01;
    this.foot.scale.set(shrink, 1, shrink);
    this.foot.rotation.z = -o.th;
    const sl = ease(go, T.pair - 1.1, T.pair - 0.1);
    this.slab.visible = sl > 0.01;
    this.slab.scale.x = Math.max(0.001, sl);
    this.slab.position.x = 3.7 * K * (1 - sl);
    this.board.visible = fly > 0.01;
    this.board.material.opacity = fly;
    const long = this.cols[LAMS.length - 1].col.top;
    this.press(o, PX + long[0], long[1] + 0.18, true);
  }
}
