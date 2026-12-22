// 映像2 へ: 立てた長い定規を上から押す → 両端が回れる細い棒(stage2.ts の最初の場面)
import * as THREE from 'three';
import { arrow, placeArrow } from '../three/kit.ts';
import { DARK, PLAIN, PURPLE, T, V, World, YELLOW, add, back, clamp, lerp, mat, rulerTexture } from './world.ts';
import type { Frame, Parts, Spec } from './world.ts';

const RL = 5.2, RW = 0.95, RT = RW / 15, NT = 120;
const K = RL / 3; // 映像2 の棒の長さは 3
const BAR = 0.13 * K; // 映像2 の棒の太さ

export class Act2 extends World {
  readonly spec: Spec = {
    movie: 2,
    first: '長い定規を、上から',
    again: 'さっきの定規。もう1回、',
    word: 'ぐにゃ。',
    size: 21,
    arrow: ['この、押す力を', '矢印にすると。'],
    pair: ['上から、押して', '下から、支える。'],
    tags: ['押す力'],
    pops: [T.arrow + 0.75, T.pair + 1.15],
    snap: true,
    settle: [0.524, T.pair], // 映像2 の曲がり(ずれ 0.5、長さ 3)と同じ形
    seek: 1, // 曲がった所(場面の終わり)
    K,
    at: V(0, 0, 0),
    lab: { cx: 0, cy: 1.45, hw: 2.4, hh: 2.75, az: 12, el: 6, fov: 30, floor: null },
    start: { x: 0, y: 2.6, az: 44, el: 13, dist: 26.5, down: 0.085, ground: -1.6 },
    mid: { dy: 0, hw: 4, min: 34, down: 0.07 },
    turn: [T.pair - 0.1, T.pair + 1.5],
  };
  private geo = new THREE.BoxGeometry(RL, RT, RW, NT, 1, 2);
  private base = new Float32Array(this.geo.attributes.position.array);
  private plain = mat('#ffc400', { roughness: 0.45, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  private coat: THREE.Mesh;
  private support: THREE.Group;
  private roller = new THREE.Group();
  private pin = new THREE.Group();
  private head = new THREE.Group();
  private push = arrow('#1f2a44');
  private react = arrow('#64748b');
  private X = new Float32Array(NT + 1);
  private Y = new Float32Array(NT + 1);
  private A = new Float32Array(NT + 1);

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    const s = this.s;
    this.support = this.stand(s, 2.5, -0.1, false);
    const pm = mat(PURPLE, { roughness: 0.38 });
    add(this.roller, new THREE.CylinderGeometry(0.36, 0.36, 1.35, 48), pm).rotation.x = Math.PI / 2;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      add(this.roller, new THREE.BoxGeometry(0.06, 0.07, 1.3), pm, Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0).rotation.z = -a;
    }
    this.support.add(this.roller);
    const side = mat('#f0ac00', { roughness: 0.5 });
    const map = rulerTexture();
    const face = new THREE.MeshPhysicalMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.45, clearcoat: 0.12, clearcoatRoughness: 0.4, envMapIntensity: 0.6 });
    const main = add(s, this.geo, [side, side, face, face, side, side]);
    this.coat = add(s, this.geo, this.plain);
    this.coat.castShadow = false;
    main.frustumCulled = this.coat.frustumCulled = false;
    // 映像2 と同じ、上下の支え
    const dark = mat(DARK, { metalness: 0.45, roughness: 0.5 });
    const bright = mat('#c9d3e3', { metalness: 0.9, roughness: 0.25 });
    add(this.pin, new THREE.CylinderGeometry(0.02, 0.3, 0.34, 4), dark, 0, -0.2).rotation.y = Math.PI / 4;
    add(this.pin, new THREE.SphereGeometry(0.1, 20, 14), bright);
    add(this.head, new THREE.SphereGeometry(0.1, 20, 14), bright);
    add(this.head, new THREE.BoxGeometry(0.6, 0.07, 0.5), dark, 0, 0.13);
    const lab = new THREE.Group();
    lab.scale.setScalar(K);
    lab.add(this.push, this.react);
    s.add(this.pin, this.head, lab);
  }

  /** 両端が回れる棒が、上から押されて曲がった形: 傾き = th × cos(πs/L) */
  private bend(th: number, wide: number, thick: number) {
    const { X, Y, A } = this;
    for (let i = 0; i <= NT; i++) {
      if (i) {
        const a = th * Math.cos((Math.PI * (i - 0.5)) / NT);
        X[i] = X[i - 1] + (Math.sin(a) * RL) / NT;
        Y[i] = Y[i - 1] + (Math.cos(a) * RL) / NT;
      }
      A[i] = th * Math.cos((Math.PI * i) / NT);
    }
    const p = this.geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const j = Math.round(((this.base[i * 3] + RL / 2) / RL) * NT);
      const o = this.base[i * 3 + 1] * thick;
      p.setXYZ(i, X[j] + o * Math.cos(A[j]), Y[j] - o * Math.sin(A[j]), -this.base[i * 3 + 2] * wide);
    }
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
  }

  protected pose(o: Frame, { turn, leave, col }: Parts) {
    const { go } = o;
    this.bend(o.th, lerp(1, BAR / RW, turn), lerp(1, BAR / RT, turn));
    const top = this.Y[NT];
    this.plain.opacity = col;
    this.plain.color.copy(YELLOW).lerp(PLAIN, col);
    this.coat.visible = col > 0.01;
    this.support.position.y = -14 * leave;
    this.support.visible = leave < 0.99;
    this.roller.rotation.z = -o.th;
    const f = back(go, T.pair + 0.35, T.pair + 0.85);
    for (const g of [this.pin, this.head]) {
      g.visible = f > 0.01;
      g.scale.setScalar(Math.max(0.001, K * f));
    }
    this.head.position.y = top;
    // 矢印(映像2 の単位)。押す力と、下から支える力
    const len = 0.95;
    const k = back(go, T.arrow + 0.6, T.arrow + 1.05);
    const k2 = back(go, T.pair + 1.1, T.pair + 1.5);
    placeArrow(this.push, 0, top / K + lerp(0.06, 0.22, f) + len * k, 0, 0, -len * k);
    this.push.scale.set(1.6 * k, 1, 1.6 * k);
    placeArrow(this.react, 0, -0.4 - len * k2, 0, 0, len * k2);
    this.react.scale.set(1.4 * k2, 1, 1.4 * k2);
    this.marks = [{ v: V(0, top + 1.4 * K, 0), o: clamp((go - T.arrow - 0.8) * 4) * (1 - clamp((go - T.pair) * 4)) }];
    this.press(o, 0, top, false);
  }
}
