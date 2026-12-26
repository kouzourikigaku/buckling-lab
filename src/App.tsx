import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Formulas from './stages/Formulas.tsx';
import Stage1 from './stages/Stage1.tsx';
import Stage2 from './stages/Stage2.tsx';
import Stage3 from './stages/Stage3.tsx';
import Stage4 from './stages/Stage4.tsx';
import Stage5 from './stages/Stage5.tsx';
import Stage6 from './stages/Stage6.tsx';
import Stage7 from './stages/Stage7.tsx';
import Stage8 from './stages/Stage8.tsx';
import MapA0 from './stages/MapA0.tsx';
import StageA1 from './stages/StageA1.tsx';
import StageA5 from './stages/StageA5.tsx';
import StageA6 from './stages/StageA6.tsx';
import StageA4 from './stages/StageA4.tsx';
import { MAP_NO, TAGS } from './ui/lessons.tsx';
import { linkedVideo, share } from './ui/links.ts';
import { OPEN, PLACES, PlaceSwitch, TRIAL } from './ui/PlaceSwitch.tsx';
import { SymScope } from './ui/Tex.tsx';
import { OVER_CURV, OVER_WEB } from './ui/symbols.ts';

/** ナビの並びは lessons.tsx の ORDER と同じ。応用編の番号は TAGS(A0〜) */
const STAGES: { no: number; title: string; sub: string }[] = [
  { no: 1, title: '曲げとテコ', sub: 'なぜ H形なのか' },
  { no: 2, title: 'オイラー座屈', sub: '全体座屈の式' },
  { no: 3, title: '理想と現実', sub: '理論より早い理由' },
  { no: 4, title: '設計曲線', sub: 'λ と設計式' },
  { no: 5, title: '板の座屈', sub: '局部座屈の式と R' },
  { no: 6, title: '座屈の照査', sub: '局部座屈と全体座屈' },
  { no: MAP_NO, title: '座屈照査の地図', sub: '応用編の全体像' },
  { no: 10, title: '横倒れ座屈', sub: 'はりが倒れる' },
  { no: 7, title: 'はり柱', sub: '軸力 + 曲げ' },
  { no: 8, title: '桁の腹板', sub: '寸法で決める' },
  { no: 13, title: '支点上補剛材', sub: '集中荷重' },
  { no: 11, title: '補剛板', sub: 'リブで区切る' },
  { no: 12, title: '骨組の座屈', sub: '有効座屈長' },
];
/** ナビの区切り: 基本編(軸力だけ)と応用編(力の種類を足す) */
const PARTS: Record<number, [string, string]> = { 1: ['基本編', '軸力だけ'], [MAP_NO]: ['応用編', '力を足す'] };

