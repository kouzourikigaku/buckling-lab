// 迎え入れの場面の 3D の土台。光・床・カメラ・手と、進み方の時計。映像ごとの中身は act1.ts 〜 act6.ts。
// カメラは、はじめの構図 → 映像と同じ向き → 映像の最初の場面とぴったり同じ構図(kit.ts の ShowBase と同じ式)と移る
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TIP, makeHand } from './hand.ts';

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * x * (x * (6 * x - 15) + 10);
};
/** 少し行き過ぎて戻る */
export const back = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a)) - 1;
  return t <= a ? 0 : 1 + 2.4 * x * x * x + 1.4 * x * x;
};
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** 曲がってからの秒(曲がった瞬間 = 0)。word の次の一言 → その次 → しめの一言 → 枠へ縮む → 収まる → 消える */
export const T = { arrow: 1.3, pair: 3.5, why: 6.3, fly: 8.4, land: 9.6, off: 10.1 };
/** 押しきったときの、曲がりの目安(ラジアン) */
export const FULL = 0.741;

export const INK = '#1f2a44', PURPLE = '#6d28d9', DARK = '#6f7d94';
export const YELLOW = new THREE.Color('#ffc400'), GOLD = new THREE.Color('#f6b900'), PLAIN = new THREE.Color('#9dabc0');

export const mat = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
export function add(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = shadow;
  p.add(o);
  return o;
}
export const round = (x: number, y: number, z: number, r: number) => new RoundedBoxGeometry(x, y, z, 6, r);
export function shade(o: THREE.Object3D) {
  o.traverse((m) => {
    if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = true;
  });
}
/** 目盛りの入った定規の絵 */
export function rulerTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 375;
  const g = c.getContext('2d')!;
  g.scale(0.5, 0.5);
  g.fillStyle = '#ffc400';
  g.fillRect(0, 0, 4096, 750);
  g.fillStyle = '#1b2740';
  for (let i = 0; i <= 118; i++) {
    const l = i % 10 === 0 ? 250 : i % 5 === 0 ? 180 : 115;
    g.fillRect(56.5 + i * 34, 750 - l, 7, l);
  }
  g.font = '900 140px "Welcome Gothic"';
  g.textAlign = 'center';
  for (let i = 1; i < 12; i++) g.fillText(String(i), 60 + i * 340, 440);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 映像ごとの決まりごと */
export interface Spec {
  /** つながる先の映像の番号 */
  movie: number;
  /** 最初の一言(小さい文)。again は、その物をもう見たことがある人に */
  first: string;
  again: string;
  /** 曲がったときの言葉と、その大きさ(画面の幅 100 に対して) */
  word: string;
  size: number;
  /** 一言: [小さい文, 大きい文]。大きい文は8文字まで */
  arrow: [string, string];
  pair: [string, string];
  why?: [string, string];
  note?: string;
  /** 札の文 */
  tags: string[];
  /** 音を鳴らす時刻 */
  pops: number[];
  /** 鋼の柱: 曲がったら戻らず、揺れない。横へ出ていき、新しい柱に入れ替わる。その始まりの時刻(1回 0.7 秒) */
  swap?: number[];
  /** 急に曲がるか(はじめは耐えて、力がたまると曲がる) */
  snap: boolean;
  /** 曲がりが落ち着く先と、その時刻 */
  settle: [number, number];
  /** 映像の最初の場面の、つながる位置(0〜1)。省くと動かさない */
  seek?: number;
  /** 映像の長さの単位 1 が、ここでいくつか。at は映像の原点の位置 */
  K: number;
  at: THREE.Vector3;
  /** 映像の構図(look の値と画角)と、床の高さ(なければ null) */
  lab: { cx: number; cy: number; hw: number; hh: number; az: number; el: number; fov: number; floor: number | null };
  /** はじめの構図と、床(影)の高さ */
  start: { x: number; y: number; az: number; el: number; dist: number; down: number; ground: number };
  /** 映像と同じ向きに回ったあと、全画面で見せる構図: 中心の上下のずれ、半分の幅、カメラの近さの下限 */
  mid: { dy: number; hw: number; min: number; down: number };
  /** カメラが回る時刻 */
  turn: [number, number];
}

