/*
 * 応用編 A6: 門形ラーメンの弾性座屈(固有値)解析と有効座屈長。
 * 骨組を梁要素に分け、弾性剛性 KE と幾何剛性 KG を組み立て、|KE + κKG| = 0 の最小の κ を逆反復で求める。
 * 有効座屈長の係数 β = (π/h)√(EIc/Pcr)(柱1本の座屈荷重 Pcr = κP から、同じ Pcr になる両端ピンの柱の長さを逆算)。
 * 出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」pp.9–14(有効座屈長・弾性固有値解析)。
 */

export interface FrameInput {
  /** 柱の脚: 'pin' = ピン、'fix' = 固定 */
  base: 'pin' | 'fix';
  /** 横に動けないよう、はりの高さで止める(筋かいなど) */
  braced: boolean;
  /** はりと柱の剛比 (Ib/L)/(Ic/h) */
  r: number;
  /** 1部材あたりの要素数 */
  ne?: number;
}

export interface FrameResult {
  /** 柱1本あたりの座屈荷重 ÷ (π²EIc/h²) */
  pRatio: number;
  /** 有効座屈長の係数 β = le/h */
  beta: number;
  /** 節点の座標と座屈の形(u, v, θ)。座標は h = 1、スパン = SPAN */
  nodes: { x: number; y: number }[];
  mode: { u: number; v: number; t: number }[];
  /** 要素: 節点の番号の組 */
  elems: [number, number][];
}

export const SPAN = 1.5;

type Mat = number[][];
const zeros = (n: number): Mat => Array.from({ length: n }, () => new Array(n).fill(0));

/** 局所座標の弾性剛性(軸・曲げ)と、圧縮 1 あたりの幾何剛性 */
function local(L: number, EA: number, EI: number) {
  const k = zeros(6);
  const a = EA / L;
  const b = (12 * EI) / L ** 3;
  const c = (6 * EI) / L ** 2;
  const d = (4 * EI) / L;
  const e = (2 * EI) / L;
  k[0][0] = k[3][3] = a;
  k[0][3] = k[3][0] = -a;
  k[1][1] = k[4][4] = b;
  k[1][4] = k[4][1] = -b;
  k[1][2] = k[2][1] = k[1][5] = k[5][1] = c;
  k[4][2] = k[2][4] = k[4][5] = k[5][4] = -c;
  k[2][2] = k[5][5] = d;
  k[2][5] = k[5][2] = e;
  // 幾何剛性(圧縮を正にした G。全体では KE − κG)
  const g = zeros(6);
  const f = 1 / L;
  const G4 = [
    [6 / 5, L / 10, -6 / 5, L / 10],
    [L / 10, (2 * L * L) / 15, -L / 10, -(L * L) / 30],
    [-6 / 5, -L / 10, 6 / 5, -L / 10],
    [L / 10, -(L * L) / 30, -L / 10, (2 * L * L) / 15],
  ];
  const idx = [1, 2, 4, 5];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g[idx[i]][idx[j]] = f * G4[i][j];
  return { k, g };
}

function rotate(m: Mat, c: number, s: number): Mat {
  const T = zeros(6);
  for (const o of [0, 3]) {
    T[o][o] = c;
    T[o][o + 1] = s;
    T[o + 1][o] = -s;
    T[o + 1][o + 1] = c;
    T[o + 2][o + 2] = 1;
  }
  const out = zeros(6);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      let v = 0;
      for (let p = 0; p < 6; p++) for (let q = 0; q < 6; q++) v += T[p][i] * m[p][q] * T[q][j];
      out[i][j] = v;
    }
  return out;
}

/** ガウスの消去法で A x = b を解く(A は壊さない) */
function solve(A: Mat, b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i];
    for (let r = i + 1; r < n; r++) {
      const f = M[r][i] / d;
      if (f) for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let v = M[i][n];
    for (let c = i + 1; c < n; c++) v -= M[i][c] * x[c];
    x[i] = v / M[i][i];
  }
  return x;
}

