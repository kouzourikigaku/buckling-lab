import { useState } from 'react';
import type { ReactNode } from 'react';
import { solveFrame } from '../physics/frame.ts';
import { StageA6Show, labA6Values } from '../three/stageA6.ts';
import type { LabA6 } from '../three/stageA6.ts';
import { Legend, Plot } from '../doc/Plot.tsx';
import { C } from '../doc/ui.tsx';
import { Card, LabMore, LabSlider, Readout, StoryShell, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, Tex } from '../ui/Tex.tsx';
import { LAM_DESIGN, ScaleBar } from '../ui/LabScale.tsx';

const SCENES: SceneText[] = [
  {
    kicker: '現象',
    head: '骨組の柱は、骨組全体と一緒に座屈する',
    body: '柱とはりを剛につないだ骨組(門形ラーメン)の柱を押すと、柱だけが単独で曲がるのではなく、はりも回転しながら骨組全体が横へ揺れるように座屈します。柱の照査には、この骨組の中での柱の座屈の強さが要ります。',
  },
  {
    kicker: '有効座屈長',
    head: '同じ力で座屈する両端ピンの柱の長さ le に置きかえる',
    body: '骨組の柱が座屈する力 Pcr と同じ力で座屈する、両端ピンの柱の長さを有効座屈長 le とします。le = π√(EI/Pcr)、柱の高さ h との比が β です。le を柱の長さの代わりに使えば、基本編の柱の式がそのまま使えます。',
  },
  {
    kicker: 'はりの硬さ',
    head: 'はりが硬いほど柱の頭の回転が止まり、β は小さくなる',
    body: '柱の頭は、はりにつながっています。はりが柔らかいと頭が回り、片持ちの柱(β = 2)に近づきます。はりが硬いと頭の回転が止まり、固定脚なら β = 1 に近づきます。β を決めるのは、はりと柱の硬さの比(剛比)です。',
  },
  {
    kicker: '横に止める',
    head: '横に動けるか、止められているかで大きく変わる',
    body: '横に動ける骨組は、柱の頭がずれるので β ≧ 1。筋かいや壁などで柱の頭が横に動かないよう止めると、柱は頭と脚の間で曲がるだけになり β ≦ 1 です。同じ骨組でも、横に止めるだけで座屈の力はおよそ 3 倍以上になります。',
  },
  {
    kicker: '柱の脚',
    head: '脚がピンなら、横に動ける骨組の β は 2 を超える',
    body: '柱の脚をピンにすると、脚も回れます。横に動ける骨組では、はりがいくら硬くても β = 2(片持ちと同じ)が下限で、はりが柔らかいとさらに大きくなります。脚の固定は、骨組の座屈にとても効きます。',
  },
  {
    kicker: '設計で使う',
    head: 'le から λ を出して、柱の線で限界値を出す',
    body: '有効座屈長が決まれば、あとは基本編と同じです。le と断面二次半径 r から細長比パラメータ λ を出し、柱の耐荷力曲線で限界値を出します。トラスの部材や、骨組全体の固有値解析で le を出すときの注意は右の欄に。',
  },
  {
    kicker: '実験室',
    head: '脚・横の止め方・はりの硬さを変えて、β と限界値を見る',
    body: '骨組の座屈荷重は、その場で骨組を要素に分けた固有値解析で計算しています。柱の細長比 h/r と σy を入れると、限界値まで出します。',
  },
];

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-studio-700 bg-studio-900 px-3 py-2 text-sm">
      <p className="text-xs font-bold text-ink-dim">{title}</p>
      {children}
    </div>
  );
}

const SRC = '出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」pp.9–14(有効座屈長)。';

/** β と剛比の図(一度だけ計算) */
let betaCurves: [number, number][][] | null = null;
function curves() {
  if (betaCurves) return betaCurves;
  const rs = [0.1, 0.15, 0.25, 0.4, 0.6, 1, 1.6, 2.5, 4, 6, 10];
  const cases = [
    { base: 'pin', braced: false },
    { base: 'fix', braced: false },
    { base: 'pin', braced: true },
    { base: 'fix', braced: true },
  ] as const;
  betaCurves = cases.map((c) => rs.map((r) => [Math.log10(r), solveFrame({ ...c, r, ne: 4 }).beta] as [number, number]));
  return betaCurves;
}

