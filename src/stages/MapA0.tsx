import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { MAP_NO, openNextChapter, openStageNo } from '../ui/lessons.tsx';

/*
 * 応用編の入口: 座屈照査の全体地図。
 * 基本編(映像1〜6)は軸力だけの世界。実際の照査で考えることを「力の種類 × 規模」のマス目に並べ、
 * 橋の図の部位を押すと、そこで起きる座屈のマスが光る。マスを押すと、現象・確かめること・章が出る。
 * 条文の番号は、座屈ラボで出典を確かめた項目だけに書く(これからの章は、その章で確かめる)。
 */

type Force = 'comp' | 'bend' | 'combo' | 'shear' | 'point' | 'rib';
type Scale = 'plate' | 'member' | 'frame';
type Part = 'tf' | 'webMid' | 'webEnd' | 'support' | 'pier' | 'pierPlate' | 'frame';

interface Item {
  id: number;
  force: Force;
  scale: Scale;
  name: string;
  /** 何が起きるか */
  what: string;
  /** 何を確かめるか(座屈ラボで扱う基準の形) */
  check: string;
  /** 章: 映像の番号と表示名。planned は「これからの章」 */
  ch: { no?: number; label: string; planned?: boolean };
  parts: Part[];
  pic: (t: number) => ReactNode;
}

const FORCES: [Force, string][] = [
  ['comp', '圧縮'],
  ['bend', '曲げ'],
  ['combo', '圧縮 + 曲げ'],
  ['shear', 'せん断'],
  ['point', '集中荷重'],
  ['rib', '板を補強'],
];
const SCALES: [Scale, string, string][] = [
  ['plate', '板', '局部'],
  ['member', '部材', '全体'],
  ['frame', '構造', '骨組'],
];
const PARTS: Record<Part, string> = {
  tf: '上フランジ(径間の中央)',
  webMid: '腹板(径間の中央)',
  webEnd: '腹板(支点の近く)',
  support: '支点と支点上補剛材',
  pier: '橋脚の柱',
  pierPlate: '橋脚の壁(板)',
  frame: '門形の橋脚',
};

// ---- 小さな動く絵(t は 0〜1 のくり返し。s は −1〜1 の揺れ) ----
const INK = '#1f2a44';
const RED = '#e11d48';
const BLUE = '#0284c7';
const sw = (t: number) => Math.sin(t * Math.PI * 2);
const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** 縦の棒が弓なりに曲がる(柱) */
const bow = (x: number, y0: number, y1: number, d: number, waves = 0, wa = 0) =>
  path(range(25).map((i) => {
    const u = i / 24;
    return [x + d * Math.sin(Math.PI * u) + wa * Math.sin(Math.PI * u * waves * 2), y0 + (y1 - y0) * u];
  }));

