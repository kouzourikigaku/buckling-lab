// 許容応力度の形で書いた3つの座屈照査(局部座屈 → 全体座屈 → 軸力と曲げの組合せ)。
// 式の形は、道路橋示方書(平成24年版まで)の流儀: 降伏応力 × 低減率。応力は N/mm²、長さは mm。
// 軸力と曲げの組合せは、道路橋示方書(平成24年版)II 4.3 の式(4.3.4・4.3.5。ダム・堰施設技術基準 3-2-7 も同じ)と同じ形: ① 使用割合の和、② 角の応力 ≦ 局部座屈に対する許容応力度。

import { dohshiOld } from './curves.ts';
import { plateStrength, sigmaEl } from './plate.ts';

export { sigmaEl };
/** 幅厚比パラメータ R = √(σy/σel) = (b/t)·√{12(1−ν²)σy / (kπ²E)} */
export const paramR = (b: number, t: number, k: number, E: number, sy: number, nu = 0.3) => Math.sqrt(sy / sigmaEl(b, t, k, E, nu));
/** 局部座屈の低減率: R ≦ 0.7 で 1.0、R > 0.7 で 0.5/R²(式どおりだと R = 0.7 のすぐ上で 1.02 になるので 1.0 で頭打ち) */
export const localRatio = plateStrength;

/** オイラー座屈応力 σe = π²E / (l/r)² */
export const sigmaE = (slender: number, E: number) => (Math.PI ** 2 * E) / (slender * slender);
/** 細長比パラメータ λ = (1/π)·√(σy/E)·(l/r) = √(σy/σe) */
export const paramLambda = (slender: number, E: number, sy: number) => (Math.sqrt(sy / E) * slender) / Math.PI;
/** 全体座屈の低減率: λ ≦ 0.2 で 1.0、0.2 < λ ≦ 1.0 で 1.109 − 0.545λ、1.0 < λ で 1/(0.773 + λ²) */
export const globalRatio = dohshiOld;

export interface CheckInput {
  sy: number;
  E: number;
  nu: number;
  /** 板の幅・厚さ・座屈係数 */
  b: number;
  t: number;
  k: number;
  /** 細長比 l/r(強軸 y まわり、弱軸 z まわり) */
  slenderY: number;
  slenderZ: number;
  /** 発生応力: 軸方向圧縮、y 軸・z 軸まわりの曲げによる圧縮縁応力 */
  sc: number;
  sbcy: number;
  sbcz: number;
  /** 横倒れ座屈の限界値 σbgy(局部座屈を考慮しない値)。曲げの基準値 σb0 は σy とする */
  sbgy: number;
}

export interface CheckResult {
  sel: number;
  R: number;
  ratioL: number;
  scl: number;
  /** 座屈する軸(細長比の大きい方)の値 */
  slender: number;
  lam: number;
  ratioG: number;
  scg: number;
  scz: number;
  sey: number;
  sez: number;
  alphaY: number;
  alphaZ: number;
  /** 使用割合の各項と合計。α ≦ 0 のときは適用範囲外で NaN */
  u1: number;
  u2: number;
  u3: number;
  U: number;
  /**
   * 照査②(最も圧縮される角の応力): σc + σbcy/αy + σbcz/αz ≦ σcl。
   * corner は左辺、u4 = corner/σcl(1 以下なら OK)。α ≦ 0 のときは NaN
   */
  corner: number;
  u4: number;
  /** 余裕の倍率 = 限界値 ÷ 発生応力(軸力だけの照査)と、1/U(組合せ) */
  sfLocal: number;
  sfGlobal: number;
  sfCombined: number;
  valid: boolean;
}

