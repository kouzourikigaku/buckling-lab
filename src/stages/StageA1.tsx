import { useState } from 'react';
import type { ReactNode } from 'react';
import { ltbLam, ltbRatio } from '../physics/curves.ts';
import { StageA1Show } from '../three/stageA1.ts';
import type { LabA1 } from '../three/stageA1.ts';
import { Card, DeriveLink, LabMore, LabSlider, Readout, StoryShell, StressLegend, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, SymScope, Tex } from '../ui/Tex.tsx';
import { OVER_LTB } from '../ui/symbols.ts';
import { FigLTB } from '../doc/figs.tsx';
import { LB_ZONES, ScaleBar } from '../ui/LabScale.tsx';

const SCENES: SceneText[] = [
  {
    kicker: '現象',
    head: '曲げられたはりが、横へ倒れる',
    body: 'H形のはりを強軸まわり(背の高い向き)に曲げます。曲げを大きくすると、はりが横へはらみ、ねじれながら倒れることがあります。横倒れ座屈です。鋼が降伏する前に起きることがあるので、曲げの限界値を下げて照査します。',
  },
  {
    kicker: 'なぜ倒れる',
    head: '押される上のフランジは、柱と同じ',
    body: '曲げで押される上のフランジだけを見ると、押される柱です。幅の狭い向き、つまり横へ曲がって逃げようとします。ところが、引っ張られる下のフランジはまっすぐのまま。上だけが横へ出るので、はりはねじれます。横へのはらみとねじれが一緒に起きるのが、横倒れ座屈です。',
  },
  {
    kicker: '止める間隔',
    head: '横に止めた点の間隔 l が、倒れやすさを決める',
    body: '上のフランジを横に止めた点(実際の橋では対傾構・横構・床版など)の間が、柱の座屈の長さにあたります。間隔 l を半分にすると、倒れ始める曲げは理論では約4倍。柱の座屈荷重が長さの2乗に反比例するのと同じです。',
  },
  {
    kicker: '物差し l/b',
    head: 'l/b から λb を出し、柱と同じ形の線で下げる',
    body: '倒れやすさは、止めた点の間隔 l が長いほど、フランジの幅 b が狭いほど大きくなります。そこで l/b から物差し λb を作り、柱の λ と同じように、曲げの限界値を σy から下げます(右の式)。',
  },
  {
    kicker: '下げない場合',
    head: '床版で止めたフランジ・箱形断面・弱軸の曲げ',
    body: '圧縮フランジが床版で直接固定されていれば、横へ出られないので倒れません。ねじれに強い箱形断面も、横倒れでは下げません。弱軸まわりの曲げでは、横倒れは起きません。これらは曲げの限界値を下げずに照査します。',
  },
  {
    kicker: 'フランジの局部座屈',
    head: '押されるフランジの張り出しが、波のようにねじれる',
    body: '押される上のフランジには、もう一つの壊れ方があります。腹板から外へ張り出した部分が、波のようにねじれる局部座屈です。張り出しは、腹板の側だけが支えられ、外の縁が自由な板。映像5「支え方」の右の板と同じです。曲げを受けるフランジでも、一様に押される自由突出板の局部座屈の強さで照査します。',
  },
  {
    kicker: '実験室',
    head: 'l/b を変えて、曲げの限界値の下がり方を見る',
    body: '止めた点の間隔とフランジ幅の比 l/b を変えると、λb と曲げの限界値が変わります。',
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

function Side({ scene }: { scene: number }) {
  if (scene === 3)
    return (
<SymScope over={OVER_LTB}>
        <Box title="強軸まわりの曲げの限界値の出し方(横倒れで下げる)">
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-xs leading-relaxed">
            <li>
              倒れやすさの物差し <Tex>{'\\lambda_b'}</Tex>(柱の λ と同じ作り)を、<Tex>{'l/b'}</Tex> から出す
              <FitTex block className="text-sm">{String.raw`\lambda_b=\dfrac{2}{\pi}\,K\sqrt{\dfrac{\sigma_y}{E}}\cdot\dfrac{l}{b}`}</FitTex>
              <Tex>{'l'}</Tex> = 圧縮フランジを横に止めた点の間隔、<Tex>{'b'}</Tex> = そのフランジの幅。<Tex>{'K'}</Tex> = 2(腹板とフランジの断面積の比 <Tex>{'A_w/A_c\\le2'}</Tex> のとき)
            </li>
            <li>
              柱と同じ形の線で下げる
              <FitTex block className="text-sm">{String.raw`\dfrac{\sigma_{bag}}{\sigma_y}=1-0.412\,(\lambda_b-0.2)\quad(0.2<\lambda_b\le\sqrt2)`}</FitTex>
              <Tex>{'\\lambda_b\\le0.2'}</Tex> なら下げない(1)。
            </li>
            <li>
              安全率 1.7 で割ったものが基準の表。SM400 なら
              <FitTex block className="text-sm">{String.raw`\sigma_{bagy}=140-2.4\left(\dfrac{l}{b}-4.5\right)\ \text{N/mm}^2\quad(4.5<l/b\le30)`}</FitTex>
            </li>
          </ol>
          <FigLTB n="" compact />
          <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
            <li>
              弱軸まわりの曲げは横倒れしない。上限値 <Tex>{'\\sigma_{bao}'}</Tex> で照査する
            </li>
            <li>箱形断面・π形断面と、床版で直接固定された圧縮フランジは下げない(上限値のまま)</li>
          </ul>
          <div className="mt-1 flex items-start justify-between gap-2">
            <p className="text-[11px] leading-relaxed text-ink-dim">
              出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」pp.40–43(道路橋示方書 表-3.2.3)。出典の記号 α を、はり柱の α と区別して λb と書いています。
            </p>
            <DeriveLink id="ds-lt" />
          </div>
        </Box>
      </SymScope>
    );
  if (scene === 5)
    return (
      <Box title="押されるフランジの壊れ方と、その手当て">
        <ul className="mt-1 space-y-1 text-xs leading-relaxed">
          <li>
            <b>横へ倒れる</b>(横倒れ座屈)… 止めた点の間隔で、曲げの限界値を下げる(この章の前半)
          </li>
          <li>
            <b>張り出しがねじれる</b>(局部座屈)… 外の縁が自由な板(自由突出板)として照査する。一様な圧縮を受ける自由突出板の局部座屈の強さを、曲げを受ける場合にも使う(映像5)
          </li>
          <li>
            <b>薄い腹板へ沈み込む</b>… 腹板を薄くしすぎない
          </li>
        </ul>
        <p className="mt-1 text-xs leading-relaxed">
          自由突出板は、一様な圧縮のときのほうが座屈係数が小さく、幅の中の応力の差の影響も小さいので、曲げのときも一様な圧縮の強さを使います。
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">
          出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」p.21(自由突出板の座屈)、p.49(鋼げたの崩壊形式)。
        </p>
      </Box>
    );
  if (scene === 2)
    return (
      <Box title="柱と比べる">
        <p className="mt-1 text-xs leading-relaxed">
          柱の座屈荷重は <Tex>{String.raw`\pi^2EI/l^2`}</Tex>(映像2)。横倒れも、止めた点の間隔 <Tex>{'l'}</Tex> が柱の長さにあたり、倒れ始める曲げの応力はおよそ <Tex>{String.raw`1/(l/b)^2`}</Tex> に比例します(弾性の範囲)。
        </p>
      </Box>
    );
  return null;
}

const LABA1_0: LabA1 = { lb: 12, sy: 355 };

export default function StageA1() {
  const [scene, setScene] = useState(0);
  const [lab, setLab] = useState<LabA1>(LABA1_0);
  const { canvasRef, capRef, show } = useShow((c) => new StageA1Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    show.current?.setScene(next);
  };
  const change = (p: Partial<LabA1>) => {
    const next = { ...lab, ...p };
    setLab(next);
    if (show.current) show.current.lab = next;
  };
  const lam = ltbLam(lab.lb, 2, lab.sy);
  const r = ltbRatio(lam);
  return (
    <StoryShell
      lesson={10}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      labLabel="実験室へ ▶"
      hint="はりの絵は、しくみを示す模式図です(横へのはらみ・ねじれは見やすく誇張。色は曲げの応力の向きの目安)・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={
        <>
          <Side scene={scene} />
          {scene < 6 && <StressLegend note="はりの色 = 強軸まわりの曲げ。上のフランジが圧縮、下が引張。" />}
        </>
      }
      lab={
        <Card title="l/b と曲げの限界値" onReset={() => change(LABA1_0)}>
          <ScaleBar
            label={<>横倒れの細長さ λ<sub>b</sub></>}
            value={lam}
            base={ltbLam(LABA1_0.lb, 2, LABA1_0.sy)}
            zones={LB_ZONES}
            dims={[{ label: 'l/b', show: lab.lb.toFixed(1), v: lab.lb, base: LABA1_0.lb }]}
          />
          <div className="mt-1 flex gap-1.5">
            {[235, 355].map((sy) => (
              <button key={sy} onClick={() => change({ sy })} aria-pressed={lab.sy === sy} className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${lab.sy === sy ? 'border-comp bg-comp text-white' : 'border-studio-600'}`}>
                σy {sy}
              </button>
            ))}
          </div>
          <LabSlider label="止めた点の間隔 ÷ フランジ幅 l/b" value={lab.lb} min={2} max={25} step={0.5} show={lab.lb.toFixed(1)} base={LABA1_0.lb} color="#6d28d9" onChange={(x) => change({ lb: x })} />
          <Readout
            items={[
              { label: '限界値 ÷ σy', value: r.toFixed(2), big: true },
              { label: '曲げの限界値', value: `${Math.round(r * lab.sy)} N/mm²`, times: [r * lab.sy, ltbRatio(ltbLam(LABA1_0.lb, 2, LABA1_0.sy)) * LABA1_0.sy] },
            ]}
          />
          <LabMore>
            <p className="text-xs leading-relaxed">
              λb = (2/π)·K·√(σy/E)·l/b、K = 2(腹板とフランジの断面積の比 Aw/Ac ≦ 2 のとき)、E = 200,000 N/mm²。λb ≦ 0.2 なら下げず、0.2 &lt; λb ≦ √2 で 1 − 0.412(λb − 0.2)。安全率を含まない限界値の水準で、基準の許容応力度はおよそ 1/1.7。3D の止めた点の数と形の大きさは、l/b に合わせた模式です。
            </p>
          </LabMore>
        </Card>
      }
    />
  );
}
