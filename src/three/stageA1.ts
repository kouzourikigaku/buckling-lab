import { modeAt } from '../physics/ltb.ts';
import * as THREE from 'three';
import { ltbLam, ltbRatio } from '../physics/curves.ts';
import { HB, HBeam } from './stage7.ts';
import { ShowBase, aimArrow, arrow, label, ramp, tube } from './kit.ts';

/*
 * 応用編 A1「はりの横倒れ座屈」。H形のはりを強軸まわりに曲げると、圧縮フランジが横へはらみ、ねじれながら倒れる。
 * 曲がり・ねじれは誇張した模式図。
 */

export interface LabA1 {
  /** 圧縮フランジを横に止めた点の間隔 ÷ フランジ幅 */
  lb: number;
  /** 降伏点 N/mm² */
  sy: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PURPLE = '#6d28d9';
/** 寸法の線(圧縮の青・引張の橙と重ならない色) */
const DIM = '#1f2a44';
const tag = (t: string, c: string, wide: number) => {
  const s = label(t, c, wide, true);
  s.scale.multiplyScalar(0.75);
  return s;
};

const TEAL = '#007e79';
const GOLD = '#b45309';

// 軸まわりの回転を弧で示す。初期の法線は +x。
function turn(color: string) {
  const g = new THREE.Group();
  const points = Array.from({ length: 35 }, (_, i) => {
    const a = -1 + i * 0.115;
    return V(0, Math.cos(a) * 0.85, Math.sin(a) * 0.85);
  });
  const tip = arrow(color);
  const p = points[34];
  aimArrow(tip, 0, p.y, p.z, 0, -p.z * 0.46, p.y * 0.46);
  g.add(tube(points, 0.038, color), tip);
  return g;
}

function outline(color: string) {
  const g = new THREE.Group();
  const h = HB.h / 2, b = HB.bf / 2;
  for (const y of [-h, h]) g.add(tube([V(0,y,-b), V(0,y,b)], 0.033, color));
  g.add(tube([V(0,-h,0), V(0,h,0)], 0.03, color));
  return g;
}

/** 場面4〜8(横曲がりとねじれ)の動きが終わる秒。止める操作の時刻もこれに合わせる */
export const COUPLED_END = 12;

export class StageA1Show extends ShowBase {
  lab: LabA1 = { lb: 12, sy: 355 };
  private beam = new HBeam(true);
  /** 横に止める点(上のフランジから横へ出した紫の支え)。必要な数だけ見せる */
  private braces: THREE.Group[] = [];
  private dimsL1 = new THREE.Group();
  private dimsL2 = new THREE.Group();
  private dimB = new THREE.Group();
  /** 張り出しの幅(腹板から外の縁まで) */
  private dimO = new THREE.Group();
  private slab: THREE.Mesh;
  private slabTag: THREE.Sprite;

