import { useState } from 'react';
import type { ReactNode } from 'react';
import { loadFactor2, terms2 } from '../physics/beamcolumn.ts';
import { EXB, exbValues } from '../three/stage6.ts';
import { EX2, Stage7Show, ex2Values, lab7Values } from '../three/stage7.ts';
import type { Lab7 } from '../three/stage7.ts';
import { Card, DeriveLink, LabMore, LabSlider, StoryShell, StressLegend, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, SymScope, Tex } from '../ui/Tex.tsx';
import { OVER_LTB } from '../ui/symbols.ts';
import { FigLTB } from '../doc/figs.tsx';
import { Term } from '../ui/glossary.tsx';

const exb = exbValues();
const exTerms = terms2(EXB.n, EXB.my, EXB.mz, exb.pu, exb.pey, exb.pez);
const exU = exTerms[0] + exTerms[1] + exTerms[2];
/** 軸力と2方向の曲げを同じ割合で増やして、U = 1 の面に届く倍率 */
const exLF = loadFactor2(EXB.n, EXB.my, EXB.mz, exb.pu, exb.pey, exb.pez);
const ex2 = ex2Values();

const SCENES: SceneText[] = [
  {
    kicker: '現象',
    head: '押されながら、曲げられる柱',
    body: '映像6 までの柱は、上から押されるだけでした。実際の柱は、風や地震、荷重のずれで、横からも力を受けます。押されながら曲げられる部材を「はり柱」と呼びます。この映像では、軸力に曲げが加わると何が起きて、どう照査するかを見ます。',
  },
  {
    kicker: '付加曲げ',
    head: '押す力が、曲げる力に化ける',
    body: '横から押されて少し曲がった柱を、上から押します。押す力 P は、曲がった中ほどを、さらに曲げる向きに働きます。足される曲げは P × δ(δ = 中ほどのずれ)。曲がりが増えると δ が増え、曲げがまた足される。映像2 の綱引きで見た「曲げる力」と同じしくみです。',
  },
  {
    kicker: '増幅',
    head: 'σe に近づくと、曲がりは急に大きくなる',
    body: '同じ横の力で曲げた柱でも、上から強く押すほど、曲がりは増えていきます。押す応力 σc が、その柱のオイラー座屈応力 σe(映像2)に近づくと、曲がりは急に大きくなります。式で書くと δ = δ₀/(1 − σc/σe)。柱の曲がり方をサインカーブ半分で近似した、弾性の範囲の目安です。設計の式では σe の代わりに 0.8σe を使い、増幅を早めに大きく見込みます。α = 1 − σc/(0.8σe) で割るのが、その増幅です。',
  },
  {
    kicker: '強軸と弱軸',
    head: '曲げは2方向。軸力・強軸・弱軸で余力を分け合う',
    body: '曲げる向きは2つあります。まず柱だけで、1つずつ曲げて見ます。断面の広い向きへの曲げが「強軸」まわりで、曲がりにくい。狭い向きへの曲げが「弱軸」まわりで、曲がりやすい。そのあとグラフに移ります。軸力・強軸の曲げ・弱軸の曲げが、それぞれ限界値の何割を使うか(使用割合)を3本の軸にとり、合計 1 以下なら限界内。増幅を考えなければ、三角の面の内側が耐えられる範囲です。',
  },
  {
    kicker: '強軸と弱軸',
    head: '増幅は、弱軸まわりほど大きい',
    body: '弱軸まわりは曲がりやすく、オイラー座屈応力 σe が小さい。同じ軸力でも σc/σe が大きくなり、増幅が大きくなります。曲げの使用割合を α で割ると、耐えられる範囲は三角の面から内側へへこみ、弱軸の側ほど大きくへこみます。',
  },
  {
    kicker: '横倒れ座屈',
    head: '強軸まわりの曲げには、もう1つの座屈がある',
    body: 'H形のはりを強軸まわりに曲げると、圧縮される側のフランジが横へはらみ、はりがねじれながら倒れることがあります。横倒れ座屈です。そこで強軸まわりの曲げの限界値 σbagy は、横倒れを考えて下げます。弱軸まわりの曲げでは横倒れは起きません。ねじれに強い箱形断面では、限界値を下げません。',
  },
  {
    kicker: '照査①',
    head: '使用割合の合計 U ≦ 1(部材全体の照査)',
    body: `軸力の項は、局部座屈も考えた全体座屈の限界値 σcaz(映像6 の σcz)で割ります。曲げの項は、横倒れを考えた限界値で割り、さらに α で割ります。曲げの項は「曲げだけが働いたときの割合」ではなく、軸力で増幅された後の割合です。例の柱では U = ${exU.toFixed(2)}、その逆数 1/U = ${(1 / exU).toFixed(2)}。ただし、荷重を一緒に増やすと曲げの増幅も大きくなるので、紫の面に届くのは ${exLF.toFixed(2)}倍です。1/U は余裕の目安で、荷重を増やせる倍率そのものではありません。`,
  },
  {
    kicker: '照査②',
    head: '最も圧縮される角が、局部座屈しないか',
    body: '2方向の曲げの圧縮が重なる1つの角に、圧縮が集まります。その角の応力を、軸力・強軸の曲げ(増幅後)・弱軸の曲げ(増幅後)の順に積み上げます。角の板が局部座屈しないで耐えられる限界の線と比べ、超えないことを確かめます。この限界の線が、局部座屈に対する許容応力度 σcal です。①は部材全体(柱ごとの座屈)、②は角の板(局部座屈)の照査で、どちらも要ります。細長い柱は①、板の薄い柱は②が厳しくなりがちです。',
  },
  {
    kicker: '引張のとき',
    head: '引っ張られる柱では、α を使わない',
    body: '軸力が引張なら、全体が伸び、曲げの圧縮を打ち消します。曲がった柱を引っ張ると、付加曲げは曲がりを戻す向きに働くので、増幅は起きません。式は、引張の縁の応力、圧縮の縁の使用割合、圧縮の縁の局部座屈の3つで確かめ、どれも α で割りません。',
  },
  {
    kicker: '基準の版',
    head: '最新の道路橋示方書では、②も割合の形になった',
    body: 'ここまでの式は、道路橋示方書の平成24年版(許容応力度法)の形です(II 4.3。ダム・堰施設技術基準 3-2-7 も同じ形)。道路橋示方書の令和7年版は部分係数法で、許容応力度の代わりに制限値を使います。②は、軸力・強軸の曲げ・弱軸の曲げを、それぞれの局部座屈の制限値で割って足す形になりました。3つの制限値が同じなら、旧い形と同じ式です。',
  },
  {
    kicker: '実験室',
    head: '①と②、どちらが厳しいか',
    body: '細長さ・板の薄さ・軸力・2方向の曲げを動かして、照査①(部材全体)と照査②(角の局部座屈)のどちらが先に 1 に届くかを比べてください。次の映像8 では、柱から橋の桁へ移り、曲げとせん断が重なる腹板の座屈を見ます。',
  },
];

