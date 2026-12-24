import { Times } from './LabScale.tsx';
import { useEffect, useRef, useState } from 'react';
import { panView, resetView, zoomView } from '../three/view.ts';
import type { ReactNode, RefObject } from 'react';
import type { ShowBase } from '../three/kit.ts';
import { Rich, Term } from './glossary.tsx';
import { FitTex } from './Tex.tsx';
import { hasTouch, playWelcome } from './links.ts';
import { LESSONS, LessonGoals, LessonWrap, openNextChapter } from './lessons.tsx';

/**
 * 映像の視点の調整(全映像で共通・保存される)。右上の「視点」を押すと、平行移動・寄り/引き・元に戻すのボタンが出る。
 * 回り込みは映像を横になぞる。
 */
export function ViewControls() {
  const [open, setOpen] = useState(false);
  const btn = 'flex h-9 w-9 items-center justify-center rounded-lg border border-studio-600 bg-studio-950/90 text-base font-bold text-ink active:bg-studio-800';
  return (
    <div className="absolute bottom-10 right-2 z-10 flex flex-col items-end gap-1.5 opacity-75 transition-opacity hover:opacity-100 focus-within:opacity-100">
      {open && (
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-studio-600 bg-studio-900/90 p-1.5 shadow">
          <button className={btn} onClick={() => zoomView(1 / 1.15)} aria-label="寄る">＋</button>
          <button className={btn} onClick={() => panView(0, 0.15)} aria-label="上へ">↑</button>
          <button className={btn} onClick={() => zoomView(1.15)} aria-label="引く">－</button>
          <button className={btn} onClick={() => panView(-0.15, 0)} aria-label="左へ">←</button>
          <button className={btn} onClick={resetView} aria-label="元に戻す" title="元に戻す">⟲</button>
          <button className={btn} onClick={() => panView(0.15, 0)} aria-label="右へ">→</button>
          <span />
          <button className={btn} onClick={() => panView(0, -0.15)} aria-label="下へ">↓</button>
          <span />
        </div>
      )}
      <div className="flex gap-1.5">
        <button
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="w-12 rounded-lg border border-studio-600 bg-studio-950/80 py-0.5 text-xs font-bold text-comp"
        >
          {open ? '閉じる' : '視点'}
        </button>
        <button
          onClick={resetView}
          title="既定の視点に戻す(移動・拡大縮小・回転)"
          className="w-12 rounded-lg border border-studio-600 bg-studio-950/80 py-0.5 text-xs font-bold text-ink-dim"
        >
          初期値
        </button>
      </div>
    </div>
  );
}

/** 「式と Q&A」のページを、指定のタブで開く(App が受け取る) */
export function openFormulas(tab: string, id?: string) {
  window.dispatchEvent(new CustomEvent('open-formulas', { detail: { tab, id } }));
}

/** 「式と Q&A」の節の id から、その節のあるタブを開いて節へ飛ぶ */
export function openDerivation(id: string) {
  const tab = id.startsWith('ds-')
    ? '理論から設計式へ'
    : id.startsWith('ov-')
      ? '3つの照査'
      : id.startsWith('ax')
        ? '強軸と弱軸'
        : id.startsWith('q')
          ? '質問と回答'
          : '式の導出';
  openFormulas(tab, id);
}

/** 式の横に置く「導き方」へのリンク */
export function DeriveLink({ id, label = '導き方' }: { id: string; label?: string }) {
  return (
    <button onClick={() => openDerivation(id)} className="shrink-0 rounded-md border border-comp/40 px-1.5 py-0.5 text-[11px] font-bold leading-none text-comp">
      {label} ›
    </button>
  );
}

export type Clip = { p: number; done: boolean; loop: boolean } | null;
/** 画面に出す % 。最後の動きの瞬間に、ちょうど 100 になる(それまでは 99 まで) */
const clipPct = (c: NonNullable<Clip>) => (c.done && !c.loop ? 100 : Math.min(99, Math.floor(c.p * 100)));

/**
 * 場面の動きの進み具合を画面に書く(毎フレーム呼ぶ)。root は data-shell を付けた枠。
 * 上端のバー(data-clip-bar)、テロップの札(data-clip-label)、見終えたら「次へ」(data-next)を光らせる。
 */
