import { useState } from 'react';

import { ALLOW, C_PLATE, GRADE_COL, GRADES, MIN_THICK, NO_VSTIFF, SPACING, combinedCheck, gammaV, needI, sigmaCrBend, spacingCheck, tauCr } from '../physics/web.ts';
import type { Grade } from '../physics/web.ts';
import { LAB8_0, Stage8Show, lab8Values } from '../three/stage8.ts';
import type { Lab8 } from '../three/stage8.ts';
import { Card, LabMore, LabSlider, StoryShell, StressLegend, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, Tex } from '../ui/Tex.tsx';
import { Term } from '../ui/glossary.tsx';
import { Box, EXW, Quarter, QuarterMargin, SRC, SafetyBars, safety } from '../doc/webParts.tsx';
import { ScaleBar } from '../ui/LabScale.tsx';

const SCENES: SceneText[] = [
  {
    kicker: '現象と結論',
    head: '腹板の波打ちは、決まった寸法を守って防ぐ',
    body: 'I形の桁の真ん中の薄い板(腹板)は、荷重を受けると波打つことがあります。曲げの大きい中ほどでは上の方が、ずれ(せん断)の大きい支点の近くでは斜めに。道路橋示方書(平成24年版)は、これを毎回計算で確かめるのではなく、4つの寸法の決まりで防ぎます。① 腹板の厚さの下限、② 水平補剛材の位置、③ 垂直補剛材の間隔の上限、④ 補剛材の硬さ。このあと1つずつ、なぜその決まりなのかと一緒に見ていきます。',
  },
  {
    kicker: '① 厚さ',
    head: '曲げで押される上の方が波打たない厚さを、表で決める',
    body: '曲げを受けた腹板は、上の方が押され、下の方が引っ張られます。押される上の方は、映像5 の板と同じように波打ちます。引っ張られる下の方は波を抑えるので、波は上の方に集まります。そこで、曲げの応力が許容応力度いっぱいでも波打たない厚さを、腹板の高さ b に対する比(b/152 など)の表で決めています。鋼が強いほど大きな応力を使うので、厚さの下限も厚くなります。水平補剛材を付けると、表の値は薄くなります(次の場面)。',
  },
  {
    kicker: '② 水平補剛材',
    head: '曲げには、上の方に横の板',
    body: '曲げで波打つのは、押される上の方だけでした。そこで、上の方に横の板(水平補剛材)を付けて区切ります。位置は、1段なら上から 0.20b、2段なら 0.14b と 0.36b(b は腹板の高さ)。曲げに対してずっと強くなり、そのぶん腹板を薄くできます。',
  },
  {
    kicker: '③ のわけ',
    head: 'ずれ(せん断)では、斜めに波打つ',
    body: '支点の近くの腹板は、桁が縦にずれるのを止めています(せん断)。ずらされた板の中では、斜めの一方が引っ張られ、もう一方が押されます。押される斜めの向きは細い柱と同じで、薄いと横へ逃げて波打ちます。これがせん断座屈で、支点の近くの斜めのしわの正体です。縦の板(垂直補剛材)で区切ると、この波は起きにくくなります。せん断のしくみは、補足「腹板の座屈のしくみ」にまとめました。',
  },
  {
    kicker: '③ 垂直補剛材の間隔',
    head: '垂直補剛材の間隔は、1本の式で確かめる',
    body: '長い腹板も、縦の板(垂直補剛材)で区切ると波打ちにくくなります。柱は短いほど(映像2)、板は幅が狭いほど(映像5)座屈しにくいのと同じです。区切った1つ1つの区画をパネルと呼びます。間隔 a の上限は、曲げとせん断の応力を入れた1本の式(II 11.4.3)で確かめます。式は、波打つ応力に 1.25倍の余裕を見た形です(右の図)。',
  },
  {
    kicker: '④ 補剛材の剛さ',
    head: '補剛材は、パネルの縁として動かない硬さに',
    body: '補剛材が柔らかいと、板と一緒に横へ動いてしまい、区切った効果が出ません。そこで補剛材1本の断面二次モーメントに下限を決めています。垂直補剛材は I ≧ bt³/11 × 8(b/a)²、水平補剛材は I ≧ bt³/11 × 30(a/b)。間隔 a が狭いほど、垂直補剛材は硬くする必要があります。',
  },
  {
    kicker: '座屈と強度',
    head: '「波打たないか」と「鋼が耐えるか」は別',
    body: '同じ腹板の同じ応力で、2つの照査をします。座屈の照査(11.4.3 の間隔の式)は、薄い板が形を保てずに波打たないかを見ます。比べる相手は波打つ応力で、腹板の薄さ b/t と補剛材の間隔 a/b で決まります。強度の照査(11.2.5 合成応力度)は、鋼そのものが、曲げとせん断を同時に受けても降伏しないかを見ます。比べる相手は許容応力度で、鋼の種類だけで決まります。右の例のように、補剛材の間隔を広げると、座屈の照査だけが厳しくなり、強度の照査は変わりません。式の形は似ていますが、見ているものが違うので、両方を確かめます。',
  },
  {
    kicker: '実験室',
    head: '腹板の厚さと補剛材を決める',
    body: '腹板の薄さ、補剛材の間隔、水平補剛材の段数、曲げとせん断の大きさを動かして、① 最小の厚さ(II 11.4.2)・③ 間隔の式(II 11.4.3)・④ 補剛材の硬さ(II 11.4.4)を確かめてください。間隔の式の値が 1 を超えると、11.4.3 の間隔の条件を満たしません。',
  },
];