/** 照査① の式と記号(場面3〜6) */
function CheckOne({ withExample }: { withExample: boolean }) {
  return (
    <div className="rounded-xl border border-studio-700 bg-studio-900 px-3 py-2 text-sm">
      <p className="text-xs font-bold text-ink-dim">
        照査①(<Term id="beamcol">軸力と2方向の曲げ</Term>。使用割合の和)
      </p>
      <FitTex block className="text-base">{String.raw`U=\dfrac{\sigma_c}{\sigma_{caz}}+\dfrac{\sigma_{bcy}}{\sigma_{bagy}\,\alpha_y}+\dfrac{\sigma_{bcz}}{\sigma_{bao}\,\alpha_z}\le 1`}</FitTex>
      <FitTex block className="text-base">{String.raw`\alpha_y=1-\dfrac{\sigma_c}{0.8\,\sigma_{ey}},\qquad \alpha_z=1-\dfrac{\sigma_c}{0.8\,\sigma_{ez}}`}</FitTex>
      <div className="flex justify-end">
        <DeriveLink id="ds-b1" />
      </div>
      <ul className="space-y-0.5 text-xs leading-relaxed">
        <li>
          <Tex>{'\\sigma_c'}</Tex> … 軸方向圧縮応力。<Tex>{'\\sigma_{caz}'}</Tex> … 弱軸まわりの許容軸方向圧縮応力度(局部座屈を考慮。映像6 の <Tex>{'\\sigma_{cz}'}</Tex>)
        </li>
        <li>
          <Tex>{'\\sigma_{bcy}'}</Tex>、<Tex>{'\\sigma_{bcz}'}</Tex> … 強軸(y)・弱軸(z)まわりの曲げによる圧縮縁応力
        </li>
        <li>
          <Tex>{'\\sigma_{bagy}'}</Tex> … 強軸まわりの許容曲げ圧縮応力度(横倒れを考慮、局部座屈は考慮しない)。<Tex>{'\\sigma_{bao}'}</Tex> … その上限値(弱軸まわりは横倒れしない)
        </li>
        <li>
          <Tex>{'\\sigma_{ey}'}</Tex>、<Tex>{'\\sigma_{ez}'}</Tex> … 強軸・弱軸まわりの<Term id="pe">オイラー座屈応力</Term>。<Term id="safety">安全率</Term>の目安 = <Tex>{'1/U'}</Tex>(荷重を一緒に増やして限界に届く倍率は、これより少し小さい)
        </li>
      </ul>
      {withExample && (
        <div className="mt-2 border-t border-studio-700 pt-2 text-xs">
          <p className="font-bold">例の柱の使用割合(黒い点)</p>
          <div className="mt-1 flex h-4 w-full overflow-hidden rounded bg-studio-800">
            {exTerms.map((v, i) => (
              <span key={i} style={{ width: `${Math.min(100, v * 100)}%`, background: ['#1f2a44', '#ea580c', '#0284c7'][i] }} />
            ))}
          </div>
          <p className="mt-1 flex flex-wrap gap-x-3">
            <span>軸力 {exTerms[0].toFixed(2)}</span>
            <span style={{ color: '#ea580c' }}>強軸 {exTerms[1].toFixed(2)}</span>
            <span style={{ color: '#0284c7' }}>弱軸 {exTerms[2].toFixed(2)}</span>
            <b>U = {exU.toFixed(2)}、1/U = {(1 / exU).toFixed(2)}</b>
            <span>荷重を一緒に増やして面に届く倍率 {exLF.toFixed(2)}</span>
          </p>
          <p className="text-ink-dim">
            細長比パラメータ 強軸 {EXB.lamY}・弱軸 {EXB.lamZ}、板は厚い(R ≦ 0.7)。αy = {(1 - EXB.n / (0.8 * exb.pey)).toFixed(2)}、αz = {(1 - EXB.n / (0.8 * exb.pez)).toFixed(2)}
          </p>
        </div>
      )}
      <p className="mt-1 flex flex-wrap gap-x-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-gold" />U = 1 の面(α あり)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: '#94a3b8' }} />α を考えない三角の面
        </span>
      </p>
    </div>
  );
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-studio-700 bg-studio-900 px-3 py-2 text-sm">
      <p className="text-xs font-bold text-ink-dim">{title}</p>
      {children}
    </div>
  );
}

