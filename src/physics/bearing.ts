import { dohshiOld } from './curves.ts';

/*
 * 応用編 A4: 支点(荷重集中点)の垂直補剛材を、軸方向圧縮力を受ける柱として照査する。
 * 有効断面 = 補剛材 + 取付部から両側に腹板厚の 12 倍までの腹板(全体で補剛材の断面積の 1.7 倍まで)、
 * 断面二次半径は腹板の中心線まわり、有効座屈長は桁高の 1/2。
 * 出典: 橋、高架の道路等の技術基準(平成29年版)13.7.2・13.7.3・13.4.4(国土交通省の通達の本文)。それ以前の版にも同じ趣旨の規定。
 */

export interface BearingInput {
  /** 桁高(ここでは腹板の高さで代用)mm */
  h: number;
  /** 腹板の板厚 mm */
  tw: number;
  /** 補剛材1枚の幅 mm(腹板の両側に1枚ずつ) */
  bs: number;
  /** 補剛材の板厚 mm */
  ts: number;
  sy: number;
  /** 支点反力 kN */
  P: number;
}

export function bearingStiffener(i: BearingInput, E = 200000) {
  const As = 2 * i.bs * i.ts;
  // 腹板の有効な長さ(取付部から両側に 12tw、ただし全体で 1.7As まで)
  const lw = Math.min(24 * i.tw, (0.7 * As) / i.tw);
  const Ae = As + lw * i.tw;
  const capped = lw < 24 * i.tw;
  // 腹板の中心線まわり(十字形の断面。補剛材と腹板の重なりは無視)
  const I = (i.ts * (2 * i.bs + i.tw) ** 3) / 12 + (lw * i.tw ** 3) / 12;
  const r = Math.sqrt(I / Ae);
  const le = i.h / 2;
  const lam = (1 / Math.PI) * Math.sqrt(i.sy / E) * (le / r);
  const ratio = dohshiOld(lam);
  const Nlim = (ratio * i.sy * Ae) / 1000; // kN
  return {
    As,
    Ae,
    capped,
    lw,
    I,
    r,
    le,
    lam,
    ratio,
    Nlim,
    use: i.P / Nlim,
    /** 垂直補剛材の寸法の決まり: 幅 ≧ h/30 + 50 mm、板厚 ≧ 幅/13 */
    bsMin: i.h / 30 + 50,
    tsMin: i.bs / 13,
  };
}
