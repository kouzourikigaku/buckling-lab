// 各国の柱の耐荷力曲線(公称強度 σcr/σy。安全率・抵抗係数は含まない)。lam は細長比パラメータ λ̄。

/** 理想の柱: 降伏とオイラー座屈の低い方 */
export const idealCurve = (lam: number) => Math.min(1, 1 / (lam * lam));

/** 道路橋示方書(平成24年版まで)の基準耐荷力曲線 */
export function dohshiOld(lam: number): number {
  if (lam <= 0.2) return 1;
  if (lam <= 1) return 1.109 - 0.545 * lam;
  return 1 / (0.773 + lam * lam);
}

/**
 * 局部座屈の影響の入れ方の比べ(q = σcl/σy)。どちらも道示の曲線 dohshiOld を使う。
 * 置き換え: 柱の式の σy を σcl(= q·σy)に替える。λ も √q 倍に小さくなる。
 * 掛け算(道示): 局部座屈を考えない値 σcg/σy に q をそのまま掛ける。
 */
export const withSubstitution = (lam: number, q: number) => q * dohshiOld(lam * Math.sqrt(q));
export const withProduct = (lam: number, q: number) => q * dohshiOld(lam);

/** 米国 AISC 360 (E3) */
export function aisc(lam: number): number {
  return lam <= 1.5 ? Math.pow(0.658, lam * lam) : 0.877 / (lam * lam);
}

/** 欧州 Eurocode 3 (EN 1993-1-1 6.3.1)。alpha: 曲線 a=0.21, b=0.34, c=0.49, d=0.76 */
export function eurocode(lam: number, alpha: number): number {
  if (lam <= 0.2) return 1;
  const phi = 0.5 * (1 + alpha * (lam - 0.2) + lam * lam);
  return Math.min(1, 1 / (phi + Math.sqrt(phi * phi - lam * lam)));
}

/** 日本建築学会 鋼構造設計規準の許容圧縮応力度から、安全率 ν を除いた値 */
export function aij(lam: number): number {
  // λ/Λ = λ̄·√0.6(Λ = π√(E/0.6F))
  const x2 = 0.6 * lam * lam;
  return x2 <= 1 ? 1 - 0.4 * x2 : 0.6 / x2;
}

/**
 * 横倒れ座屈(道路橋示方書の許容曲げ圧縮応力度の表の元の式)。
 * 出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」pp.40–42。
 *  弾性の横倒れ座屈応力 σcr ≈ π²E / {4K²(l/b)²}、K = 2(Aw/Ac ≦ 2)・√(3 + Aw/(2Ac))(それより大きい)
 *  λb = √(σy/σcr) = (2/π)·K·√(σy/E)·(l/b)(出典の記号は α)
 */
export const ltbK = (awOverAc: number) => (awOverAc <= 2 ? 2 : Math.sqrt(3 + awOverAc / 2));
export const ltbLam = (lOverB: number, K: number, sy: number, E = 200000) => (2 / Math.PI) * K * Math.sqrt(sy / E) * lOverB;
/** σbag/σy(安全率なし)。λb ≦ 0.2 で 1、0.2 < λb ≦ √2 で 1 − 0.412(λb − 0.2)。√2 で弾性の 1/λb² と同じ値 0.5 になる */
export const ltbRatio = (lamb: number) => (lamb <= 0.2 ? 1 : 1 - 0.412 * (lamb - 0.2));
