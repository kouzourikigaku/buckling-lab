// 桁の腹板(A3)と補足「腹板の座屈のしくみ」で共通に使う表・図。
import type { ReactNode, Ref } from 'react';
import { impliedSafety, sigmaCrBend, tauCr } from '../physics/web.ts';
import { Tex } from '../ui/Tex.tsx';

/** 例の腹板: 高さ b = 2000mm、厚さ t = 13mm(b/t ≒ 154) */
export const EXW = { b: 2000, t: 13 };
export const ex = {
  comp: sigmaCrBend(EXW.b, EXW.t, 4),
  bend: sigmaCrBend(EXW.b, EXW.t),
  shear: (ab: number) => tauCr(ab * EXW.b, EXW.b, EXW.t),
};

export const SRC = '道路橋示方書(平成24年版)II';

export function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-studio-700 bg-studio-900 px-3 py-2 text-sm">
      <p className="text-xs font-bold text-ink-dim">{title}</p>
      {children}
    </div>
  );
}

/** 座屈係数の表 */
export function KTable({ hi }: { hi?: 'comp' | 'bend' | 'shear' }) {
  const row = (k: typeof hi, name: string, kk: string, s: string) => (
    <tr className={k === hi ? 'font-bold text-gold' : ''}>
      <td className="pr-2">{name}</td>
      <td className="pr-2">
        <Tex>{kk}</Tex>
      </td>
      <td className="num">{s}</td>
    </tr>
  );
  return (
    <table className="mt-1 w-full text-xs">
      <thead>
        <tr className="text-ink-dim">
          <th className="text-left font-normal">力</th>
          <th className="text-left font-normal">k</th>
          <th className="text-left font-normal">例の腹板</th>
        </tr>
      </thead>
      <tbody>
        {row('comp', '一様な圧縮(長い板)', '4', `σcr = ${ex.comp.toFixed(0)}`)}
        {row('bend', '曲げ(長い板)', '23.9', `σcr = ${ex.bend.toFixed(0)}`)}
        {row('shear', 'せん断(正方形 a = b)', '9.34', `τcr = ${ex.shear(1).toFixed(0)}`)}
      </tbody>
    </table>
  );
}

/**
 * 四分円の相関図。横 = 曲げの割合、縦 = せん断の割合。r = 円の半径。
 * box: 0〜1 の四角(σ ≦ σa・τ ≦ τa)を描いて円を中に切る。skip: 両方 0.45 以下の区画(照査しなくてよい)
 */