/** 映像ごとに、開いた場面の番号を記録する(最後の場面へ飛んだだけで 100% にならないように) */
const KEY = 'buckling-lab-seen';
/** 最後に開いていた映像(次に来たとき、そこから始める) */
const LAST = 'buckling-lab-last';
type Seen = Record<number, { total: number; scenes: number[] }>;
function load<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null');
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 保存できなくても動く */
  }
}
const seenFrac = (v?: { total: number; scenes: number[] }) => (v && v.total > 0 ? Math.min(1, v.scenes.length / v.total) : 0);
function loadLast(): number {
  // 迎え入れの場面は、アドレスの番号の映像につながる
  if (document.documentElement.classList.contains('welcome')) return Number(/^#welcome-([1-6])/.exec(location.hash)?.[1] ?? 1);
  const linked = linkedVideo();
  if (linked) return linked;
  const n = Number(load<number>(LAST, 1));
  return Number.isInteger(n) && STAGES.some((s) => s.no === n) ? n : 1;
}
const pct = (x: number) => `${Math.round(x * 100)}%`;

export default function App() {
  // メインは映像。「式と Q&A」は補足として開き、閉じると映像の同じ場面・同じ位置へ戻る
  const [view, setView] = useState<'movie' | 'doc'>('movie');
  const [stage, setStage] = useState(loadLast);
  const [tab, setTab] = useState({ name: '3つの照査', n: 0 });
  const [cur, setCur] = useState({ scene: 0, total: 1 });
  const [seen, setSeen] = useState<Seen>(() => load<Seen>(KEY, {}));
  const best: Record<number, number> = Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, seenFrac(v)]));
  useEffect(() => save(LAST, stage), [stage]);
  const scroll = useRef({ movie: 0, doc: 0 });
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const viewRef = useRef(view);
  viewRef.current = view;

  const openStage = (n: number) => {
    if (viewRef.current === 'doc') scroll.current.doc = window.scrollY;
    const same = n === stageRef.current;
    setView('movie');
    setStage(n);
    const y = same && viewRef.current === 'doc' ? scroll.current.movie : 0;
    requestAnimationFrame(() => window.scrollTo({ top: y }));
  };
  const openDoc = (tabName?: string, id?: string) => {
    if (viewRef.current === 'movie') scroll.current.movie = window.scrollY;
    if (tabName) setTab((t) => ({ name: tabName, n: t.n + 1 }));
    setView('doc');
    const y = tabName ? 0 : scroll.current.doc;
    requestAnimationFrame(() => window.scrollTo({ top: y }));
    // 節を指定されたら、描き終わってからその節へ
    if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 120);
  };
  const back = () => openStage(stageRef.current);

  // 共有されたリンク(#video-3 など)。開いたら印を消す(読み直したときは、最後に見ていた映像から)
  useEffect(() => {
    const on = () => {
      const n = linkedVideo();
      if (!n) return;
      history.replaceState(null, '', location.pathname + location.search);
      if (n !== stageRef.current || viewRef.current === 'doc') openStage(n);
    };
    on();
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 2200);
    return () => clearTimeout(id);
  }, [notice]);

  // 映像のページから「式と Q&A」の指定のタブを開く
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ tab: string; id?: string }>).detail;
      openDoc(d.tab, d.id);
    };
    window.addEventListener('open-formulas', on);
    // まとめの「次の映像へ」
    const onStage = (e: Event) => openStage((e as CustomEvent<number>).detail);
    window.addEventListener('open-stage', onStage);
    return () => {
      window.removeEventListener('open-formulas', on);
      window.removeEventListener('open-stage', onStage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 映像の場面が進んだら、進み具合を記録する(映像ごとに、いちばん先まで見た割合)。
  // 子の useEffect より先に受け取りを始めるため useLayoutEffect
  useLayoutEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ scene: number; total: number }>).detail;
      setCur(d);
      setSeen((b) => {
        const k = stageRef.current;
        const old = b[k];
        const scenes = old && old.total === d.total ? old.scenes : [];
        if (scenes.includes(d.scene)) return b;
        const next = { ...b, [k]: { total: d.total, scenes: [...scenes, d.scene].sort((x, y) => x - y) } };
        save(KEY, next);
        return next;
      });
    };
    window.addEventListener('scene-change', on);
    return () => window.removeEventListener('scene-change', on);
  }, []);

  const movie = view === 'movie';
  const all = STAGES.reduce((a, s) => a + (best[s.no] ?? 0), 0) / STAGES.length;
  const st = STAGES.find((s) => s.no === stage) ?? STAGES[0];
  return (
    <div className="mx-auto max-w-7xl px-3 pb-12 sm:px-4">
      <header className="pt-3 pb-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3">
          {PLACES.length ? <PlaceSwitch /> : <h1 className="whitespace-nowrap text-lg font-bold tracking-wide sm:text-xl">座屈ラボ</h1>}
          <button
            onClick={() => openStage(stage)}
            aria-current={movie ? 'page' : undefined}
            className={`rounded-xl border-2 px-4 py-1.5 text-left transition-colors ${movie ? 'border-comp bg-comp text-white' : 'border-comp bg-studio-900 text-comp'}`}
          >
            <span className="block text-[15px] font-bold leading-tight">映像で学ぶ</span>
            <span className="block text-[11px] leading-tight opacity-80">{STAGES.filter((s) => s.no !== MAP_NO).length}本・全体 {pct(all)}</span>
          </button>
          <button
            onClick={() => (movie ? openDoc() : undefined)}
            aria-current={!movie ? 'page' : undefined}
            className={`rounded-lg border px-3 py-1.5 text-left text-ink transition-colors ${!movie ? 'border-ink bg-studio-800' : 'border-studio-600 bg-studio-900'}`}
          >
            <span className="block text-[13px] font-bold leading-tight">式と Q&amp;A</span>
            <span className="block text-[10px] leading-tight opacity-70">補足</span>
          </button>
          {!TRIAL && <button
            onClick={async () => setNotice(await share(movie ? stage : undefined))}
            aria-label={movie ? 'この映像を共有する' : '座屈ラボを共有する'}
            className="ml-auto flex h-11 items-center gap-1.5 rounded-lg border border-studio-600 bg-studio-900 px-2 sm:px-3 text-[13px] font-bold text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 15V3M7 8l5-5 5 5M5 12v8h14v-8" />
            </svg>
            <span className="max-sm:hidden">共有</span>
          </button>}
          <span role="status" className={`pointer-events-none fixed inset-x-0 top-16 z-50 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-sm font-bold text-white transition-opacity ${notice ? 'opacity-100' : 'opacity-0'}`}>
            {notice}
          </span>
        </div>
        {movie && (
          <nav className="mt-2 -mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" aria-label="映像">
            {STAGES.map((s) => {
              const on = s.no === stage;
              const b = best[s.no] ?? 0;
              const part = PARTS[s.no];
              return (
                <Fragment key={s.no}>
                {part && (
                  <span className={`flex shrink-0 flex-col justify-center px-1 text-left leading-tight ${s.no > 1 ? 'ml-1 border-l border-studio-600 pl-2.5' : ''}`}>
                    <span className="text-[12px] font-bold text-ink">{part[0]}</span>
                    <span className="text-[10px] text-ink-dim">{part[1]}</span>
                  </span>
                )}
                <button
                  onClick={() => openStage(s.no)}
                  aria-current={on ? 'page' : undefined}
                  className={`shrink-0 rounded-lg border px-3 pt-1.5 pb-1 text-left transition-colors ${
                    on ? 'border-comp bg-studio-700 text-ink' : 'border-studio-600 bg-studio-900 text-ink-dim hover:border-ink-dim'
                  }`}
                >
                  <span className="block text-[15px] font-bold leading-tight">
                    <span className="mr-1 text-xs opacity-60">{TAGS[s.no] ?? s.no}</span>
                    {s.title}
                  </span>
                  <span className="block text-[11px] leading-tight opacity-70">{s.sub}</span>
                  <span className="mt-1 flex items-center gap-1.5" aria-label={`開いた場面の割合 ${pct(b)}`}>
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-studio-600">
                      <span className="block h-full rounded-full bg-comp" style={{ width: pct(b) }} />
                    </span>
                    <span className="num text-[10px] leading-none">{b >= 1 ? '✓' : pct(b)}</span>
                  </span>
                </button>
                </Fragment>
              );
            })}
            {PLACES.filter((p) => !p.here).map((p) => (
              <a key={p.site} href={p.url} {...OPEN} className="flex shrink-0 flex-col justify-center rounded-lg border border-comp bg-comp/5 px-3 text-left text-comp">
                <span className="text-[11px] leading-tight">{p.all ? '全部のラボ' : 'ほかのラボ'}</span>
                <span className="mt-0.5 text-[15px] font-bold leading-tight">{p.site} ›</span>
              </a>
            ))}
          </nav>
        )}
      </header>
      <div hidden={!movie}>
        {stage === 1 ? (
          <SymScope over={OVER_CURV}>
            <Stage1 />
          </SymScope>
        ) : stage === 2 ? (
          <SymScope over={OVER_CURV}>
            <Stage2 />
          </SymScope>
        ) : stage === 3 ? (
          <Stage3 />
        ) : stage === 4 ? (
          <Stage4 />
        ) : stage === 5 ? (
          <Stage5 />
        ) : stage === 6 ? (
          <Stage6 />
        ) : stage === MAP_NO ? (
          <MapA0 />
        ) : stage === 13 ? (
          <StageA4 />
        ) : stage === 12 ? (
          <StageA6 />
        ) : stage === 11 ? (
          <StageA5 />
        ) : stage === 10 ? (
          <StageA1 />
        ) : stage === 7 ? (
          <Stage7 />
        ) : (
          <SymScope over={OVER_WEB}>
            <Stage8 />
          </SymScope>
        )}
      </div>
      <div hidden={movie} className="pb-20">
        <Formulas key={tab.n} initial={tab.name} onStage={openStage} />
      </div>
      {!movie && (
        <button
          onClick={back}
          className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-comp px-4 py-2.5 text-left text-white shadow-lg shadow-black/20"
        >
          <span className="text-lg font-bold">◀</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold leading-tight">映像に戻る</span>
            <span className="block truncate text-[11px] leading-tight opacity-90">
              {TAGS[stage] ?? `映像${stage}`}「{st.title}」 場面 {cur.scene + 1} / {cur.total} の続きから
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
