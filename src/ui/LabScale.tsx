// 実験室の共通の部品: 「はじめの何倍か」の札と、λ・R などの物差しの帯
import type { ReactNode } from 'react';
import { Term } from './glossary.tsx';

const fmt = (r: number) => (r >= 100 ? r.toFixed(0) : r >= 10 ? r.toFixed(1) : r.toFixed(2)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

/** はじめの値の何倍か(変えていないときは薄い字) */
export function Times({ v, base }: { v: number; base?: number }) {
  if (!base || !Number.isFinite(v)) return null;
  const r = v / base;
  const same = Math.abs(r - 1) < 0.005;
  return (
    <span
      className={`num ml-1 inline-block whitespace-nowrap rounded-full px-1.5 align-middle text-[11px] font-bold leading-[18px] ${same ? 'text-ink-dim' : 'bg-gold text-white'}`}
      title="はじめの値の何倍か"
    >
      {same ? '1倍' : `${fmt(r)}倍`}
    </span>
  );
}

export interface Zone {
  /** この領域の終わりの値 */
  to: number;
  text: string;
  /** 帯の色 */
  color: string;
}

/**
 * λ や R の物差し。いまの値が、どの領域にあるかを見せる(白い丸 = はじめの値、紫の印 = いまの値)。
 * dims = 物差しのもとになる実際の数値(細長比・幅厚比・長さなど)
 */
export function ScaleBar(props: {
  label: ReactNode;
  /** 押すと説明が出る用語の id */
  term?: string;
  value: number;
  base: number;
  digits?: number;
  zones: Zone[];
  dims?: { label: ReactNode; show: string; v: number; base: number }[];
}) {
  const { zones, value, base } = props;
  const max = zones[zones.length - 1].to;
  const at = (x: number) => `${Math.max(0, Math.min(1, x / max)) * 100}%`;
  const here = zones.findIndex((z) => value <= z.to + 1e-9);
  const now = here < 0 ? zones.length - 1 : here;
  const digits = props.digits ?? 2;
  return (
    <div className="mb-2 rounded-xl bg-studio-800/60 px-2.5 pb-1.5 pt-1.5" data-scale>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <p className="whitespace-nowrap font-bold">
          <span className="text-[13px]">{props.term ? <Term id={props.term}>{props.label}</Term> : props.label}</span>
          <span className="num ml-1.5 text-2xl leading-none text-gold">{value.toFixed(digits)}</span>
          <Times v={value} base={base} />
        </p>
        {props.dims?.map((d, i) => (
          <p key={i} className="whitespace-nowrap text-xs text-ink-dim">
            {d.label} <span className="num text-sm font-bold text-ink">{d.show}</span>
            <Times v={d.v} base={d.base} />
          </p>
        ))}
        {Math.abs(value - base) > 0.005 * base && <p className="ml-auto text-[10px] text-ink-dim">○ = はじめの値</p>}
      </div>
      <div className="relative mt-2.5">
        <div className="flex h-6 overflow-hidden rounded-md">
          {zones.map((z, i) => (
            <div
              key={i}
              className={`flex min-w-0 items-center justify-center overflow-hidden whitespace-nowrap text-[11px] font-bold ${i === now ? 'text-white' : 'text-ink-dim'}`}
              style={{ width: `${((z.to - (i ? zones[i - 1].to : 0)) / max) * 100}%`, background: i === now ? z.color : `${z.color}26`, boxShadow: i ? 'inset 1px 0 #fff' : undefined }}
            >
              {z.text}
            </div>
          ))}
        </div>
        {/* はじめの値 */}
        <span className="pointer-events-none absolute -bottom-1 h-2 w-2 -translate-x-1/2 rounded-full border-2 border-ink-dim bg-white" style={{ left: at(base) }} />
        {/* いまの値 */}
        <span className="pointer-events-none absolute -top-2 bottom-0 w-0 -translate-x-1/2" style={{ left: at(value) }}>
          <span className="absolute -left-[7px] top-0 border-x-[7px] border-t-[9px] border-x-transparent border-t-gold" />
          <span className="absolute -left-px top-1 h-full w-0.5 bg-gold" />
        </span>
      </div>
      <div className="num relative mt-0.5 h-3.5 text-[10px] leading-[14px] text-ink-dim">
        <span className="absolute left-0">0</span>
        {zones.slice(0, -1).map((z) => (
          <span key={z.to} className="absolute -translate-x-1/2" style={{ left: at(z.to) }}>
            {+z.to.toFixed(2)}
          </span>
        ))}
        <span className="absolute right-0">{value > max ? `${value.toFixed(1)} →` : +max.toFixed(2)}</span>
      </div>
    </div>
  );
}

const OK = '#15803d';
const MID = '#b45309';
const NG = '#e11d48';
/** 柱の細長比パラメータ λ の領域 */
export const LAM_ZONES: Zone[] = [
  { to: 0.35, text: 'つぶれる', color: OK },
  { to: 1.3, text: '降伏しながら座屈', color: MID },
  { to: 2, text: '曲がって逃げる', color: NG },
];
/** 傷のない理想の柱 */
export const LAM_IDEAL: Zone[] = [
  { to: 1, text: '降伏が先', color: OK },
  { to: 3, text: '座屈が先', color: NG },
];
/** 設計の線で低減するかどうか(柱) */
export const LAM_DESIGN: Zone[] = [
  { to: 0.2, text: '100%', color: OK },
  { to: 1, text: '細長いほど弱い', color: MID },
  { to: 2, text: 'ぐっと弱い', color: NG },
];
/** 板の幅厚比パラメータ R の領域 */
export const R_ZONES: Zone[] = [
  { to: 0.7, text: '強さ100%', color: OK },
  { to: 1, text: '弱まる', color: MID },
  { to: 2, text: '波打って、ぐっと弱い', color: NG },
];
/** 補剛板のパネルの R */
export const RR_ZONES: Zone[] = [
  { to: 0.5, text: '強さ100%', color: OK },
  { to: 1.4, text: '薄いほど弱い', color: MID },
  { to: 2, text: '範囲外', color: NG },
];
/** 横倒れ座屈の λb */
export const LB_ZONES: Zone[] = [
  { to: 0.2, text: '100%', color: OK },
  { to: Math.SQRT2, text: '横倒れ座屈で弱くなる', color: MID },
];
