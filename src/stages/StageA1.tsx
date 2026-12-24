import { useRef, useState } from 'react';
import { Projection, Stability, MomentDiagram } from './A1Figures.tsx';
import { OVER_ELASTIC } from '../ui/symbols.ts';
import type { ReactNode } from 'react';
import { ltbLam, ltbRatio } from '../physics/curves.ts';
import { COUPLED_END, StageA1Show } from '../three/stageA1.ts';
import type { LabA1 } from '../three/stageA1.ts';
import { setPaused, Card, DeriveLink, LabMore, LabSlider, Readout, StoryShell, StressLegend, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, SymScope, Tex } from '../ui/Tex.tsx';
import { OVER_LTB } from '../ui/symbols.ts';
import { FigLTB } from '../doc/figs.tsx';
import { LB_ZONES, ScaleBar } from '../ui/LabScale.tsx';

const SCENES: SceneText[] = [
  { kicker: '現象', head: '真下に押したのに、横へ倒れる？',
    body: '両端で支えたH形の桁。中央の上フランジに鉛直荷重を加えると、下にたわみます。曲げが大きくなると、横へ曲がりながら断面がねじれることがあります。これが横座屈（横倒れ座屈）です。' },
  { kicker: '力の通り道', head: '縦の荷重が、桁の中で押し引きに',
    body: '中央で桁を切って考えます。下にたわむと上は縮み、下は伸びます。青と橙の矢印はフランジの中の力。外から桁の両端を押したわけではありません。' },
  { kicker: '板と桁', head: '板だけなら、横には強い',
    body: '一枚の板は厚みの方向に曲げやすく、幅の方向には曲げにくい。上下に離して腹板でつなぐと、縦の曲げに対する抵抗が大きく増します。このH形桁では、横に曲がるほうが容易です。' },
  { kicker: 'しくみ ①　等曲げ', head: 'ねじれると、なぜ横に曲がる？',
    body: 'ここからは両端に同じ大きさの逆向きのモーメントを加え、曲げを全長で一定にします。中央の断面を少し回すと、曲げの軸は元のままでも、傾いた腹板に沿う成分が現れます。これが桁を横に曲げます。' },
  { kicker: 'しくみ ②　等曲げ', head: '横に曲がると、なぜねじれる？',
    body: '中央から離れて上から見ます。横に曲がると、桁の進む向きが場所ごとに変わります。曲げの軸を、その場所の桁の向きに投影すると、桁の長手軸まわりに回す成分が現れます。' },
  { kicker: '連成', head: '二つの変形が、互いを強める',
    body: 'ねじれが横曲げを生み、横曲がりの傾きがねじりを生みます。映像では分けて観察しましたが、実際は同時に起きる一つの変形です。引張側の下フランジも動けます。' },
  { kicker: '復元力', head: '何が横曲がりとねじれを抑える？',
    body: '横曲がりには弱軸まわりの曲げ剛性が抵抗します。ねじれには、壁のせん断に加えて、断面の反りが場所によって変わるときの伸び縮みも抵抗します。反りは桁の軸方向のずれです。' },
  { kicker: '安定限界', head: '小さな乱れは、縮む？　育つ？',
    body: '理想の桁に、ごく小さなねじれを仮定します。横曲がりを経て戻るねじれを、最初のねじれと比べましょう。比が1のとき、自力で元に戻す効果がこの変形に対して消えます。' },
  { kicker: '横補剛', head: '横から支えて、自由な区間を短くする',
    body: '紫の支えで圧縮側の横移動を止めます。中央にも有効な支えを入れると、長い一山の形にはなれません。短い区間で曲がるほど抵抗が増します。強さが一律に4倍になるわけではありません。' },
  { kicker: '荷重条件', head: '最大の曲げが同じでも、分布が違う',
    body: '等曲げでは全長に大きな曲げが作用します。中央集中荷重では支点に近づくほど曲げが小さくなります。横座屈には曲げの分布も、荷重が断面のどの高さを押すかも影響します。' },
  { kicker: '床版と負曲げ', head: '曲げが逆転すると、圧縮側はどこへ？',
    body: '床版と上フランジを一体化した例です。正曲げでは上が圧縮。連続桁の中間支点付近などで負曲げになると、下が圧縮になります。下側の横補剛や、床版・腹板が断面の回転を抑える効果を確かめます。' },
  { kicker: '断面の選択', head: '開いたH形と閉じた箱形を比べる',
    body: '箱形は薄い壁に沿ってせん断力が一周でき、ねじり剛性を高くしやすい断面です。ここで扱う二軸対称H形の弱軸まわりの純曲げも、強軸曲げと同じ横座屈の対象にはなりません。' },
  { kicker: '局部座屈', head: '桁を支えても、板の縁が波打つ',
    body: '今度は桁全体の横移動を抑えます。上フランジの張り出しは、腹板側を支えられ、外縁が自由な板です。板だけが波打つ局部座屈は、横座屈と別に確かめます。' },
  { kicker: '鋼橋の設計例', head: '横補剛間隔と幅から限界応力を読む',
    body: 'ここからは鋼橋の設計曲線の例です。横に支えた間隔 l が長く、フランジ幅 b が狭いほど、細長さ λb が大きくなります。弾性横座屈モーメントと、降伏を考慮した応力の限界値を区別しましょう。' },
  { kicker: '実験室', head: '横補剛間隔を半分にしたら？',
    body: '鋼橋の設計例で、降伏応力355のまま l/b を12から6へ。限界応力は約290から337 N/mm²へ増えます。降伏応力が上限なので、伸びには限りがあります。補剛点数と変形量は模式表示です。' },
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
  if (scene === 13)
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
              この設計例の弱軸曲げは横倒れで下げず、上限値 <Tex>{'\\sigma_{bao}'}</Tex> で照査する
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
  if (scene === 12)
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
  if (scene === 1) return <Box title="単純支持・中央に集中荷重">
    <FitTex block>{'M=PL/4,\\quad N_f\\approx M/h'}</FitTex>
    <p>P は鉛直荷重、L は支間、M は中央の曲げモーメント。上下フランジの中心間距離 h を腕の長さとして、片側の軸力 Nf を見積もります。腹板の曲げ負担を省いた近似です。</p>
  </Box>;
  if (scene === 2) return <Box title="同じ鋼材で比べる曲げ剛性">
    <p className="mt-2">板 300 × 20 mm　横が縦の <b>225倍</b></p>
    <p>H 600 × 300 × 10 × 20 mm　縦が横の <b>約12.8倍</b></p>
    <p className="mt-1 text-xs">角の丸みを無視。高さ × 幅 × 腹板厚 × フランジ厚。板の向きは変わっていません。</p>
  </Box>;
  if (scene === 5) return <Box title="小さな変形を一巡させてみる">
    <div className="my-2 flex items-center justify-around rounded-lg bg-teal-50 p-3 font-bold text-teal-900">ねじれ → 弱軸曲げ → 横曲がり → ねじり ↺</div>
    <p>左右どちらに乱しても、同じしくみです。先に決まった距離だけ曲がる必要はありません。</p>
  </Box>;
  if (scene === 6) return <Box title="等曲げでの弾性横座屈モーメント">
    <FitTex block>{'M_{cr}=\\frac{\\pi}{L}\\sqrt{E I_y\\left(G J+\\frac{\\pi^2 E I_w}{L^2}\\right)}'}</FitTex>
    <div className="space-y-1 text-[13px]">
      <p><Tex>{'E I_y'}</Tex>　横曲がりへの抵抗。ヤング係数 × 弱軸の断面二次モーメント。</p>
      <p><Tex>{'G J'}</Tex>　ねじりへの抵抗。せん断弾性係数 × ねじり定数。</p>
      <p><Tex>{'E I_w'}</Tex>　反りの変化への抵抗。Iw は反り定数。</p>
      <p>L は区間長。二軸対称の一様な桁で、両端の横移動とねじれを止め、反りは自由。記号を押すと詳しく読めます。</p>
    </div>
  </Box>;
  if (scene === 9) return <MomentDiagram />;
  return null;
}