export function updateClip(root: Element | null, clip: Clip) {
  if (!root) return;
  // 上に重ねた見出しの高さを、カードの置き場所(--hdr)に知らせる
  const hd = root.querySelector<HTMLElement>('[data-hdr]');
  const vb = hd?.closest<HTMLElement>('[data-vbox]');
  if (hd && vb) {
    const v = `${hd.offsetHeight + 4}px`;
    if (vb.style.getPropertyValue('--hdr') !== v) vb.style.setProperty('--hdr', v);
  }
  const track = root.querySelector<HTMLElement>('[data-clip-track]');
  const bar = root.querySelector<HTMLElement>('[data-clip-bar]');
  const label = root.querySelector<HTMLElement>('[data-clip-label]');
  const next = root.querySelector<HTMLElement>('[data-next]');
  const knob = root.querySelector<HTMLElement>('[data-clip-knob]');
  root.setAttribute('data-ended', clip?.done && !clip.loop ? '1' : '0');
  if (!clip) {
    if (track) track.style.opacity = '0';
    if (track) track.style.pointerEvents = 'none';
    if (label) label.style.visibility = 'hidden';
    next?.setAttribute('data-done', '0');
    return;
  }
  if (track) {
    track.style.opacity = '1';
    track.style.pointerEvents = 'auto';
    const now = String(clipPct(clip));
    if (track.getAttribute('aria-valuenow') !== now) {
      track.setAttribute('aria-valuenow', now);
      track.setAttribute('aria-valuetext', `この場面の再生位置 ${now}%${PAUSED ? '(一時停止中)' : ''}`);
    }
  }
  const w = `${(clip.done && !clip.loop ? 1 : clip.p) * 100}%`;
  if (bar) {
    bar.style.width = w;
    bar.style.background = clip.done ? '#16a34a' : '';
  }
  if (knob) {
    knob.style.left = w;
    knob.style.borderColor = clip.done ? '#16a34a' : '';
    // 押すとどうなるかを記号で: 再生中は ❚❚(止める)、一時停止中は ▶(再生)、見終わりは ↻(もう一度)
    const icon = clip.done && !clip.loop ? '↻' : PAUSED ? '▶' : '❚❚';
    if (knob.textContent !== icon) knob.textContent = icon;
  }
  if (label) {
    label.style.visibility = 'visible';
    const text = clip.done && !clip.loop ? '✓ 100% ↻ もう一度' : `${PAUSED ? '❚❚ 一時停止中' : '▶ 再生中'} ${clipPct(clip)}%`;
    if (label.textContent !== text) label.textContent = text;
    label.dataset.done = clip.done ? '1' : '0';
  }
  next?.setAttribute('data-done', clip.done ? '1' : '0');
}

/** 一時停止(全映像で共通)。場面が変わったり最初から再生したりすると再生に戻る */
let PAUSED = false;
export const isPaused = () => PAUSED;
export function setPaused(v: boolean) {
  PAUSED = v;
}

const ended = (root: Element | null | undefined) => root?.getAttribute('data-ended') === '1';
/** いまの場面を最初から再生する */
function replayScene() {
  setPaused(false);
  window.dispatchEvent(new CustomEvent('replay-scene'));
}
/** 「もう一度」のボタン。各映像の最初の場面(data-welcome)を見終えていたら、迎え入れの場面から見直す */
function replayFromButton(root: Element | null | undefined) {
  const no = Number(root?.getAttribute('data-welcome') ?? 0);
  if (no && ended(root)) playWelcome(no);
  else replayScene();
}
/** 最初の場面だけ、見終えたあとの「もう一度」が迎え入れの場面から始まる。枠の data-welcome に付ける */
export const welcomeOf = (lesson: number | undefined, scene: number) => (lesson && scene === 0 && hasTouch(lesson) ? lesson : undefined);

// 映像(data-shell の中のキャンバス)を押すと 一時停止 ⇄ 再生(見終えていれば、その場面を最初から)。真ん中に記号を一瞬出す
window.addEventListener('canvas-tap', (e) => {
  const c = (e as CustomEvent<HTMLCanvasElement>).detail;
  if (!c?.closest('[data-shell]')) return;
  if (ended(c.closest('[data-shell]'))) replayScene();
  else setPaused(!PAUSED);
  const box = c.parentElement;
  if (!box) return;
  const f = document.createElement('div');
  f.textContent = PAUSED ? '❚❚' : '▶';
  f.setAttribute('aria-hidden', 'true');
  f.className =
    'pointer-events-none absolute left-1/2 top-1/2 z-[6] flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink/55 text-2xl text-white transition-all duration-500';
  box.appendChild(f);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      f.style.opacity = '0';
      f.style.transform = 'translate(-50%, -50%) scale(1.4)';
    }),
  );
  setTimeout(() => f.remove(), 600);
});

