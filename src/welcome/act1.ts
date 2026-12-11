// 映像1 へ: 台から突き出た黄色い定規 → 真ん中で支えて両端を押す定規(stage1.ts の最初の場面)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TIP } from './hand.ts';
import { INK, PLAIN, PURPLE, T, V, World, YELLOW, add, back, clamp, ease, lerp, mat, rulerTexture } from './world.ts';
import type { Frame, Parts, Spec } from './world.ts';

const K = 2.36;
const RL = 5.2, RW = 0.95, RT = RW / 15; // 幅と厚みは 15:1(30 mm × 2 mm の定規)
const FK = 0.68, CS = RL * 0.88, NT = 120;

function makeArrow() {
  const g = new THREE.Group();
  const m = mat(INK, { emissive: INK, emissiveIntensity: 0.4, roughness: 0.4 });
  add(g, new THREE.CylinderGeometry(0.19, 0.19, 1, 24), m, 0, 1.15);
  add(g, new THREE.ConeGeometry(0.49, 0.65, 32), m, 0, 0.325).rotation.x = Math.PI;
  return g;
}

export class Act1 extends World {
  readonly spec: Spec = {
    movie: 1,
    first: 'この定規を、',
    again: 'さっきの定規。もう1回、',
    word: 'ぐにゃ。',
    size: 21,
    arrow: ['この、押す力を', '矢印にすると。'],
    pair: ['真ん中で、支えて', '両側から、押す。'],
    tags: ['押す力'],
    pops: [T.arrow + 0.75, T.pair + 1.15],
    snap: false,
    settle: [0.88, T.pair],
    seek: 3.55 / 17, // 定規がしなっている所
    K,
    at: V(0, -1.375 * K, 0),
    lab: { cx: 0, cy: 1.5, hw: 3, hh: 2.3, az: 16, el: 14, fov: 30, floor: -0.05 },
    start: { x: 2.5, y: 0.1, az: 39, el: 19, dist: 22.4, down: 0.068, ground: -3.4 },
    mid: { dy: -0.9, hw: 6, min: 26, down: 0.03 },
    turn: [T.pair - 0.1, T.pair + 1.5],
  };
  private geo = new THREE.BoxGeometry(RL, RT, RW, NT, 1, 2);
  private geo2: THREE.BufferGeometry;
  private base: Float32Array;
  private support = new THREE.Group();
  private other: THREE.Mesh;
  private coat: THREE.Mesh;
  private plain = mat('#ffc400', { roughness: 0.5, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  private plain2 = mat('#ffc400', { roughness: 0.5, side: THREE.DoubleSide });
  private ful: THREE.Mesh;
  private arrows = [makeArrow(), makeArrow()];
  private tab: [number, number, number][] = Array.from({ length: NT + 1 }, () => [0, 0, 0]);

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    const s = this.s;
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
    s.add(...this.arrows);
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

  protected pose(o: Frame, { turn, leave, col }: Parts) {
    const { go } = o;
    const pair = ease(go, T.pair, T.pair + 1.4);
    const ful = back(go, T.pair + 0.25, T.pair + 0.75);
    const wide = lerp(1, 1.49, turn);
    const half = (RT / 2) * wide;
    this.fill(o.th, pair);
    this.bend(this.geo, 1, 1, wide);
    this.other.visible = pair > 0.01;
    if (this.other.visible) this.bend(this.geo2, -1, pair, wide);
    this.plain.opacity = col;
    this.coat.visible = col > 0.01;
    this.plain.color.copy(YELLOW).lerp(PLAIN, col);
    this.plain2.color.copy(this.plain.color);
    this.support.position.x = -16 * leave;
    this.support.visible = leave < 0.99;
    this.ful.visible = ful > 0.01;
    this.ful.scale.setScalar(Math.max(0.001, ful));
    this.ful.position.y = -half - 0.65 * ful;
    const [ax, ay] = this.on(lerp(CS, RL * 0.97, turn), half);
    this.arrows.forEach((g, i) => {
      const k = i ? back(go, T.pair + 1.1, T.pair + 1.5) : back(go, T.arrow + 0.6, T.arrow + 1.05);
      g.visible = k > 0.01;
      g.scale.setScalar(Math.max(0.001, k));
      g.position.set(i ? -ax : ax, ay + 0.12, 0);
    });
    this.marks = [{ v: V(ax, ay + 2.15, 0), o: clamp((go - T.arrow - 0.8) * 4) * (1 - clamp((go - T.pair) * 4)) }];
    // 手
    if (o.touch < 0.6) this.fill(0, 0); // 離れている手は、揺れる定規を追わない
    const sq = Math.min(1, o.force) * o.touch;
    const [x, y] = this.on(CS, half);
    this.hold(V(x, y + TIP * FK + (1 - o.touch) * (0.62 + 0.14 * Math.sin(o.time * 3.4)), 0), o, V(0.6, 0.66 + 0.06 * sq, -0.26), FK, ease(go, T.arrow + 0.35, T.arrow + 0.75));
  }
}