/** 1コマ分の状態 */
export interface Frame {
  w: number; h: number; // 枠の大きさ(px)
  time: number;
  go: number; // 曲がってからの秒(まだなら 0)
  th: number; // 曲がり(ラジアン)
  slide: number; // 柱の入れ替えの、横へのずれ
  touch: number; force: number; // 指が触れている度合い・押す力
  shift: number; // 枠の中で絵を下げる量(枠の高さに対する割合)
  fit: number; // 見出しの分だけ引く倍率(kit.ts の HeaderFit と同じ)
}
/** 途中の度合い(0〜1): カメラが回った・台が去った・色が映像と同じになった・枠に収まった */
export interface Parts { turn: number; leave: number; col: number; fly: number }

const DIR = V(0.68, 0.26, -0.6);

export abstract class World {
  abstract readonly spec: Spec;
  /** 中身を動かす。hold()・marks もここで決める */
  protected abstract pose(o: Frame, p: Parts): void;

  protected s = new THREE.Scene();
  protected hand = makeHand();
  /** 札の位置と濃さ(spec.tags の順) */
  protected marks: { v: THREE.Vector3; o: number }[] = [];
  private r: THREE.WebGLRenderer;
  protected cam = new THREE.PerspectiveCamera(26, 1, 0.5, 260);
  private floor: THREE.Mesh<THREE.BufferGeometry, THREE.ShadowMaterial>;
  private grid = new THREE.GridHelper(80, 80, '#bfcada', '#d3dbe6');
  private dir = DIR.clone();
  private fk = 0.56;
  private sq = 0;
  private w = 0;
  private h = 0;
  private x = new THREE.Vector3();
  private y = new THREE.Vector3();
  private z = new THREE.Vector3();
  private mb = new THREE.Matrix4();

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }));
    r.setPixelRatio(Math.min(2, devicePixelRatio));
    r.setClearColor(0, 0);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    const s = this.s;
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    s.environmentIntensity = 0.55;
    s.fog = new THREE.Fog('#eef2f8', 80, 170);
    s.add(new THREE.HemisphereLight('#ffffff', '#c9d6ee', 0.9));
    const key = new THREE.DirectionalLight('#fff6ea', 2.3);
    key.position.set(5, 13, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    key.shadow.radius = 4;
    key.shadow.blurSamples = 10;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    s.add(key);
    const rim = new THREE.DirectionalLight('#a9c8ff', 0.8);
    rim.position.set(-7, 4, -4);
    s.add(rim);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ color: '#1b3570', opacity: 0.2 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.grid.material.transparent = true;
    s.add(this.floor, this.grid, this.hand);
  }

  /** 白い台と、紫のローラー(立てた物を上から押すとき)。y = 台の上面 */
  protected stand(p: THREE.Object3D, w: number, y: number, roller: boolean) {
    const g = new THREE.Group();
    add(g, new RoundedBoxGeometry(w, 1.5, w * 0.94, 8, 0.22), mat('#ffffff', { roughness: 0.42 }), 0, y - 0.75, 0);
    if (roller) add(g, new THREE.CylinderGeometry(0.36, 0.36, 1.3, 48), mat(PURPLE, { roughness: 0.38 }), 0, y + 0.1, 0).rotation.x = Math.PI / 2;
    p.add(g);
    return g;
  }

  /** 手を置く。tip = 指先の球の中心、dir = 手首の向き、gone = 小さくなって消える度合い */
  protected hold(tip: THREE.Vector3 | null, o: Frame, dir = DIR, fk = 0.56, gone = 0) {
    this.hand.visible = !!tip && gone < 0.99;
    if (!tip) return;
    this.hand.position.copy(tip);
    this.dir.copy(dir).normalize();
    this.fk = fk * (1 - gone);
    this.sq = Math.min(1, o.force) * o.touch;
  }
  /** 上から押す手。(x, y) = 押される面。lift = 押し終わったら手を引き上げる(しないときは、小さくなって矢印に変わる) */
  protected press(o: Frame, x: number, y: number, lift: boolean) {
    const fk = 0.56;
    const q = lift ? ease(o.go, T.arrow - 0.1, T.arrow + 0.8) : ease(o.go, T.arrow + 0.35, T.arrow + 0.75);
    const tremble = o.go ? 0 : 0.018 * o.force * o.touch;
    const tip = V(x + tremble * Math.sin(o.time * 61), y + TIP * fk - 0.02 + (1 - o.touch) * (0.6 + 0.14 * Math.sin(o.time * 3.4)), 0);
    if (lift) tip.add(V(7 * q * q, 7 * q, -4 * q));
    this.hold(lift && q > 0.99 ? null : tip, o, DIR, fk, lift ? 0 : q);
  }

  private aim(tx: number, ty: number, tz: number, az: number, el: number, dist: number, down: number) {
    const a = (az * Math.PI) / 180;
    const e = (el * Math.PI) / 180;
    const c = this.cam;
    c.position.set(tx + dist * Math.sin(a) * Math.cos(e), ty + dist * Math.sin(e), tz + dist * Math.cos(a) * Math.cos(e));
    c.lookAt(tx, ty, tz);
    c.setViewOffset(this.w, this.h, 0, -this.h * down, this.w, this.h);
    c.updateMatrixWorld();
  }

  /** 描く。札の、枠の中での位置(px)と濃さを返す */
  draw(o: Frame): { x: number; y: number; o: number }[] {
    const { w, h, go } = o;
    const { start: A, mid: M, lab: L, K, at, turn: [t0, t1] } = this.spec;
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      this.r.setSize(w, h, false);
      this.cam.aspect = w / h;
    }
    const turn = ease(go, t0, t1);
    const leave = ease(go, T.pair + 0.35, T.pair + 1.3);
    const col = ease(go, T.why - 0.2, T.why + 0.9);
    const fly = ease(go, T.fly, T.land);
    this.pose(o, { turn, leave, col, fly });

    // 床: 影だけの床 → 映像の床の高さへ。映像の床の目盛り線も出す
    const fy = L.floor === null ? A.ground : lerp(A.ground, at.y + K * L.floor, leave);
    this.floor.position.y = fy - 0.02;
    this.floor.material.opacity = L.floor === null ? 0.2 * (1 - leave) : 0.2;
    this.grid.visible = L.floor !== null && col > 0.01;
    this.grid.position.set(at.x, fy, at.z);
    this.grid.scale.setScalar(K);
    this.grid.material.opacity = col;

    // カメラ
    const a = w / h;
    const narrow = Math.max(1, 0.5625 / a);
    const cx = at.x + K * L.cx, cy = at.y + K * L.cy, cz = at.z;
    const d0 = A.dist * narrow;
    const d1 = Math.max(M.min, M.hw / (0.2309 * Math.max(0.5625, a))) * narrow;
    const d2 = (K * 1.15 * Math.max(L.hh * o.fit, L.hw / a)) / Math.tan((L.fov * Math.PI) / 360);
    const sway = 0.6 * Math.sin(o.time * 0.4) * (1 - turn);
    this.cam.fov = lerp(26, L.fov, fly);
    this.aim(
      lerp(A.x, cx, turn),
      lerp(lerp(A.y, cy + M.dy, turn), cy, fly),
      lerp(0, cz, turn),
      lerp(A.az, L.az, turn) + sway,
      lerp(A.el, L.el, turn),
      lerp(lerp(d0, d1, turn), d2, fly),
      lerp(lerp(A.down, M.down, turn), o.shift, fly),
    );

    if (this.hand.visible) {
      // 手の甲をカメラへ向ける
      const { sq, fk } = this;
      this.y.copy(this.dir);
      this.z.copy(this.cam.position).sub(this.hand.position).normalize();
      this.z.addScaledVector(this.y, -this.z.dot(this.y)).normalize();
      this.x.crossVectors(this.y, this.z);
      this.hand.quaternion.setFromRotationMatrix(this.mb.makeBasis(this.x, this.y, this.z));
      this.hand.scale.set(fk * (1 + 0.05 * sq), fk * (1 - 0.03 * sq), fk * (1 + 0.05 * sq));
    }
    this.r.render(this.s, this.cam);
    return this.marks.map((m) => {
      const v = this.x.copy(m.v).project(this.cam);
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, o: m.o };
    });
  }

  dispose() {
    this.s.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) {
        m.map?.dispose();
        m.dispose();
      }
    });
    this.s.environment?.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
  }
}
