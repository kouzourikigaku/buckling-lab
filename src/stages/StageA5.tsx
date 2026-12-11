import { useState } from 'react';
import type { ReactNode } from 'react';
import { plateStrength } from '../physics/plate.ts';
import { gammaReq, kF, kR, stiffenedStrength } from '../physics/stiffened.ts';
import { A5_ALPHA, A5_DL, StageA5Show, labA5Values } from '../three/stageA5.ts';
import type { LabA5 } from '../three/stageA5.ts';
import { Legend, Plot } from '../doc/Plot.tsx';
import { C } from '../doc/ui.tsx';
import { Card, LabMore, LabSlider, Readout, StoryShell, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, SymScope, Tex } from '../ui/Tex.tsx';
import { OVER_STIFF } from '../ui/symbols.ts';
import { RR_ZONES, R_ZONES, ScaleBar } from '../ui/LabScale.tsx';

const SCENES: SceneText[] = [
  {
    kicker: '現象',
    head: '広い薄い板を、縦のリブで区切る',
    body: '箱形断面の柱の壁や、箱桁の下フランジは、幅が広く薄い板です。そのままでは低い力で波打つので、押す向きに縦の板(縦リブ)を何本か溶接します。これが補剛板です。押していくと、リブの間の板(パネル)だけが波打ち、リブの線は動きません。',
  },
  {
    kicker: 'なぜリブ',
    head: 'リブが節になると、幅 b の板が幅 b/n の板 n 枚になる',
    body: '板が波打つ強さは、幅厚比 b/t の2乗に反比例します(映像5)。リブがまっすぐなまま節として働けば、波打つのは幅 b/n のパネル。同じ板厚で幅が 1/n なので、波打ち始める応力は n² 倍、幅厚比パラメータ R は 1/n になります。',
  },
  {
    kicker: 'リブの硬さ',
    head: 'リブが柔らかいと、リブごと板全体が波打つ',
    body: 'リブは押されると、板と一緒に面の外へ曲がろうとします。リブが柔らかいと節になれず、板全体がリブごと大きく1つに波打ちます(全体座屈)。リブが十分に硬ければ、リブは動かず、パネルだけが波打ちます(局部座屈)。',
  },
  {
    kicker: '必要な硬さ',
    head: '必要剛比 γl,req まで硬くすれば十分。それ以上は強くならない',
    body: 'リブを硬くするほど、全体座屈の座屈係数 kF は上がります。kF がパネルの座屈係数 kR = 4n² に届く硬さが、必要剛比 γl,req です。それより硬くしても、先にパネルが波打つので、強さは増えません(右の図)。',
  },
  {
    kicker: '強さの線',
    head: '強さはパネルの RR で決め、リブのない板より控えめに下げる',
    body: 'リブが必要剛比以上なら、強さはパネルの幅厚比パラメータ RR で決まります。補剛板は、溶接による反り・残留応力やリブの剛性の低下を見込んで、リブのない板より控えめな線を使います(右の図)。RR は 1.4 まで、という板厚の制限もあります。',
  },
  {
    kicker: '実験室',
    head: '幅厚比・リブの数・リブの硬さを変える',
    body: '板の幅厚比 b/t、パネルの数 n、リブの硬さ(必要剛比に対する割合)を変えると、波打ち方と強さが変わります。',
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

const SRC = '出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」pp.26–32(道路橋示方書 II 4.2.4 の説明)。数値は平成24年版でも同じかを確かめていません。';

function FigNeed() {
  const n = 4;
  const k = kR(n);
  const gq = gammaReq(A5_ALPHA, n, A5_DL);
  return (
    <>
      <Plot
        aria="リブの硬さと座屈係数"
        x={[0, 2]}
        y={[0, 1.15]}
        xTicks={[0, 0.5, 1, 1.5, 2]}
        yTicks={[0, 0.25, 0.5, 0.75, 1]}
        xLabel="γl / γl,req(リブの硬さ ÷ 必要剛比)"
        yLabel="k ÷ kR"
        yFmt={(v) => v.toFixed(2)}
        height={230}
        series={[
          { f: (r) => kF(A5_ALPHA, n, r * gq, A5_DL) / k, color: C.violet, width: 2, dash: '6 5' },
          { f: (r) => Math.min(1, kF(A5_ALPHA, n, r * gq, A5_DL) / k), color: C.navy, width: 3 },
        ]}
        vlines={[[1, C.dim, '必要剛比']]}
        notes={[
          [0.5, 0.3, '全体座屈が先', C.violet, 'middle'],
          [1.5, 0.9, 'パネルが先(頭打ち)', C.navy, 'middle'],
        ]}
      />
      <Legend
        items={[
          [C.violet, '全体座屈の kF', '6 5'],
          [C.navy, '実際に効く座屈係数 min(kF, kR)'],
        ]}
      />
    </>
  );
}

function FigCurve() {
  return (
    <>
      <Plot
        aria="補剛板の強さの線"
        x={[0, 2]}
        y={[0, 1.15]}
        xTicks={[0, 0.5, 0.7, 1, 1.4, 2]}
        yTicks={[0, 0.25, 0.5, 0.75, 1]}
        xLabel="R(補剛板はパネルの RR)"
        yLabel="σcr/σy"
        yFmt={(v) => v.toFixed(2)}
        height={230}
        series={[
          { f: (R) => plateStrength(R), from: 0.02, color: C.gray, width: 2, dash: '6 5' },
          { f: (R) => stiffenedStrength(R), from: 0.02, to: 1.4, color: C.navy, width: 3 },
        ]}
        vlines={[[1.4, C.dim, 'RR ≦ 1.4']]}
      />
      <Legend
        items={[
          [C.navy, '補剛板(リブ付き)'],
          [C.gray, 'リブのない板(映像5)', '6 5'],
        ]}
      />
    </>
  );
}

function Side({ scene }: { scene: number }) {
  if (scene === 1)
    return (
      <SymScope over={OVER_STIFF}>
        <Box title="リブが節のとき(パネル n 枚)">
          <FitTex block className="text-sm">{String.raw`k_R=4n^2,\qquad R_R=\dfrac{b}{t}\sqrt{\dfrac{12(1-\nu^2)\,\sigma_y}{\pi^2k_R\,E}}=\dfrac{R}{n}`}</FitTex>
          <p className="mt-1 text-xs leading-relaxed">
            <Tex>{'b'}</Tex> = 補剛板の全幅、<Tex>{'t'}</Tex> = 板厚、<Tex>{'R'}</Tex> = リブのない幅 b の板(k = 4)の幅厚比パラメータ。パネル1枚の k = 4 を、全幅 b で書き直すと 4n² です。
          </p>
        </Box>
      </SymScope>
    );
  if (scene === 3)
    return (
      <SymScope over={OVER_STIFF}>
        <Box title="縦リブの必要剛比(全体座屈の kF が kR に届く硬さ)">
          <FitTex block className="text-sm">{String.raw`\gamma_l=\dfrac{I_l}{bt^3/11},\qquad \delta_l=\dfrac{A_l}{bt},\qquad \alpha=\dfrac{a}{b}`}</FitTex>
          <FitTex block className="text-sm">{String.raw`\gamma_{l,\text{req}}=4\alpha^2n(1+n\delta_l)-\dfrac{(1+\alpha^2)^2}{n}\quad(\alpha\le\sqrt[4]{1+n\gamma_l})`}</FitTex>
          <FitTex block className="text-sm">{String.raw`\gamma_{l,\text{req}}=\dfrac{1}{n}\Bigl[\{2n^2(1+n\delta_l)-1\}^2-1\Bigr]\quad(\alpha>\sqrt[4]{1+n\gamma_l})`}</FitTex>
          <p className="mt-1 text-xs leading-relaxed">
            <Tex>{'a'}</Tex> = 横リブ(ダイアフラム)の間隔、<Tex>{'I_l'}</Tex>・<Tex>{'A_l'}</Tex> = 縦リブ1本の断面二次モーメントと断面積。<Tex>{'R_R\\le0.5'}</Tex> なら、この硬さは求められません。図は <Tex>{'n=4'}</Tex>・<Tex>{'\\alpha=1'}</Tex>・<Tex>{`\\delta_l=${A5_DL}`}</Tex> の例。
          </p>
          <FigNeed />
          <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">{SRC}</p>
        </Box>
      </SymScope>
    );
  if (scene === 4)
    return (
      <SymScope over={OVER_STIFF}>
        <Box title="補剛板の強さ(リブが必要剛比以上のとき)">
          <FitTex block className="text-sm">{String.raw`\dfrac{\sigma_{cr}}{\sigma_y}=\begin{cases}1 & (R_R\le0.5)\\ 1.5-R_R & (0.5<R_R\le1.0)\\ \dfrac{0.5}{R_R^{\,2}} & (1.0<R_R\le1.4)\end{cases}`}</FitTex>
          <FigCurve />
          <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">
            安全率を含まない値。RR ≦ 1.4 は、製作・運搬での扱いやすさから決めた板厚の制限。{SRC}
          </p>
        </Box>
      </SymScope>
    );
  return null;
}

const LABA5_0: LabA5 = { bt: 160, n: 4, gr: 1, sy: 355 };
const V0 = labA5Values(LABA5_0);

export default function StageA5() {
  const [scene, setScene] = useState(0);
  const [lab, setLab] = useState<LabA5>(LABA5_0);
  const { canvasRef, capRef, show } = useShow((c) => new StageA5Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    show.current?.setScene(next);
  };
  const change = (p: Partial<LabA5>) => {
    const next = { ...lab, ...p };
    setLab(next);
    if (show.current) show.current.lab = next;
  };
  const v = labA5Values(lab);
  return (
    <StoryShell
      lesson={11}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      labLabel="実験室へ ▶"
      hint="板の絵は、しくみを示す模式図です(波の大きさは見やすく誇張。紫の板が縦リブ)・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={<Side scene={scene} />}
      lab={
        <Card title="補剛板の強さ" onReset={() => change(LABA5_0)}>
          <ScaleBar
            label={lab.n === 1 ? '幅厚比パラメータ R' : v.overall ? <>全体座屈の R<sub>F</sub></> : <>パネルの R<sub>R</sub></>}
            term="R"
            value={v.R}
            base={V0.R}
            zones={lab.n === 1 ? R_ZONES : RR_ZONES}
            dims={[{ label: lab.n === 1 ? '幅厚比 b/t' : 'パネルの幅厚比', show: (lab.bt / lab.n).toFixed(0), v: lab.bt / lab.n, base: LABA5_0.bt / LABA5_0.n }]}
          />
          <div className="mt-1 flex gap-1.5">
            {[235, 355].map((sy) => (
              <button key={sy} onClick={() => change({ sy })} aria-pressed={lab.sy === sy} className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${lab.sy === sy ? 'border-comp bg-comp text-white' : 'border-studio-600'}`}>
                σy {sy}
              </button>
            ))}
          </div>
          <LabSlider label="板の全幅 ÷ 板厚 b/t" value={lab.bt} min={30} max={300} step={5} show={String(lab.bt)} base={LABA5_0.bt} color="#0b6fc2" onChange={(x) => change({ bt: x })} />
          <LabSlider label="パネルの数 n(縦リブの本数 + 1)" value={lab.n} min={1} max={6} step={1} show={String(lab.n)} base={LABA5_0.n} color="#6d28d9" onChange={(x) => change({ n: x })} />
          {lab.n > 1 && (
            <LabSlider label="リブの硬さ ÷ 必要剛比 γl/γl,req" value={lab.gr} min={0.1} max={2} step={0.05} show={lab.gr.toFixed(2)} base={LABA5_0.gr} color="#6d28d9" onChange={(x) => change({ gr: x })} />
          )}
          <Readout
            items={[
              { label: '決まり方', value: lab.n === 1 ? '板' : v.overall ? '全体座屈' : 'パネル', color: v.overall ? '#e11d48' : undefined },
              { label: '強さ σcr/σy', value: v.over ? '範囲外' : v.ratio.toFixed(2), big: true, times: v.over ? undefined : [v.ratio, V0.ratio], color: v.over ? '#e11d48' : undefined },
            ]}
          />
          {v.over && <p className="mt-1 text-xs font-bold text-comp">R が 1.4 を超えています。板を厚くするか、リブを増やします。</p>}
          <LabMore>
            <p className="text-xs leading-relaxed">
              RR = (b/t)√{'{'}12(1 − ν²)σy/(π²kR E){'}'}、kR = 4n²、E = 200,000 N/mm²、ν = 0.3。リブの硬さが足りないときは、全体座屈の kF から出した RF を使って同じ線で強さを出しています(模式)。縦横比 α = {A5_ALPHA}、リブの断面積比 δl = {A5_DL} で固定。強さの線は 1(R ≦ 0.5)、1.5 − R(〜1.0)、0.5/R²(〜1.4)。リブのない板(n = 1)は映像5 の線(1 と 0.5/R²、R ≦ 0.7 で 1)。
            </p>
          </LabMore>
        </Card>
      }
    />
  );
}