/** 場面の中の再生位置を移す(p は 0〜1)。映像の部品(useShow・Stage3)が受け取る */
export function seekScene(p: number) {
  window.dispatchEvent(new CustomEvent('seek-scene', { detail: p }));
}

/**
 * 場面の番号ボタン(戻る・次へ の間)。押すとその場面へ飛ぶ。
 * いまの場面は塗りつぶし、見た場面は薄い色、まだの場面は枠だけ。lab を渡すと最後の場面をその字で(実験室は「実」、計算へは「計」)。
 */
export function SceneDots(props: { total: number; scene: number; onScene: (n: number) => void; lab?: string }) {
  const { total, scene } = props;
  const labName = props.lab === '計' ? '計算' : '実験室';
  return (
    <>
    <select
      value={scene}
      onChange={(e) => props.onScene(Number(e.target.value))}
      aria-label="場面を選ぶ"
      className="num h-11 max-w-full rounded-lg border border-studio-600 bg-studio-900 px-2 text-sm font-bold sm:hidden"
    >
      {Array.from({ length: total }, (_, i) => (
        <option key={i} value={i}>
          {props.lab && i === total - 1 ? `${labName}(${i + 1} / ${total})` : `場面 ${i + 1} / ${total}`}
        </option>
      ))}
    </select>
    <div className="hidden flex-wrap items-center justify-center gap-1 sm:flex">
      {Array.from({ length: total }, (_, i) => {
        const isLab = !!props.lab && i === total - 1;
        const cls =
          i === scene
            ? 'border-comp bg-comp text-white'
            : i < scene
              ? 'border-comp/30 bg-comp/15 text-comp'
              : 'border-studio-600 bg-studio-950 text-ink-dim';
        return (
          <button
            key={i}
            type="button"
            onClick={() => props.onScene(i)}
            aria-current={i === scene ? 'step' : undefined}
            aria-label={isLab ? (props.lab === '計' ? '計算へ' : '実験室へ') : `場面 ${i + 1} へ`}
            className={`num flex h-8 w-8 items-center justify-center rounded-full border text-[12px] font-bold leading-none ${cls}`}
          >
            {isLab ? props.lab : i + 1}
          </button>
        );
      })}
    </div>
    </>
  );
}

/**
 * 映像の下端の、場面の動きの進み具合のバー(動画プレーヤーと同じ位置。映像の枠の中に置く)。
 * 丸いつまみを押す = 一時停止と再生の切り替え。つまみをドラッグ = 再生位置を移して、離した所で一時停止。
 * バーのほかの所を押す = そこへ飛ぶ(再生・停止はそのまま)。
 */
export function ClipBar() {
  const g = useRef<{ x: number; moved: boolean; onKnob: boolean } | null>(null);
  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
  };
  return (
    <div
      data-clip-track
      role="slider"
      tabIndex={0}
      aria-label="この場面の再生位置(スペースキーで一時停止・再生、左右の矢印キーで移動)"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      className="absolute inset-x-0 bottom-0 z-[7] h-9 cursor-pointer touch-none transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-comp"
      style={{ opacity: 0, pointerEvents: 'none' }}
      onKeyDown={(e) => {
        const now = Number(e.currentTarget.getAttribute('aria-valuenow') ?? 0) / 100;
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          const root = e.currentTarget.closest('[data-shell]');
          if (ended(root)) replayFromButton(root);
          else setPaused(!isPaused());
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          setPaused(true);
          seekScene(Math.max(0, Math.min(1, now + (e.key === 'ArrowLeft' ? -0.1 : 0.1))));
        } else if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault();
          setPaused(true);
          seekScene(e.key === 'Home' ? 0 : 1);
        }
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const knob = e.currentTarget.querySelector<HTMLElement>('[data-clip-knob]');
        const kr = knob?.getBoundingClientRect();
        const onKnob = !!kr && Math.abs(e.clientX - (kr.left + kr.width / 2)) < 18;
        g.current = { x: e.clientX, moved: false, onKnob };
      }}
      onPointerMove={(e) => {
        const st = g.current;
        if (!st) return;
        if (!st.moved && Math.abs(e.clientX - st.x) > 5) {
          st.moved = true;
          setPaused(true);
        }
        if (st.moved) seekScene(at(e));
      }}
      onPointerUp={(e) => {
        const st = g.current;
        g.current = null;
        if (!st || st.moved) return; // ドラッグは離した所で一時停止のまま
        const root = e.currentTarget.closest('[data-shell]');
        if (st.onKnob && ended(root)) replayFromButton(root);
        else if (st.onKnob) setPaused(!isPaused());
        else seekScene(at(e));
      }}
      onPointerCancel={() => (g.current = null)}
    >
      <div className="absolute inset-x-0 bottom-[11px] h-[7px] bg-studio-700/70">
        <div data-clip-bar className="h-full bg-comp" style={{ width: '0%' }} />
      </div>
      <div
        data-clip-knob
        className="pointer-events-none absolute bottom-[14.5px] flex h-7 w-7 translate-y-1/2 -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-comp bg-white text-[10px] font-bold leading-none text-comp shadow"
        style={{ left: '0%' }}
      />
    </div>
  );
}

