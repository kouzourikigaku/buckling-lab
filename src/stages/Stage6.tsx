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
    body: '外形と長さが同じで、板の厚みだけが違う2本を押します。板が薄い柱は先に板が波打ち、その板が力を受けにくくなって、柱の踏ん張りが落ちます。すると柱ごとの座屈も早まる。別々に計算するだけでは、強さを過大に見積もることがあります。',
  },
  {
    kicker: '② の限界値',
    head: 'σcz = σcg × σcl/σy',
    body: '道示(平成24年版まで)は、この影響を掛け算で入れます。σcg は「断面を σy まで使える」前提で出した全体座屈の限界値。それに σcl/σy を掛けたものが σcz です。σcl/σy が小さいのは、幅厚比(板の幅 ÷ 板厚)が大きい板。板が厚く、波打つより先に降伏するなら 1 で、低減しません。',
  },
  {
    kicker: 'なぜ下がる',
    head: 'どちらの限界より手前で、柱は耐えられなくなる',
    body: 'σcl は「柱はまっすぐ」、σcg は「板は波打たない」として出した限界です。実際の柱は、はじめからわずかに曲がり、板もわずかにたわんでいます。柱が曲がると凹む側の板に圧縮が偏って先に波打ち、柱の踏ん張りが落ちて、さらに曲がる。この悪循環(連成座屈)で、平均の応力がどちらの限界にも届かないうちに耐えられなくなります。',
  },
  {
    kicker: '置き換えか掛け算か',
    head: 'σy を σcl に置き換えるだけでは、足りない',
    body: '素直な発想は、柱の式の σy を σcl に置き換えること(λ も σcl で計算し直す)。ただしこれだと、細長い柱ほど低減が小さく、オイラー座屈の領域ではほとんど下がりません。道示の掛け算は、どの長さでも σcl/σy の分だけ下げるので、置き換えより必ず低くなります。計算が簡単で、連成の分を安全側に含められるから、と考えられます。',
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
  4: (
    <Steps
      title="② の限界値(道示)"
      steps={[['掛け算', String.raw`\sigma_{cz}=\sigma_{cg}\times\dfrac{\sigma_{cl}}{\sigma_y}`, 'ds-g1']]}
      note="σcl/σy が小さい = 幅厚比 b/t が大きい(幅に比べて薄い)板。σcl/σy = 0.5 なら、板は σy の半分の応力で限界。降伏が先に来る厚い板(R ≦ 0.7)は 1。"
    />
  ),
  5: (
    <div className="rounded-xl border border-studio-700 bg-studio-900 px-3 py-2 text-[13px] leading-relaxed">
      <p className="text-xs font-bold text-ink-dim">どちらの限界より手前で弱くなるしくみ</p>
      <ol className="mt-1 list-decimal space-y-1 pl-5">
        <li>
          <b>初期たわみ</b>: 柱も板も、はじめからわずかに曲がっている。押すと少しずつ育ち、限界の手前から踏ん張りが落ちていく。
        </li>
        <li>
          <b>圧縮の偏り</b>: 柱が曲がると、凹む側の板は平均より強く押され、先に σcl に届いて波打つ。
        </li>
        <li>
          <b>悪循環</b>: 波打った板は力を受けにくい → 柱の曲げ剛性(踏ん張り)が落ちる → さらに曲がる。これが連成座屈。σcl と σcg が近いほど影響が大きい。
        </li>
      </ol>
      <p className="mt-1 text-[11px] text-ink-dim">棒の高さは模式(数値は計算結果ではありません)。</p>
    </div>
  ),
  6: (
    <>
      <Steps
        title="2つの入れ方(σ/σy で書く)"
        steps={[
          ['置き換え', String.raw`\dfrac{\sigma_{cl}}{\sigma_y}\times\text{低減率}\!\left(\lambda\sqrt{\sigma_{cl}/\sigma_y}\right)`],
          ['掛け算(道示)', String.raw`\dfrac{\sigma_{cl}}{\sigma_y}\times\text{低減率}(\lambda)=\dfrac{\sigma_{cg}}{\sigma_y}\times\dfrac{\sigma_{cl}}{\sigma_y}`, 'ds-g1'],
        ]}
      />
      <div className="rounded-xl border border-studio-700 bg-studio-900 px-3 py-2 text-[13px]">
        <table className="w-full text-left">
          <thead>
            <tr className="text-[11px] text-ink-dim">
              <th className="py-0.5 font-bold" />
              <th className="py-0.5 font-bold text-[#16a34a]">置き換え</th>
              <th className="py-0.5 font-bold text-gold">掛け算(道示)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-studio-700">
              <td className="py-0.5 text-[11px] font-bold">短い柱</td>
              <td colSpan={2}>どちらも σcl(同じ)</td>
            </tr>
            <tr className="border-t border-studio-700">
              <td className="py-0.5 text-[11px] font-bold">λ = 1</td>
              <td>0.36σy</td>
              <td>0.28σy(約2割低い)</td>
            </tr>
            <tr className="border-t border-studio-700">
              <td className="py-0.5 text-[11px] font-bold">細長い柱</td>
              <td>ほとんど下がらない</td>
              <td>σcl/σy 倍に下がる</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">
          試算: 道示(平成24年版)の柱の曲線、σcl/σy = 0.5、安全率なし。掛け算がどの λ でも置き換え以下になるのは式から言えます。道示がこの形を選んだ経緯と試験の裏付けは未確認です(補足 Q8)。
        </p>
        <p className="mt-1 border-t border-studio-700 pt-1 text-[12px] font-bold">
          置き換え = 下がった天井を筋道どおりに入れる方法。掛け算 = 連成の影響まで、簡単な式で安全側に含める方法。
        </p>
      </div>
    </>
  ),
};

/** 画面の場面の番号 → 3D の場面の番号 */
const MAP3D = [0, 1, 2, 4, 5, 11, 12, 10];

export default function Stage6() {
  const [scene, setScene] = useState(0);
  const { canvasRef, capRef, show } = useShow((c) => new Stage6Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    // 3D の場面3・6〜9 は使わない(③ 軸力と曲げの組合せは映像7 へ移した)。「なぜ下がる」は 3D の場面11、「置き換えか掛け算か」は場面12、「計算へ」は場面10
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
          {scene >= 1 && scene <= 5 && <StressLegend tens={scene !== 2} note={scene === 2 ? '波打った板の中央は力を受けにくく、力は角に集まる。' : scene === 5 ? '凹む側の板は平均より強く押され、色が濃くなる。' : scene === 3 ? '右の柱は、角に集まった力に曲げが加わり、内側の角から降伏する。' : undefined} />}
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
