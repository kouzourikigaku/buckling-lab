import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { MAP_NO, openNextChapter, openStageNo } from '../ui/lessons.tsx';
import { MapShow, type Part } from '../three/mapA0.ts';
import { useShow, ViewControls } from '../ui/Story.tsx';

/*
 * 応用編の入口: 座屈照査の全体地図。
 * 基本編(映像1〜6)は軸力だけの世界。実際の照査で考えることを「力の種類 × 規模」のマス目に並べ、
 * 橋の図の部位を押すと、そこで起きる座屈のマスが光る。マスを押すと、現象・確かめること・章が出る。
 * 条文の番号は、座屈ラボで出典を確かめた項目だけに書く(これからの章は、その章で確かめる)。
 */

type Force = 'comp' | 'bend' | 'combo' | 'shear' | 'point' | 'rib';
type Scale = 'plate' | 'member' | 'frame';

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
/** 3D の図の名札(短く) */
const LABEL: Record<Part, string> = {
  tf: '上フランジ',
  webMid: '腹板',
  webEnd: '腹板(支点の近く)',
  support: '支点',
  pier: '橋脚の柱',
  pierPlate: '柱の輪切り',
  frame: '門形の橋脚',
};
const PARTS: Record<Part, string> = {
  tf: '上フランジ(径間の中央)',
  webMid: '腹板(径間の中央)',
  webEnd: '腹板(支点の近く)',
  support: '支点と支点上補剛材',
  pier: '橋脚の柱',
  pierPlate: '橋脚の壁(板)',
  frame: '門形の橋脚',
};

const ITEMS: Item[] = [
  {
    id: 1, force: 'comp', scale: 'plate', name: '板の局部座屈',
    what: '押される板が、部材の中で小さく波打つ。',
    check: '幅厚比パラメータ R から、板の限界値 σcl = σy × 低減率 を決める(両縁支持板・自由突出板)。',
    ch: { no: 5, label: '映像5・6' }, parts: ['pierPlate'],
  },
  {
    id: 2, force: 'comp', scale: 'member', name: '柱の座屈',
    what: '柱が全体として、弓なりに曲がって逃げる。',
    check: '細長比パラメータ λ から、柱の限界値 σcg を設計曲線で決める。支え方は有効座屈長で表す。',
    ch: { no: 2, label: '映像2〜4' }, parts: ['pier'],
  },
  {
    id: 3, force: 'comp', scale: 'member', name: '局部座屈と全体座屈の連成',
    what: '板の波打ちと柱の曲がりが重なり、どちらの限界より先に耐えられなくなる。',
    check: 'σcz = σcg × σcl / σc0。全体座屈の限界値に、局部座屈の効きを掛ける。',
    ch: { no: 6, label: '映像6' }, parts: ['pier'],
  },
  {
    id: 12, force: 'comp', scale: 'frame', name: '骨組の座屈',
    what: '柱とはりでできた門形の骨組が、横へ揺れるように座屈する。',
    check: '骨組のつながり方から柱の有効座屈長を決め、柱の照査につなぐ(基準の扱いは、その章で出典を確かめる)。',
    ch: { label: 'A6 骨組の座屈', planned: true }, parts: ['frame'],
  },
  {
    id: 4, force: 'bend', scale: 'plate', name: '圧縮フランジの局部座屈',
    what: '曲げで押される側のフランジの張り出しが、波打つ。',
    check: '押される板と同じ考え方で、張り出しの幅厚比から限界値を決める(自由突出板)。',
    ch: { no: 5, label: '映像5 の考え方' }, parts: ['tf'],
  },
  {
    id: 5, force: 'bend', scale: 'plate', name: '腹板の曲げ座屈',
    what: '曲げで押される腹板の上の方だけが、波打つ。',
    check: '腹板の最小板厚と、水平補剛材(押される側に横の板)で防ぐ。',
    ch: { no: 8, label: 'A3 桁の腹板' }, parts: ['webMid'],
  },
  {
    id: 6, force: 'bend', scale: 'member', name: 'はりの横倒れ座屈',
    what: '押される側のフランジが横へはらみ、はりがねじれながら倒れる。',
    check: '圧縮フランジを固定する間隔 l と幅 b から、強軸まわりの曲げの限界値を下げる(箱形は下げない)。',
    ch: { no: 10, label: 'A1 横倒れ座屈' }, parts: ['tf'],
  },
  {
    id: 7, force: 'combo', scale: 'member', name: 'はり柱',
    what: '押されながら曲げられる部材。曲がりが押す力で増幅される。',
    check: '使用割合の和 ≦ 1(曲げの項は増幅を考えて α で割る)と、角の局部の応力。',
    ch: { no: 7, label: 'A2 はり柱' }, parts: ['pier'],
  },
  {
    id: 8, force: 'shear', scale: 'plate', name: '腹板のせん断座屈',
    what: 'ずれが大きい支点の近くで、腹板が斜めに波打つ。',
    check: '垂直補剛材の間隔の式(曲げとせん断の相関)で、波打たない間隔にする。',
    ch: { no: 8, label: 'A3 桁の腹板' }, parts: ['webEnd'],
  },
  {
    id: 10, force: 'point', scale: 'plate', name: '集中荷重による腹板の座屈',
    what: '支点の反力など、狭い所に集まった力の下で、腹板がつぶれるように波打つ。',
    check: '集中荷重の位置に補剛材を置いて受けるかどうかを含め、その章で基準の扱いを確かめる。',
    ch: { label: 'A4 集中荷重と支点上補剛材', planned: true }, parts: ['support'],
  },
  {
    id: 9, force: 'point', scale: 'member', name: '支点上補剛材の座屈',
    what: '支点の反力を受ける補剛材が、柱のように曲がって逃げる。',
    check: '補剛材と腹板の一部を、柱として照査する(有効な幅などは、その章で出典を確かめる)。',
    ch: { label: 'A4 集中荷重と支点上補剛材', planned: true }, parts: ['support'],
  },
  {
    id: 11, force: 'rib', scale: 'plate', name: '補剛板の座屈',
    what: '縦リブで区切った板。リブが硬ければリブの間だけが波打ち、柔らかいと板全体が波打つ。',
    check: 'リブの必要な硬さ(剛比)と、リブの間の板の局部座屈(基準の扱いは、その章で出典を確かめる)。',
    ch: { label: 'A5 補剛板', planned: true }, parts: ['pierPlate'],
  },
];