const PICS: Record<number, (t: number) => ReactNode> = {
  1: (t) => (
    <>
      <rect x="12" y="10" width="56" height="30" fill="none" stroke={INK} />
      {range(5).map((i) => (
        <path key={i} d={path(range(13).map((k) => [12 + (56 * k) / 12, 16 + i * 5 + 2.2 * sw(t) * Math.sin((Math.PI * k) / 12) * Math.sin((Math.PI * (i + 0.5)) / 5)]))} stroke={BLUE} fill="none" strokeWidth="0.8" />
      ))}
      <path d="M4,25 h6 M76,25 h-6" stroke={RED} strokeWidth="2" />
    </>
  ),
  2: (t) => (
    <>
      <path d={bow(40, 6, 44, 6 * (0.5 + 0.5 * sw(t)))} stroke={INK} strokeWidth="3" fill="none" />
      <path d="M40,0 v4 M40,50 v-4" stroke={RED} strokeWidth="2" />
    </>
  ),
  3: (t) => (
    <>
      <path d={bow(40, 6, 44, 5 * (0.5 + 0.5 * sw(t)), 3, 1.5 * (0.5 + 0.5 * sw(t)))} stroke={INK} strokeWidth="3" fill="none" />
      <path d="M40,0 v4 M40,50 v-4" stroke={RED} strokeWidth="2" />
    </>
  ),
  4: (t) => (
    <>
      <path d={path(range(41).map((k) => [8 + (64 * k) / 40, 20 + 3 * (0.5 + 0.5 * sw(t)) * Math.sin((Math.PI * k) / 5)]))} stroke={BLUE} strokeWidth="1.2" fill="none" />
      <path d="M8,26 h64" stroke={INK} strokeWidth="3" />
      <path d="M40,27 v16" stroke={INK} strokeWidth="1.5" />
      <path d="M2,23 h5 M78,23 h-5" stroke={RED} strokeWidth="2" />
    </>
  ),
  5: (t) => (
    <>
      <rect x="10" y="8" width="60" height="34" fill="none" stroke={INK} />
      <path d="M10,8 h60 M10,42 h60" stroke={INK} strokeWidth="3" />
      {range(4).map((i) => (
        <ellipse key={i} cx={17 + i * 15} cy="16" rx={5} ry={4 + 1.5 * sw(t)} fill={BLUE} opacity="0.35" />
      ))}
    </>
  ),
  6: (t) => {
    const a = 0.35 * (0.5 + 0.5 * sw(t));
    const dx = 10 * (0.5 + 0.5 * sw(t));
    return (
      <g transform={`translate(${40 + dx},25) rotate(${(a * 180) / Math.PI})`}>
        <path d="M-12,-16 h24 M-12,16 h24 M0,-16 v32" stroke={INK} strokeWidth="3" fill="none" />
        <circle r="1.5" fill={RED} />
      </g>
    );
  },
  7: (t) => (
    <>
      <path d={bow(40, 6, 44, 4 + 5 * (0.5 + 0.5 * sw(t)))} stroke={INK} strokeWidth="3" fill="none" />
      <path d="M40,0 v4" stroke={RED} strokeWidth="2" />
      <path d="M20,25 h10" stroke={RED} strokeWidth="2" />
    </>
  ),
  8: (t) => (
    <>
      <rect x="14" y="8" width="52" height="34" fill="none" stroke={INK} />
      <path d="M14,8 h52 M14,42 h52" stroke={INK} strokeWidth="3" />
      {range(4).map((i) => (
        <ellipse key={i} cx={22 + i * 12} cy={25} rx={3 + 1 * sw(t)} ry={13} transform={`rotate(-40 ${22 + i * 12} 25)`} fill={BLUE} opacity="0.35" />
      ))}
    </>
  ),
  9: (t) => (
    <>
      <path d="M10,10 h60 M10,40 h60" stroke={INK} strokeWidth="3" />
      <path d={bow(40, 10, 40, 4 * (0.5 + 0.5 * sw(t)))} stroke={INK} strokeWidth="2.5" fill="none" />
      <path d="M40,50 v-7" stroke={RED} strokeWidth="2.5" />
    </>
  ),
  10: (t) => (
    <>
      <rect x="10" y="8" width="60" height="34" fill="none" stroke={INK} />
      <path d="M10,8 h60 M10,42 h60" stroke={INK} strokeWidth="3" />
      <ellipse cx="40" cy="35" rx={10} ry={4 + 2 * (0.5 + 0.5 * sw(t))} fill={BLUE} opacity="0.4" />
      <path d="M40,50 v-6" stroke={RED} strokeWidth="2.5" />
    </>
  ),
  11: (t) => (
    <>
      <rect x="8" y="10" width="64" height="30" fill="none" stroke={INK} />
      {[24, 40, 56].map((x) => (
        <path key={x} d={`M${x},10 v30`} stroke={INK} strokeWidth="2.5" />
      ))}
      {[16, 32, 48, 64].map((x) => (
        <ellipse key={x} cx={x} cy={25} rx={5} ry={10 + 2 * sw(t)} fill={BLUE} opacity="0.35" />
      ))}
      <path d="M0,25 h6 M80,25 h-6" stroke={RED} strokeWidth="2" />
    </>
  ),
  12: (t) => {
    const d = 9 * (0.5 + 0.5 * sw(t));
    return (
      <>
        <path d={`M18,46 C18,34 ${18 + d},20 ${18 + d},10 L${62 + d},10 C${62 + d},20 62,34 62,46`} stroke={INK} strokeWidth="3" fill="none" />
        <path d="M10,46 h60" stroke={INK} strokeWidth="1" />
        <path d={`M${18 + d},2 v6 M${62 + d},2 v6`} stroke={RED} strokeWidth="2" />
      </>
    );
  },
};

