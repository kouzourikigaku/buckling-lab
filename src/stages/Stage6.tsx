import { useState } from 'react';
import { Stage6Show } from '../three/stage6.ts';
import { Card, Steps, StoryShell, StressLegend, openFormulas, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { Term } from '../ui/glossary.tsx';

const SCENES: SceneText[] = [
  {
    kicker: '地図',
    head: '座屈の照査は、3段でつながっている',
    body: '柱が座屈しないことを、計算で確かめる。これが照査です。① 局部座屈(板の波打ち)、② 全体座屈(柱ごと曲がる)、③ 軸力と曲げの組合せ(はり柱)。①の結果が②へ、②の結果が③へ入ります。この映像は①と②。③は映像7 で扱います。ここで出す σcl・σcz は、安全率を含まない「限界値」(σy × 低減率)です。実際の設計では、基準が定める許容応力度(道示 平成24年版では、限界値をおよそ 1.7 で割った値)や制限値と比べます。',
  },
  {
    kicker: '② 全体座屈',
    head: '全体座屈。柱が、柱ごと曲がる',
    body: '柱全体が弓なりに曲がる座屈です。曲がると内側は圧縮が増え、外側は圧縮が減ります。曲がりが大きくなると、外側が引張に変わることもあります。決め手は細長比パラメータ λ。λ から低減率を選び、全体座屈応力 σcg = σy × 低減率 を出します(映像2〜4)。',
  },
  {
    kicker: '① 局部座屈',
    head: '局部座屈。板だけが波打つ',
    body: '柱はまっすぐのまま、断面の板が波打つ座屈です。決め手は幅厚比パラメータ R。R から低減率を選び、局部座屈の限界値 σcl = σy × 低減率 を出します(映像5)。',
  },
  {
    kicker: '① と ②',
    head: '局部座屈と全体座屈は、影響し合う',
    body: '板が先に波打つと、その板は力を受けにくくなり、柱の踏ん張りが落ちます。すると柱ごとの座屈も早まる。別々に計算するだけでは、強さを過大に見積もることがあります。',
  },
  {
    kicker: '② の限界値',
    head: 'σcz = σcg × σcl/σy',
    body: '設計では、この影響を掛け算で見込みます。σcg に、局部座屈で使える割合 σcl/σy を掛けたものが、全体座屈の限界値 σcz。連成を直接計算した値ではなく、設計上の低減の考え方です。',
  },
  {
    kicker: 'なぜ掛ける',
    head: '下がった天井 σcl に、細長さの割引を掛ける',
    body: '式を並べ替えると σcz = σcl × σcg/σy です。σcg/σy は、柱の細長さで決まる割引率。薄い板の柱は、局部座屈のせいで断面の天井が σy から σcl に下がっているので、その低い天井に同じ割引率を掛けます。低い方を取るだけにしないのは、波打った断面のまま柱が曲がり、2つの弱さが同時に効くからです。',
  },
  {
    kicker: '計算へ',
    head: '数字を入れて、照査を通してみる',
    body: '実際の数字を入れると、R・σcl・λ・σcg・σcz と安全率が順に出ます。「式と Q&A」の計算ツールで確かめてください。導出と、よくある質問への回答も同じページにあります。σcz は、映像7 の「軸力と曲げの組合せ」の照査に入ります。',
  },
];

const SIDE6: Record<number, React.ReactNode> = {
  1: <Steps title="② 全体座屈" steps={[['全体座屈応力', String.raw`\sigma_{cg}=\sigma_y\times\text{低減率}(\lambda)`, 'ds-c5']]} />,
  2: <Steps title="① 局部座屈" steps={[['限界値', String.raw`\sigma_{cl}=\sigma_y\times\text{低減率}(R)`, 'ds-p3']]} />,
  4: <Steps title="② の限界値" steps={[['掛け算', String.raw`\sigma_{cz}=\sigma_{cg}\times\dfrac{\sigma_{cl}}{\sigma_y}`, 'ds-g1']]} />,
  5: (
    <Steps
      title="なぜ掛けるのか(並べ替えて読む)"
      steps={[
        ['並べ替える', String.raw`\sigma_{cg}\times\dfrac{\sigma_{cl}}{\sigma_y}=\sigma_{cl}\times\dfrac{\sigma_{cg}}{\sigma_y}`, 'ds-g1'],
        ['σcl', String.raw`\text{板で決まる、断面の天井}`, 'ds-p3'],
        ['σcg / σy', String.raw`\text{柱の細長さで決まる割引率}`, 'ds-c5'],
      ]}
      note="例(補足 Q8 の仮定値): 天井 0.6 × 割引 0.8 = 0.48。低い方を取るだけ(min)にしないのは、波打った断面のまま柱が曲がり、2つの弱さが同時に効くため。割引率を同じとみなすのは簡便な扱いで、下がった天井に合わせて λ を計算し直すより限界値は小さめ(Q8)。基準がこの形を選んだ試験の裏付けは、原典で要確認。"
    />
  ),
};

/** 画面の場面の番号 → 3D の場面の番号 */
const MAP3D = [0, 1, 2, 4, 5, 11, 10];

export default function Stage6() {
  const [scene, setScene] = useState(0);
  const { canvasRef, capRef, show } = useShow((c) => new Stage6Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    // 3D の場面3・6〜9 は使わない(③ 軸力と曲げの組合せは映像7 へ移した)。「なぜ掛ける」は 3D の場面11、「計算へ」は場面10
    show.current?.setScene(MAP3D[next]);
  };

  return (
    <StoryShell
      lesson={6}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      labLabel="計算へ ▶"
      hint="柱の絵は、しくみを示す模式図です(曲がりと波は見やすく誇張。色は応力の向きと大きさの目安)・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={
        <>
          {SIDE6[scene]}
          {scene >= 1 && <StressLegend tens={scene !== 2} note={scene === 2 ? '波打った板の中央は力を受けにくく、力は角に集まる。' : scene === 5 ? '右の柱は、波打った板の中央が力を受けにくく、角に集まる。' : scene === 3 ? '右の柱は、角に集まった力に曲げが加わり、内側の角から降伏する。' : undefined} />}
          <div className="rounded-xl border border-studio-700 bg-studio-900 px-3 py-2 text-sm">
            <p className="text-xs font-bold text-ink-dim">軸力だけを受ける柱の座屈(押すと説明)</p>
            <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1">
              <li>
                <Term id="global" /> … 柱ごと
              </li>
              <li>
                <Term id="local" /> … 板が波打つ
              </li>
            </ul>
            {scene === 4 && (
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-studio-700 pt-2 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-comp" />
                  σcg(局部座屈を考慮しない)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-gold" />
                  σcz(局部座屈を考慮した限界値)
                </span>
              </p>
            )}
          </div>
        </>
      }
      lab={
        <Card title="式と数字で確かめる">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => openFormulas('計算してみる')} className="h-12 rounded-xl bg-comp px-5 text-base font-bold text-white">
              計算してみる(照査を通す)
            </button>
            <button onClick={() => openFormulas('式の導出')} className="h-12 rounded-xl border border-comp px-5 text-base font-bold text-comp">
              式の導出を読む
            </button>
            <button onClick={() => openFormulas('質問と回答')} className="h-12 rounded-xl border border-comp px-5 text-base font-bold text-comp">
              質問と回答を読む
            </button>
          </div>
        </Card>
      }
      note="柱の絵は模式図で、曲がりや波の形・大きさ、柱の色(応力)は計算結果ではありません。色は、軸力による圧縮・曲げによる圧縮と引張・波打った後に角へ寄る力を、向きと大小が分かるように描いた目安です。式は「式と Q&A」のページと同じです(道路橋示方書・平成24年版までの流儀。局部座屈 R ≦ 0.7 で 1.0、それより大きいと 0.5/R²。全体座屈は λ の区分式。軸力と曲げの組合せ(③)は映像7)。柱は長方形の箱形です。"
    />
  );
}
