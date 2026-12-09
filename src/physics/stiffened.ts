// 補剛板(縦リブで区切った圧縮板)の式。
// 出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」(野上邦栄、平成18年)pp.26–32
// (道路橋示方書 II 4.2.4 の説明。平成24年版の値は同版で確認すること)。
// b = 補剛板の全幅、t = 板厚、n = 縦補剛材で区切ったパネルの数、a = 横補剛材(ダイアフラム)の間隔、α = a/b。
// γl = Il/(bt³/11)(縦補剛材1本の剛比)、δl = Al/(bt)(縦補剛材1本の断面積比)。

import { C_PLATE } from './web.ts';

/** 補剛材の間の板(パネル)の座屈係数 kR = 4n²(全幅 b で書いた値。幅 b/n の両縁支持板の k = 4 と同じ) */
export const kR = (n: number) => 4 * n * n;

/** 幅厚比パラメータ R = (b/t)·√(σy/E · 12(1−μ²)/(π²k)) = (b/t)·√(σy/(k·C))、C = π²E/{12(1−μ²)} */
export const paramR = (bt: number, k: number, sy: number) => bt * Math.sqrt(sy / (k * C_PLATE));

/** 補剛板全体の座屈係数 kF(縦補剛材の剛比 γl・断面積比 δl・縦横比 α) */
export function kF(alpha: number, n: number, gl: number, dl: number) {
  const a0 = Math.pow(1 + n * gl, 0.25);
  return alpha <= a0 ? ((1 + alpha * alpha) ** 2 + n * gl) / (alpha * alpha * (1 + n * dl)) : (2 * (1 + Math.sqrt(1 + n * gl))) / (1 + n * dl);
}

/** 縦補剛材の必要剛比: kF = kR(全体座屈がパネルの座屈より先に起きない)となる γl。板厚は tR 以下の場合 */
export function gammaReq(alpha: number, n: number, dl: number) {
  // α ≦ α0 の式で求め、その γ で α ≦ α0 が成り立たなければ α > α0 の式
  const g1 = 4 * alpha * alpha * n * (1 + n * dl) - (1 + alpha * alpha) ** 2 / n;
  if (alpha <= Math.pow(1 + n * Math.max(0, g1), 0.25)) return Math.max(0, g1);
  return ((2 * n * n * (1 + n * dl) - 1) ** 2 - 1) / n;
}

/** 補剛板の基準耐荷力 σcr/σy(R ≦ 0.5 で 1、≦ 1.0 で 1.5 − R、≦ 1.4 で 0.5/R²) */
export const stiffenedStrength = (R: number) => (R <= 0.5 ? 1 : R <= 1 ? 1.5 - R : 0.5 / (R * R));