function Side({ scene }: { scene: number }) {
  if (scene === 4)
    return (
      <Box title="斜めのしわができるまで">
        <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs leading-relaxed">
          <li>せん断で、腹板は斜めに押され、斜めに引っ張られる(補足「腹板の座屈のしくみ」)</li>
          <li>押される向きは、細い柱を押すのと同じ。薄いと、ある大きさで横へ逃げる(映像2 の座屈)</li>
          <li>引っ張られる向きには波ができにくい。だから、しわの山はおおむね引っ張られる向きに伸びる</li>
        </ol>
        <p className="mt-1 text-xs text-ink-dim">波打ち始めるせん断応力 τcr は、腹板が薄いほど、補剛材の間隔が広いほど小さい(補足「腹板の座屈のしくみ」)。</p>
      </Box>
    );
  if (scene === 6)
    return (
      <Box title={`③ 垂直補剛材の間隔(記号は ${SRC} 11.4 に合わせる)`}>
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>
            <Tex>{'a'}</Tex> … 垂直補剛材の間隔。<Tex>{'b'}</Tex> … 上下のフランジの間(腹板の高さ)。<Tex>{'t'}</Tex> … 腹板の厚さ
          </li>
          <li>
            区切ると強くなる例(せん断、波打ち始める応力の比): a = 3b のとき 1 に対して、a = 1.5b で約 1.2倍、a = b で約 1.6倍、a = 0.5b で約 4.4倍
          </li>
          <li>補剛材の役目は、ほかに、腹板の形を保つこと、支点や荷重の集まる所で荷重を受けること(その補剛材は柱として設計する。II 11.5)</li>
        </ul>
        <p className="mt-1 text-xs text-ink-dim">
          映像5 の<Term id="rib">リブ</Term>で区切った区画も「パネル」と呼びます。考え方は同じです(質問と回答 Q13)。
        </p>
        <QuarterMargin />
        <p className="text-xs leading-relaxed">
          曲げとせん断の相関の四分円(点線、半径 1。補足「腹板の座屈のしくみ」)が「波打つ」線。道示の間隔の式は、その内側の半径 0.8 = 1/1.25 の円(実線)で確かめる形です。波打つ応力に対して 1.25倍の余裕(紫の帯)を見ていることになります。
        </p>
        <SafetyBars />
        <details className="mt-2 border-t border-studio-700 pt-2 text-xs" open>
          <summary className="cursor-pointer font-bold">間隔の式(11.4.3)と、四分円 ÷ 1.25 と読める理由を見る</summary>
        <FitTex block className="text-base">{String.raw`\left(\dfrac{b}{100t}\right)^4\left[\left(\dfrac{\sigma}{345}\right)^2+\left\{\dfrac{\tau}{77+58\,(b/a)^2}\right\}^2\right]\le 1\quad(a/b>1)`}</FitTex>
        <FitTex block className="text-base">{String.raw`\left(\dfrac{b}{100t}\right)^4\left[\left(\dfrac{\sigma}{345}\right)^2+\left\{\dfrac{\tau}{58+77\,(b/a)^2}\right\}^2\right]\le 1\quad(a/b\le 1)`}</FitTex>
        <p className="text-xs leading-relaxed">
          <Tex>{'\\sigma'}</Tex> … 腹板の縁圧縮応力度、<Tex>{'\\tau'}</Tex> … 腹板のせん断応力度(N/mm²)。a/b ≦ 1.5。
        </p>
        <div className="mt-2 border-t border-studio-700 pt-2 text-xs leading-relaxed">
          <p className="font-bold">座屈の式に直すと(土木学会 座屈基礎講座の資料 p.57 の γB = 1.25 と同じ)</p>
          <p>
            (b/100t)² を中へ入れると、<Tex>{'\\sigma'}</Tex> の分母は 345 × 10⁴ × (t/b)²。<Tex>{'C=\\pi^2E/\\{12(1-\\nu^2)\\}'}</Tex> ≒ {Math.round(C_PLATE).toLocaleString()} を使うと
          </p>
          <ul className="mt-1 space-y-0.5">
            <li>345 × 10⁴ = C × 23.9 ÷ {safety.bend.toFixed(2)}(曲げ)</li>
            <li>77 × 10⁴ = C × 5.34 ÷ {safety.shearA.toFixed(2)}、58 × 10⁴ = C × 4 ÷ {safety.shearB.toFixed(2)}(せん断)</li>
          </ul>
          <p className="mt-1">つまり、四分円の相関を、座屈応力を約 1.25 で割った値で確かめる式と読めます。</p>
        </div>
        </details>
      </Box>
    );
  if (scene === 14) {
    const b = EXW.b;
    const t = EXW.t;
    const rows = [0.5, 1, 1.5].map((r) => ({ r, I: needI(b, t, gammaV(r * b, b)) / 1e4 }));
    return (
      <Box title={`④ 補剛材の硬さ(${SRC} 11.4.4・11.4.7)`}>
        <FitTex block className="text-base">{String.raw`I_v\ge\dfrac{bt^3}{11}\,\gamma_v,\quad \gamma_v=8.0\left(\dfrac{b}{a}\right)^2`}</FitTex>
        <FitTex block className="text-base">{String.raw`I_h\ge\dfrac{bt^3}{11}\,\gamma_h,\quad \gamma_h=30\left(\dfrac{a}{b}\right)`}</FitTex>
        <p className="mt-1 text-xs leading-relaxed">
          <Tex>{'I_v'}</Tex>・<Tex>{'I_h'}</Tex> … 垂直・水平補剛材1本の断面二次モーメント。<Tex>{'\\gamma'}</Tex> … 必要剛比(腹板の曲げにくさの何倍の硬さが要るか)。
        </p>
        <p className="mt-1 text-xs">例の腹板(b = {b}mm、t = {t}mm)の垂直補剛材:</p>
        <table className="mt-1 w-full text-xs">
          <thead>
            <tr className="text-ink-dim">
              <th className="text-left font-normal">間隔 a</th>
              <th className="text-left font-normal">γv</th>
              <th className="text-left font-normal">必要な Iv</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.r}>
                <td className="pr-2">{x.r}b</td>
                <td className="num pr-2">{gammaV(x.r * b, b).toFixed(1)}</td>
                <td className="num">{Math.round(x.I).toLocaleString()} cm⁴</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-xs leading-relaxed text-ink-dim">間隔を半分にすると、必要な硬さは4倍。区切るほど、縁を動かさない硬さが要ります。</p>
      </Box>
    );
  }
  if (scene === 9)
    return (
      <Box title={`腹板の決まり(${SRC} 11.4)`}>
        <p className="mt-1 text-xs leading-relaxed">
          目的は1つ: <b>設計の荷重で、補剛材に囲まれたパネルが波打たないこと</b>。そのために4つを決める。
        </p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs leading-relaxed">
          <li>腹板の厚さの下限(11.4.2。表)</li>
          <li>水平補剛材の位置(11.4.6。0.20b、または 0.14b と 0.36b)</li>
          <li>垂直補剛材の間隔の上限(11.4.3。式1本)</li>
          <li>補剛材の硬さ(11.4.4・11.4.7。必要な断面二次モーメント)</li>
        </ol>
        <p className="mt-1 text-xs leading-relaxed text-ink-dim">
          波打つ応力そのもの(座屈係数 k)、曲げとせん断の相関、波打ったあとの張力場は、補足「腹板の座屈のしくみ」で。
        </p>
        <button onClick={() => window.dispatchEvent(new CustomEvent('open-formulas', { detail: { tab: '腹板の座屈のしくみ' } }))} className="mt-1 text-xs font-bold text-comp underline">
          補足「腹板の座屈のしくみ」を開く
        </button>
      </Box>
    );
  if (scene === 15)
    return (
      <Box title={`① 腹板の厚さの下限(${SRC} 11.4.2)`}>
        <table className="mt-1 w-full text-xs">
          <thead>
            <tr className="text-ink-dim">
              <th className="text-left font-normal">鋼種</th>
              <th className="text-left font-normal">最小腹板厚</th>
              <th className="text-left font-normal">補剛材を省ける b</th>
            </tr>
          </thead>
          <tbody>
            {GRADES.map((g) => (
              <tr key={g}>
                <td className="pr-2">{GRADE_COL[g]}</td>
                <td className="num">b/{MIN_THICK[g][0]}</td>
                <td className="num">{NO_VSTIFF[g]}t まで</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-xs text-ink-dim">
          表-11.4.1(水平補剛材なし)・表-11.4.2。計算の応力が小さいときの割り増しの規定(最大 1.2)は省きました。
        </p>
        <p className="mt-1 text-xs leading-relaxed">
          曲げの応力が許容応力度いっぱいでも曲げで波打たない厚さ(せん断は考えずに、座屈の照査の式から出した値)。ただし水平補剛材2段の b/310 は、溶接のひずみ・組み立てと運搬・板の面外の振動を考えた、座屈によらない限界です。
        </p>
      </Box>
    );
  if (scene === 10)
    return (
      <Box title={`水平補剛材(${SRC} 11.4.2・11.4.3・11.4.6・11.4.7)`}>
        <table className="mt-1 w-full text-xs">
          <thead>
            <tr className="text-ink-dim">
              <th className="text-left font-normal">水平補剛材</th>
              <th className="text-left font-normal">位置</th>
              <th className="text-left font-normal">σ の分母</th>
              <th className="text-left font-normal">最小腹板厚(SM400)</th>
            </tr>
          </thead>
          <tbody>
            {([0, 1, 2] as const).map((n) => (
              <tr key={n}>
                <td className="pr-2">{n === 0 ? 'なし' : `${n}段`}</td>
                <td className="pr-2">{n === 0 ? '—' : n === 1 ? '0.20b' : '0.14b・0.36b'}</td>
                <td className="num pr-2">{SPACING[n].s}</td>
                <td className="num">b/{MIN_THICK.SM400[n]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="mt-2 space-y-0.5 text-xs leading-relaxed">
          <li>位置は圧縮フランジから測る。波打つのは圧縮側なので、そこを区切ると効く</li>
          <li>
            σ の分母が 345 → 900 → 3000 と大きくなる = 曲げに対して 2.6倍・8.7倍(式の中で2乗)強い。せん断の分母 120・187 は、下の区画の高さ 0.8b・0.64b で 77 を読み替えた値と合う(77 ÷ 0.8² ≒ 120、77 ÷ 0.64² ≒ 188)
          </li>
          <li>
            剛さ: <Tex>{'I_h\\ge bt^3/11\\cdot\\gamma_h'}</Tex>、<Tex>{'\\gamma_h=30\\,(a/b)'}</Tex>
          </li>
        </ul>
      </Box>
    );
  if (scene === 11) {
    const g = ALLOW.SM490Y;
    // 例: SM400、腹板の高さ b = 2000mm、厚さ t = 14mm、σ = 80・τ = 45 N/mm²(どちらも許容応力度の 45% を超える)
    const EX = { b: 2000, t: 14, s: 80, tau: 45 };
    const al = ALLOW.SM400;
    const st = combinedCheck(EX.s, EX.tau, al.sa, al.ta);
    const bk = [1, 1.5].map((ab) => spacingCheck(EX.s, EX.tau, ab * EX.b, EX.b, EX.t, 0).value);
    const okng = (v: number, lim: number) => (v <= lim ? 'OK' : 'NG');
    return (
      <>
      <Box title="同じ腹板・同じ応力で、2つの照査を比べる(例)">
        <p className="mt-1 text-xs leading-relaxed">
          SM400、腹板の高さ b = {EX.b}mm、厚さ t = {EX.t}mm、曲げの縁の応力 σ = {EX.s}・せん断 τ = {EX.tau} N/mm²。垂直補剛材の間隔 a だけを変える。
        </p>
        <table className="mt-1 w-full text-xs">
          <thead>
            <tr className="text-ink-dim">
              <th className="text-left font-normal" />
              <th className="text-left font-normal">a = b</th>
              <th className="text-left font-normal">a = 1.5b</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="pr-2">座屈(11.4.3 の式 ≦ 1)</td>
              <td className="num">
                {bk[0].toFixed(2)} {okng(bk[0], 1)}
              </td>
              <td className="num font-bold text-[#e11d48]">
                {bk[1].toFixed(2)} {okng(bk[1], 1)}
              </td>
            </tr>
            <tr>
              <td className="pr-2">強度(11.2.5 の式 ≦ 1.2)</td>
              <td className="num">
                {st.value.toFixed(2)} {okng(st.value, 1.2)}
              </td>
              <td className="num">
                {st.value.toFixed(2)} {okng(st.value, 1.2)}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="mt-1 text-xs leading-relaxed">
          補剛材の間隔を広げると、パネルが波打ちやすくなるので、座屈の照査だけが厳しくなる。強度の照査は、腹板の薄さにも補剛材の間隔にも関係しない(鋼の種類で決まる許容応力度と比べる)。逆に、厚い腹板で応力が許容応力度に近いときは、強度の照査の方が厳しくなる。
        </p>
      </Box>
      <Box title={`合成応力度の照査(${SRC} 11.2.5)`}>
        <FitTex block className="text-base">{String.raw`\left(\dfrac{\sigma_b}{\sigma_a}\right)^2+\left(\dfrac{\tau_b}{\tau_a}\right)^2\le 1.2`}</FitTex>
        <FitTex block className="text-sm">{String.raw`\sigma_b\le\sigma_a,\quad \tau_b\le\tau_a`}</FitTex>
        <p className="text-xs leading-relaxed">
          <Tex>{'\\sigma_b'}</Tex>・<Tex>{'\\tau_b'}</Tex> がともに許容応力度の 45% を超えるときに、曲げとせん断がそれぞれ最大となる荷重状態について確かめる。<Tex>{'\\sigma_a'}</Tex> … 許容引張応力度、<Tex>{'\\tau_a'}</Tex> … 許容せん断応力度(SM490Y・板厚 40mm 以下で {g.sa}・{g.ta} N/mm²)。
        </p>
        <Quarter r={Math.sqrt(1.2)} box skip xl="σb/σa" yl="τb/τa" curveLabel="= 1.2" />
        <table className="mt-1 w-full text-xs">
          <thead>
            <tr className="text-ink-dim">
              <th className="text-left font-normal" />
              <th className="text-left font-normal">11.4.3 補剛材の間隔</th>
              <th className="text-left font-normal">11.2.5 合成応力度</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="pr-2 text-ink-dim">見るもの</td>
              <td>パネル全体が波打つか(座屈)</td>
              <td>断面の1点が降伏しないか(強度)</td>
            </tr>
            <tr>
              <td className="pr-2 text-ink-dim">比べる相手</td>
              <td>座屈応力(b/t と a/b で決まる)</td>
              <td>許容応力度 σa・τa(鋼種で決まる)</td>
            </tr>
            <tr>
              <td className="pr-2 text-ink-dim">右辺</td>
              <td>1</td>
              <td>1.2(ただし σb ≦ σa、τb ≦ τa)</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-1 text-xs text-ink-dim">灰色の所(どちらかが 45% 以下)では、組合せの式は使わず、それぞれ単独の σb ≦ σa・τb ≦ τa だけを確かめる。1.2 と 45% の由来は、原典の解説で確かめていません。</p>
      </Box>
      </>
    );
  }
  return null;
}

/** 画面の場面 → 3D の場面(14 = 剛さ、15 = 厚さ は stage8.ts で絵を借りる)。3D の 1〜3(役割分担・せん断・ゆがみ)と 7 倍率k・8 相関・12 張力場 は補足へ移した */
const MAP3D = [0, 15, 10, 4, 6, 14, 11, 13];

export default function Stage8() {
  const [scene, setScene] = useState(0);
  const [lab, setLab] = useState<Lab8>(LAB8_0);
  const { canvasRef, capRef, show } = useShow((c) => new Stage8Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    show.current?.setScene(MAP3D[next]);
  };
  const s3 = MAP3D[scene];
  const change = (p: Partial<Lab8>) => {
    const next = { ...lab, ...p };
    setLab(next);
    if (show.current) show.current.lab = next;
  };
  const v = lab8Values(lab);
  const al = ALLOW[lab.grade];
  const minT = v.b / MIN_THICK[lab.grade][lab.nh];
  const cc = combinedCheck(lab.sigma, lab.tau, al.sa, al.ta);
  const sCr = sigmaCrBend(v.b, v.t);
  const tCr = tauCr(v.a, v.b, v.t);
  const btn = (on: boolean) => `h-8 rounded-lg border px-1.5 text-xs font-bold ${on ? 'border-gold bg-gold text-white' : 'border-studio-600'}`;
  const strengthOk = lab.sigma <= al.sa && lab.tau <= al.ta && (!cc.applies || cc.value <= 1.2);

  return (
    <StoryShell
      lesson={8}
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      hint="桁と腹板の絵は、しくみを示す模式図です(波・しわ・たわみは見やすく誇張。色は応力の向きと大きさの目安)・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={
        <>
          <Side scene={s3 === 0 ? 9 : s3} />
          {(s3 === 0 || s3 === 1 || s3 === 5 || s3 === 15 || s3 === 10) && <StressLegend note={'腹板とフランジの色 = 曲げの応力。上が圧縮、下が引張。'} />}
        </>
      }
      lab={
        <Card title="腹板の厚さと補剛材を決める(道示 平成24年版 II 11.4)" onReset={() => change(LAB8_0)}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <div className="flex items-center gap-1">
              <span className="text-xs font-bold">鋼種</span>
              {GRADES.map((g) => (
                <button key={g} className={btn(lab.grade === g)} onClick={() => change({ grade: g as Grade })}>
                  {g}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-xs font-bold">水平補剛材</span>
              {([0, 1, 2] as const).map((n) => (
                <button key={n} className={btn(lab.nh === n)} onClick={() => change({ nh: n })}>
                  {n === 0 ? 'なし' : `${n}段`}
                </button>
              ))}
            </div>
          </div>
          <div className="h-1.5" />
          <ScaleBar
            label="腹板の幅厚比 b/t"
            term="bt"
            value={lab.bt}
            base={LAB8_0.bt}
            digits={0}
            zones={[
              { to: MIN_THICK[lab.grade][lab.nh], text: '厚さ OK', color: '#15803d' },
              { to: 330, text: '薄すぎる', color: '#e11d48' },
            ]}
            dims={[
              { label: '厚さ t', show: `${v.t.toFixed(1)} mm`, v: v.t, base: v.b / LAB8_0.bt },
              { label: '間隔 a', show: `${Math.round(v.a).toLocaleString()} mm`, v: lab.ab, base: LAB8_0.ab },
            ]}
          />
          <div className="mt-1.5 grid grid-cols-2 gap-x-3">
            <LabSlider label="薄さ b/t" term="bt" value={lab.bt} min={80} max={320} step={2} show={`${lab.bt}`} base={LAB8_0.bt} color="#6d28d9" onChange={(x) => change({ bt: x })} />
            <LabSlider label="間隔 a/b" value={lab.ab} min={0.4} max={1.5} step={0.05} show={lab.ab.toFixed(2)} base={LAB8_0.ab} color="#1f2a44" onChange={(x) => change({ ab: x })} />
            <LabSlider label="縁の圧縮 σ" value={lab.sigma} min={0} max={260} step={5} show={`${lab.sigma}(${Math.round((lab.sigma / al.sa) * 100)}%)`} base={LAB8_0.sigma} color="#1d4ed8" onChange={(x) => change({ sigma: x })} />
            <LabSlider label="せん断 τ" value={lab.tau} min={0} max={150} step={5} show={`${lab.tau}(${Math.round((lab.tau / al.ta) * 100)}%)`} base={LAB8_0.tau} color="#6d28d9" onChange={(x) => change({ tau: x })} />
          </div>
          <div className="mt-2 grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] items-start gap-2">
            <Quarter xl="曲げ" yl="せん断" dot={[Math.sqrt(v.xs), Math.sqrt(v.xt)]} curveLabel="= 1" />
            <div className="min-w-0 space-y-1.5 text-[13px]">
              <div className={`rounded-lg px-2 py-1 ${v.value <= 1 ? 'bg-studio-800/70' : 'bg-yield/10'}`}>
                <p className="text-[11px] leading-tight text-ink-dim">間隔の式(11.4.3)</p>
                <p className="num text-xl font-bold leading-tight" style={{ color: v.value <= 1 ? undefined : '#e11d48' }}>
                  {v.value.toFixed(2)} <span className="text-sm">{v.value <= 1 ? 'OK' : 'NG'}</span>
                </p>
                <p className="text-[11px] leading-tight text-ink-dim">
                  曲げ {v.xs.toFixed(2)} + せん断 {v.xt.toFixed(2)}
                </p>
              </div>
              <div className={`rounded-lg px-2 py-1 ${v.t >= minT ? 'bg-studio-800/70' : 'bg-yield/10'}`}>
                <p className="text-[11px] leading-tight text-ink-dim">最小腹板厚(11.4.2)</p>
                <p className="font-bold leading-tight">
                  t = <span className="num">{v.t.toFixed(1)}</span> {v.t >= minT ? '≧' : '<'} {minT.toFixed(1)} mm <span style={{ color: v.t >= minT ? undefined : '#e11d48' }}>{v.t >= minT ? 'OK' : 'NG'}</span>
                </p>
              </div>
              <div className="rounded-lg bg-studio-800/70 px-2 py-1">
                <p className="text-[11px] leading-tight text-ink-dim">垂直補剛材の硬さ(11.4.4)</p>
                <p className="font-bold leading-tight">
                  Iv ≧ <span className="num">{Math.round(needI(v.b, v.t, gammaV(v.a, v.b)) / 1e4).toLocaleString()}</span> cm⁴
                </p>
              </div>
              <div className={`rounded-lg px-2 py-1 ${strengthOk ? 'bg-studio-800/70' : 'bg-yield/10'}`}>
                <p className="text-[11px] leading-tight text-ink-dim">強度の照査(11.2.5。座屈とは別)</p>
                <p className="font-bold leading-tight" style={{ color: strengthOk ? undefined : '#e11d48' }}>
                  {strengthOk ? 'OK' : 'NG'}
                </p>
              </div>
            </div>
          </div>
          <LabMore>
            <p>
              b = 2000mm として、b/t = {lab.bt} なら t = {v.t.toFixed(1)}mm。σ は腹板の上の縁の圧縮応力、τ はせん断応力(N/mm²)。かっこ内は許容応力度 σa・τa に対する割合。鋼種・板厚・補剛材を変えても、σ と τ の値はそのまま。図の点 = (√曲げの項, √せん断の項)。「③ 垂直補剛材の間隔」の四分円と同じ図で、点が円の外なら間隔の条件を満たしません。最小腹板厚は b/{MIN_THICK[lab.grade][lab.nh]}。
            </p>
            <ul className="ml-4 list-disc">
              <li>
                曲げ単独: σ = {lab.sigma} {lab.sigma <= al.sa ? '≦' : '>'} σa = {al.sa} → <b>{lab.sigma <= al.sa ? 'OK' : 'NG'}</b>
              </li>
              <li>
                せん断単独: τ = {lab.tau} {lab.tau <= al.ta ? '≦' : '>'} τa = {al.ta} → <b>{lab.tau <= al.ta ? 'OK' : 'NG'}</b>
              </li>
              <li>
                組合せ: {cc.applies ? <>(σ/σa)² + (τ/τa)² = {cc.value.toFixed(2)} {cc.value <= 1.2 ? '≦' : '>'} 1.2 → <b>{cc.value <= 1.2 ? 'OK' : 'NG'}</b></> : 'σ・τ のどちらかが許容値の 45% 以下なので、組合せの式は適用外'}
              </li>
            </ul>
            <p>
              参考(弾性座屈、安全率なし): σcr = {sCr.toFixed(0)}、τcr = {tCr.toFixed(0)} N/mm²、(σ/σcr)² + (τ/τcr)² = {((lab.sigma / sCr) ** 2 + (lab.tau / tCr) ** 2).toFixed(2)}
              {lab.nh > 0 ? '(水平補剛材の効果は入れていない値)' : ''}。σa = {al.sa}、τa = {al.ta} N/mm²(板厚 40mm 以下)。
            </p>
          </LabMore>
        </Card>
      }
      note={`桁と腹板の絵は模式図で、波・しわの形と大きさ、色(応力)は計算結果ではありません。座屈応力は、周辺を単純支持とした弾性座屈の式(E = 200,000 N/mm²、ν = 0.3)です。道示の式・表は ${SRC} 11.2.5・11.4 の形で、計算の応力が小さいときの最小腹板厚・補剛材の省略の割り増し(最大 1.2)、補剛材の剛さの照査、腹板の上の縁より下の応力の違いなどは、実験室では扱っていません。`}
    />
  );
}