const LABA1_0: LabA1 = { lb: 12, sy: 355 };

export default function StageA1() {
  const [scene, setScene] = useState(0);
  const [lab, setLab] = useState<LabA1>(LABA1_0);
  const projection = useRef<SVGGElement>(null);
  const [reverse,setReverse] = useState(false);
  const [ratio,setRatio] = useState(1);
  const { canvasRef, capRef, show } = useShow((c) => new StageA1Show(c), (stage) => {
    if (!projection.current) return;
    const angle = scene === 3 ? stage.sample.theta : Math.atan(stage.sample.slope);
    projection.current.setAttribute('transform', 'rotate(' + (angle * 180 / Math.PI) + ')');
    const component = projection.current.querySelector('line');
    const drop = projection.current.parentElement?.querySelector('[data-drop]');
    const d = 98 * Math.sin(angle);
    drop?.setAttribute('d', scene === 3
      ? 'M98 0L' + d * Math.sin(angle) + ' ' + (-d * Math.cos(angle))
      : 'M0 98L' + d * Math.cos(angle) + ' ' + d * Math.sin(angle));
    component?.setAttribute('x2', String(scene === 3 ? 0 : d));
    component?.setAttribute('y2', String(scene === 3 ? -d : 0));
  });
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    // 章内で長い説明を読んだあとも、次の場面は先頭から。
    const frame = canvasRef.current?.closest('[data-vbox]');
    frame?.nextElementSibling?.scrollTo(0, 0);
    const grid = frame?.parentElement;
    if (grid && grid.getBoundingClientRect().top < 0) {
      grid.scrollIntoView({block:'start'});
    }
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
      pinVideo={(scene >= 3 && scene <= 5) || scene === 7}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      labLabel="実験室へ ▶"
      hint="変形を誇張した模式図です。青は圧縮、橙は引張。タップで一時停止・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={
        <>
          <SymScope over={OVER_ELASTIC}>
            {scene >= 3 && scene <= 5 && <Projection scene={scene} axis={projection} reverse={reverse}
              flip={() => { if (show.current) show.current.reverse = !reverse; setReverse(!reverse); }}
              stop={(t) => { setPaused(t !== null); show.current?.seek((t ?? 0) / COUPLED_END); }} />}
            {scene === 7 && <Stability ratio={ratio} change={(v) => { setRatio(v); if (show.current) { show.current.ratio = v; show.current.seek(1); setPaused(true); } }} />}
            <Side scene={scene} />
            {scene >= 3 && scene <= 8 && <DeriveLink id="ds-ltb" label="補足で横座屈の式を導く" />}
          </SymScope>
          {scene < 14 && scene !== 10 && <StressLegend note="はりの色 = 強軸まわりの曲げ。上のフランジが圧縮、下が引張。" />}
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