/** 最初の場面を見終えたら映像の上に出すボタン: もう一度(迎え入れの場面から) */
export function EndCard({ no }: { no?: number }) {
  if (!no) return null;
  return (
    <div className="end-card absolute bottom-[70px] left-2 z-[8] flex gap-1.5 sm:bottom-10 sm:left-4">
      <button type="button" onClick={() => playWelcome(no)} className="flex min-h-11 items-center rounded-xl border border-studio-600 bg-white/95 px-3 text-[13px] whitespace-nowrap sm:px-4 sm:text-sm font-bold text-ink shadow">
        ↻ もう一度
      </button>
    </div>
  );
}

/** テロップの右に出す札。押すとその場面を最初から再生する */
export function ClipLabel() {
  return (
    <button
      type="button"
      data-clip-label
      onClick={(e) => replayFromButton(e.currentTarget.closest('[data-shell]'))}
      className="pointer-events-auto shrink-0 rounded-full border border-studio-600 bg-white/90 px-2 py-0.5 text-[11px] font-bold tracking-normal text-ink-dim data-[done=1]:border-green-600 data-[done=1]:text-green-700"
      style={{ visibility: 'hidden' }}
    />
  );
}

/**
 * 映像の上端の見出しの箱: 「04 / 10 — 場面名」と再生の札 → 見出し → 説明文(時間で変わる。capRef)。
 * 映像に重ねるカードはこの下(--hdr)から置き、3D の絵はこの高さの分だけ下へずらす(kit.ts の HeaderFit)。
 */
export function VideoHeader(props: { scene: number; total: number; kicker: string; head: string; capRef: RefObject<HTMLParagraphElement | null> }) {
  const { scene, total } = props;
  return (
    <div
      key={scene}
      data-hdr
      className="telop pointer-events-none absolute inset-x-0 top-0 z-[6] bg-gradient-to-b from-studio-950 via-studio-950/90 to-transparent px-3 pb-2 pt-3 sm:px-5 sm:pb-3 sm:pt-4"
      aria-live="polite"
    >
      <p className="flex items-center justify-between gap-2 text-[12px] font-bold tracking-[0.2em] text-comp sm:text-sm">
        <span className="min-w-0 truncate">
          {String(scene + 1).padStart(2, '0')}
          <span className="opacity-60"> / {String(total).padStart(2, '0')}</span> — {props.kicker}
        </span>
        <ClipLabel />
      </p>
      <p className="jp mt-0.5 border-l-4 border-comp pl-2.5 text-[19px] font-bold leading-snug sm:text-[28px]">{props.head}</p>
      <p
        ref={props.capRef}
        className="jp mt-1 min-h-[2.75em] text-[15px] font-bold leading-snug text-ink transition-opacity duration-300 sm:min-h-[1.4em] sm:text-xl"
        style={{ opacity: 0 }}
      />
    </div>
  );
}

export interface SceneText {
  kicker: string;
  head: string;
  body: string;
}

/**
 * 3D の舞台を作って毎フレーム動かす。canvasRef を <canvas> に、capRef を説明文の <p> に付ける。
 * onFrame は描いた直後に呼ばれる(画面の数字を更新するのに使う)。
 */