export default function MapA0() {
  const [part, setPart] = useState<Part | null>(null);
  const [pick, setPick] = useState<number>(7);
  const tags = useRef<Partial<Record<Part, HTMLButtonElement | null>>>({});
  const { canvasRef, show } = useShow(
    (c) => new MapShow(c),
    (sh) => {
      for (const k of Object.keys(PARTS) as Part[]) {
        const el = tags.current[k];
        if (!el) continue;
        const q = sh.labelPos(k);
        el.style.visibility = q ? 'visible' : 'hidden';
        if (q) el.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -100%)`;
      }
    },
  );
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
  // 3D: 押した部位を受け取り、選んだ項目の座屈の形と部位の色・視点を渡す
  useEffect(() => {
    const sh = show.current;
    if (!sh) return;
    sh.onPick = choosePart;
    sh.set(pick, part);
  });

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
          <div className="overflow-hidden rounded-2xl border border-studio-600 bg-studio-900">
            <div className="relative h-[36dvh] min-h-[240px] lg:h-[440px]">
              <canvas ref={canvasRef} className="block h-full w-full cursor-pointer" aria-label="橋の 3D の図。部位を押すと、そこで起きる座屈が地図で光る。ドラッグで回せる" />
              {(Object.keys(PARTS) as Part[]).map((k) => (
                <button
                  key={k}
                  ref={(el) => {
                    tags.current[k] = el;
                  }}
                  onClick={() => choosePart(k)}
                  aria-pressed={part === k}
                  className={`absolute left-0 top-0 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-bold shadow-sm ${part === k ? 'border-yield bg-yield text-white' : 'border-studio-600 bg-white/90 text-ink'}`}
                  style={{ visibility: 'hidden' }}
                >
                  {LABEL[k]}
                </button>
              ))}
              <ViewControls />
            </div>
            <p className="border-t border-studio-700 px-2 py-1.5 text-xs text-ink-dim">
              {part ? (
                <>
                  <b className="text-ink">{PARTS[part]}</b> で考える座屈が、地図で赤く光っています。形は誇張した模式図です。
                </>
              ) : (
                '名札か部位を押してください。ドラッグで回せます。'
              )}
            </p>
          </div>
          <article className="rounded-2xl border-2 border-comp/50 bg-studio-900 p-3" aria-live="polite">
            <div className="flex items-start gap-3">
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
                          onClick={() => {
                            setPick(x.id);
                            setPart(x.parts[0]);
                          }}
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