const ITEMS: Item[] = [
  {
    id: 1, force: 'comp', scale: 'plate', name: '板の局部座屈',
    what: '押される板が、部材の中で小さく波打つ。',
    check: '幅厚比パラメータ R から、板の限界値 σcl = σy × 低減率 を決める(両縁支持板・自由突出板)。',
    ch: { no: 5, label: '映像5・6' }, parts: ['pierPlate'], pic: PICS[1],
  },
  {
    id: 2, force: 'comp', scale: 'member', name: '柱の座屈',
    what: '柱が全体として、弓なりに曲がって逃げる。',
    check: '細長比パラメータ λ から、柱の限界値 σcg を設計曲線で決める。支え方は有効座屈長で表す。',
    ch: { no: 2, label: '映像2〜4' }, parts: ['pier'], pic: PICS[2],
  },
  {
    id: 3, force: 'comp', scale: 'member', name: '局部座屈と全体座屈の連成',
    what: '板の波打ちと柱の曲がりが重なり、どちらの限界より先に耐えられなくなる。',
    check: 'σcz = σcg × σcl / σc0。全体座屈の限界値に、局部座屈の効きを掛ける。',
    ch: { no: 6, label: '映像6' }, parts: ['pier'], pic: PICS[3],
  },
  {
    id: 12, force: 'comp', scale: 'frame', name: '骨組の座屈',
    what: '柱とはりでできた門形の骨組が、横へ揺れるように座屈する。',
    check: '骨組のつながり方から柱の有効座屈長を決め、柱の照査につなぐ(基準の扱いは、その章で出典を確かめる)。',
    ch: { label: 'A6 骨組の座屈', planned: true }, parts: ['frame'], pic: PICS[12],
  },
  {
    id: 4, force: 'bend', scale: 'plate', name: '圧縮フランジの局部座屈',
    what: '曲げで押される側のフランジの張り出しが、波打つ。',
    check: '押される板と同じ考え方で、張り出しの幅厚比から限界値を決める(自由突出板)。',
    ch: { no: 5, label: '映像5 の考え方' }, parts: ['tf'], pic: PICS[4],
  },
  {
    id: 5, force: 'bend', scale: 'plate', name: '腹板の曲げ座屈',
    what: '曲げで押される腹板の上の方だけが、波打つ。',
    check: '腹板の最小板厚と、水平補剛材(押される側に横の板)で防ぐ。',
    ch: { no: 8, label: '映像8' }, parts: ['webMid'], pic: PICS[5],
  },
  {
    id: 6, force: 'bend', scale: 'member', name: 'はりの横倒れ座屈',
    what: '押される側のフランジが横へはらみ、はりがねじれながら倒れる。',
    check: '圧縮フランジを固定する間隔 l と幅 b から、強軸まわりの曲げの限界値を下げる(箱形は下げない)。',
    ch: { no: 7, label: '映像7 の一部(A1 で独立)' }, parts: ['tf'], pic: PICS[6],
  },
  {
    id: 7, force: 'combo', scale: 'member', name: 'はり柱',
    what: '押されながら曲げられる部材。曲がりが押す力で増幅される。',
    check: '使用割合の和 ≦ 1(曲げの項は増幅を考えて α で割る)と、角の局部の応力。',
    ch: { no: 7, label: '映像7' }, parts: ['pier'], pic: PICS[7],
  },
  {
    id: 8, force: 'shear', scale: 'plate', name: '腹板のせん断座屈',
    what: 'ずれが大きい支点の近くで、腹板が斜めに波打つ。',
    check: '垂直補剛材の間隔の式(曲げとせん断の相関)で、波打たない間隔にする。',
    ch: { no: 8, label: '映像8' }, parts: ['webEnd'], pic: PICS[8],
  },
  {
    id: 10, force: 'point', scale: 'plate', name: '集中荷重による腹板の座屈',
    what: '支点の反力など、狭い所に集まった力の下で、腹板がつぶれるように波打つ。',
    check: '集中荷重の位置に補剛材を置いて受けるかどうかを含め、その章で基準の扱いを確かめる。',
    ch: { label: 'A4 集中荷重と支点上補剛材', planned: true }, parts: ['support'], pic: PICS[10],
  },
  {
    id: 9, force: 'point', scale: 'member', name: '支点上補剛材の座屈',
    what: '支点の反力を受ける補剛材が、柱のように曲がって逃げる。',
    check: '補剛材と腹板の一部を、柱として照査する(有効な幅などは、その章で出典を確かめる)。',
    ch: { label: 'A4 集中荷重と支点上補剛材', planned: true }, parts: ['support'], pic: PICS[9],
  },
  {
    id: 11, force: 'rib', scale: 'plate', name: '補剛板の座屈',
    what: '縦リブで区切った板。リブが硬ければリブの間だけが波打ち、柔らかいと板全体が波打つ。',
    check: 'リブの必要な硬さ(剛比)と、リブの間の板の局部座屈(基準の扱いは、その章で出典を確かめる)。',
    ch: { label: 'A5 補剛板', planned: true }, parts: ['pierPlate'], pic: PICS[11],
  },
];