  private guide = new THREE.Group();
  private slice = outline(TEAL);
  private ghost = outline('#94a3b8');
  private tangent = tube([V(-1.35,0,0), V(1.35,0,0)], 0.026, TEAL);
  private rotation = turn(GOLD);
  private move = arrow(TEAL);
  private ends = [turn('#334155'), turn('#334155')];
  private forces = [arrow('#185caa'), arrow('#185caa'), arrow('#c04a0b'), arrow('#c04a0b')];
  private closing = new THREE.Group();
  private baseline = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([V(-HB.L/2,HB.y0,0), V(HB.L/2,HB.y0,0)]),
    new THREE.LineDashedMaterial({ color:'#475569', dashSize:0.12, gapSize:0.07, depthTest:false, transparent:true }),
  );
  sample = modeAt(0, HB.L, 0, 0);
  reverse = false;
  ratio = 1;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(0);
    this.scene.add(this.beam.group);
    const { L, h, bf, y0 } = HB;
    const yTop = y0 + h / 2;
    this.baseline.computeLineDistances();
    this.baseline.renderOrder = 8;
    this.guide.add(this.baseline);
    this.guide.add(this.slice, this.ghost, this.tangent, this.rotation, this.move);
    // 部材の内部を透視できるよう補助線を最後に描く。
    [this.ghost, this.tangent, this.slice, this.rotation, this.move, ...this.ends].forEach((group,i) => {
      group.traverse(obj => {
        if (!(obj instanceof THREE.Mesh)) return;
        obj.renderOrder = 10 + i;
        obj.material = new THREE.MeshBasicMaterial({
          color: i === 0 ? '#64748b' : i === 3 ? GOLD : i > 4 ? '#334155' : '#00766c',
          depthTest: false, depthWrite: false, transparent: true, opacity: i === 0 ? 0.55 : 1,
        });
      });
    });
    this.scene.add(this.guide, ...this.ends, ...this.forces, this.closing);
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1;
      const end = this.ends[i];
      end.position.set(sign * (L / 2 + 0.23), y0, 0);
      end.rotation.y = -sign * Math.PI / 2;
      end.scale.setScalar(0.79);
      const side = new THREE.Mesh(new THREE.BoxGeometry(L, h, 0.035), new THREE.MeshStandardMaterial({ color: '#7997af' }));
      side.position.set(0, y0, sign * bf / 2);
      this.closing.add(side);
    }
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      g.add(tube([V(0, yTop, -bf / 2), V(0, yTop, -bf / 2 - 0.9)], 0.035, PURPLE, 0.8));
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: PURPLE }));
      blk.position.set(0, yTop, -bf / 2 - 0.95);
      g.add(blk);
      g.visible = false;
      this.braces.push(g);
      this.scene.add(g);
    }
    // l の寸法(止めた点の間): 両端の間と、半分ずつ
    const yl = yTop + 0.45;
    const dim = (g: THREE.Group, xs: number[], text: string) => {
      for (let i = 0; i + 1 < xs.length; i++) g.add(tube([V(xs[i] + 0.03, yl, 0), V(xs[i + 1] - 0.03, yl, 0)], 0.025, PURPLE));
      for (const x of xs) g.add(tube([V(x, yTop + 0.05, 0), V(x, yl + 0.15, 0)], 0.018, PURPLE));
      for (let i = 0; i + 1 < xs.length; i++) {
        const t = tag(text, PURPLE, 0.5);
        t.position.set((xs[i] + xs[i + 1]) / 2, yl + 0.28, 0);
        g.add(t);
      }
      g.visible = false;
      this.scene.add(g);
    };
    dim(this.dimsL1, [-L / 2, L / 2], 'l');
    dim(this.dimsL2, [-L / 2, 0, L / 2], 'l');
    // b: 圧縮フランジの幅
    {
      const xb = L / 2 - 0.7;
      const yb = yTop + 0.06;
      const yb2 = yb + 0.12;
      this.dimB.add(tube([V(xb, yb2, -bf / 2), V(xb, yb2, bf / 2)], 0.04, DIM, 0.9));
      for (const z of [-bf / 2, bf / 2]) this.dimB.add(tube([V(xb, yb - 0.04, z), V(xb, yb2 + 0.12, z)], 0.025, DIM, 0.9));
      const bt = tag('b(フランジ幅)', DIM, 2.4);
      bt.position.set(xb, yb2 + 0.35, bf / 2 + 0.6);
      this.dimB.add(bt);
      this.dimB.visible = false;
      this.scene.add(this.dimB);
    }
    {
      const yb = yTop + 0.1;
      const z1 = bf / 2;
      this.dimO.add(tube([V(0, yb, 0.02), V(0, yb, z1)], 0.03, PURPLE, 0.9));
      for (const z of [0.02, z1]) this.dimO.add(tube([V(0, yb - 0.08, z), V(0, yb + 0.1, z)], 0.02, PURPLE, 0.9));
      const ot = tag('張り出し(外の縁は自由)', PURPLE, 3);
      ot.scale.multiplyScalar(0.9);
      ot.position.set(-0.9, yb + 0.5, z1 + 0.15);
      this.dimO.add(ot);
      this.dimO.visible = false;
      this.scene.add(this.dimO);
    }
    // 床版(上のフランジを上から固定する)
    this.slab = new THREE.Mesh(new THREE.BoxGeometry(L + 0.2, 0.22, 2.6), new THREE.MeshStandardMaterial({ color: '#c9d1dc', roughness: 0.9, transparent: true, opacity: 0.85 }));
    this.slab.position.set(0, yTop + 0.13, 0.3);
    this.slab.visible = false;
    this.scene.add(this.slab);
    this.slabTag = tag('床版(上のフランジを固定)', '#1f2a44', 3);
    this.slabTag.position.set(0, yTop + 0.75, 0.3);
    this.slabTag.visible = false;
    this.scene.add(this.slabTag);
  }

  /** 横に止めた点を、両端を含めて n 区間に置く */
  private setBraces(n: number, show: boolean) {
    const { L } = HB;
    this.braces.forEach((g, i) => {
      g.visible = show && i <= n;
      g.position.x = -L / 2 + (L * i) / Math.max(1, n);
    });
  }

  /** 上のフランジ・腹板・下のフランジを見せるか(圧縮フランジだけを取り出すため) */
  private only(top: boolean) {
    this.beam.plates[1].mesh.visible = !top;
    this.beam.plates[2].mesh.visible = !top;
  }

  protected tick() {
    const s = this.sceneIndex;
    const { L, y0 } = HB;
    this.dimsL1.visible = this.dimsL2.visible = this.dimB.visible = this.dimO.visible = false;
    this.slab.visible = this.slabTag.visible = this.closing.visible = false;
    this.guide.visible = false;
    this.forces.forEach(f => f.visible = false);
    this.ends.forEach(g => g.visible = (s >= 3 && s <= 7) || s === 9 || s === 11);
    this.only(false);
    this.setBraces(1, false);
    this.look(0, 1.3, 4.45, 2.4, 37, 29);
    if (s === 0 || s === 1) {
      const t = this.cyc(14, this.clock, s === 0 ? 10 : 5);
      this.renew(t, 14);
      const p = ramp(t, 0, 5);
      const q = s === 0 ? ramp(t, 5, 10) : 0;
      this.beam.update(0.19 * p, 0.61 * q, 0.64 * q, 0.18 + 0.59 * p, 0.32 + 0.6 * p);
      if (!s) {
        this.look(0, 1.4, 4, 2.25, 14 + 53 * ramp(t, 3, 9), 14 + 16 * ramp(t, 0, 4));
        this.caption = t < 5 ? '中央を真下に押す。横からは押していない。' : '上の青い帯を追うと、横へ弓なりに。断面も傾いている。';
      } else {
        this.look(0, 1.5, 4, 2.3, 12, 12);
        this.forces.forEach((f,i) => {
          const side = i % 2 ? 1 : -1, top = i < 2;
          aimArrow(f, side * (top ? 2.15 : 0.58), y0 + (top ? 0.52 : -0.86), 0.38, side * (top ? -1 : 1) * 1.4 * p, 0, 0);
        });
        this.caption = '内力の向きに注目。上は両側から押され、下は引っ張られる。';
      }
    } else if (s === 2) {
      const t = this.cyc(12, this.clock, 6);
      this.only(t < 5);
      this.beam.update(0,0,0,0.65,0,1,0,true);
      this.look(0,1.6,3.7,2,70,20);
      this.caption = t < 5 ? '幅広の板だけなら、横に曲げるのは難しい。' : '上下を離してつなぐと、縦の曲げにぐっと強くなる。桁全体の弱い向きは横。';
    } else if (s <= 7) {
      const t = this.cyc(16, this.clock, COUPLED_END);
      this.renew(t,16);
      const first = ramp(t,1,5), second = ramp(t,8,12);
      const sign = this.reverse ? -1 : 1;
      const gain = s === 7 ? 0.44 * (1 + (this.ratio ** 2 - 1) * second) : 1;
      const u = sign * 0.76 * (s === 3 ? second : first) * gain;
      const phi = sign * 0.58 * (s === 4 ? second : first) * gain;
      this.beam.update(0, u, phi, 0.57, 0, 1, 0, true, s === 6 ? 1.8 * phi : 0);
      const slopeView = s === 4;
      const r = slopeView ? 0.25 : 0.5;
      const x = L * (r - 0.5);
      this.sample = modeAt(r,L,u,phi);
      const q = this.sample;
      this.guide.visible = s !== 6;
      this.ghost.position.set(x,y0,0);
      this.slice.position.set(x,y0,q.u);
      this.slice.rotation.set(q.theta,-Math.atan(q.slope),0,'YXZ');
      this.baseline.visible = s !== 3 || second > 0;
      this.tangent.visible = slopeView;
      this.tangent.position.copy(this.slice.position);
      this.tangent.rotation.y = -Math.atan(q.slope);
      this.rotation.visible = slopeView && first > 0.05;
      this.rotation.position.copy(this.slice.position);
      this.rotation.rotation.set(0,-Math.atan(q.slope),sign < 0 ? Math.PI : 0,'YXZ');
      aimArrow(this.move, 0, y0, u + sign * 0.42, 0,0, sign * 0.96 * (s === 3 ? first : 0));
      if (s === 3) {
        this.look(0,1.44,4.1,2.4,-58 + 34 * second,14 + 36 * second);
        this.caption = t < 1 ? '両端の黒い弧は等曲げ。中央の緑の断面を見る。' : t < 8 ? '① 断面だけを傾ける。緑の矢印は横曲がりの向き。' : '② 曲げの一部が弱軸に効き、桁の中心も横に移る。';
      } else if (s === 4) {
        this.look(0,1.46,4.55,2.9,2 + 42 * second,79 - 56 * second);
        this.caption = t < 1 ? '左端から¼の位置で、緑の接線を追う。' : t < 8 ? '① 横へ曲げる。緑の接線が傾き、桁をねじる成分が現れる。' : '② 茶色の弧に沿って断面が回る。中央ほど大きくねじれる。';
      } else {
        this.look(0,1.38,4.2,2.85,38 + 22 * second,27);
        this.caption = s === 5 ? '横移動とねじれを一緒に見る。灰色は元の断面、緑は変形後。' :
          s === 6 ? '端のフランジの縁に注目。左右の縁が桁の長さ方向にずれるのが「反り」。' :
          t < 8 ? '同じ大きさの乱れから出発。倍率を変えてみよう。' : '一巡後の振幅を比較。倍率は (M / Mcr)²。';
      }
    } else if (s === 9) {
      const t = this.cyc(14, this.clock, 8);
      const equal = t < 7;
      this.ends.forEach(g => g.visible = equal);
      this.beam.update(equal ? 0 : 0.18,0,0,0.8,equal ? 0 : 0.9,1,0,equal);
      this.look(0,1.48,4.3,2.1,10,11);
      this.caption = equal ? '等曲げ。両端の偶力で、全長が同じ強さで曲がる。' : '中央集中荷重。曲げは中央で最大、支点ではゼロ。色の濃さを比べよう。';
    } else if (s === 10) {
      const t = this.cyc(14, this.clock, 8);
      const neg = t >= 7;
      this.slab.visible = this.slabTag.visible = true;
      this.beam.update(0,0,0,neg ? -0.76 : 0.76,0,1,0,true);
      this.look(0,1.45,4.1,2.25,20,6);
      this.caption = neg ? '負曲げ。下側が青い。床版から離れた下フランジの拘束も確認。' : '正曲げ。青い圧縮側は床版とつながる上フランジ。';
    } else if (s === 11) {
      const t = this.cyc(14, this.clock, 8);
      const box = t >= 7;
      this.closing.visible = box;
      this.beam.plates[2].mesh.visible = !box;
      this.beam.update(0,0,0,0.58,0,1,0,true);
      this.look(0,1.52,3.6,2.2,66,18);
      this.caption = box ? '箱形。壁が一周つながり、ねじりに抵抗しやすい。' : 'H形。断面の縁は切れていて、ねじれやすい。';
    } else if (s === 8) {
      const t = this.cyc(30, this.clock, 21);
      const half = t >= 14;
      if (half) this.renew(t, 30, 14);
      else this.renew(t, 14);
      const tt = half ? t - 14 : t;
      const p = ramp(tt, 2, 7);
      this.setBraces(half ? 2 : 1, true);
      (half ? this.dimsL2 : this.dimsL1).visible = tt > 0.5 && tt < 13.5;
      const a = half ? 0.22 : 1;
      this.beam.update(0.08 * p, 0.5 * a * p, 0.7 * a * p, 0.25 + 0.45 * p, 0.3 + 0.6 * p, half ? 2 : 1);
      this.caption = !half
        ? tt < 2
          ? '両端だけで、上のフランジを横に止めたはり(紫 = 止めた点)'
          : '止めた点の間隔 l が長いと、小さな曲げで倒れる'
        : tt < 2
          ? '真ん中にも止める点を足して、間隔 l を半分に'
          : '同じ曲げでも横へ動ける区間が短い。強さの増え方は、ねじりや反りへの抵抗によって変わる';
    } else if (s === 13) {
      const t = this.cyc(18, this.clock, 11);
      this.setBraces(1, true);
      this.dimsL1.visible = t > 1;
      this.dimB.visible = t > 5;
      this.beam.update(0, 0, 0, 0.4, 0.3);
      this.caption = t < 5 ? '倒れやすさは、止めた点の間隔 l が長いほど大きい' : t < 11 ? 'そしてフランジの幅 b が狭いほど大きい。物差しは l/b' : 'l/b から倒れやすさの物差し λb を出し、設計曲線で曲げの限界値を読む';
    } else if (s === 12) {
      // 横倒れは止めておき(止める点を細かく)、上のフランジの張り出しだけが波打つ
      const t = this.cyc(22, this.clock, 10.6);
      this.renew(t, 22);
      const p = ramp(t, 1.5, 6);
      const w = ramp(t, 6, 10);
      this.setBraces(8, true);
      this.dimO.visible = t > 10.5;
      this.beam.update(0.1 * p, 0, 0, 0.3 + 0.62 * p, 0, 8, 0.13 * w);
      this.look(0, HB.y0 + 0.2, 2.8, 1.5, 28 + Math.sin(this.clock * 0.25) * 6, 34);
      this.caption =
        t < 6
          ? '横に止める点を細かくして、横倒れは起きないようにしたはり'
          : t < 10.5
            ? 'それでも曲げを大きくすると、押される上のフランジの張り出しが、波のようにねじれる'
            : '張り出しは、腹板の側だけが支えられ、外の縁が自由な板。映像5「支え方」の右の板と同じ';
    } else {
      // 実験室: l/b に合わせて止めた点の数を変え、倒れやすさ(1 − 低減率)を形の大きさで見せる
      const { lb, sy } = this.lab;
      const r = ltbRatio(ltbLam(lb, 2, sy));
      const n = Math.max(1, Math.min(8, Math.round(26 / lb)));
      this.setBraces(n, true);
      const a = 0.04 + 1.6 * (1 - r);
      this.beam.update(0.05, (0.5 * a) / n, (0.7 * a) / Math.sqrt(n), 0.6, 0.6, n);
      this.caption = `横に止める点 ${n + 1} か所(模式)。曲げの限界値 = σy × ${r.toFixed(2)}`;
    }
  }
}