export function useShow<T extends ShowBase>(make: (c: HTMLCanvasElement) => T, onFrame?: (show: T) => void) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const capRef = useRef<HTMLParagraphElement>(null);
  const show = useRef<T | null>(null);
  const cb = useRef(onFrame);
  cb.current = onFrame;
  useEffect(() => {
    const s = make(canvasRef.current!);
    show.current = s;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // 最初のコマは now が last より前になりうる
      last = now;
      // 隠れているあいだ(「式と Q&A」を開いている間)は描かない
      if (!canvasRef.current?.clientWidth) {
        raf = requestAnimationFrame(tick);
        return;
      }
      s.paused = PAUSED;
      s.frame(dt);
      const el = capRef.current;
      if (el && el.textContent !== s.caption) {
        el.textContent = s.caption;
        el.style.opacity = s.caption ? '1' : '0';
      }
      cb.current?.(s);
      updateClip(canvasRef.current?.closest('[data-shell]') ?? null, s.clip());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const onReplay = () => {
      s.clock = 0;
    };
    const onSeek = (e: Event) => {
      // 見えている映像だけ(補足ページの図などは動かさない)
      if (canvasRef.current?.closest('[data-shell]')) s.seek((e as CustomEvent<number>).detail);
    };
    window.addEventListener('replay-scene', onReplay);
    window.addEventListener('seek-scene', onSeek);
    return () => {
      window.removeEventListener('replay-scene', onReplay);
      window.removeEventListener('seek-scene', onSeek);
      cancelAnimationFrame(raf);
      s.dispose();
      show.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { canvasRef, capRef, show };
}

/** 番組仕立ての枠: 映像+見出しのテロップ、語り、横の欄、進行のボタン、最後の実験室 */
export function StoryShell(props: {
  scene: number;
  /** 場面の数(実験室を含む) */
  total: number;
  text: SceneText;
  onScene: (n: number) => void;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  capRef: RefObject<HTMLParagraphElement | null>;
  /** 映像の上に重ねる物 */
  overlay?: ReactNode;
  /** 操作中もスマホで映像を残す */
  pinVideo?: boolean;
  /** 語りの下に置く欄 */
  side?: ReactNode;
  /** 最後の場面(実験室)で下に出す操作 */
  lab?: ReactNode;
  hint?: string;
  note?: string;
  /** 最後の場面へ進むボタンの文(既定は「実験室へ ▶」) */
  labLabel?: string;
  /** 映像の番号(到達目標・まとめ・次の映像を出す) */
  lesson?: number;
}) {
  const { scene, total, text } = props;
  const isLab = scene === total - 1;
  const labHere = isLab && !!props.lab;
  const pinned = labHere || props.pinVideo;
  const frac = (scene + 1) / total;
  const welcome = welcomeOf(props.lesson, scene);
  // 場面が変わったら再生に戻す
  useEffect(() => setPaused(false), [scene]);
  // 進み具合を App に知らせる(ナビのメーターと「映像に戻る」の表示に使う)
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('scene-change', { detail: { scene, total } }));
  }, [scene, total]);
  return (
    <div className="mt-1 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0" data-shell data-welcome={welcome}>
      {/* 実験室では操作を映像のすぐ横に置く: PC は右の欄(広め)、スマホは映像を上に留めて、その下で操作を送る */}
      <div className={`grid gap-2 lg:gap-3 ${labHere ? 'lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'}`}>
        <div data-vbox className={`relative overflow-hidden rounded-2xl border border-studio-600 bg-studio-950 ${pinned ? 'max-lg:sticky max-lg:top-0 max-lg:z-10' : ''}`}>
          <canvas ref={props.canvasRef} className={`block w-full lg:h-[72dvh] ${labHere ? 'h-[34dvh] min-h-[220px]' : pinned ? 'h-[40dvh] min-h-[270px]' : 'h-[48dvh] min-h-[320px]'}`} />
          <ClipBar />
          {/* 上: 場面の番号と題、その下に説明文。カードはこの下(--hdr)から置く */}
          <VideoHeader scene={scene} total={total} kicker={text.kicker} head={text.head} capRef={props.capRef} />
          <EndCard no={welcome} />
          <ViewControls />
          {props.overlay}
        </div>

        {/* PC では映像と同じ高さの欄にし、進行のボタンをその下端に固定する(中身が長ければ欄の中で送る) */}
        <div className="flex min-w-0 flex-col gap-2 lg:h-[72dvh] lg:gap-3 lg:overflow-y-auto lg:pr-1">
          {/* 実験室では操作と数値を先頭に(映像と一緒に見えるように)、語りはその下 */}
          {labHere && <div className="@container">{props.lab}</div>}
          <p key={`b${scene}`} className={`telop rounded-xl bg-studio-800/70 px-3 py-2 leading-relaxed text-ink sm:px-4 ${labHere ? 'text-[13px]' : 'text-[14px] sm:py-3 sm:text-base'}`}>
            <Rich text={text.body} />
          </p>
          {scene === 0 && props.lesson && <LessonGoals no={props.lesson} />}
          {props.side}
          {props.hint && (
            <p className="px-1 text-[11px] text-ink-dim">
              {props.hint}(<Term id="amp">誇張について</Term>)
            </p>
          )}
          {!isLab && (
            <p className="px-1 text-xs">
              <button onClick={() => openFormulas('式の導出')} className="font-bold text-comp underline">
                式の導出・質問と回答を読む(補足)
              </button>
              <span className="text-ink-dim"> … 読んだら「映像に戻る」でこの場面へ</span>
            </p>
          )}
          <div className="fixed inset-x-0 bottom-0 z-20 mt-auto flex items-center gap-2 border-t border-studio-700 bg-studio-950/95 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur lg:sticky lg:z-10 lg:border-t-0 lg:mx-0 lg:px-0 lg:pt-2 lg:pb-0">
            <button
              onClick={() => props.onScene(scene - 1)}
              disabled={scene === 0}
              className="h-12 whitespace-nowrap rounded-xl border border-studio-600 px-4 text-sm font-bold text-ink-dim disabled:opacity-30"
            >
              ◀ 戻る
            </button>
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1" aria-label={`場面 ${scene + 1} / ${total}(${Math.round(frac * 100)}%)`}>
              <SceneDots total={total} scene={scene} onScene={props.onScene} lab={props.lab === undefined ? undefined : props.labLabel?.startsWith('計算') ? '計' : '実'} />
              <span className="num hidden text-[11px] font-bold leading-none text-ink-dim sm:inline">
                {scene + 1} / {total} ・ {Math.round(frac * 100)}%
              </span>
            </div>
            {isLab ? (
              props.lesson && LESSONS[props.lesson] ? (
                <button onClick={() => openNextChapter(props.lesson!)} className="h-12 whitespace-nowrap rounded-xl bg-comp px-4 text-base font-bold text-studio-950">
                  次の章へ ▶
                </button>
              ) : (
                <button onClick={() => props.onScene(0)} className="h-12 whitespace-nowrap rounded-xl border border-studio-600 px-4 text-sm font-bold">
                  最初から見る
                </button>
              )
            ) : (
              <button data-next onClick={() => props.onScene(scene + 1)} className="h-12 whitespace-nowrap rounded-xl bg-comp px-6 text-base font-bold text-studio-950">
                {scene === total - 2 ? (props.labLabel ?? '実験室へ ▶') : '次へ ▶'}
              </button>
            )}
          </div>
        </div>
      </div>
      {isLab && props.lesson && <LessonWrap no={props.lesson} onRestart={() => props.onScene(0)} />}
      {props.note && (
        <details className="mt-4 px-1 text-xs leading-relaxed text-ink-dim">
          <summary className="cursor-pointer py-1 text-sm font-bold">計算の前提を見る</summary>
          {props.note}
        </details>
      )}
    </div>
  );
}

