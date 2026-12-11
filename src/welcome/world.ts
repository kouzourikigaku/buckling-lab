// 迎え入れの場面の 3D。台から突き出た黄色い定規を指で押す形から、映像1 の最初の場面
// (真ん中で支えて両端を押す定規)と同じ形・色・カメラへ移る。長さの単位は映像1 の K 倍
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TIP, makeHand } from './hand.ts';

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const K = 2.36;
const RL = 5.2, RW = 0.95, RT = RW / 15; // 幅と厚みは 15:1(30 mm × 2 mm の定規)
const FK = 0.68, CS = RL * 0.88, NT = 120;
const INK = '#1f2a44', PURPLE = '#6d28d9', YELLOW = new THREE.Color('#ffc400'), PLAIN = new THREE.Color('#9dabc0');

const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
function add(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = shadow;
  p.add(o);
  return o;
}
/** 目盛りの入った定規の絵 */
function rulerTexture() {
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
function makeArrow() {
  const g = new THREE.Group();
  const m = mat(INK, { emissive: INK, emissiveIntensity: 0.4, roughness: 0.4 });
  add(g, new THREE.CylinderGeometry(0.19, 0.19, 1, 24), m, 0, 1.15);
  add(g, new THREE.ConeGeometry(0.49, 0.65, 32), m, 0, 0.325).rotation.x = Math.PI;
  return g;
}

/** 1コマ分の見た目。0〜1 は、どこまで移ったか */
export interface Look {
  w: number; h: number; // 枠の大きさ(px)
  time: number;
  th: number; // 定規の先の傾き(ラジアン)
  touch: number; force: number; // 指が触れている度合い・押す力
  gone: number; // 指が消えた度合い
  a1: number; a2: number; // 右・左の矢印
  pair: number; // 反対側の半分が伸びた度合い
  turn: number; // カメラが正面へ回った度合い
  leave: number; // 台が去った度合い
  ful: number; // 真ん中の支え
  col: number; // 色が映像1 と同じになった度合い
  fly: number; // 枠が映像の場所へ収まった度合い
  shift: number; // 枠の中で絵を下げる量(枠の高さに対する割合)
  fit: number; // 見出しの分だけ引く倍率(kit.ts の HeaderFit と同じ)
}

export class World {
  private r: THREE.WebGLRenderer;
  private cam = new THREE.PerspectiveCamera(26, 1, 0.5, 200);
  private s = new THREE.Scene();
  private geo = new THREE.BoxGeometry(RL, RT, RW, NT, 1, 2);
  private geo2: THREE.BufferGeometry;
  private base: Float32Array;
  private support = new THREE.Group();
  private other: THREE.Mesh;
  private coat: THREE.Mesh;
  private plain = mat('#ffc400', { roughness: 0.5, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  private plain2 = mat('#ffc400', { roughness: 0.5, side: THREE.DoubleSide });
  private ful: THREE.Mesh;
  private grid = new THREE.GridHelper(K * 80, 80, '#bfcada', '#d3dbe6');
  private arrows = [makeArrow(), makeArrow()];
  private hand = makeHand();
  private tab: [number, number, number][] = Array.from({ length: NT + 1 }, () => [0, 0, 0]);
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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: '#1b3570', opacity: 0.2 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.4;
    floor.receiveShadow = true;
    s.add(floor);
    this.grid.material.transparent = true;
    this.grid.position.y = -3.3;
    s.add(this.grid);

    // 台と、紫のダイヤル
    const g = this.support;
    s.add(g);
    add(g, new RoundedBoxGeometry(1.3, 4.9, 3.2, 8, 0.22), mat('#ffffff', { roughness: 0.42 }), -1.07, -0.95, 0);
    for (let a = 0; a <= 6; a++) {
      const an = (a / 12) * Math.PI;
      const q = a % 6 === 0 ? 0.075 : 0.032;
      add(g, new THREE.CylinderGeometry(q, q, 0.03, 24), mat(a % 6 === 0 ? '#1b2740' : '#9fb0c8'), -0.42, Math.sin(an) * 1.24, -Math.cos(an) * 1.24, false).rotation.z = Math.PI / 2;
    }
    const purple = mat(PURPLE, { roughness: 0.38 });
    add(g, new THREE.CylinderGeometry(0.93, 1, 0.5, 64), purple, -0.18).rotation.z = -Math.PI / 2;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      add(g, new RoundedBoxGeometry(0.46, 0.07, 0.1, 2, 0.025), purple, -0.21, Math.sin(a) * 0.975, Math.cos(a) * 0.975).rotation.x = -a;
    }
    add(g, new THREE.BoxGeometry(0.04, RT + 0.1, RW + 0.14), mat('#2a1060'), 0.065, 0, 0, false);
    add(g, new THREE.CylinderGeometry(0.085, 0.085, 0.05, 32), mat('#ffc928', { emissive: '#ffc928', emissiveIntensity: 0.35 }), 0.07, 0, -0.76, false).rotation.z = Math.PI / 2;

    // 定規(右半分)と、色だけを変えるための重ね、反対側の半分
    this.base = new Float32Array(this.geo.attributes.position.array);
    this.geo2 = this.geo.clone();
    const side = mat('#f0ac00', { roughness: 0.5 });
    const top = new THREE.MeshPhysicalMaterial({ map: rulerTexture(), roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.4, envMapIntensity: 0.6 });
    const main = add(s, this.geo, [side, side, top, side, side, side]);
    this.coat = add(s, this.geo, this.plain);
    this.coat.castShadow = false;
    this.other = add(s, this.geo2, this.plain2);
    for (const o of [main, this.coat, this.other]) o.frustumCulled = false;
    this.ful = add(s, new THREE.CylinderGeometry(0.05, 0.75, 1.3, 4), mat('#8d9ab0', { metalness: 0.2 }));
    this.ful.rotation.y = Math.PI / 4;
    s.add(...this.arrows, this.hand);
  }

  /** 定規の曲がり。m = 0: 根元を固定した形、1: 真ん中で支えた形(丸く曲がる) */
  private fill(th: number, m: number) {
    let x = 0;
    let y = 0;
    const g = (q: number) => th * lerp(2 * q - q * q, q, m);
    for (let i = 0; i <= NT; i++) {
      if (i) {
        const a = g((i - 0.5) / NT);
        x += (Math.cos(a) * RL) / NT;
        y -= (Math.sin(a) * RL) / NT;
      }
      this.tab[i] = [x, y, g(i / NT)];
    }
  }
  /** 根元からの長さ d、真ん中からの高さ a の点 */
  private on(d: number, a: number): [number, number] {
    const i = clamp((d / RL) * NT, 0, NT);
    const k = Math.min(NT - 1, Math.floor(i));
    const f = i - k;
    const p = this.tab[k];
    const q = this.tab[k + 1];
    const an = lerp(p[2], q[2], f);
    return [lerp(p[0], q[0], f) + a * Math.sin(an), lerp(p[1], q[1], f) + a * Math.cos(an)];
  }
  private bend(g: THREE.BufferGeometry, side: number, grow: number, wide: number) {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const [x, y] = this.on((this.base[i * 3] + RL / 2) * grow, this.base[i * 3 + 1] * wide);
      p.setXYZ(i, x * side, y, this.base[i * 3 + 2] * wide);
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  }
  private aim(tx: number, ty: number, az: number, el: number, dist: number, down: number) {
    const a = (az * Math.PI) / 180;
    const e = (el * Math.PI) / 180;
    const d = dist * Math.max(1, 0.5625 / this.cam.aspect);
    const c = this.cam;
    c.position.set(tx + d * Math.sin(a) * Math.cos(e), ty + d * Math.sin(e), d * Math.cos(a) * Math.cos(e));
    c.lookAt(tx, ty, 0);
    c.setViewOffset(this.w, this.h, 0, -this.h * down, this.w, this.h);
    c.updateMatrixWorld();
  }

  /** 描く。矢印の頭の少し上の、枠の中での位置(px)を返す */
  draw(o: Look): [number, number] {
    const { w, h, turn, fly } = o;
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      this.r.setSize(w, h, false);
      this.cam.aspect = w / h;
    }
    const wide = lerp(1, 1.49, turn);
    const half = (RT / 2) * wide;
    this.fill(o.th, o.pair);
    this.bend(this.geo, 1, 1, wide);
    this.other.visible = o.pair > 0.01;
    if (this.other.visible) this.bend(this.geo2, -1, o.pair, wide);
    this.plain.opacity = o.col;
    this.coat.visible = this.grid.visible = o.col > 0.01;
    this.plain.color.copy(YELLOW).lerp(PLAIN, o.col);
    this.plain2.color.copy(this.plain.color);
    this.grid.material.opacity = o.col;
    this.support.position.x = -16 * o.leave;
    this.support.visible = o.leave < 0.99;
    this.ful.visible = o.ful > 0.01;
    this.ful.scale.setScalar(Math.max(0.001, o.ful));
    this.ful.position.y = -half - 0.65 * o.ful;
    const [ax, ay] = this.on(lerp(CS, RL * 0.97, turn), half);
    this.arrows.forEach((g, i) => {
      const k = i ? o.a2 : o.a1;
      g.visible = k > 0.01;
      g.scale.setScalar(Math.max(0.001, k));
      g.position.set(i ? -ax : ax, ay + 0.12, 0);
    });

    // カメラ: 斜め上から → 映像1 と同じ向き・大きさ
    const a = w / h;
    const d1 = Math.max(26, 6 / (0.2309 * Math.max(0.5625, a)));
    // 映像1 のカメラ(stage1.ts の look(0, 1.5, 3.0, 2.3, 16, 14)、引き 1.15 倍、画角 30°)
    const d2 = (K * 1.15 * Math.max(2.3 * o.fit, 3 / a)) / Math.tan(Math.PI / 12) / Math.max(1, 0.5625 / a);
    this.cam.fov = lerp(26, 30, fly);
    const sway = 0.6 * Math.sin(o.time * 0.4) * (1 - turn);
    this.aim(
      lerp(2.5, 0, turn),
      lerp(lerp(0.1, -0.6, turn), K * 0.125, fly),
      lerp(39, 16, turn) + sway,
      lerp(19, 14, turn),
      lerp(lerp(22.4, d1, turn), d2, fly),
      lerp(lerp(0.068, 0.03, turn), o.shift, fly),
    );

    this.hand.visible = o.gone < 0.99;
    if (this.hand.visible) {
      if (o.touch < 0.6) this.fill(0, 0); // 離れている手は、揺れる定規を追わない
      const sq = Math.min(1, o.force) * o.touch;
      const q = FK * (1 - o.gone);
      const [x, y] = this.on(CS, half);
      const p = this.hand.position.set(x, y + TIP * FK + (1 - o.touch) * (0.62 + 0.14 * Math.sin(o.time * 3.4)), 0);
      // 手の甲をカメラへ向ける
      this.y.set(0.6, 0.66 + 0.06 * sq, -0.26).normalize();
      this.z.copy(this.cam.position).sub(p).normalize();
      this.z.addScaledVector(this.y, -this.z.dot(this.y)).normalize();
      this.x.crossVectors(this.y, this.z);
      this.hand.quaternion.setFromRotationMatrix(this.mb.makeBasis(this.x, this.y, this.z));
      this.hand.scale.set(q * (1 + 0.05 * sq), q * (1 - 0.03 * sq), q * (1 + 0.05 * sq));
    }
    this.r.render(this.s, this.cam);
    const v = this.x.set(ax, ay + 2.15, 0).project(this.cam);
    return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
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