/** 0〜1 をくり返す時計(端末の設定で動きを減らすときは止める) */
function useLoop(on: boolean) {
  const [t, setT] = useState(0.3);
  useEffect(() => {
    if (!on || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      setT(((now - t0) / 2400) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return t;
}

function Pic({ item, t, size = 80 }: { item: Item; t: number; size?: number }) {
  return (
    <svg viewBox="0 0 80 50" width={size} height={(size * 50) / 80} className="shrink-0" aria-hidden>
      {item.pic(t)}
    </svg>
  );
}

/** 橋の図。部位を押すと選ぶ */
function Bridge({ part, onPart }: { part: Part | null; onPart: (p: Part) => void }) {
  const hot = (p: Part) => (part === p ? RED : 'transparent');
  const hit = (p: Part, el: ReactNode) => (
    <g role="button" tabIndex={0} aria-label={PARTS[p]} aria-pressed={part === p} className="cursor-pointer outline-none" onClick={() => onPart(p)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPart(p)}>
      {el}
    </g>
  );
  const X0 = 14;
  const X1 = 236;
  const TOP = 34;
  const BOT = 74;
  const stiff = range(9).map((i) => X0 + 6 + i * ((X1 - X0 - 12) / 8));
  return (
    <svg viewBox="0 0 360 200" className="block w-full" role="group" aria-label="橋の図。部位を押すと、そこで起きる座屈が地図で光る">
      {/* 桁(横から) */}
      <rect x={X0} y={TOP} width={X1 - X0} height={BOT - TOP} fill="#e8eef6" />
      {stiff.map((x) => (
        <path key={x} d={`M${x},${TOP} V${BOT}`} stroke="#94a3b8" strokeWidth="1.2" />
      ))}
      <path d={`M${X0},${TOP} H${X1}`} stroke={INK} strokeWidth="4" />
      <path d={`M${X0},${BOT} H${X1}`} stroke={INK} strokeWidth="4" />
      {/* 支点上補剛材(太い縦の板)と支点 */}
      <path d={`M${X0 + 6},${TOP} V${BOT} M${X1 - 6},${TOP} V${BOT}`} stroke={INK} strokeWidth="3" />
      <path d={`M${X0 + 6},${BOT + 2} l-7,10 h14 z`} fill={INK} />
      <rect x={X0 - 8} y={BOT + 12} width="30" height="40" fill="#cbd5e1" />
      <path d={`M${X1 - 6},${BOT + 2} l-7,10 h14 z`} fill={INK} />
      {/* 橋脚(横から): 箱形の柱 */}
      <rect x={X1 - 18} y={BOT + 12} width="24" height="92" fill="#cbd5e1" stroke={INK} />
      <path d={`M${X1 - 26},${BOT + 104} h40`} stroke={INK} strokeWidth="2" />
      {/* 右の小窓: 橋の向きに見た門形の橋脚と、柱の輪切り */}
      <text x="300" y="22" textAnchor="middle" fontSize="10" fill={INK}>
        橋脚を橋の向きに見る
      </text>
      <rect x="258" y="34" width="86" height="8" fill="#cbd5e1" stroke={INK} />
      <rect x="262" y="42" width="12" height="86" fill="#cbd5e1" stroke={INK} />
      <rect x="328" y="42" width="12" height="86" fill="#cbd5e1" stroke={INK} />
      <path d="M252,128 h98" stroke={INK} strokeWidth="2" />
      <text x="300" y="150" textAnchor="middle" fontSize="10" fill={INK}>
        柱の輪切り(リブ付き)
      </text>
      <rect x="282" y="156" width="36" height="36" fill="none" stroke={INK} strokeWidth="3" />
      {[291, 300, 309].map((x) => (
        <path key={x} d={`M${x},158 v5 M${x},190 v-5 M284,${x - 126} h5 M316,${x - 126} h-5`} stroke={INK} strokeWidth="1.5" />
      ))}

      {/* 押せる部位(赤い枠 = 選んだ部位) */}
      {hit('tf', <rect x={X0 + 60} y={TOP - 7} width="102" height="14" rx="3" fill="#ffffff01" stroke={hot('tf')} strokeWidth="2" />)}
      {hit('webMid', <rect x={X0 + 60} y={TOP + 8} width="102" height="24" rx="3" fill="#ffffff01" stroke={hot('webMid')} strokeWidth="2" />)}
      {hit('webEnd', <rect x={X0 + 2} y={TOP + 4} width="54" height="34" rx="3" fill="#ffffff01" stroke={hot('webEnd')} strokeWidth="2" />)}
      {hit('support', <rect x={X1 - 22} y={TOP + 2} width="32" height="52" rx="3" fill="#ffffff01" stroke={hot('support')} strokeWidth="2" />)}
      {hit('pier', <rect x={X1 - 24} y={BOT + 58} width="36" height="54" rx="3" fill="#ffffff01" stroke={hot('pier')} strokeWidth="2" />)}
      {hit('frame', <rect x="252" y="28" width="98" height="104" rx="4" fill="#ffffff01" stroke={hot('frame')} strokeWidth="2" />)}
      {hit('pierPlate', <rect x="276" y="152" width="48" height="46" rx="4" fill="#ffffff01" stroke={hot('pierPlate')} strokeWidth="2" />)}
      {/* 部位の名札 */}
      {(
        [
          [X0 + 111, TOP - 10, '上フランジ'],
          [X0 + 111, TOP + 24, '腹板'],
          [X0 + 29, TOP + 24, '腹板(支点側)'],
          [X1 - 34, BOT + 14, '支点'],
          [X1 - 6, BOT + 100, '橋脚'],
        ] as const
      ).map(([x, y, s]) => (
        <text key={s} x={x} y={y} textAnchor="middle" fontSize="10" fill={INK} pointerEvents="none">
          {s}
        </text>
      ))}
    </svg>
  );
}

export default function MapA0() {
  const [part, setPart] = useState<Part | null>(null);
  const [pick, setPick] = useState<number>(7);
  const t = useLoop(true);
  // 進み具合: このページは1場面として数える
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('scene-change', { detail: { scene: 0, total: 1 } }));
  }, []);
  const lit = (it: Item) => !!part && it.parts.includes(part);
  const item = ITEMS.find((x) => x.id === pick)!;
  const choosePart = (p: Part) => {
    setPart(p);
    const first = ITEMS.find((x) => x.parts.includes(p));
    if (first) setPick(first.id);
  };

  return (
    <div className="mt-1 pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <section className="rounded-2xl border border-studio-600 bg-studio-900 px-3 py-3 sm:px-5">
        <p className="text-[12px] font-bold tracking-[0.2em] text-comp sm:text-sm">応用編 — 座屈照査の地図</p>
        <h2 className="jp mt-0.5 border-l-4 border-comp pl-2.5 text-[19px] font-bold leading-snug sm:text-[26px]">ここまでは、軸力だけの世界</h2>
        <p className="mt-2 text-[14px] leading-relaxed sm:text-base">
          基本編では、柱をまっすぐ押す力(軸力)だけで、座屈のしくみを見てきました。実際の橋では、曲げ・せん断・集中した力が加わり、座屈する場所も、板・部材・骨組と広がります。応用編では、実際の座屈照査で考えることを、1項目ずつ1章で見ていきます。下の図の部位を押すと、そこで起きる座屈が地図で光ります。
        </p>
      </section>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* 左: 橋の図と、選んだ項目 */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-studio-600 bg-white p-2">
            <Bridge part={part} onPart={choosePart} />
            <p className="px-1 pb-1 text-xs text-ink-dim">
              {part ? (
                <>
                  <b className="text-ink">{PARTS[part]}</b> で考える座屈が、地図で赤く光っています。
                </>
              ) : (
                '桁・支点・橋脚などの部位を押してください。'
              )}
            </p>
          </div>
          <article className="rounded-2xl border-2 border-comp/50 bg-studio-900 p-3" aria-live="polite">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-white p-1">
                <Pic item={item} t={t} size={96} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-ink-dim">
                  {FORCES.find((f) => f[0] === item.force)![1]} × {SCALES.find((s) => s[0] === item.scale)![1]}
                </p>
                <h3 className="text-lg font-bold leading-snug">{item.name}</h3>
                <p className="mt-0.5 text-sm leading-relaxed">{item.what}</p>
              </div>
            </div>
            <p className="mt-2 text-xs font-bold text-ink-dim">確かめること(道路橋示方書 平成24年版の形)</p>
            <p className="text-sm leading-relaxed">{item.check}</p>
            <div className="mt-2">
              {item.ch.planned ? (
                <span className="inline-flex min-h-10 items-center rounded-xl border border-dashed border-studio-600 px-3 text-sm font-bold text-ink-dim">準備中: {item.ch.label}</span>
              ) : (
                <button onClick={() => openStageNo(item.ch.no!)} className="min-h-10 rounded-xl bg-comp px-4 text-sm font-bold text-studio-950">
                  {item.ch.label} を見る ▶
                </button>
              )}
            </div>
          </article>
        </div>

        {/* 右: 力の種類 × 規模 のマス目 */}
        <div className="rounded-2xl border border-studio-600 bg-studio-900 p-2 sm:p-3">
          <p className="px-1 text-sm font-bold">座屈照査の地図(力の種類 × 規模)</p>
          <div className="mt-1 grid grid-cols-[3.6rem_repeat(3,minmax(0,1fr))] gap-1 text-[12px]">
            <span />
            {SCALES.map(([s, a, b]) => (
              <span key={s} className="px-1 text-center font-bold leading-tight">
                {a}
                <span className="block text-[10px] font-normal text-ink-dim">{b}</span>
              </span>
            ))}
            {FORCES.map(([f, fl]) => (
              <Row key={f} label={fl}>
                {SCALES.map(([s]) => {
                  const cell = ITEMS.filter((x) => x.force === f && x.scale === s);
                  return (
                    <div key={s} className={`flex min-h-12 flex-col gap-1 rounded-lg p-1 ${cell.length ? 'bg-studio-800/70' : 'bg-studio-950/40'}`}>
                      {cell.map((x) => (
                        <button
                          key={x.id}
                          onClick={() => setPick(x.id)}
                          aria-pressed={pick === x.id}
                          className={`rounded-md border px-1.5 py-1 text-left text-[11px] font-bold leading-tight ${
                            pick === x.id ? 'border-comp bg-comp text-white' : lit(x) ? 'border-yield bg-yield/15 text-ink' : x.ch.planned ? 'border-dashed border-studio-600 text-ink-dim' : 'border-studio-600 bg-studio-900'
                          }`}
                        >
                          {x.name}
                          <span className={`mt-0.5 block text-[10px] font-normal ${pick === x.id ? 'text-white/85' : 'text-ink-dim'}`}>{x.ch.planned ? '準備中' : !x.ch.planned && x.ch.no && x.ch.no <= 6 ? '✓ 基本編' : x.ch.label}</span>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </Row>
            ))}
          </div>
          <p className="mt-2 px-1 text-[11px] leading-relaxed text-ink-dim">
            「✓ 基本編」は軸力だけの世界で見た項目。応用編は、曲げ → 圧縮 + 曲げ → せん断 → 集中荷重 と力を1つずつ足し、そのあと補剛板・骨組へ広げます。点線の項目は、これから足す章です。
          </p>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t border-studio-700 bg-studio-950/95 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur lg:static lg:mt-4 lg:border-t-0 lg:bg-transparent lg:px-0">
        <button onClick={() => openStageNo(6)} className="h-12 whitespace-nowrap rounded-xl border border-studio-600 px-4 text-sm font-bold text-ink-dim">
          ◀ 基本編へ
        </button>
        <span className="flex-1" />
        <button onClick={() => openNextChapter(MAP_NO)} className="h-12 whitespace-nowrap rounded-xl bg-comp px-4 text-base font-bold text-studio-950">
          次の章へ ▶
        </button>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="flex items-center px-1 text-[12px] font-bold leading-tight">{label}</span>
      {children}
    </>
  );
}