/** 実験室のスライダー */
export function LabSlider(props: {
  label: string;
  /** 押すと説明が出る用語の id */
  term?: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  show: string;
  color: string;
  /** はじめの値(渡すと「はじめの何倍か」を添える) */
  base?: number;
  /** スライダーの値そのものでない量で「何倍か」を出すとき: [いまの値, はじめの値] */
  times?: [number, number];
  onChange: (v: number) => void;
}) {
  return (
    <label className="mt-1.5 block first:mt-0">
      {/* 値が入りきらない狭い欄では、値だけ次の行の右へ送る(ヒントは幅 0 から伸ばすので行を増やさない) */}
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="shrink-0 text-sm font-bold">{props.term ? <Term id={props.term}>{props.label}</Term> : props.label}</span>
        {props.hint && <span className="min-w-0 flex-[1_1_0] truncate text-[11px] text-ink-dim" title={props.hint}>{props.hint}</span>}
        <span className="num ml-auto shrink-0 text-base font-bold" style={{ color: props.color }}>
          {props.show}
          {props.times ? <Times v={props.times[0]} base={props.times[1]} /> : <Times v={props.value} base={props.base} />}
        </span>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        style={{ ['--thumb' as string]: props.color }}
      />
    </label>
  );
}

export function Card(props: { title?: string; children: ReactNode; onReset?: () => void }) {
  return (
    <div className="rounded-2xl border border-studio-600 bg-studio-900 p-3">
      {(props.title || props.onReset) && (
        <div className="mb-1 flex items-center gap-2">
          {props.title && <h3 className="min-w-0 flex-1 text-sm font-bold">{props.title}</h3>}
          {props.onReset && <ResetButton onClick={props.onReset} />}
        </div>
      )}
      {props.children}
    </div>
  );
}

