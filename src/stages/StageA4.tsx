import { useState } from 'react';
import type { ReactNode } from 'react';
import { bearingStiffener } from '../physics/bearing.ts';
import { StageA4Show } from '../three/stageA4.ts';
import type { LabA4 } from '../three/stageA4.ts';
import { Card, LabMore, LabSlider, Readout, StoryShell, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, SymScope, Tex } from '../ui/Tex.tsx';
import { OVER_BEAR } from '../ui/symbols.ts';
import { LAM_DESIGN, ScaleBar } from '../ui/LabScale.tsx';

const SCENES: SceneText[] = [
  {
    kicker: '現象',
    head: '支点の反力は、腹板の一点に集まる',
    body: '桁が受けた荷重は、最後は支承の上の一点に反力として集まります。横桁や対傾構の取付部も、力の集まる点です。この真上の腹板は薄いので、補剛材がないと、局所的につぶれるように座屈します。',
  },
  {
    kicker: '柱とみる',
    head: '荷重の集まる点には垂直補剛材を付け、柱として設計する',
    body: '荷重の集まる点には垂直補剛材を設けます。反力は補剛材に流れ込み、補剛材は上下から押される短い柱になります。この柱の断面には、補剛材だけでなく、そのまわりの腹板の一部も数えます。',
  },
  {
    kicker: '有効断面',
    head: '補剛材 + 両側に腹板厚の 12 倍までの腹板',
    body: '柱として数える腹板は、補剛材の取付部から両側に、それぞれ腹板厚の 12 倍まで。ただし、全体の有効断面積は補剛材の断面積の 1.7 倍を超えないようにします(腹板が厚いときに、腹板に頼りすぎないため)。',
  },
  {
    kicker: '座屈長',
    head: '腹板の中心線まわりに、有効座屈長 = 桁高の 1/2',
    body: '腹板の面内は腹板そのものが硬いので、柱が曲がるなら腹板の面の外です。断面二次半径は腹板の中心線まわりに求めます。上下のフランジと周りの腹板が支えるので、有効座屈長は桁高の 1/2 とします。あとは柱の線で限界値を出します。',
  },
  {
    kicker: '決まりごと',
    head: '両側に対称に、フランジの両縁まで',
    body: '支点上の補剛材は、腹板の両側に対称に付け、フランジの両縁まで延ばし、フランジと溶接します。補剛材と腹板の溶接は、補剛材が全集中荷重を受けるものとして設計します。補剛材の幅と板厚の下限もあります(右の欄)。',
  },
  {
    kicker: '実験室',
    head: '補剛材の寸法と反力を変えて、柱の照査をする',
    body: '桁高・腹板厚・補剛材の幅と板厚・支点反力を変えると、有効断面積・λ・柱の限界の力が変わります。',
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

const SRC = '出典: 橋、高架の道路等の技術基準(平成29年版、国土交通省の通達の本文)13.7.2・13.7.3・13.4.4。それ以前の版にも同じ趣旨の規定があります(平成24年版の条文番号は未確認)。';

/** 図: 荷重集中点の腹板の有効幅(上から見た断面) */
function FigWidth() {
  const W = 330;
  const y = 40;
  const case1 = (x0: number, pairs: number[], note: string) => (
    <g>
      <line x1={x0 - 50} x2={x0 + 50 + (pairs.length > 1 ? pairs[1] - pairs[0] : 0)} y1={y} y2={y} stroke="#64748b" strokeWidth={3} />
      {pairs.map((p) => (
        <rect key={p} x={x0 + p - 3} y={y - 22} width={6} height={44} fill="#6d28d9" />
      ))}
      <rect x={x0 + pairs[0] - 24} y={y - 5} width={pairs[pairs.length - 1] - pairs[0] + 48} height={10} fill="#f59e0b" opacity={0.55} />
      <text x={x0 + (pairs[pairs.length - 1] + pairs[0]) / 2} y={y + 38} fontSize={11} textAnchor="middle" fill="#55637b">
        {note}
      </text>
    </g>
  );
  return (
    <svg viewBox={`0 0 ${W} 86`} className="mt-1 w-full" role="img" aria-label="荷重集中点の腹板の有効幅">
      {case1(55, [0], '12t + 12t')}
      {case1(160, [0, 20], '間隔 ≦ 24t')}
      {case1(265, [-22, 22], '間隔 ≧ 24t は別々に')}
      <text x={4} y={12} fontSize={10} fill="#55637b">
        紫 = 補剛材、灰 = 腹板(上から見た断面)、黄 = 柱として数える腹板
      </text>
    </svg>
  );
}

function Side({ scene }: { scene: number }) {
  if (scene === 2)
    return (
      <SymScope over={OVER_BEAR}>
        <Box title="柱としての有効断面積(腹板の両側に補剛材1組)">
          <FitTex block className="text-sm">{String.raw`A_e=A_s+24t_w^{\,2}\quad\le\ 1.7A_s`}</FitTex>
          <p className="mt-1 text-xs leading-relaxed">
            <Tex>{'A_s'}</Tex> = 補剛材の断面積(両側の合計)、<Tex>{'t_w'}</Tex> = 腹板の板厚。補剛材が近くに並ぶ(間隔 24tw 以下)ときは、間の腹板を重ねて数えない。
          </p>
          <FigWidth />
          <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">{SRC}</p>
        </Box>
      </SymScope>
    );
  if (scene === 3)
    return (
      <SymScope over={OVER_BEAR}>
        <Box title="柱としての照査">
          <FitTex block className="text-sm">{String.raw`r=\sqrt{\dfrac{I}{A_e}},\qquad l_e=\dfrac{h}{2},\qquad \lambda=\dfrac{1}{\pi}\sqrt{\dfrac{\sigma_y}{E}}\cdot\dfrac{l_e}{r}`}</FitTex>
          <p className="mt-1 text-xs leading-relaxed">
            <Tex>{'I'}</Tex> = 腹板の中心線まわりの断面二次モーメント(十字形の断面)、<Tex>{'h'}</Tex> = 桁高。<Tex>{'\\lambda'}</Tex> から柱の線(映像4)で限界値を出し、支点反力 <Tex>{'P'}</Tex> と比べる。
          </p>
          <FitTex block className="text-sm">{String.raw`P\ \le\ \sigma_{cr}A_e`}</FitTex>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">座屈ラボの値は安全率を含まない限界値。{SRC}</p>
        </Box>
      </SymScope>
    );
  if (scene === 4)
    return (
      <SymScope over={OVER_BEAR}>
        <Box title="垂直補剛材の決まりごと">
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs leading-relaxed">
            <li>支点・床桁・縦桁・対傾構の取付部など、荷重の集まる点に設ける</li>
            <li>支点上は腹板の両側に対称に、フランジの両縁まで延ばす</li>
            <li>支点部の補剛材とフランジは溶接する(支点以外の荷重集中点では、引張フランジとは溶接せず密着させるのが原則)</li>
            <li>補剛材と腹板の溶接は、補剛材が全集中荷重を受けるものとして設計する</li>
            <li>
              幅 <Tex>{'b_s\\ge h/30+50'}</Tex> mm、板厚 <Tex>{'t_s\\ge b_s/13'}</Tex>
            </li>
          </ul>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">{SRC}</p>
        </Box>
      </SymScope>
    );
  return null;
}

const LABA4_0: LabA4 = { h: 2000, tw: 11, bs: 200, ts: 19, sy: 235, P: 1500 };
const V0 = bearingStiffener(LABA4_0);

export default function StageA4() {
  const [scene, setScene] = useState(0);
  const [lab, setLab] = useState<LabA4>(LABA4_0);
  const { canvasRef, capRef, show } = useShow((c) => new StageA4Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    show.current?.setScene(next);
  };
  const change = (p: Partial<LabA4>) => {
    const next = { ...lab, ...p };
    setLab(next);
    if (show.current) show.current.lab = next;
  };
  const v = bearingStiffener(lab);
  const bad = lab.bs < v.bsMin || lab.ts < v.tsMin;
  return (
    <StoryShell
      lesson={13}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      labLabel="実験室へ ▶"
      hint="桁の絵は、しくみを示す模式図です(つぶれ・曲がりの大きさと、黄色の腹板の幅は誇張。紫が補剛材)・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={<Side scene={scene} />}
      lab={
        <Card title="支点上補剛材の柱の照査" onReset={() => change(LABA4_0)}>
          <ScaleBar
            label="細長比パラメータ λ"
            term="lambda"
            value={v.lam}
            base={V0.lam}
            zones={LAM_DESIGN}
            dims={[{ label: <>細長比 l<sub>e</sub>/r</>, show: (v.le / v.r).toFixed(1), v: v.le / v.r, base: V0.le / V0.r }]}
          />
          <ScaleBar
            label={<>補剛材の幅厚比 b<sub>s</sub>/t<sub>s</sub></>}
            term="bt"
            value={lab.bs / lab.ts}
            base={LABA4_0.bs / LABA4_0.ts}
            digits={1}
            zones={[
              { to: 13, text: '厚さ OK', color: '#15803d' },
              { to: 26, text: '薄すぎる', color: '#e11d48' },
            ]}
          />
          <div className="mt-1 flex gap-1.5">
            {[235, 355].map((sy) => (
              <button key={sy} onClick={() => change({ sy })} aria-pressed={lab.sy === sy} className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${lab.sy === sy ? 'border-comp bg-comp text-white' : 'border-studio-600'}`}>
                σy {sy}
              </button>
            ))}
          </div>
          <LabSlider label="桁高 h (mm)" value={lab.h} min={1000} max={3000} step={100} show={String(lab.h)} base={LABA4_0.h} color="#1e3a8a" onChange={(x) => change({ h: x })} />
          <LabSlider label="腹板の板厚 tw (mm)" value={lab.tw} min={9} max={22} step={1} show={String(lab.tw)} base={LABA4_0.tw} color="#55637b" onChange={(x) => change({ tw: x })} />
          <LabSlider label="補剛材1枚の幅 bs (mm)" value={lab.bs} min={80} max={300} step={10} show={String(lab.bs)} base={LABA4_0.bs} color="#6d28d9" onChange={(x) => change({ bs: x })} />
          <LabSlider label="補剛材の板厚 ts (mm)" value={lab.ts} min={6} max={32} step={1} show={String(lab.ts)} base={LABA4_0.ts} color="#6d28d9" onChange={(x) => change({ ts: x })} />
          <LabSlider label="支点反力 P (kN)" value={lab.P} min={200} max={6000} step={100} show={String(lab.P)} base={LABA4_0.P} color="#0b6fc2" onChange={(x) => change({ P: x })} />
          <Readout
            cols={3}
            items={[
              { label: `Ae (mm²)${v.capped ? ' 1.7As で頭打ち' : ''}`, value: String(Math.round(v.Ae)), times: [v.Ae, V0.Ae] },
              { label: '限界の力 (kN)', value: String(Math.round(v.Nlim)), times: [v.Nlim, V0.Nlim] },
              { label: '使用割合 P ÷ 限界', value: v.use.toFixed(2), big: true, color: v.use > 1 ? '#e11d48' : undefined },
              { label: '幅の下限 (mm)', value: `${Math.ceil(v.bsMin)}`, color: lab.bs < v.bsMin ? '#e11d48' : undefined },
              { label: '板厚の下限 (mm)', value: v.tsMin.toFixed(1), color: lab.ts < v.tsMin ? '#e11d48' : undefined },
            ]}
          />
          {bad && <p className="mt-1 text-xs font-bold text-comp">補剛材の幅か板厚が、寸法の下限を下回っています。</p>}
          <LabMore>
            <p className="text-xs leading-relaxed">
              Ae = 2bs·ts + min(24tw, 0.7As/tw)·tw、I = ts(2bs + tw)³/12 + (腹板の有効長)·tw³/12(重なりは無視)、r = √(I/Ae)、le = h/2(桁高を腹板の高さで代用)、λ = (1/π)√(σy/E)·le/r、限界値は道路橋示方書(平成24年版まで)の柱の線、限界の力 = 限界値 × Ae。安全率を含まない値で、基準の許容応力度での照査とは水準が違います。E = 200,000 N/mm²。
            </p>
          </LabMore>
        </Card>
      }
    />
  );
}
