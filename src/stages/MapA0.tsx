import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { MAP_NO, TAGS, chapterName, openNextChapter, openStageNo } from '../ui/lessons.tsx';
import { FORCE_COLOR, Pict, ScalePict } from './mapPicts.tsx';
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
  ['combo', '圧縮 +\n曲げ'],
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

/** 応用編の道順(章の番号と、その章の力の種類) */
const ROUTE: { no: number; force: Force }[] = [
  { no: 10, force: 'bend' },
  { no: 7, force: 'combo' },
  { no: 8, force: 'shear' },
  { no: 13, force: 'point' },
  { no: 11, force: 'rib' },
  { no: 12, force: 'comp' },
];

/** 局部座屈と全体座屈の連成(板と部材にまたがる横長のボタン) */
const COUPLED = 3;
/** 章の札の色(道順と同じ) */
const chColor = (no: number) => FORCE_COLOR[ROUTE.find((r) => r.no === no)?.force ?? 'comp'];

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
    check: '骨組の座屈荷重から柱の有効座屈長 le を決め、λ を出して柱の照査につなぐ。',
    ch: { no: 12, label: 'A6 骨組の座屈' }, parts: ['frame'],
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
    check: '支点や横桁の取付部など荷重の集まる点には垂直補剛材を設け、補剛材で受ける。',
    ch: { no: 13, label: 'A4 集中荷重と支点上補剛材' }, parts: ['support'],
  },
  {
    id: 9, force: 'point', scale: 'member', name: '支点上補剛材の座屈',
    what: '支点の反力を受ける補剛材が、柱のように曲がって逃げる。',
    check: '補剛材 + 両側に腹板厚の 12 倍までの腹板を柱とし、有効座屈長 = 桁高の 1/2 で照査する。',
    ch: { no: 13, label: 'A4 集中荷重と支点上補剛材' }, parts: ['support'],
  },
  {
    id: 11, force: 'rib', scale: 'plate', name: '補剛板の座屈',
    what: '縦リブで区切った板。リブが硬ければリブの間だけが波打ち、柔らかいと板全体が波打つ。',
    check: 'リブを必要剛比以上の硬さにし、リブの間のパネルの幅厚比パラメータ RR から強さを決める。',
    ch: { no: 11, label: 'A5 補剛板' }, parts: ['pierPlate'],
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

  const card = (x: Item, wide = false) => {
    const col = FORCE_COLOR[x.force];
    const on = pick === x.id;
    const basic = !!x.ch.no && x.ch.no <= 6;
    return (
      <button
        key={x.id}
        onClick={() => {
          setPick(x.id);
          setPart(x.parts[0]);
        }}
        aria-pressed={on}
        className={`flex w-full items-center rounded-lg border bg-white shadow-sm transition ${
          wide ? 'flex-row gap-2 px-2 py-1.5 text-left' : 'flex-col gap-0.5 px-1 py-1.5 text-center sm:flex-row sm:gap-1.5 sm:px-1.5 sm:text-left'
        } ${on ? 'ring-2' : lit(x) ? 'ring-2 ring-yield' : 'hover:shadow'}`}
        style={{ borderColor: on ? col : '#d5dce8', borderLeftWidth: 4, borderLeftColor: col, ...(on ? { boxShadow: `0 0 0 2px ${col}`, background: `${col}12` } : {}) }}
      >
        <Pict id={x.id} color={col} />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold leading-tight sm:text-[12px]">{x.name}</span>
          {wide && <span className="block text-[10px] leading-tight text-ink-dim">板の波打ち × 柱の曲がり。板と部材の両方にまたがる</span>}
          <span
            className={`mt-1 inline-block rounded-full px-1.5 text-[10px] font-bold leading-4 ${basic ? 'bg-studio-800 text-ink-dim' : 'text-white'}`}
            style={basic ? undefined : { background: chColor(x.ch.no!) }}
          >
            {basic ? '✓ 基本編' : TAGS[x.ch.no!]}
          </span>
        </span>
        {wide && (
          <span className="hidden shrink-0 text-[10px] font-bold text-ink-dim sm:block" aria-hidden>
            板 ⟷ 部材
          </span>
        )}
      </button>
    );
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
                  {FORCES.find((f) => f[0] === item.force)![1].replace('\n', ' ')} × {SCALES.find((s) => s[0] === item.scale)![1]}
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
          <p className="px-1 text-base font-bold">座屈照査の地図</p>
          <p className="px-1 text-[11px] text-ink-dim">縦 = どんな力で、横 = どこで座屈するか。マスを押すと、説明と章が出ます。</p>
          {/* 応用編の道順 */}
          <div className="mt-2 flex flex-wrap items-center gap-1 px-1">
            <span className="mr-0.5 text-[11px] font-bold text-ink-dim">応用編の順</span>
            {ROUTE.map((r, i) => (
              <span key={r.no} className="flex items-center gap-1">
                {i > 0 && <span className="text-[10px] text-ink-dim">→</span>}
                <button onClick={() => openStageNo(r.no)} className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: FORCE_COLOR[r.force] }} title={chapterName(r.no)}>
                  {TAGS[r.no]}
                </button>
              </span>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-[3.7rem_repeat(3,minmax(0,1fr))] gap-1 text-[12px] sm:grid-cols-[4.2rem_repeat(3,minmax(0,1fr))] sm:gap-1.5">
            <span />
            {SCALES.map(([s, a, b]) => (
              <span key={s} className="px-1 text-center font-bold leading-tight">
                <ScalePict s={s} />
                {a}
                <span className="block text-[10px] font-normal text-ink-dim">{b}</span>
              </span>
            ))}
            {FORCES.map(([f, fl]) => {
              const two = f === 'comp'; // 圧縮の行は2段: 下の段に、板と部材にまたがる「連成」
              return (
                <Row key={f} label={fl} color={FORCE_COLOR[f]} rows={two ? 2 : 1}>
                  {SCALES.map(([s]) => {
                    const cell = ITEMS.filter((x) => x.force === f && x.scale === s && x.id !== COUPLED);
                    return (
                      <div
                        key={s}
                        className={`flex flex-col gap-1 rounded-lg ${cell.length ? '' : 'border border-dashed border-studio-700/60'}`}
                        style={two && s === 'frame' ? { gridRow: 'span 2' } : undefined}
                      >
                        {cell.map((x) => card(x))}
                      </div>
                    );
                  })}
                  {two && (
                    <div style={{ gridColumn: 'span 2' }} className="relative">
                      {card(ITEMS.find((x) => x.id === COUPLED)!, true)}
                    </div>
                  )}
                </Row>
              );
            })}
          </div>
          <p className="mt-2 px-1 text-[11px] leading-relaxed text-ink-dim">
            「✓ 基本編」は、軸力だけの世界で見た項目。応用編は 曲げ → 圧縮 + 曲げ → せん断 → 集中荷重 と力を1つずつ足し、そのあと補剛板・骨組へ広げます。色は力の種類、黄色の枠は 3D の図で選んだ部位で起きる座屈です。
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

function Row({ label, color, rows = 1, children }: { label: string; color: string; rows?: number; children: ReactNode }) {
  return (
    <>
      <span className="flex items-center gap-1 whitespace-pre-line text-[11px] font-bold leading-tight sm:text-[12px]" style={{ color, ...(rows > 1 ? { gridRow: `span ${rows}` } : {}) }}>
        <span className="h-full w-[3px] shrink-0 rounded-full" style={{ background: color }} />
        {label}
      </span>
      {children}
    </>
  );
}