export function Quarter(props: { r?: number; box?: boolean; skip?: boolean; xl: string; yl: string; dot?: [number, number]; dotRef?: Ref<SVGCircleElement>; arcRef?: Ref<SVGPathElement>; curveLabel?: string }) {
  const r = props.r ?? 1;
  const S = 120;
  const ox = 40;
  const oy = 168;
  const X = (v: number) => ox + v * S;
  const Y = (v: number) => oy - v * S;
  const ticks = [0.5, 1];
  return (
    <svg viewBox="0 0 230 200" className="mx-auto mt-1 block w-full max-w-[300px]" role="img" aria-label="相関図">
      <defs>
        <clipPath id="q-box">
          <rect x={X(0)} y={Y(props.box ? 1 : 1.3)} width={(props.box ? 1 : 1.3) * S} height={(props.box ? 1 : 1.3) * S} />
        </clipPath>
      </defs>
      {props.skip && (
        <g fill="#cbd5e1" opacity={0.55}>
          <rect x={X(0)} y={Y(1)} width={0.45 * S} height={S} />
          <rect x={X(0.45)} y={Y(0.45)} width={0.55 * S} height={0.45 * S} />
        </g>
      )}
      {props.skip && (
        <text x={X(0.225)} y={Y(0.2)} fontSize="8" textAnchor="middle" fill="#475569">
          組合せ式は使わない
        </text>
      )}
      <path d={`M${X(r)},${Y(0)} A${r * S},${r * S} 0 0 0 ${X(0)},${Y(r)} L${X(0)},${Y(0)} Z`} fill="#6d28d9" opacity={0.12} clipPath="url(#q-box)" />
      <path ref={props.arcRef} d={`M${X(r)},${Y(0)} A${r * S},${r * S} 0 0 0 ${X(0)},${Y(r)}`} fill="none" stroke="#6d28d9" strokeWidth={2.2} clipPath="url(#q-box)" />
      {props.box && <rect x={X(0)} y={Y(1)} width={S} height={S} fill="none" stroke="#1f2a44" strokeWidth={1.4} strokeDasharray="4 3" />}
      <line x1={X(0)} y1={Y(0)} x2={X(1.3)} y2={Y(0)} stroke="#1f2a44" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1.3)} stroke="#1f2a44" />
      {ticks.map((v) => (
        <g key={v} fontSize="9" fill="#44536e">
          <text x={X(v)} y={Y(0) + 11} textAnchor="middle">
            {v}
          </text>
          <text x={X(0) - 4} y={Y(v) + 3} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <text x={X(1.3)} y={Y(0) + 24} fontSize="9.5" textAnchor="end" fill="#1f2a44">
        {props.xl}
      </text>
      <text x={X(0) + 4} y={Y(1.3) - 4} fontSize="9.5" fill="#1f2a44">
        {props.yl}
      </text>
      {props.curveLabel && (
        <text x={X(r * 0.74) + 4} y={Y(r * 0.74) - 4} fontSize="9" fill="#6d28d9">
          {props.curveLabel}
        </text>
      )}
      {(props.dot || props.dotRef) && <circle ref={props.dotRef} cx={X(props.dot?.[0] ?? 0)} cy={Y(props.dot?.[1] ?? 0)} r={5} fill="#1f2a44" stroke="#fff" strokeWidth={1.5} />}
    </svg>
  );
}
/** 場面10: 波打つ線(半径 1、点線)と、道示の間隔の式の線(半径 0.8 = 1/1.25、実線)。間の帯が 1.25倍の余裕 */
export function QuarterMargin() {
  const S = 120;
  const ox = 40;
  const oy = 168;
  const X = (v: number) => ox + v * S;
  const Y = (v: number) => oy - v * S;
  const arc = (r: number) => `M${X(r)},${Y(0)} A${r * S},${r * S} 0 0 0 ${X(0)},${Y(r)}`;
  const r0 = 1 / 1.25;
  return (
    <svg viewBox="0 0 250 200" className="mx-auto mt-2 block w-full max-w-[320px]" role="img" aria-label="波打つ線と、道示の間隔の式の線">
      <path d={`${arc(1)} L${X(0)},${Y(r0)} A${r0 * S},${r0 * S} 0 0 1 ${X(r0)},${Y(0)} Z`} fill="#6d28d9" opacity={0.16} />
      <path d={`${arc(r0)} L${X(0)},${Y(0)} Z`} fill="#16a34a" opacity={0.1} />
      <path d={arc(1)} fill="none" stroke="#e11d48" strokeWidth={2} strokeDasharray="5 4" />
      <path d={arc(r0)} fill="none" stroke="#6d28d9" strokeWidth={2.4} />
      <line x1={X(0)} y1={Y(0)} x2={X(1.3)} y2={Y(0)} stroke="#1f2a44" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1.3)} stroke="#1f2a44" />
      {[0.8, 1].map((v) => (
        <g key={v} fontSize="9" fill="#44536e">
          <text x={X(v)} y={Y(0) + 11} textAnchor="middle">{v}</text>
          <text x={X(0) - 4} y={Y(v) + 3} textAnchor="end">{v}</text>
        </g>
      ))}
      <text x={X(1.3)} y={Y(0) + 24} fontSize="9.5" textAnchor="end" fill="#1f2a44">σ/σcr(曲げ)</text>
      <text x={X(0) + 4} y={Y(1.3) - 4} fontSize="9.5" fill="#1f2a44">τ/τcr(せん断)</text>
      <text x={X(0.72) + 4} y={Y(0.72) - 6} fontSize="9" fill="#e11d48">波打つ(半径 1)</text>
      <text x={X(0.06)} y={Y(0.16)} fontSize="8.5" fill="#15803d">道示の式で OK</text>
      <text x={X(0.06)} y={Y(0.16) + 11} fontSize="8.5" fill="#15803d">(半径 0.8 の内側)</text>
      <rect x={X(0.86)} y={Y(1.22)} width="9" height="9" fill="#6d28d9" opacity={0.3} />
      <text x={X(0.86) + 12} y={Y(1.22) + 8} fontSize="9" fill="#4c1d95">= 1.25倍の余裕</text>
    </svg>
  );
}

/** 波打つ応力に対する安全率(垂直補剛材のある腹板)。土木学会 座屈基礎講座の資料 p.50 */
export function SafetyBars() {
  const rows: [string, number, string][] = [
    ['純圧縮', 1.7, '#1d4ed8'],
    ['純曲げ', 1.4, '#1f2a44'],
    ['純せん断', 1.25, '#6d28d9'],
  ];
  return (
    <div className="mt-2 border-t border-studio-700 pt-2 text-xs">
      <p className="font-bold">波打つ応力に対する安全率(垂直補剛材のある腹板)</p>
      {rows.map(([n, v, c]) => (
        <div key={n} className="mt-1 flex items-center gap-2">
          <span className="w-14 shrink-0">{n}</span>
          <span className="block h-3 rounded" style={{ width: `${(v / 1.8) * 70}%`, background: c }} />
          <span className="num font-bold">{v}</span>
        </div>
      ))}
      <p className="mt-1 leading-relaxed text-ink-dim">
        垂直補剛材のある腹板は、波打っても張力場(補足「腹板の座屈のしくみ」)で耐える余力が期待できるので、その分だけ安全率を下げて調整している。間隔の式は、せん断の 1.25 で作られている(曲げの項も 1.25)。出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」pp.50・57。
      </p>
    </div>
  );
}

export const QX = (v: number) => 40 + Math.min(1.3, v) * 120;
export const QY = (v: number) => 168 - Math.min(1.3, v) * 120;
export const safety = impliedSafety();