const SRC = '道路橋示方書(平成24年版)II 4.3';

function Side({ scene }: { scene: number }) {
  if (scene === 1)
    return (
      <Box title="付加曲げ(中ほどの曲げ)">
        <FitTex block className="text-base">{String.raw`M=M_0+P\,\delta`}</FitTex>
        <p className="text-xs leading-relaxed">
          <Tex>{'M_0'}</Tex> … 横からの力による曲げ。<Tex>{'P\\,\\delta'}</Tex> … 押す力 × 中ほどのずれ。曲がりの内側の圧縮が増える。
        </p>
      </Box>
    );
  if (scene === 2)
    return (
      <Box title="曲がりの増幅">
        <FitTex block className="text-base">{String.raw`\delta=\dfrac{\delta_0}{1-\sigma_c/\sigma_e},\qquad \sigma_e=\dfrac{\pi^2E}{(l/r)^2}`}</FitTex>
        <FitTex block className="text-base">{String.raw`\text{設計}:\ \alpha=1-\dfrac{\sigma_c}{0.8\,\sigma_e}\quad(\text{曲げを }\alpha\text{ で割る})`}</FitTex>
        <div className="flex justify-end">
          <DeriveLink id="ds-c3" />
        </div>
        <p className="text-xs leading-relaxed">
          0.8 = 1/1.25。オイラー座屈応力を 1.25 で割った値で増幅を見込む、と読めます。{SRC}(式4.3.6〜4.3.9)と、道路橋示方書(令和7年版)5.4.8(式5.4.34〜37)は、どちらもこの形です(ダム・堰施設技術基準 3-2-7 も同じ)。<Term id="ampl" />
        </p>
      </Box>
    );
  if (scene === 5)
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
            <li>箱形断面・π形断面と、床版で直接固定された圧縮フランジは下げない(上限値のまま。この映像の柱の例は箱形なので σy)</li>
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
  if (scene === 3)
    return (
      <Box title="曲げる向きと、使用割合">
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>強軸まわりの曲げ … 断面の広い向きへ曲げる。曲がりにくい</li>
          <li>弱軸まわりの曲げ … 断面の狭い向きへ曲げる。曲がりやすい</li>
          <li>使用割合 … いまの応力が、限界値の何割か。軸力・強軸の曲げ・弱軸の曲げの3つを足して 1 以下なら OK(増幅を考えない場合)</li>
        </ul>
        <p className="mt-1 text-xs text-ink-dim">グラフの縦・横・奥行きが、この3つの使用割合です。式は、照査① の場面でまとめて出します。</p>
      </Box>
    );
  if (scene === 4)
    return (
      <Box title="増幅で、耐えられる範囲が減る">
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>軸力があると、曲げによる曲がりが 1/α 倍に増える(前の場面)</li>
          <li>だから曲げの使用割合を α で割って大きく見る。耐えられる範囲(紫の面)は三角の面より内側へへこむ</li>
          <li>弱軸は σe が小さく α が小さいので、弱軸の側ほど大きくへこむ</li>
        </ul>
      </Box>
    );
  if (scene === 6) return <CheckOne withExample />;
  if (scene === 7)
    return (
      <Box title="照査②(最も圧縮される角の応力)">
        <FitTex block className="text-base">{String.raw`\sigma_c+\dfrac{\sigma_{bcy}}{\alpha_y}+\dfrac{\sigma_{bcz}}{\alpha_z}\le\sigma_{cal}`}</FitTex>
        <p className="mt-1 text-xs font-bold text-ink-dim">映像の積み上げ棒の色(下から、式の項の順)</p>
        <ul className="mt-0.5 space-y-0.5 text-xs leading-relaxed">
          <li className="flex items-start gap-1.5">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: '#1f2a44' }} />
            <span>
              紺 = 軸力による圧縮 <Tex>{'\\sigma_c'}</Tex>。上から押す力で、断面のどこでも同じ
            </span>
          </li>
          <li className="flex items-start gap-1.5">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: '#ea580c' }} />
            <span>
              橙 = 強軸まわりの曲げによる、その角の圧縮 <Tex>{'\\sigma_{bcy}/\\alpha_y'}</Tex>(手前から押す矢印の曲げ)
            </span>
          </li>
          <li className="flex items-start gap-1.5">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: '#0284c7' }} />
            <span>
              青 = 弱軸まわりの曲げによる、その角の圧縮 <Tex>{'\\sigma_{bcz}/\\alpha_z'}</Tex>(左から押す矢印の曲げ)
            </span>
          </li>
        </ul>
        <p className="mt-1 text-xs leading-relaxed">
          軸力が生む付加曲げ(映像の場面2・3 の増幅)は、別の段ではありません。橙と青の中に入っています。曲げの応力を α(1 より小さい)で割って大きくした分が、その増幅です。紫の横線が限界 <Tex>{'\\sigma_{cal}'}</Tex>、上の灰色の線が <Tex>{'\\sigma_y'}</Tex>。
        </p>
        <p className="text-xs leading-relaxed">
          <Tex>{'\\sigma_{cal}'}</Tex> … 局部座屈に対する許容応力度(映像5・6 の <Tex>{'\\sigma_{cl}'}</Tex>。局部座屈の応力そのものではない)。出典: {SRC}(式4.3.5)。
        </p>
        <p className="mt-1 text-xs leading-relaxed text-ink-dim">
          照査① の曲げの限界値 <Tex>{'\\sigma_{bagy}'}</Tex>・<Tex>{'\\sigma_{bao}'}</Tex> は、基準の定義で「局部座屈を考慮しない」値です(同じ節)。曲げで押される板の局部座屈は、この ② で確かめます。曲げだけを受ける部材には「<Tex>{'\\sigma_{cal}'}</Tex> の方が小さければ、それを許容曲げ圧縮応力度とする」規定(II 3.2.1)がありますが、① の分母は定義どおりの値です。仮に ① の曲げの限界値を <Tex>{'\\sigma_{cal}'}</Tex> で頭打ちにすると、② は ① より厳しくなることがありません。
        </p>
        <table className="mt-2 w-full text-xs">
          <thead>
            <tr className="text-ink-dim">
              <th className="text-left font-normal" />
              <th className="text-left font-normal">① 使用割合の和</th>
              <th className="text-left font-normal">② 角の応力</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="pr-2 text-ink-dim">見るもの</td>
              <td>部材全体(柱ごとの座屈)</td>
              <td>角の板(局部座屈)</td>
            </tr>
            <tr>
              <td className="pr-2 text-ink-dim">軸力の分母</td>
              <td>
                <Tex>{'\\sigma_{caz}'}</Tex>(細長さ込み)
              </td>
              <td>
                <Tex>{'\\sigma_{cal}'}</Tex>(細長さなし)
              </td>
            </tr>
            <tr>
              <td className="pr-2 text-ink-dim">厳しくなりがち</td>
              <td>細長い柱</td>
              <td>板が薄く、太短い柱</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-2 border-t border-studio-700 pt-2 text-xs">
          例の柱(強軸 λ = {EX2.lamY}・弱軸 λ = {EX2.lamZ}、R = {EX2.R}、σcal/σy = {ex2.pcl.toFixed(2)}): ① U = {ex2.u1.toFixed(2)}、② 角の応力 ÷ σcal = <b>{ex2.u2.toFixed(2)}</b> → ② の方が厳しい
        </p>
      </Box>
    );
  if (scene === 8)
    return (
      <Box title={`軸力が引張のとき(${SRC}、式4.3.1〜4.3.3)`}>
        <FitTex block className="text-base">{String.raw`\sigma_t+\sigma_{bty}+\sigma_{btz}\le\sigma_{ta}`}</FitTex>
        <FitTex block className="text-base">{String.raw`-\dfrac{\sigma_t}{\sigma_{ta}}+\dfrac{\sigma_{bcy}}{\sigma_{bagy}}+\dfrac{\sigma_{bcz}}{\sigma_{bao}}\le 1`}</FitTex>
        <FitTex block className="text-base">{String.raw`-\sigma_t+\sigma_{bcy}+\sigma_{bcz}\le\sigma_{cal}`}</FitTex>
        <ul className="space-y-0.5 text-xs leading-relaxed">
          <li>1行目 … 引張の縁(引張 + 曲げの引張)が、許容引張応力度 <Tex>{'\\sigma_{ta}'}</Tex> 以下</li>
          <li>2・3行目 … 圧縮の縁。引張 <Tex>{'\\sigma_t'}</Tex> が曲げの圧縮を打ち消す(マイナス)。横倒れと局部座屈を確かめる</li>
          <li>どれも α で割らない(増幅しない)</li>
        </ul>
      </Box>
    );
  if (scene === 9)
    return (
      <Box title="基準による式の形の違い(軸力が圧縮のとき)">
        <div className="mt-1 grid gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-studio-700 p-2">
            <p className="font-bold">道路橋示方書(平成24年版)II 4.3</p>
            <FitTex block>{String.raw`①\ \dfrac{\sigma_c}{\sigma_{caz}}+\dfrac{\sigma_{bcy}}{\sigma_{bagy}\alpha_y}+\dfrac{\sigma_{bcz}}{\sigma_{bao}\alpha_z}\le 1`}</FitTex>
            <FitTex block>{String.raw`②\ \sigma_c+\dfrac{\sigma_{bcy}}{\alpha_y}+\dfrac{\sigma_{bcz}}{\alpha_z}\le\sigma_{cal}`}</FitTex>
            <p className="text-ink-dim">許容応力度法。許容応力度(= 強さ ÷ 安全率)と比べる(式4.3.4・4.3.5)。② は応力を足して比べる形。ダム・堰施設技術基準 3-2-7 も同じ形。</p>
          </div>
          <div className="rounded-lg border border-studio-700 p-2">
            <p className="font-bold">道路橋示方書(令和7年版)5.4.8</p>
            <FitTex block>{String.raw`①\ \dfrac{\sigma_{cd}}{\sigma_{cud}}+\dfrac{\sigma_{cyd}}{\sigma_{cuyd}\alpha_y}+\dfrac{\sigma_{czd}}{\sigma_{cuzdo}\alpha_z}\le 1`}</FitTex>
            <FitTex block>{String.raw`②\ \dfrac{\sigma_{cd}}{\sigma_{crld}}+\dfrac{\sigma_{cyd}}{\sigma_{crlyd}\alpha_y}+\dfrac{\sigma_{czd}}{\sigma_{crlzd}\alpha_z}\le 1`}</FitTex>
            <p className="text-ink-dim">
              部分係数法。応力は荷重の係数を掛けた値、分母は制限値(式5.4.32・5.4.33)。② は、軸力・強軸の曲げ・弱軸の曲げを、それぞれの局部座屈の制限値で割る。α は同じ 1 − σcd/(0.8σe)。
            </p>
          </div>
        </div>
        <ul className="mt-2 space-y-0.5 text-xs leading-relaxed">
          <li>
            3つの制限値が同じなら、令和7年版の②は、旧い形の②の両辺を <Tex>{'\\sigma_{cal}'}</Tex> で割ったものと同じ。
          </li>
          <li>違いは、曲げの項に曲げ用の局部座屈の制限値を使えること。平成24年版でも、両縁支持板の <Tex>{'\\sigma_{cal}'}</Tex> には応力の勾配の係数 f が入り、縁ほど強く押される板ほど上がります。それでも ② は、1つの <Tex>{'\\sigma_{cal}'}</Tex> と、軸力と2方向の曲げの和をまとめて比べる形です。</li>
          <li>α はどちらも 1 − σc/(0.8σe)。有限変位理論で断面力を求めるときは α = 1(平成24年版・令和7年版とも)。</li>
        </ul>
      </Box>
    );
  return null;
}