function FigBeta() {
  const cv = curves();
  const cols = [C.orange, C.navy, C.violet, C.green];
  return (
    <>
      <Plot
        aria="はりと柱の剛比と β"
        x={[-1, 1]}
        y={[0, 3]}
        xTicks={[0.1, 0.3, 1, 3, 10].map(Math.log10)}
        xFmt={(v) => String(Math.round(10 ** v * 10) / 10)}
        yTicks={[0, 0.5, 1, 1.5, 2, 2.5, 3]}
        xLabel="はりと柱の剛比 (Ib/L)/(Ic/h)"
        yLabel="β = le/h"
        xHint={['← はりが柔らかい', 'はりが硬い →']}
        height={240}
        series={cv.map((pts, i) => ({ pts, color: cols[i], width: i === 1 ? 3 : 2, dash: i >= 2 ? '5 4' : undefined }))}
      />
      <Legend
        items={[
          [C.orange, '横に動ける・ピン脚'],
          [C.navy, '横に動ける・固定脚'],
          [C.violet, '横に止めた・ピン脚', '5 4'],
          [C.green, '横に止めた・固定脚', '5 4'],
        ]}
      />
    </>
  );
}

function Side({ scene }: { scene: number }) {
  if (scene === 1)
    return (
      <Box title="有効座屈長と係数 β">
        <FitTex block className="text-sm">{String.raw`l_e=\pi\sqrt{\dfrac{EI_c}{P_{cr}}},\qquad \beta=\dfrac{l_e}{h}=\dfrac{\pi}{h}\sqrt{\dfrac{EI_c}{P_{cr}}}`}</FitTex>
        <p className="mt-1 text-xs leading-relaxed">
          <Tex>{'P_{cr}'}</Tex> = 骨組の中で柱1本が座屈する軸力、<Tex>{'I_c'}</Tex> = 柱の断面二次モーメント、<Tex>{'h'}</Tex> = 柱の高さ。単独の柱なら β は両端ピン 1、片端固定・片端ピン 0.7、両端固定 0.5、片持ち 2(映像2)。
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">{SRC}</p>
      </Box>
    );
  if (scene === 2 || scene === 3 || scene === 4)
    return (
      <Box title="はりと柱の剛比と β(門形ラーメン、スパン = 1.5h、弾性の固有値解析)">
        <FigBeta />
        <p className="mt-1 text-xs leading-relaxed">横に動ける骨組(実線)は β ≧ 1、横に止めた骨組(点線)は β ≦ 1。どの線も、はりが硬いほど小さい。</p>
      </Box>
    );
  if (scene === 5)
    return (
      <Box title="設計での使い方">
        <FitTex block className="text-sm">{String.raw`\lambda=\dfrac{1}{\pi}\sqrt{\dfrac{\sigma_y}{E}}\cdot\dfrac{l_e}{r}`}</FitTex>
        <p className="text-xs leading-relaxed">あとは基本編(映像4)の柱の線で限界値を出す。</p>
        <p className="mt-2 text-xs font-bold">有効座屈長の決め方</p>
        <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-xs leading-relaxed">
          <li>トラスの弦材: 面内・面外とも部材の骨組の長さ</li>
          <li>トラスの腹材: 面内はガセットのボルト群の重心間の距離(出典の表記で 0.8l を超える値)、面外は骨組の長さ</li>
          <li>ラーメン: 代表的な骨組で、部材の剛比の関数として近似した式や図表(部分構造の解析)</li>
          <li>
            骨組全体の弾性座屈の解析: 荷重を κ 倍したとき <Tex>{'|K_E+\\kappa K_G|=0'}</Tex> となる κ を求め、各柱の <Tex>{'P_{cr}'}</Tex> から β を出す
          </li>
        </ul>
        <p className="mt-2 text-xs font-bold">全体の解析で出すときの注意</p>
        <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-xs leading-relaxed">
          <li>軸力の小さい部材では、le が不合理に長く出る → 適切な値で頭打ちにする、曲げ部材として設計する など</li>
          <li>断面力を出すときと座屈の解析とで、荷重の状態が違う</li>
          <li>全体の座屈の強さと、すべての部材の座屈の強さがほぼ等しい構造で、精度がよい</li>
        </ul>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">{SRC}</p>
      </Box>
    );
  return null;
}

