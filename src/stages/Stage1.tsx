import { useRef, useState } from 'react';
import { H_GAIN, Stage1Show } from '../three/stage1.ts';
import type { LabState } from '../three/stage1.ts';
import { Card, DeriveLink, LabMore, LabSlider, Readout, StoryShell, openDerivation, setPaused, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, Tex } from '../ui/Tex.tsx';

const GAIN = Math.round(H_GAIN);

const SCENES: SceneText[] = [
  {
    kicker: 'ふしぎ',
    head: '同じ定規が、向きで別物になる',
    body: '定規は、平らな向きなら簡単にしなります。立てると、同じ力でもびくともしない。その差は約 225 倍。材料も量も同じなのに、なぜでしょう。',
  },
  {
    kicker: '曲がるとは',
    head: '曲がるとは、外が伸びて内が縮むこと',
    body: '曲げると、外側は伸び、内側は縮みます。真ん中の高さ(紫の面)だけは長さが変わりません。この線を中立軸と呼びます。伸び縮みは、中立軸から離れるほど大きい。',
  },
  {
    kicker: 'バネで見る',
    head: '伸び縮みするなら、バネの束で考えられる',
    body: 'さっきの太い棒から、真ん中の薄い一切れを取り出し、中の鋼の細い1本1本をバネに見立てます。曲がると、上のバネは伸びて引き戻し、下のバネは縮んで押し返す。これが曲げに抵抗する「踏ん張り」の正体です。',
  },
  {
    kicker: 'テコ',
    head: '遠いバネは、2回おいしい',
    body: '遠いバネほど大きく伸び縮みして、強い力を出す。しかも腕が長いので、よく効く。効き目は距離の2乗。3倍遠ければ9倍です。',
  },
  {
    kicker: '3乗',
    head: '高さを2倍にすると、踏ん張りは8倍',
    body: '高さを2倍にすると、バネの数・伸び縮み・腕の長さが、それぞれ2倍。2×2×2 で8倍です。幅を2倍にしても、2倍にしかなりません。',
  },
  {
    kicker: 'だから H形',
    head: '鉄は、真ん中から遠くに置くほど効く',
    body: `真ん中の鉄は、曲げにはあまり効きません。そこで上下の端へ移すと、同じ量の鉄で踏ん張りは約${GAIN}倍。これが H形鋼の形です。ただし薄くしすぎると、別の問題が起きます(映像5)。`,
  },
  {
    kicker: '式にする',
    head: '曲げに抵抗する力 = 硬さ × 形 × 曲がり具合',
    body: 'ここまでを1行にした式です。E は材料の硬さ、I は形の踏ん張りやすさ、1/ρ は曲がり具合。棒の曲げにくさは E × I で決まり、それに曲がり具合を掛けたものが、曲げに抵抗する力 M です。記号を押すと、その記号の絵だけを映します。',
  },
  {
    kicker: '実験室',
    head: '断面の形を変えて、曲げてみる',
    body: '幅と高さを変えて、踏ん張りの変わり方を確かめましょう。強く曲げると、縁から赤くなります(降伏。映像3 で詳しく)。',
  },
];

const TERMS = [
  { tex: 'E', name: 'ヤング係数', plain: '材料の硬さ(バネ1本の硬さ)' },
  { tex: 'I', name: '断面二次モーメント', plain: '断面の踏ん張りやすさ(バネの並び方)' },
  { tex: String.raw`\dfrac{1}{\rho}`, name: '曲率', plain: '曲がり具合(ρ は曲がりの半径)。式と Q&A では、たわみ y を2回微分した y″ で表す' },
];

/** 実験室の初期値 */
const LAB1_0: LabState = { b: 100, h: 150, k: 0.006 };

/** 記号の札と式のまとめで使う、短い言い方 */
const SHORT = ['材料の硬さ', '断面の形', '曲がり具合'];

const GLOW = { color: '#6d28d9', textShadow: '0 0 18px rgb(124 58 237 / 0.55), 0 0 2px rgb(255 255 255 / 0.9)' };

/**
 * 式の場面の記号の登場を、場面の時計(t 秒)に合わせて毎フレーム書く(一時停止・再生位置の移動にもついていく)。
 * data-at = 出始める秒、data-from = "x,y"(px、そこから滑り込む)、data-pop = 小さい所から弾んで大きくなる
 */
