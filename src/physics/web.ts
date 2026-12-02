// 桁の腹板(上下のフランジと補剛材で囲まれたパネル)の座屈と、道路橋示方書(平成24年版)II 11 の腹板の規定。
// 記号は道示に合わせる: b = 上下のフランジの純間隔(腹板の板幅)、a = 垂直補剛材の間隔、t = 腹板の厚さ。
// 座屈の式は一般論(弾性・周辺単純支持)。道示の式は原典(II 11.2.5・11.4)のまま。

import { E, NU } from './plate.ts';

/** 板の座屈の式の共通の係数 π²E/{12(1−ν²)}(N/mm²)。σcr = k × C × (t/b)² */
export const C_PLATE = (Math.PI ** 2 * E) / (12 * (1 - NU ** 2));

/** 一様な圧縮(長い板)の座屈係数 */
export const K_COMP = 4;
/** 純曲げ(縁で ±σ の直線分布、長い板)の座屈係数 */
export const K_BEND = 23.9;

/**
 * せん断の座屈係数を、腹板の高さ b の (t/b)² に掛ける形で返す(周辺単純支持)。
 * a ≧ b: 5.34 + 4 (b/a)²。a < b: 短い辺は a なので τcr = (5.34 + 4(a/b)²)·C·(t/a)² を (t/b)² の形に直して 4 + 5.34 (b/a)²。
 */
export function kShear(a: number, b: number): number {
  const r = b / a;
  return a >= b ? 5.34 + 4 * r * r : 4 + 5.34 * r * r;
}

/** 曲げの座屈応力 σcr(縁の応力、N/mm²) */
export const sigmaCrBend = (b: number, t: number, k = K_BEND) => k * C_PLATE * (t / b) ** 2;
/** せん断の座屈応力 τcr(N/mm²) */
export const tauCr = (a: number, b: number, t: number) => kShear(a, b) * C_PLATE * (t / b) ** 2;

/**
 * 弾性座屈の相関の近似: (σ/σcr)² + (τ/τcr)²。σ は純曲げ型(±σ の直線分布)の圧縮縁の応力、σcr は k = 23.9(長いパネル)、
 * 周辺単純支持のパネル。1 以下は、この近似で座屈しない目安(弾性・安全率なし)。一様な圧縮とせん断の組合せなど、ほかの応力分布には使わない
 */
export const interaction = (s: number, sCr: number, tau: number, tCr: number) => (s / sCr) ** 2 + (tau / tCr) ** 2;

// ---- 道路橋示方書(平成24年版)II 11.4.3(2): 垂直補剛材の間隔 ----

/** 水平補剛材の段数ごとの係数: σ の分母、τ の分母(a/b が境より大きいとき・以下のとき)、境の a/b */
export const SPACING = [
  { s: 345, hi: [77, 58], lo: [58, 77], th: 1 },
  { s: 900, hi: [120, 58], lo: [90, 77], th: 0.8 },
  { s: 3000, hi: [187, 58], lo: [140, 77], th: 0.64 },
] as const;

/**
 * 式(11.4.1)〜(11.4.6)の左辺: (b/100t)⁴ [ (σ/s)² + {τ/(c1 + c2 (b/a)²)}² ]。1 以下なら満たす。
 * σ = 腹板の縁圧縮応力度、τ = 腹板のせん断応力度(N/mm²)。nh = 水平補剛材の段数(0〜2)。a/b ≦ 1.5 が前提
 */
export function spacingCheck(sigma: number, tau: number, a: number, b: number, t: number, nh: 0 | 1 | 2) {
  const c = SPACING[nh];
  const [c1, c2] = a / b > c.th ? c.hi : c.lo;
  const r = b / a;
  const f = (b / (100 * t)) ** 4;
  const ts = c1 + c2 * r * r;
  const xs = f * (sigma / c.s) ** 2;
  const xt = f * (tau / ts) ** 2;
  return { value: xs + xt, xs, xt, sDen: c.s, tDen: ts, f };
}