export function check(i: CheckInput): CheckResult {
  const sel = sigmaEl(i.b, i.t, i.k, i.E, i.nu);
  const R = Math.sqrt(i.sy / sel);
  const ratioL = localRatio(R);
  const scl = i.sy * ratioL;
  const slender = Math.max(i.slenderY, i.slenderZ);
  const lam = paramLambda(slender, i.E, i.sy);
  const ratioG = globalRatio(lam);
  const scg = i.sy * ratioG;
  const scz = (scg * scl) / i.sy;
  const sey = sigmaE(i.slenderY, i.E);
  const sez = sigmaE(i.slenderZ, i.E);
  const alphaY = 1 - i.sc / (0.8 * sey);
  const alphaZ = 1 - i.sc / (0.8 * sez);
  const valid = alphaY > 0 && alphaZ > 0;
  const u1 = i.sc / scz;
  const u2 = valid ? i.sbcy / (i.sbgy * alphaY) : NaN;
  const u3 = valid ? i.sbcz / (i.sy * alphaZ) : NaN;
  const U = u1 + u2 + u3;
  const corner = valid ? i.sc + i.sbcy / alphaY + i.sbcz / alphaZ : NaN;
  return {
    sel, R, ratioL, scl, slender, lam, ratioG, scg, scz, sey, sez, alphaY, alphaZ, u1, u2, u3, U, corner, u4: corner / scl,
    sfLocal: i.sc > 0 ? scl / i.sc : Infinity,
    sfGlobal: i.sc > 0 ? scz / i.sc : Infinity,
    sfCombined: valid && U > 0 ? 1 / U : NaN,
    valid,
  };
}

/**
 * 入力の確認。計算できない・この照査の対象外の入力なら、その理由を返す(問題なければ null)。
 * 材料・寸法・細長比・σbgy は正、発生応力(圧縮・曲げの大きさ)は 0 以上の有限の値に限る。
 */
export function inputProblem(i: CheckInput): string | null {
  const positive: [number, string][] = [
    [i.sy, '降伏応力'], [i.E, '弾性係数'], [i.b, '板の幅'], [i.t, '板厚'], [i.k, '座屈係数'],
    [i.slenderY, '強軸の細長比'], [i.slenderZ, '弱軸の細長比'], [i.sbgy, 'σbgy'],
  ];
  for (const [v, name] of positive) if (!Number.isFinite(v) || v <= 0) return `${name}は 0 より大きい数を入れてください。`;
  const nonNeg: [number, string][] = [[i.sc, '軸方向圧縮応力'], [i.sbcy, '強軸まわりの曲げ'], [i.sbcz, '弱軸まわりの曲げ']];
  for (const [v, name] of nonNeg) if (!Number.isFinite(v) || v < 0) return `${name}は 0 以上の数を入れてください(引張の軸力は、この計算では扱いません)。`;
  if (!Number.isFinite(i.nu) || i.nu < 0 || i.nu >= 0.5) return 'ポアソン比は 0 以上 0.5 未満にしてください。';
  return null;
}

/**
 * 発生応力(軸力と曲げ)を同じ割合で増やしたとき、照査①(U)と照査②(u4)の両方が 1 に収まる最大の倍率。
 * α が軸力とともに小さくなるので、1/U とは一致しない(1/U より小さい)。
 */
export function loadFactor(i: CheckInput): number {
  const at = (g: number) => check({ ...i, sc: i.sc * g, sbcy: i.sbcy * g, sbcz: i.sbcz * g });
  if (inputProblem(i)) return NaN;
  if (i.sc <= 0 && i.sbcy <= 0 && i.sbcz <= 0) return Infinity;
  const ok = (r: CheckResult) => r.valid && Number.isFinite(r.U) && Number.isFinite(r.u4) && Math.max(r.U, r.u4) < 1;
  let lo = 0;
  let hi = 1;
  for (let n = 0; n < 60; n++) {
    const r = at(hi);
    if (!ok(r)) break;
    lo = hi;
    hi *= 2;
  }
  for (let n = 0; n < 60; n++) {
    const mid = (lo + hi) / 2;
    const r = at(mid);
    if (ok(r)) lo = mid;
    else hi = mid;
  }
  return lo;
}