function animateFormula(root: HTMLElement | null, t: number) {
  if (!root) return;
  root.querySelectorAll<HTMLElement>('[data-at]').forEach((el) => {
    const p = Math.max(0, Math.min(1, (t - Number(el.dataset.at)) / 0.55));
    const e = 1 - (1 - p) ** 3;
    const [fx, fy] = (el.dataset.from ?? '0,0').split(',').map(Number);
    const c1 = 1.70158;
    const back = 1 + (c1 + 1) * (p - 1) ** 3 + c1 * (p - 1) ** 2;
    let sc = el.dataset.pop !== undefined ? 0.3 + 0.7 * back : 1;
    let dx = fx * (1 - e);
    let dy = fy * (1 - e);
    if (el.dataset.fly !== undefined) {
      // 映像の真ん中に大きく現れ、少し置いてから、自分の置き場所(左下)へ小さくなって収まる
      const big = Math.min(2.6, (root.clientWidth * 0.5) / Math.max(1, el.offsetWidth));
      const m = Math.max(0, Math.min(1, (t - 2.0) / 0.7));
      const k = m * m * (3 - 2 * m);
      const cx = root.clientWidth / 2 - (el.offsetLeft + el.offsetWidth / 2);
      const cy = root.clientHeight * 0.56 - (el.offsetTop + el.offsetHeight / 2);
      dx = cx * (1 - k);
      dy = cy * (1 - k);
      sc *= big + (1 - big) * k;
    }
    el.style.opacity = String(e);
    el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sc.toFixed(3)})`;
  });
}

/** 式のまとめの1つの柱: 記号と、その下の意味 */
function Col({ tex, label, at, from = '0,0', pop = false, op = false }: { tex: string; label?: string; at: number; from?: string; pop?: boolean; op?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <div data-at={at} data-from={from} data-pop={pop ? '' : undefined} className="flex h-[2em] items-center" style={op ? { color: '#1f2a44' } : GLOW}>
        <Tex>{tex}</Tex>
      </div>
      {label && (
        <span data-at={3.3} className="mt-0.5 whitespace-nowrap text-[10px] font-bold leading-tight text-ink-dim sm:text-xs">
          {label}
        </span>
      )}
    </div>
  );
}

/**
 * 式の場面で映像に重ねる絵。part 0〜2 は記号 E・I・1/ρ が真ん中に浮かび上がって左下に収まり、part 3 は3つが集まって式になる
 */
function FormulaOverlay({ part, rootRef }: { part: number; rootRef: React.RefObject<HTMLDivElement | null> }) {
  if (part < 0) return null;
  if (part < 3) {
    const t = TERMS[part];
    return (
      <div key={part} ref={rootRef} className="sym-plain pointer-events-none absolute inset-0">
        <div
          data-at={0.25}
          data-pop=""
          data-fly=""
          className="absolute bottom-10 left-3 flex origin-center items-center gap-2 rounded-2xl bg-white/85 px-2.5 py-1 shadow-sm sm:left-5 sm:px-3"
        >
          <div className="text-[26px] leading-none sm:text-[34px]" style={GLOW}>
            <Tex>{t.tex.replace('dfrac', 'frac')}</Tex>
          </div>
          <div>
            <span className="block whitespace-nowrap text-[12px] font-bold leading-snug text-ink sm:text-sm">{SHORT[part]}</span>
            <span className="hidden whitespace-nowrap text-[11px] text-ink-dim sm:block">{t.name}</span>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div key="sum" ref={rootRef} className="sym-plain pointer-events-none absolute inset-0">
      <div data-at={0} className="absolute inset-0 bg-white/45" />
      <div className="absolute inset-x-0 top-[calc(var(--hdr,64px)+6px)] flex justify-center px-2">
        <div className="rounded-2xl bg-white/92 px-3 pb-2 pt-1 shadow-md sm:px-6 sm:pb-3">
          <div className="flex items-start gap-1 text-[26px] sm:gap-2 sm:text-[44px]">
            <Col tex="M" label="抵抗する力" at={2.3} pop />
            <Col tex="=" at={2.3} op />
            <div className="flex flex-col items-center">
              <div className="flex items-start gap-1 sm:gap-2">
                <Col tex="E" label={SHORT[0]} at={0.3} from="-90,0" pop />
                <Col tex={String.raw`\times`} at={2.3} op />
                <Col tex="I" label={SHORT[1]} at={0.8} from="0,-60" pop />
              </div>
              <div data-at={4.6} className="mt-1 h-2 w-[92%] rounded-b-md border-x-2 border-b-2 border-violet-500" />
              <span data-at={4.6} className="mt-0.5 whitespace-nowrap text-[11px] font-bold text-violet-700 sm:text-sm">
                曲げにくさ(EI)
              </span>
            </div>
            <Col tex={String.raw`\times`} at={2.3} op />
            <Col tex={String.raw`\frac{1}{\rho}`} label={SHORT[2]} at={1.3} from="90,0" pop />
          </div>
          <p data-at={5.8} className="mt-1.5 text-center text-[11px] font-bold leading-snug text-ink sm:text-sm">
            曲げにくさは、材料(E)と形(I)で決まる。
            <br />
            それに曲がり具合を掛けると、曲げに抵抗する力。
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Stage1() {
  const [scene, setScene] = useState(0);
  const [focus, setFocus] = useState(-1);
  const [lab, setLab] = useState<LabState>(LAB1_0);
  // 式の場面: いまの部分(E・I・1/ρ・まとめ)が変わったら絵を描き直し、登場の動きは毎フレーム書く
  const [part, setPart] = useState(-1);
  const formRef = useRef<HTMLDivElement>(null);
  const { canvasRef, capRef, show } = useShow(
    (c) => new Stage1Show(c),
    (sh) => {
      const { part: p, t } = sh.formula;
      setPart((old) => (old === p ? old : p));
      animateFormula(formRef.current, t);
    },
  );
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    setFocus(-1);
    if (show.current) {
      show.current.focus = -1;
      show.current.setScene(next);
    }
  };
  const pick = (i: number) => {
    const v = focus === i ? -1 : i;
    setFocus(v);
    // 選んだ記号の説明を、最初から1回
    if (show.current) {
      show.current.focus = v;
      show.current.clock = 0;
      show.current.dur = 0;
    }
    setPaused(false);
  };
  const change = (p: Partial<LabState>) => {
    const next = { ...lab, ...p };
    setLab(next);
    if (show.current) show.current.lab = next;
  };
  const I = (lab.b * lab.h ** 3) / 12; // mm⁴
  const I0 = (100 * 150 ** 3) / 12;
  const edge = ((lab.k / 1000) * lab.h) / 2 / (355 / 200000); // 縁のひずみ ÷ 降伏ひずみ
  const My = (355 * lab.b * lab.h ** 2) / 6 / 1e6; // 縁が降伏するときの曲げモーメント kN·m
  // 降伏するまでは M = EI/ρ。それを超えると、長方形断面では My·(1.5 − 0.5/(縁の比)²) で頭打ち(最大 1.5 My)
  const M = edge <= 1 ? (200000 * I * (lab.k / 1000)) / 1e6 : My * (1.5 - 0.5 / (edge * edge));

  const M0 = (200000 * I0 * (LAB1_0.k / 1000)) / 1e6; // はじめの断面・曲げ具合のとき(降伏する前)
  return (
    <StoryShell
      lesson={1}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      overlay={scene === 6 ? <FormulaOverlay part={part} rootRef={formRef} /> : undefined}
      hint="曲がり方は見やすく誇張しています。バネの絵は、しくみを示す模式図です・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={
        scene === 6 ? (
          <div className="rounded-2xl border border-studio-600 bg-studio-900 p-3">
            <div className="flex items-center gap-2">
              <FitTex block className="flex-1 text-xl">{String.raw`M = E \times I \times \dfrac{1}{\rho}`}</FitTex>
              <DeriveLink id="d0" />
            </div>
            <div className="mt-1 grid gap-2">
              {TERMS.map((t, i) => (
                <button
                  key={t.name}
                  onClick={() => pick(i)}
                  aria-pressed={focus === i}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-left ${
                    focus === i ? 'border-gold bg-gold/15' : focus < 0 && (part === i || part === 3) ? 'border-gold/60 bg-gold/5' : 'border-studio-600'
                  }`}
                >
                  <span className="w-10 shrink-0 text-center text-lg">
                    <Tex>{t.tex}</Tex>
                  </span>
                  <span>
                    <span className="block text-sm font-bold">{t.plain}</span>
                    <span className="block text-xs text-ink-dim">{t.name}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-dim">M は曲げモーメント(曲げに抵抗して踏ん張る力)。押さなければ、3つを順に映して、最後に式にまとめます。</p>
          </div>
        ) : scene === 5 ? (
          <button
            onClick={() => openDerivation('ax')}
            className="w-full rounded-2xl border-2 border-comp bg-studio-900 px-4 py-3 text-left"
          >
            <span className="block text-xs font-bold text-comp">補足ページへ</span>
            <span className="mt-0.5 block text-[15px] font-bold leading-snug">なぜ H形鋼には「強軸」と「弱軸」があるの? ›</span>
            <span className="mt-0.5 block text-xs text-ink-dim">同じ H形鋼でも、曲げる向きで踏ん張りが約3倍違う。バネの考え方で見る</span>
          </button>
        ) : undefined
      }
      lab={
        <Card title="断面と曲げ具合" onReset={() => change(LAB1_0)}>
          <LabSlider label="高さ h" term="I" hint="曲げる向きの寸法。3乗で効く" value={lab.h} min={50} max={300} step={10} show={`${lab.h} mm`} base={LAB1_0.h} color="#6d28d9" onChange={(v) => change({ h: v })} />
          <LabSlider label="幅 b" hint="1乗で効く" value={lab.b} min={50} max={300} step={10} show={`${lab.b} mm`} base={LAB1_0.b} color="#0284c7" onChange={(v) => change({ b: v })} />
          <LabSlider
            label="曲げ具合(曲率)"
            term="curv"
            hint="曲がりの半径 ρ の逆数"
            value={lab.k}
            min={0}
            max={0.03}
            step={0.001}
            show={lab.k > 0 ? `ρ = ${Math.round(1 / lab.k)} m` : 'まっすぐ'}
            color="#ea580c"
            base={LAB1_0.k}
            onChange={(v) => change({ k: v })}
          />
          <Readout
            items={[
              { label: 'はじめの断面(100×150)の', value: `${(I / I0).toFixed(I / I0 < 10 ? 2 : 1)} 倍`, big: true },
              { label: <>踏ん張りやすさ I = bh³/12</>, value: `${(I / 1e4).toLocaleString(undefined, { maximumFractionDigits: 0 })} cm⁴`, times: [I, I0] },
              { label: <>抵抗する力 M{edge > 1 ? '(降伏後)' : ''}</>, value: `${M.toFixed(M < 10 ? 1 : 0)} kN·m`, times: [M, M0], color: edge > 1 ? '#e11d48' : undefined },
              { label: '縁のひずみ ÷ 降伏ひずみ', value: `${Math.round(Math.min(edge, 9.99) * 100)}%`, color: edge >= 1 ? '#e11d48' : undefined },
            ]}
          />
          <LabMore>
            鋼(E = 2.0×10⁵ N/mm²、σy = 355 N/mm²)の長方形断面。M = EI/ρ は、縁が降伏するまで(100% まで)成り立つ式です。それを超えると、縁の応力は σy のまま、ひずみだけが増えます(100% を超える数字は、ひずみの割合)。赤い部分は力を保ったまま、もう力を増やせないので、抵抗する力は頭打ちに近づきます(長方形では、縁が降伏したときの 1.5 倍まで)。
          </LabMore>
        </Card>
      }
      note={`H形と長方形の比較: H-300×300×10×16 を強軸まわりに曲げた場合と、同じ断面積で幅 100 mm の長方形との比(約${GAIN}倍)。曲げ比べの絵は、曲がりを誇張して描いています(長方形と H形の曲がりの比 1/${GAIN} は正しい)。断面は同じ縮尺です。定規の「約 225 倍」は (幅/厚み)² = (30/2)² です。絵の定規も同じ比率で描いています。`}
    />
  );
}
