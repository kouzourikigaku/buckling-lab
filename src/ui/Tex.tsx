import katex from 'katex';
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useGlossary } from './glossary.tsx';
import { tagSymbols } from './symbols.ts';
import type { SymOverride } from './symbols.ts';

/** 記号の読み替え(例: 曲げの話では R = 曲がりの半径)。内側ほど優先 */
const SymCtx = createContext<SymOverride>({});
export function SymScope({ over, children }: { over: SymOverride; children: ReactNode }) {
  const parent = useContext(SymCtx);
  const v = useMemo(() => ({ ...parent, ...over }), [parent, over]);
  return <SymCtx.Provider value={v}>{children}</SymCtx.Provider>;
}

/** 式を描く。応力・許容値などの記号は押すと説明が出る(\htmlData で印を付ける) */
function useKatex(tex: string, block: boolean) {
  const over = useContext(SymCtx);
  return useMemo(
    () =>
      katex.renderToString(tagSymbols(tex, over), {
        displayMode: block,
        throwOnError: false,
        strict: false,
        trust: (c) => c.command === '\\htmlData',
      }),
    [tex, block, over],
  );
}
/** 押せる範囲のはみ出し(px)。細い字・小さな添字でも押しやすいように */
const padOf = (fs: number) => ({ x: Math.max(8, fs * 0.45), y: Math.max(10, fs * 0.6) });

/** 記号の範囲 = 添字・上付き・飾り(バー・ハット)まで含めた、中身の矩形の和 */
function boxOf(el: HTMLElement) {
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  for (const n of [el, ...el.querySelectorAll<HTMLElement>('*')]) {
    for (const q of n.getClientRects()) {
      if (q.width <= 0 || q.height <= 0) continue;
      l = Math.min(l, q.left);
      t = Math.min(t, q.top);
      r = Math.max(r, q.right);
      b = Math.max(b, q.bottom);
    }
  }
  return l === Infinity ? null : { l, t, r, b };
}

/** 押した物が、式とは別の、上に重なる層(画面に固定したバーなど)の中か */
function covered(t: Element, root: Element) {
  if (root.contains(t) || t.contains(root)) return false;
  for (let e: Element | null = t; e && e !== document.body; e = e.parentElement) {
    const p = getComputedStyle(e).position;
    if (p === 'fixed' || p === 'sticky') return !e.contains(root);
  }
  return false;
}

/**
 * 押した所にいちばん近い記号を探す(ページの中の式をすべて見る)。字の上でなくても、
 * はみ出しの範囲に入れば拾い、いくつも入るときは最も近い記号(同じ近さなら中心の近い方)。
 * ボタン・リンク・入力欄(スライダーなど)の上では何もしない(そちらの動きを優先)。
 */
function symAt(target: EventTarget | null, x: number, y: number): HTMLElement | null {
  const t = target instanceof Element ? target : null;
  if (!t || t.closest('button, a, input, select, textarea, [role="button"]')) return null;
  // 説明のポップアップが開いている間は、その中の式だけ(後ろの式は押せない)
  const modal = document.querySelector('[aria-modal="true"]');
  if (modal && !modal.contains(t)) return null;
  const direct = t.closest<HTMLElement>('.katex [data-sym]');
  if (direct) return direct;
  let best: HTMLElement | null = null;
  let bestD = Infinity;
  let bestC = Infinity;
  for (const root of document.querySelectorAll<HTMLElement>('.tex-root')) {
    const rr = root.getBoundingClientRect();
    if (!rr.width || !rr.height) continue;
    const fs = parseFloat(getComputedStyle(root).fontSize) || 16;
    const pad = padOf(fs);
    // 分数の分子・分母や上付きは、式の箱の外へはみ出して描かれるので、ここでは広めに見て、判定は記号ごとの範囲で行う
    const m = fs * 1.5 + pad.y;
    if (x < rr.left - m || x > rr.right + m || y < rr.top - m || y > rr.bottom + m) continue;
    if (root.closest('button, a')) continue;
    if (modal && !modal.contains(root)) continue;
    if (covered(t, root)) continue;
    for (const el of root.querySelectorAll<HTMLElement>('[data-sym]')) {
      const q = boxOf(el);
      if (!q) continue;
      const dx = Math.max(q.l - x, 0, x - q.r);
      const dy = Math.max(q.t - y, 0, y - q.b);
      if (dx > pad.x || dy > pad.y) continue;
      const d = Math.hypot(dx, dy);
      const c = Math.hypot(x - (q.l + q.r) / 2, y - (q.t + q.b) / 2);
      if (d < bestD - 0.5 || (Math.abs(d - bestD) <= 0.5 && c < bestC)) {
        best = el;
        bestD = d;
        bestC = c;
      }
    }
  }
  return best;
}

/**
 * 式の記号を押すと説明を開く仕組み(アプリに1つ置く)。押す場所は字の上でなくてもよく、近くを押せば
 * いちばん近い記号が開く。マウスでは、押せば開く記号を薄く色づけて示す。
 */
export function SymHits() {
  const open = useGlossary();
  useEffect(() => {
    let hot: HTMLElement | null = null;
    const setHot = (el: HTMLElement | null) => {
      if (hot === el) return;
      hot?.classList.remove('sym-hot');
      el?.classList.add('sym-hot');
      hot = el;
    };
    const onClick = (e: globalThis.MouseEvent) => {
      if (e.button !== 0) return;
      const el = symAt(e.target, e.clientX, e.clientY);
      if (!el) return;
      e.stopPropagation();
      e.preventDefault();
      setHot(null);
      open(el.dataset.sym!);
    };
    let raf = 0;
    let last: globalThis.PointerEvent | null = null;
    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      last = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (last) setHot(symAt(last.target, last.clientX, last.clientY));
      });
    };
    // 先に受け取って、式のまわりを押したときに下の物(映像の一時停止など)が動かないようにする
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
      setHot(null);
    };
  }, [open]);
  return null;
}

export function Tex({ children, block = false }: { children: string; block?: boolean }) {
  const html = useKatex(children, block);
  return <span className="tex-root" dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * 幅に収まるよう文字を縮めて表示する式(スクロールバーを出さない)。
 * 縮めるのは 0.6 倍まで。それでも入らない式は、式そのものを短くする。
 */
export function FitTex({ children, block = false, className = '' }: { children: string; block?: boolean; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const html = useKatex(children, false);
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      if (!o.clientWidth) return;
      i.style.fontSize = '1em';
      const w = i.scrollWidth;
      const s = w > o.clientWidth ? Math.max(0.52, (o.clientWidth - 2) / w) : 1;
      i.style.fontSize = `${s}em`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(o);
    // 式の書体が後から届くと幅が変わるので、もう一度合わせる
    document.fonts?.addEventListener('loadingdone', fit);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener('loadingdone', fit);
    };
  }, [html]);
  return (
    <div ref={outer} className={`min-w-0 ${block ? 'py-1 text-center' : ''} ${className}`}>
      <span ref={inner} className="tex-root inline-block whitespace-nowrap py-0.5 align-middle" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
