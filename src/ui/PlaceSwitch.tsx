/** 題を押すと開く、ほかのページへの切りかえ。行き先の表は、ビルドのときに PLACES_FILE で渡す(無ければ出さない) */
import { useEffect, useId, useRef, useState } from 'react';

interface Place {
  site: string;
  lead: string;
  url: string;
  /** 絵と、見せる所(object-position) */
  pic?: string;
  at?: string;
  /** このページ */
  here?: boolean;
  /** 全体の一覧(いちばん下に、分けて出す) */
  all?: boolean;
}
declare const __PLACES__: { trial?: boolean; list: Place[] };

export const PLACES = __PLACES__.list;
/** 試し見の版(配るアドレスが無いので、共有を出さない。行き先は、新しい画面で開く) */
export const TRIAL = !!__PLACES__.trial;
export const OPEN = TRIAL ? { target: '_blank', rel: 'noopener' } : {};

export function PlaceSwitch() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  const jp = { wordBreak: 'auto-phrase', textWrap: 'balance' } as object;
  const name = PLACES.find((p) => p.here)?.site ?? '座屈ラボ';
  return (
    <div ref={box} className="relative">
      <h1 className="font-bold">
        <button
          ref={button}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={id}
          aria-label={`${name}。ほかのラボに切りかえる`}
          className={`flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-1 text-left transition-colors ${open ? 'border-ink bg-studio-800' : 'border-studio-600 bg-studio-900 hover:border-ink-dim'}`}
        >
          <span className="block text-base font-bold leading-tight sm:text-lg">{name}</span>
          <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 text-comp transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 9 7 7 7-7" />
          </svg>
        </button>
      </h1>
      {open && (
        <nav id={id} aria-label="ラボの切りかえ" className="absolute left-0 top-full z-50 mt-2 max-h-[calc(100dvh-80px)] w-[min(700px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-studio-600 bg-studio-900 p-2 shadow-xl shadow-black/20">
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {PLACES.map((p) => {
              const row = (
                <>
                  {p.pic && <img src={p.pic} alt="" width={1248} height={300} className="h-16 w-24 shrink-0 rounded-lg object-cover" style={{ objectPosition: p.at }} />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold leading-tight" style={jp}>
                      {p.site}
                      {p.here && <span className="ml-1.5 inline-block rounded-full bg-comp px-2 py-0.5 align-[1px] text-[10px] text-white">いまここ</span>}
                    </span>
                    <span className="mt-1 block text-[12px] leading-snug text-ink-dim" style={jp}>{p.lead}</span>
                  </span>
                </>
              );
              return (
                <li key={p.site} className={p.all ? 'border-t border-studio-600 pt-1.5 sm:col-span-2' : ''}>
                  {p.here ? (
                    <span aria-current="page" className="flex items-center gap-3 rounded-xl bg-comp/8 p-1.5">
                      {row}
                    </span>
                  ) : (
                    <a href={p.url} {...OPEN} className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-studio-800">
                      {row}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