/** 実験室のスライダー・選択を初期値に戻すボタン */
export function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="ml-auto h-8 shrink-0 whitespace-nowrap rounded-lg border border-studio-600 px-2 text-xs font-bold text-comp">
      ↺ 初期値に戻す
    </button>
  );
}

/** 実験室の数値を小さな札で並べる(映像・スライダーと一緒に見えるように)。big で目立たせる */
export function Readout(props: { items: { label: ReactNode; value: ReactNode; color?: string; big?: boolean; times?: [number, number] }[]; cols?: 2 | 3 | 4 }) {
  const cols = props.cols ?? 2;
  return (
    <dl className={`mt-2 grid gap-1.5 ${cols === 4 ? 'grid-cols-2 @md:grid-cols-4' : cols === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {props.items.map((it, i) => (
        <div key={i} className={`min-w-0 rounded-lg px-2 py-1 ${it.big ? 'bg-gold/10 ring-1 ring-gold/40' : 'bg-studio-800/70'}`}>
          <dt className="truncate text-[11px] leading-tight text-ink-dim">{it.label}</dt>
          <dd className={`num font-bold leading-tight ${it.big ? 'text-xl text-gold' : 'text-base'}`} style={it.color ? { color: it.color } : undefined}>
            {it.value}
            {it.times && <Times v={it.times[0]} base={it.times[1]} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** 実験室の説明・前提を畳んでおく(操作と数値を先に見せる) */
export function LabMore(props: { label?: string; children: ReactNode }) {
  return (
    <details className="mt-2 text-xs leading-relaxed text-ink-dim">
      <summary className="cursor-pointer py-0.5 font-bold text-comp">{props.label ?? '数値の説明を開く'}</summary>
      <div className="mt-1 space-y-1">{props.children}</div>
    </details>
  );
}

/** 映像の横に出す、式の積み上げ(導出の段) */
/** 式の積み上げの札。各行の3つ目は「式と Q&A」の節の id(式の横に「導き方」のリンクを出す) */
export function Steps(props: { title: string; steps: ([string, string] | [string, string, string])[]; note?: string }) {
  return (
    <div className="rounded-xl border border-studio-700 bg-studio-900 px-3 py-2">
      <p className="text-xs font-bold text-ink-dim">{props.title}</p>
      <ol className="mt-1 space-y-1">
        {props.steps.map(([lab, tex, id], i) => (
          <li key={i} className="flex items-center gap-2">
            {lab && <span className="w-20 shrink-0 text-[11px] font-bold leading-tight text-comp">{lab}</span>}
            <FitTex className="flex-1 text-[15px]">{tex}</FitTex>
            {id && <DeriveLink id={id} />}
          </li>
        ))}
      </ol>
      {props.note && <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">{props.note}</p>}
    </div>
  );
}

/** 柱・板の色の凡例(応力の色: 圧縮 = 青、引張 = オレンジ、降伏 = 赤)。tens = false で引張を出さない */
export function StressLegend({ tens = true, note }: { tens?: boolean; note?: string }) {
  const chip = (color: string, id: string, extra: string) => (
    <span className="flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      <span>
        <Term id={id} />
        {extra}
      </span>
    </span>
  );
  return (
    <div className="rounded-xl border border-studio-700 px-3 py-2 text-xs">
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        {chip('#1d4ed8', 'comp', '(濃いほど強い)')}
        {tens && chip('#ea580c', 'tens', '')}
        {chip('#e11d48', 'yield', '')}
      </p>
      {note && <p className="mt-1 text-ink-dim">{note}</p>}
    </div>
  );
}
