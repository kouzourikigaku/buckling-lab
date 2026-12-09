import * as THREE from 'three';
import { ltbLam, ltbRatio } from '../physics/curves.ts';
import { HB, HBeam } from './stage7.ts';
import { ShowBase, label, ramp, tube } from './kit.ts';

/*
 * 応用編 A1「はりの横倒れ座屈」。H形のはりを強軸まわりに曲げると、圧縮フランジが横へはらみ、ねじれながら倒れる。
 * 場面: 0 現象 / 1 なぜ倒れる(圧縮フランジは柱) / 2 止める間隔 l / 3 物差し l/b / 4 下げないもの(床版・箱形) /
 * 5 フランジの局部座屈(張り出しは自由突出板) / 6 実験室。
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

export class StageA1Show extends ShowBase {
  lab: LabA1 = { lb: 12, sy: 355 };
  private beam = new HBeam();
  /** 横に止める点(上のフランジから横へ出した紫の支え)。必要な数だけ見せる */
  private braces: THREE.Group[] = [];
  private dimsL1 = new THREE.Group();
  private dimsL2 = new THREE.Group();
  private dimB = new THREE.Group();
  /** 張り出しの幅(腹板から外の縁まで) */
  private dimO = new THREE.Group();
  private slab: THREE.Mesh;
  private slabTag: THREE.Sprite;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.addFloor(0);
    this.scene.add(this.beam.group);
    const { L, h, bf, y0 } = HB;
    const yTop = y0 + h / 2;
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
    const c = this.clock;
    this.dimsL1.visible = this.dimsL2.visible = this.dimB.visible = this.dimO.visible = false;
    this.slab.visible = this.slabTag.visible = false;
    this.only(false);
    this.setBraces(1, false);
    this.look(0, 1.2, 4.6, 2.6, 40 + Math.sin(c * 0.25) * 8, 30);
    if (s === 0) {
      const t = this.cyc(16);
      const p = ramp(t, 1.5, 7) * (1 - ramp(t, 13, 15));
      this.beam.update(0.12 * p, 0.5 * ramp(t, 4, 9) * (1 - ramp(t, 13, 15)), 0.7 * ramp(t, 4, 9) * (1 - ramp(t, 13, 15)), 0.25 + 0.5 * p, 0.3 + 0.6 * p);
      this.caption =
        t < 4 ? 'H形のはりを、強軸まわり(背の高い向き)に曲げる。上のフランジは圧縮(青)、下は引張(橙)' : t < 13 ? '曲げを大きくすると、はりが横へはらみ、ねじれながら倒れる = 横倒れ座屈' : '';
    } else if (s === 1) {
      const t = this.cyc(26);
      if (t < 11) {
        // 圧縮フランジだけを取り出すと、押される柱。弱い向き(横)へ曲がって逃げる
        this.only(ramp(t, 0.5, 1.5) > 0.5);
        const p = ramp(t, 2.5, 7) * (1 - ramp(t, 9, 10.5));
        this.beam.update(0, 0.5 * p, 0, 0.6, 0);
        this.caption = t < 2.5 ? '曲げで押される上のフランジだけを取り出す' : t < 9 ? '押される板は柱と同じ。幅の狭い向き(横)へ曲がって逃げようとする' : 'でも、実際のフランジは腹板で下のフランジとつながっている';
      } else {
        // 下のフランジは引張でまっすぐ → 上だけが横へ = ねじれながら倒れる
        const p = ramp(t, 12, 18) * (1 - ramp(t, 23.5, 25.5));
        const phi = 0.75 * p;
        this.beam.update(0.05 * p, (HB.h / 2) * Math.sin(phi), phi, 0.6, 0.6);
        this.caption = t < 18 ? '引っ張られる下のフランジは、まっすぐのまま。上だけが横へ出るので、はりはねじれる' : t < 23.5 ? '横へのはらみと、ねじれが一緒に起きる。これが横倒れ座屈。腹板とねじれの踏ん張りが抵抗する' : '';
      }
    } else if (s === 2) {
      const t = this.cyc(30);
      const half = t >= 14;
      const tt = half ? t - 14 : t;
      const p = ramp(tt, 2, 7) * (1 - ramp(tt, 11.5, 13.5));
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
          : tt < 11.5
            ? '同じ曲げでも、ほとんど倒れない。倒れ始める曲げは、理論では l の2乗に反比例(半分で約4倍)'
            : '';
    } else if (s === 3) {
      const t = this.cyc(18);
      this.setBraces(1, true);
      this.dimsL1.visible = t > 1;
      this.dimB.visible = t > 5;
      this.beam.update(0, 0, 0, 0.4, 0.3);
      this.caption = t < 5 ? '倒れやすさは、止めた点の間隔 l が長いほど大きい' : t < 11 ? 'そしてフランジの幅 b が狭いほど大きい。物差しは l/b' : 'l/b から倒れやすさの物差し λb を出し、柱と同じ形の線で曲げの限界値を下げる(右の式)';
    } else if (s === 4) {
      const t = this.cyc(14);
      this.slab.visible = this.slabTag.visible = t > 1;
      const p = ramp(t, 3, 7) * (1 - ramp(t, 12, 13.5));
      this.beam.update(0.1 * p, 0, 0, 0.25 + 0.5 * p, 0.3 + 0.6 * p);
      this.caption = t < 3 ? '上のフランジが床版で固定されていると…' : t < 12 ? '同じように曲げても、横へ出られないので倒れない。この場合は限界値を下げない' : '';
    } else if (s === 5) {
      // 横倒れは止めておき(止める点を細かく)、上のフランジの張り出しだけが波打つ
      const t = this.cyc(22);
      const p = ramp(t, 1.5, 6) * (1 - ramp(t, 19, 21));
      const w = ramp(t, 6, 10) * (1 - ramp(t, 19, 21));
      this.setBraces(8, true);
      this.dimO.visible = t > 10.5 && t < 19;
      this.beam.update(0.1 * p, 0, 0, 0.3 + 0.62 * p, 0, 8, 0.13 * w);
      this.look(0, HB.y0 + 0.2, 2.8, 1.5, 28 + Math.sin(c * 0.25) * 6, 34);
      this.caption =
        t < 6
          ? '横に止める点を細かくして、横倒れは起きないようにしたはり'
          : t < 10.5
            ? 'それでも曲げを大きくすると、押される上のフランジの張り出しが、波のようにねじれる'
            : t < 19
              ? '張り出しは、腹板の側だけが支えられ、外の縁が自由な板。映像5「支え方」の右の板と同じ'
              : '';
    } else {
      // 実験室: l/b に合わせて止めた点の数を変え、倒れやすさ(1 − 低減率)を形の大きさで見せる
      const { lb, sy } = this.lab;
      const r = ltbRatio(ltbLam(lb, 2, sy));
      const n = Math.max(1, Math.min(8, Math.round(26 / lb)));
      this.setBraces(n, true);
      const a = 0.04 + 1.6 * (1 - r) * (0.92 + 0.08 * Math.sin(c * 1.6));
      this.beam.update(0.05, (0.5 * a) / n, (0.7 * a) / Math.sqrt(n), 0.6, 0.6, n);
      this.caption = `横に止める点 ${n + 1} か所(模式)。曲げの限界値 = σy × ${r.toFixed(2)}`;
    }
  }
}