const LABA6_0: LabA6 = { base: 'fix', braced: false, r: 1, hr: 60, sy: 355 };
const V0 = labA6Values(LABA6_0);
const RS = [0.1, 0.2, 0.3, 0.5, 0.7, 1, 1.5, 2, 3, 5, 7, 10];

export default function StageA6() {
  const [scene, setScene] = useState(0);
  const [lab, setLab] = useState<LabA6>(LABA6_0);
  const { canvasRef, capRef, show } = useShow((c) => new StageA6Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    show.current?.setScene(next);
  };
  const change = (p: Partial<LabA6>) => {
    const next = { ...lab, ...p };
    setLab(next);
    if (show.current) show.current.lab = next;
  };
  const v = labA6Values(lab);
  const ri = RS.indexOf(lab.r);
  const btn = (on: boolean) => `rounded-lg border px-2.5 py-1 text-xs font-bold ${on ? 'border-comp bg-comp text-white' : 'border-studio-600'}`;
  return (
    <StoryShell
      lesson={12}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      labLabel="実験室へ ▶"
      hint="骨組の曲がった形は、固有値解析で求めた座屈の形です(大きさは誇張)。紫の斜めの線は筋かい・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={<Side scene={scene} />}
      lab={
        <Card title="骨組の柱の有効座屈長" onReset={() => change(LABA6_0)}>
          <ScaleBar
            label="細長比パラメータ λ"
            term="lambda"
            value={v.lam}
            base={V0.lam}
            zones={LAM_DESIGN}
            dims={[{ label: <>細長比 l<sub>e</sub>/r</>, show: (v.beta * lab.hr).toFixed(0), v: v.beta * lab.hr, base: V0.beta * LABA6_0.hr }]}
          />
          <div className="mt-1 flex flex-wrap gap-1.5">
            <button onClick={() => change({ base: 'fix' })} aria-pressed={lab.base === 'fix'} className={btn(lab.base === 'fix')}>
              脚: 固定
            </button>
            <button onClick={() => change({ base: 'pin' })} aria-pressed={lab.base === 'pin'} className={btn(lab.base === 'pin')}>
              脚: ピン
            </button>
            <button onClick={() => change({ braced: !lab.braced })} aria-pressed={lab.braced} className={btn(lab.braced)}>
              横に止める(筋かい)
            </button>
          </div>
          <LabSlider label="はりと柱の剛比 (Ib/L)/(Ic/h)" value={ri} min={0} max={RS.length - 1} step={1} show={String(lab.r)} times={[lab.r, LABA6_0.r]} color="#1e3a8a" onChange={(x) => change({ r: RS[Math.round(x)] })} />
          <LabSlider label="柱の細長比 h/r" value={lab.hr} min={20} max={120} step={5} show={String(lab.hr)} base={LABA6_0.hr} color="#0b6fc2" onChange={(x) => change({ hr: x })} />
          <div className="mt-1 flex gap-1.5">
            {[235, 355].map((sy) => (
              <button key={sy} onClick={() => change({ sy })} aria-pressed={lab.sy === sy} className={btn(lab.sy === sy)}>
                σy {sy}
              </button>
            ))}
          </div>
          <Readout
            items={[
              { label: 'β = le/h', value: v.beta.toFixed(2), big: true, times: [v.beta, V0.beta] },
              { label: '限界値 ÷ σy', value: v.ratio.toFixed(2), times: [v.ratio, V0.ratio] },
            ]}
          />
          <LabMore>
            <p className="text-xs leading-relaxed">
              門形ラーメン(スパン 1.5h、左右の柱は同じ、柱の頭に同じ力)を、部材ごとに 8 つの梁要素に分け、弾性剛性と幾何剛性から最小の固有値を逆反復で求めています(弾性、はりの軸力は無視)。β = π√(EIc/Pcr)/h、λ = (1/π)√(σy/E)·βh/r、限界値は道路橋示方書(平成24年版まで)の柱の線。E = 200,000 N/mm²。
            </p>
          </LabMore>
        </Card>
      }
    />
  );
}