export function solveFrame(inp: FrameInput): FrameResult {
  const ne = inp.ne ?? 8;
  const h = 1;
  const EIc = 1;
  const EIb = inp.r * EIc * (SPAN / h);
  const EA = 1e4; // 軸方向はほぼ縮まない
  const nodes: { x: number; y: number }[] = [];
  const elems: [number, number][] = [];
  const P: number[] = []; // 要素の圧縮力(柱 1、はり 0)
  const EIe: number[] = [];
  const add = (x: number, y: number) => nodes.push({ x, y }) - 1;
  // 左の柱(下から)・はり(左から)・右の柱(上から)
  let prev = add(0, 0);
  const base0 = prev;
  for (let i = 1; i <= ne; i++) {
    const n = add(0, (h * i) / ne);
    elems.push([prev, n]);
    P.push(1);
    EIe.push(EIc);
    prev = n;
  }
  const topL = prev;
  for (let i = 1; i <= ne; i++) {
    const n = add((SPAN * i) / ne, h);
    elems.push([prev, n]);
    P.push(0);
    EIe.push(EIb);
    prev = n;
  }
  for (let i = 1; i <= ne; i++) {
    const n = add(SPAN, h - (h * i) / ne);
    elems.push([prev, n]);
    P.push(1);
    EIe.push(EIc);
    prev = n;
  }
  const base1 = prev;
  const N = nodes.length * 3;
  const K = zeros(N);
  const G = zeros(N);
  elems.forEach(([a, b], e) => {
    const dx = nodes[b].x - nodes[a].x;
    const dy = nodes[b].y - nodes[a].y;
    const L = Math.hypot(dx, dy);
    const { k, g } = local(L, EA, EIe[e]);
    const kg = rotate(k, dx / L, dy / L);
    const gg = rotate(g, dx / L, dy / L);
    const map = [a * 3, a * 3 + 1, a * 3 + 2, b * 3, b * 3 + 1, b * 3 + 2];
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        K[map[i]][map[j]] += kg[i][j];
        G[map[i]][map[j]] += P[e] * gg[i][j];
      }
  });
  const fixed = new Set<number>([base0 * 3, base0 * 3 + 1, base1 * 3, base1 * 3 + 1]);
  if (inp.base === 'fix') fixed.add(base0 * 3 + 2).add(base1 * 3 + 2);
  if (inp.braced) fixed.add(topL * 3);
  const free = [...Array(N).keys()].filter((i) => !fixed.has(i));
  const Kf = free.map((i) => free.map((j) => K[i][j]));
  const Gf = free.map((i) => free.map((j) => G[i][j]));
  // 逆反復: x ← KE⁻¹ G x。最大の 1/κ(最小の κ)に収束
  let x = free.map((_, i) => Math.sin(i * 0.7) + 1);
  let mu = 0;
  for (let it = 0; it < 300; it++) {
    const y = Gf.map((row) => row.reduce((s, v, j) => s + v * x[j], 0));
    const z = solve(Kf, y);
    const nz = Math.hypot(...z);
    const xn = z.map((v) => v / nz);
    const Gx = Gf.map((row) => row.reduce((s, v, j) => s + v * xn[j], 0));
    const Kx = Kf.map((row) => row.reduce((s, v, j) => s + v * xn[j], 0));
    const next = xn.reduce((s, v, i) => s + v * Gx[i], 0) / xn.reduce((s, v, i) => s + v * Kx[i], 0);
    x = xn;
    if (Math.abs(next - mu) < 1e-10 * Math.abs(next)) {
      mu = next;
      break;
    }
    mu = next;
  }
  const kappa = 1 / mu;
  const full = new Array(N).fill(0);
  free.forEach((i, j) => (full[i] = x[j]));
  // 形の大きさ: 最大の横変位を 1 に、向きは左の柱の頂部が右へ
  let m = 0;
  for (let i = 0; i < nodes.length; i++) m = Math.max(m, Math.hypot(full[i * 3], full[i * 3 + 1]));
  const sgn = full[topL * 3] < -1e-9 || (Math.abs(full[topL * 3]) <= 1e-9 && full[(topL - Math.floor(ne / 2)) * 3] < 0) ? -1 : 1;
  const mode = nodes.map((_, i) => ({ u: (sgn * full[i * 3]) / m, v: (sgn * full[i * 3 + 1]) / m, t: (sgn * full[i * 3 + 2]) / m }));
  const pe = (Math.PI ** 2 * EIc) / h ** 2;
  return { pRatio: kappa / pe, beta: Math.sqrt(pe / kappa), nodes, mode, elems };
}

/** 有効座屈長の係数の目安(理想の条件): 両端ピン 1、片持ち 2、両端固定 0.5 */
export const BETA_IDEAL = { pinpin: 1, cantilever: 2, fixfix: 0.5, fixpin: 0.7 };