/**
 * 水平補剛材のないときの式の分母を、座屈の式の形に直すと(土木学会 座屈基礎講座「道路橋示方書と座屈設計事項」p.57 の
 * (σ/σcr)² + (τ/τcr)² ≦ 1/γB²、γB = 1.25 と同じ)
 * σ: 345 × 100² = C × 23.9 / 1.25、τ: 77・58 × 100² = C × 5.34・4 / 1.25。
 * 返す値 = 各分母に当たる「座屈係数 ÷ 安全率」から読んだ安全率
 */
export function impliedSafety() {
  const c = C_PLATE / 1e4;
  return { bend: (K_BEND * c) / 345, shearA: (5.34 * c) / 77, shearB: (4 * c) / 58 };
}

// ---- 鋼種と、道示の表 ----

export type Grade = 'SM400' | 'SM490' | 'SM490Y' | 'SM570';
export const GRADES: Grade[] = ['SM400', 'SM490', 'SM490Y', 'SM570'];
/** 表の列の名前(同じ列の鋼種) */
export const GRADE_COL: Record<Grade, string> = {
  SM400: 'SS400・SM400・SMA400W',
  SM490: 'SM490',
  SM490Y: 'SM490Y・SM520・SMA490W',
  SM570: 'SM570・SMA570W',
};
/** 許容引張応力度 σa・許容せん断応力度 τa(板厚 40mm 以下。II 3.2.1、N/mm²) */
export const ALLOW: Record<Grade, { sa: number; ta: number }> = {
  SM400: { sa: 140, ta: 80 },
  SM490: { sa: 185, ta: 105 },
  SM490Y: { sa: 210, ta: 120 },
  SM570: { sa: 255, ta: 145 },
};
/** 表-11.4.1 鋼桁の最小腹板厚: b ÷ この値(水平補剛材 0・1・2 段) */
export const MIN_THICK: Record<Grade, [number, number, number]> = {
  SM400: [152, 256, 310],
  SM490: [130, 220, 310],
  SM490Y: [123, 209, 294],
  SM570: [110, 188, 262],
};
/** 表-11.4.2 垂直補剛材を省略しうるフランジ純間隔の最大値: t × この値 */
export const NO_VSTIFF: Record<Grade, number> = { SM400: 70, SM490: 60, SM490Y: 57, SM570: 50 };
/** 水平補剛材の位置(圧縮フランジから、b に対する割合。II 11.4.6) */
export const H_POS: Record<1 | 2, number[]> = { 1: [0.2], 2: [0.14, 0.36] };

/** 最小腹板厚(mm)。計算応力度による割り増し(II 11.4.2 の後段)は入れない */
export const minThickness = (b: number, g: Grade, nh: 0 | 1 | 2) => b / MIN_THICK[g][nh];

/** 垂直補剛材の必要剛比 γv = 8.0 (b/a)²、水平補剛材 γh = 30 (a/b)。必要な断面二次モーメント = b t³/11 × γ(mm⁴) */
export const gammaV = (a: number, b: number) => 8.0 * (b / a) ** 2;
export const gammaH = (a: number, b: number) => 30 * (a / b);
export const needI = (b: number, t: number, gamma: number) => ((b * t ** 3) / 11) * gamma;

// ---- 道路橋示方書(平成24年版)II 11.2.5: 合成応力度(強度)の照査 ----

/**
 * 曲げとせん断がともに許容値の 45% を超えるとき、(σb/σa)² + (τb/τa)² ≦ 1.2(式11.2.3)。
 * 座屈の照査ではなく、断面の1点の強度の照査
 */
export function combinedCheck(sb: number, tb: number, sa: number, ta: number) {
  const applies = sb > 0.45 * sa && tb > 0.45 * ta;
  const value = (sb / sa) ** 2 + (tb / ta) ** 2;
  return { applies, value, ok: sb <= sa && tb <= ta && (!applies || value <= 1.2) };
}
