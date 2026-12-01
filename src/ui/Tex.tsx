import katex from 'katex';
import { createContext, useContext, useLayoutEffect, useMemo, useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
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
/** 記号を押したら説明を開く。式がボタンやリンクの中にあるときは、そちらの動きを優先する */
function useSymClick() {
  const open = useGlossary();
  return (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-sym]');
    if (!el || el.closest('button, a')) return;
    e.stopPropagation();
    e.preventDefault();
    open(el.dataset.sym!);
  };
}

export function Tex({ children, block = false }: { children: string; block?: boolean }) {
  const html = useKatex(children, block);
  const onClick = useSymClick();
  return <span onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * 幅に収まるよう文字を縮めて表示する式(スクロールバーを出さない)。
 * 縮めるのは 0.6 倍まで。それでも入らない式は、式そのものを短くする。
 */
export function FitTex({ children, block = false, className = '' }: { children: string; block?: boolean; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const html = useKatex(children, false);
  const onClick = useSymClick();
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      if (!o.clientWidth) return;
      i.style.fontSize = '1em';
      const w = i.scrollWidth;
      const s = w > o.clientWidth ? Math.max(0.6, (o.clientWidth - 2) / w) : 1;
      i.style.fontSize = `${s}em`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(o);
    return () => ro.disconnect();
  }, [html]);
  return (
    <div ref={outer} className={`min-w-0 ${block ? 'py-1 text-center' : ''} ${className}`}>
      <span ref={inner} onClick={onClick} className="inline-block whitespace-nowrap py-0.5 align-middle" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