/** 実験室の初期値 */
const LAB7_0: Lab7 = { lamY: 0.6, lamZ: 1.0, R: 0.9, n: 0.2, cy: 0.2, cz: 0.08 };
/** 応力の絶対値に換算するときの降伏点(SM490Y 相当) */
const SY7 = 355;
const abs7 = (r: number) => `${r.toFixed(2)}(${Math.round(r * SY7)} N/mm²)`;

export default function Stage7() {
  const [scene, setScene] = useState(0);
  const [lab, setLab] = useState<Lab7>(LAB7_0);
  const { canvasRef, capRef, show } = useShow((c) => new Stage7Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    show.current?.setScene(next);
  };
  const change = (p: Partial<Lab7>) => {
    const next = { ...lab, ...p };
    setLab(next);
    if (show.current) show.current.lab = next;
  };
  const v = lab7Values(lab);
  const bar = (u: number, color: string) => (
    <div className="relative mt-1 h-4 w-full overflow-hidden rounded bg-studio-800">
      <span className="block h-full" style={{ width: `${Math.min(100, (u / 1.5) * 100)}%`, background: u > 1 ? '#e11d48' : color }} />
      <span className="absolute top-0 h-full w-0.5 bg-ink" style={{ left: `${100 / 1.5}%` }} />
    </div>
  );

  return (
    <StoryShell
      lesson={7}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      labLabel="実験室へ ▶"
      hint="柱とはりの絵は、しくみを示す模式図です(曲がり・ねじれは見やすく誇張。色は応力の向きと大きさの目安)・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={
        <>
          <Side scene={scene} />
          {scene !== 2 && scene !== 9 && scene < 10 && (
            <StressLegend note={scene === 5 ? 'はりの色 = 強軸まわりの曲げ。上のフランジが圧縮、下が引張。' : scene === 8 ? '柱の色 = 軸力の引張 + 曲げ。曲げの圧縮が打ち消される。' : '柱の色 = 軸力の圧縮 + 曲げ。曲がりの外側ほど圧縮が減り、引張になる。'} />
          )}
        </>
      }
      lab={
        <Card title="照査①と②を比べる" onReset={() => change(LAB7_0)}>
          <div className="grid grid-cols-2 gap-x-3">
            <LabSlider label="強軸 λy" term="lambda" value={lab.lamY} min={0.2} max={1.5} step={0.05} show={lab.lamY.toFixed(2)} color="#ea580c" onChange={(x) => change({ lamY: x, lamZ: Math.max(x, lab.lamZ) })} />
            <LabSlider label="弱軸 λz" term="lambda" value={lab.lamZ} min={0.2} max={2.0} step={0.05} show={lab.lamZ.toFixed(2)} color="#0284c7" onChange={(x) => change({ lamZ: x, lamY: Math.min(x, lab.lamY) })} />
            <LabSlider label="板 R" term="R" value={lab.R} min={0.3} max={1.4} step={0.05} show={lab.R.toFixed(2)} color="#6d28d9" onChange={(x) => change({ R: x })} />
            <LabSlider label="軸力 σc/σy" term="load" value={lab.n} min={0} max={0.6} step={0.01} show={abs7(lab.n)} color="#1f2a44" onChange={(x) => change({ n: x })} />
            <LabSlider label="強軸の曲げ" value={lab.cy} min={0} max={0.6} step={0.01} show={abs7(lab.cy)} color="#ea580c" onChange={(x) => change({ cy: x })} />
            <LabSlider label="弱軸の曲げ" value={lab.cz} min={0} max={0.6} step={0.01} show={abs7(lab.cz)} color="#0284c7" onChange={(x) => change({ cz: x })} />
          </div>
          {v.ok ? (
            <div className="mt-2 text-[13px]">
              <p className={`rounded-lg px-2 py-1 text-sm font-bold ${Math.max(v.u1, v.u2) > 1 ? 'bg-yield/10 text-yield' : 'bg-green-600/10 text-green-700'}`}>
                {Math.max(v.u1, v.u2) > 1 ? '限界を超える' : '限界内'}。厳しいのは {v.u1 >= v.u2 ? '①(部材全体)' : '②(角の局部座屈)'}
              </p>
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold">① 使用割合の和 U = <span className="num text-base">{v.u1.toFixed(2)}</span></span>
                <span className="text-[11px] text-ink-dim">
                  軸力 {v.t[0].toFixed(2)}・強軸 {v.t[1].toFixed(2)}・弱軸 {v.t[2].toFixed(2)}
                </span>
              </p>
              {bar(v.u1, '#6d28d9')}
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold">② 角の応力 ÷ σcal = <span className="num text-base">{v.u2.toFixed(2)}</span></span>
                <span className="text-[11px] text-ink-dim">σcal/σy = {v.pcl.toFixed(2)}</span>
              </p>
              {bar(v.u2, '#0284c7')}
              <LabMore>
                <p>
                  λy・λz は強軸・弱軸まわりの細長比パラメータ、R は板の幅厚比パラメータ。軸力と曲げは σc/σy・σbcy/σy・σbcz/σy で、かっこ内は σy = {SY7} N/mm²(SM490Y 相当)としたときの応力(N/mm²)。細長さや R を変えても、軸力と曲げの応力はそのまま。αy = {v.ay.toFixed(2)}、αz = {v.az.toFixed(2)}。縦の線が 1。曲げの限界値は σy としています(箱形。横倒れで下げない)。ここの σcal・σcaz は安全率を含まない限界値の水準で、道示の許容応力度(およそ 1/1.7)ではありません。3D の紫の面は照査①だけの範囲で、面の内側でも②で限界を超えることがあります。
                </p>
              </LabMore>
            </div>
          ) : (
            <p className="mt-2 text-sm font-bold text-gold">α が 0 以下です(軸力が 0.8σe を超える)。この式は使えません。</p>
          )}
        </Card>
      }
      note={`柱とはりの絵は模式図で、曲がり・ねじれの形と大きさ、色(応力)は計算結果ではありません。式は ${SRC}(式4.3.1〜4.3.9)の形で(ダム・堰施設技術基準 3-2-7 も同じ形)、局部座屈の限界値は同じ示方書の流儀(R ≦ 0.7 で 1.0、それより大きいと 0.5/R²。両縁支持板の応力の勾配の係数 f は 1 とした一様な圧縮の値)、全体座屈は λ の区分式です。柱は長方形の箱形で、断面の広い向きへの曲げを強軸まわり、狭い向きへの曲げを弱軸まわりとしています。3軸のグラフの使用割合は α で割る前の値で、面の形は例の柱(強軸 λ = 0.7、弱軸 λ = 1.3、板は厚い)の値です。両端の曲げが違うときの補正など、基準によって扱いの違う細部は省いています。`}
    />
  );
}
