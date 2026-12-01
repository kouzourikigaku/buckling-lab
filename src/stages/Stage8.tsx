import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ALLOW, C_PLATE, GRADE_COL, GRADES, K_BEND, MIN_THICK, NO_VSTIFF, SPACING, combinedCheck, impliedSafety, sigmaCrBend, tauCr } from '../physics/web.ts';
import type { Grade } from '../physics/web.ts';
import { LAB8_0, Stage8Show, lab8Values } from '../three/stage8.ts';
import type { Lab8 } from '../three/stage8.ts';
import type { Ref } from 'react';
import { Card, LabSlider, StoryShell, StressLegend, useShow } from '../ui/Story.tsx';
import type { SceneText } from '../ui/Story.tsx';
import { FitTex, Tex } from '../ui/Tex.tsx';
import { Term } from '../ui/glossary.tsx';

/** 例の腹板: 高さ b = 2000mm、厚さ t = 13mm(b/t ≒ 154) */
const EXW = { b: 2000, t: 13 };
const ex = {
  comp: sigmaCrBend(EXW.b, EXW.t, 4),
  bend: sigmaCrBend(EXW.b, EXW.t),
  shear: (ab: number) => tauCr(ab * EXW.b, EXW.b, EXW.t),
};

const SRC = '道路橋示方書(平成24年版)II';

const SCENES: SceneText[] = [
  {
    kicker: '現象',
    head: '橋の桁の腹板が、波打つ',
    body: '映像7 までは柱でした。この映像は、橋を支える桁(けた)です。I形の桁の中央を押すと、真ん中の薄い板(腹板)が波打つことがあります。曲げの大きい中ほどでは上の方が、支点の近くでは斜めにしわが寄ります。なぜ2通りの波打ち方があるのか。桁の中で、板がどんな力を受けているかから見ていきます。',
  },
  {
    kicker: '役割分担',
    head: '曲げはフランジ、ずれは腹板',
    body: '桁を押すと、下へたわみます。たわんだ桁の上のフランジは縮み、下のフランジは伸びます。曲げは主に、上下のフランジが受け持ちます(映像1 のテコと同じ)。では、真ん中の腹板は何をしているのか。上下のフランジをつなぎ、桁が縦に「ずれる」のを止めています。',
  },
  {
    kicker: 'せん断とは',
    head: 'せん断 = ずらそうとする力',
    body: '支点の近くを、縦に薄く切った板の束と考えます。左は支点が押し上げ、右は荷重が押し下げます。つながっていなければ、隣どうしが上下にずれてしまいます(トランプの束をずらすように)。実際の桁は腹板でつながっていて、どの切れ目でも、左の片には下向き、右の片には上向きの力が働き合って、ずれを止めています。この逆向きの対がせん断力、腹板の断面 1mm² あたりの大きさがせん断応力 τ(タウ)です。中央に荷重を載せたこの桁では、左の支点から荷重の直前まで、せん断力の大きさは同じです。',
  },
  {
    kicker: 'ゆがみ',
    head: 'ずらすと、斜めに伸びて、斜めに縮む',
    body: '腹板の上に小さな四角を描き、上の辺と下の辺を逆向きにずらします。四角は斜めにゆがみ(平行四辺形)、斜めの一方は伸び、もう一方は縮みます。つまり、せん断を受けた板の中には、斜めの引張と斜めの圧縮が隠れています。せん断だけを取り出して見ると(純せん断)、向きは 45°、大きさはどちらも τ です。',
  },
  {
    kicker: 'せん断の座屈',
    head: '縮む斜めの向きに、波打つ',
    body: '斜めに押される向きは、細い柱を押すのと同じです(映像2)。腹板は薄いので、押す力がある大きさを超えると、横へ逃げて波打ちます。引っ張られる向きには波ができにくく、しわの山はおおむねその向きに伸びます。これがせん断座屈。支点の近くの斜めのしわの正体です。波打ち始めるせん断応力を τcr と書きます。',
  },
  {
    kicker: '曲げの座屈',
    head: '押される上の方だけが、波打つ',
    body: '今度は曲げです。腹板の上の方はフランジと同じく押され、下の方は引っ張られます。押される上の方は、映像5 の板と同じように波打ちます。引っ張られる下の方は波を抑えるので、波は押される上の方に集中します。中ほどの腹板の上が波打ったのは、これです。波打ち始める上の縁の圧縮応力を σcr と書きます。',
  },
  {
    kicker: '区切ると強い',
    head: '補剛材で区切ると、波打ちにくい',
    body: '長い腹板をせん断でずらすと、ある荷重で波打ちます。途中に縦の板(垂直補剛材)を付けて3つに区切り、同じ荷重をかけると、今度は波打ちません。荷重を約 1.6倍まで上げて、やっと波打ちます。柱は短いほど(映像2)、板は幅が狭いほど(映像5)座屈しにくいのと同じです。補剛材とフランジで囲まれた1つ1つの区画を「パネル」と呼びます。この映像の「パネル座屈」は、このパネルが波打つことです。',
  },
  {
    kicker: '倍率 k',
    head: '波打ちにくさは、倍率 k で比べる',
    body: '同じ大きさのパネルでも、押され方で波打ちにくさが違います。その倍率が座屈係数 k です。一様な圧縮(映像5)の 4 に対して、曲げは 23.9(どちらも長い板の値)。引っ張られる下半分が支えてくれるので、約6倍強い。せん断は正方形のパネルで 9.34 で、補剛材の間隔を狭めるほど大きくなります。座屈する応力は映像5 と同じ式で、k だけが変わります。',
  },
  {
    kicker: '重なると',
    head: '曲げとせん断は、余裕を分け合う',
    body: '実際の桁では、曲げとせん断が同時に働きます。曲げは、それだけなら波打つ大きさの 9割。せん断も、それだけなら波打たない大きさ。それでも2つを合わせると波打ちます。2つは、波打ちにくさの余裕を分け合っているのです(映像7 の使用割合と同じ考え方)。右の図の点が四分円に届くと、座屈の目安に達します(よく使われる近似です)。',
  },
  {
    kicker: '道示の決め方',
    head: '厚さと補剛材の決まりで、波打たせない',
    body: '道路橋示方書(平成24年版)は、腹板が波打たないように、寸法の決まりを置いています。腹板の厚さの下限、補剛材の間隔の上限、補剛材の硬さです。間隔の式の数字を調べると、前の場面の四分円を、波打つ応力に約 1.25倍の余裕を見て使った形になっています(土木学会の座屈基礎講座の資料でも、安全率 1.25 として説明されています)。',
  },
  {
    kicker: '水平補剛材',
    head: '曲げには、上の方に横の板',
    body: '曲げで波打つのは、押される上の方だけでした。そこで、上の方に横の板(水平補剛材)を付けて区切ります。位置は、1段なら上から 0.20b、2段なら 0.14b と 0.36b(b は腹板の高さ)。曲げに対してずっと強くなり、そのぶん腹板を薄くできます。',
  },
  {
    kicker: '座屈と強度',
    head: '「波打たないか」と「鋼が耐えるか」は別',
    body: '座屈の照査は、薄い板が形を保てずに波打たないかを見ます。厚さと区切り方で決まります。これとは別に、鋼そのものが、曲げの応力とせん断の応力を同時に受けても耐えるかを見る照査があります(道示 II 11.2.5 合成応力度)。式の形は似ていますが、見ているものが違うので、両方を確かめます。',
  },
  {
    kicker: '座屈のあと',
    head: '波打っても、斜めの引張で耐える',
    body: 'せん断で波打った腹板は、すぐには壊れません。しわに沿った斜めの帯が引っ張られて荷重を運び、補剛材は押される柱、上下のフランジは弦になって、桁がトラス橋のように働きます。これを張力場と呼びます。ここで扱った道路橋示方書(平成24年版)II 11.4 の式は、この余力を別に足す形ではありません。座屈後の強さを見込んで、座屈に対する安全率を小さめにする形で織り込んでいると説明されます(米国の AISC や欧州の Eurocode 3 は、条件つきで座屈後のせん断耐力を別に計算します)。映像5 の「薄い板の余力」と同じ話です。',
  },
  {
    kicker: '実験室',
    head: '腹板の厚さと補剛材を決める',
    body: '腹板の薄さ、補剛材の間隔、水平補剛材の段数、曲げとせん断の大きさを動かして、道示の間隔の式(II 11.4.3)と最小の厚さ(II 11.4.2)を確かめてください。間隔の式の値が 1 を超えると、11.4.3 の間隔の条件を満たしません。',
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

/** 座屈係数の表(場面2〜4) */
function KTable({ hi }: { hi?: 'comp' | 'bend' | 'shear' }) {
  const row = (k: typeof hi, name: string, kk: string, s: string) => (
    <tr className={k === hi ? 'font-bold text-gold' : ''}>
      <td className="pr-2">{name}</td>
      <td className="pr-2">
        <Tex>{kk}</Tex>
      </td>
      <td className="num">{s}</td>
    </tr>
  );
  return (
    <table className="mt-1 w-full text-xs">
      <thead>
        <tr className="text-ink-dim">
          <th className="text-left font-normal">力</th>
          <th className="text-left font-normal">k</th>
          <th className="text-left font-normal">例の腹板</th>
        </tr>
      </thead>
      <tbody>
        {row('comp', '一様な圧縮(長い板)', '4', `σcr = ${ex.comp.toFixed(0)}`)}
        {row('bend', '曲げ(長い板)', '23.9', `σcr = ${ex.bend.toFixed(0)}`)}
        {row('shear', 'せん断(正方形 a = b)', '9.34', `τcr = ${ex.shear(1).toFixed(0)}`)}
      </tbody>
    </table>
  );
}

/**
 * 四分円の相関図。横 = 曲げの割合、縦 = せん断の割合。r = 円の半径。
 * box: 0〜1 の四角(σ ≦ σa・τ ≦ τa)を描いて円を中に切る。skip: 両方 0.45 以下の区画(照査しなくてよい)
 */
function Quarter(props: { r?: number; box?: boolean; skip?: boolean; xl: string; yl: string; dot?: [number, number]; dotRef?: Ref<SVGCircleElement>; arcRef?: Ref<SVGPathElement>; curveLabel?: string }) {
  const r = props.r ?? 1;
  const S = 120;
  const ox = 40;
  const oy = 168;
  const X = (v: number) => ox + v * S;
  const Y = (v: number) => oy - v * S;
  const ticks = [0.5, 1];
  return (
    <svg viewBox="0 0 230 200" className="mx-auto mt-1 block w-full max-w-[300px]" role="img" aria-label="相関図">
      <defs>
        <clipPath id="q-box">
          <rect x={X(0)} y={Y(props.box ? 1 : 1.3)} width={(props.box ? 1 : 1.3) * S} height={(props.box ? 1 : 1.3) * S} />
        </clipPath>
      </defs>
      {props.skip && (
        <g fill="#cbd5e1" opacity={0.55}>
          <rect x={X(0)} y={Y(1)} width={0.45 * S} height={S} />
          <rect x={X(0.45)} y={Y(0.45)} width={0.55 * S} height={0.45 * S} />
        </g>
      )}
      {props.skip && (
        <text x={X(0.225)} y={Y(0.2)} fontSize="8" textAnchor="middle" fill="#475569">
          組合せ式は使わない
        </text>
      )}
      <path d={`M${X(r)},${Y(0)} A${r * S},${r * S} 0 0 0 ${X(0)},${Y(r)} L${X(0)},${Y(0)} Z`} fill="#6d28d9" opacity={0.12} clipPath="url(#q-box)" />
      <path ref={props.arcRef} d={`M${X(r)},${Y(0)} A${r * S},${r * S} 0 0 0 ${X(0)},${Y(r)}`} fill="none" stroke="#6d28d9" strokeWidth={2.2} clipPath="url(#q-box)" />
      {props.box && <rect x={X(0)} y={Y(1)} width={S} height={S} fill="none" stroke="#1f2a44" strokeWidth={1.4} strokeDasharray="4 3" />}
      <line x1={X(0)} y1={Y(0)} x2={X(1.3)} y2={Y(0)} stroke="#1f2a44" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1.3)} stroke="#1f2a44" />
      {ticks.map((v) => (
        <g key={v} fontSize="9" fill="#44536e">
          <text x={X(v)} y={Y(0) + 11} textAnchor="middle">
            {v}
          </text>
          <text x={X(0) - 4} y={Y(v) + 3} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <text x={X(1.3)} y={Y(0) + 24} fontSize="9.5" textAnchor="end" fill="#1f2a44">
        {props.xl}
      </text>
      <text x={X(0) + 4} y={Y(1.3) - 4} fontSize="9.5" fill="#1f2a44">
        {props.yl}
      </text>
      {props.curveLabel && (
        <text x={X(r * 0.74) + 4} y={Y(r * 0.74) - 4} fontSize="9" fill="#6d28d9">
          {props.curveLabel}
        </text>
      )}
      {(props.dot || props.dotRef) && <circle ref={props.dotRef} cx={X(props.dot?.[0] ?? 0)} cy={Y(props.dot?.[1] ?? 0)} r={5} fill="#1f2a44" stroke="#fff" strokeWidth={1.5} />}
    </svg>
  );
}
const QX = (v: number) => 40 + Math.min(1.3, v) * 120;
const QY = (v: number) => 168 - Math.min(1.3, v) * 120;
const safety = impliedSafety();

function Side({ scene, dotRef, arcRef }: { scene: number; dotRef: Ref<SVGCircleElement>; arcRef: Ref<SVGPathElement> }) {
  if (scene === 0)
    return (
      <Box title="この映像で見ること">
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>① 桁の中で、フランジと腹板は何を受け持つか(曲げと、ずれ = せん断)</li>
          <li>② せん断を受けた腹板は、なぜ斜めに波打つか</li>
          <li>③ 曲げを受けた腹板は、なぜ上の方だけ波打つか</li>
          <li>④ 区切ると、なぜ強くなるか。基準はどう決めているか</li>
        </ul>
        <p className="mt-1 text-xs text-ink-dim">
          <Term id="web">腹板</Term>は高さが大きく、薄い板です(例: 高さ 2000mm に厚さ 10〜15mm)。厚さは高さの 100分の1 にもならないので、波打ちが問題になります。
        </p>
      </Box>
    );
  if (scene === 1)
    return (
      <Box title="桁の板の役目">
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>
            <Term id="flange">フランジ</Term> … 曲げを受け持つ。中央を押すと、上は縮み(圧縮)、下は伸びる(引張)。中立軸から遠いほど曲げに効く(映像1)
          </li>
          <li>
            <Term id="web">腹板</Term> … 上下のフランジをつなぎ、桁が縦にずれるのを止める(せん断)。曲げでも、上の方は押され、下の方は引っ張られる
          </li>
        </ul>
      </Box>
    );
  if (scene === 2)
    return (
      <Box title="せん断(ずれ)とは">
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>はさみは英語で shears。紙を刃で上下逆向きに押して「ずらして」切る。この、ずらそうとする力がせん断</li>
          <li>桁では、支点が押し上げる力と荷重が押し下げる力の間で、断面ごとに上下逆向きの力が働く(せん断力)</li>
          <li>
            腹板が受けるせん断応力の目安: <Tex>{'\\tau=S/A_w'}</Tex>(S = せん断力、<Tex>{'A_w'}</Tex> = 腹板の断面積。道示 II 11.2.3)
          </li>
          <li>中央に荷重を載せた桁では、支点から荷重までの間で同じ大きさ。曲げ(中ほどで最大)とは逆に、支点の近くで目立つ</li>
        </ul>
      </Box>
    );
  if (scene === 3)
    return (
      <Box title="せん断 = 斜めの引張 + 斜めの圧縮">
        <svg viewBox="0 0 240 110" className="mx-auto mt-1 block w-full max-w-[300px]" role="img" aria-label="四角が斜めにゆがんだ形になる図">
          <rect x="20" y="25" width="60" height="60" fill="none" stroke="#1f2a44" strokeWidth="1.5" />
          <text x="50" y="104" fontSize="10" textAnchor="middle" fill="#44536e">ずらす前</text>
          <path d="M110 55 L132 55" stroke="#6d28d9" strokeWidth="2" markerEnd="url(#ar8)" />
          <defs>
            <marker id="ar8" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="#6d28d9" />
            </marker>
          </defs>
          <polygon points="148,25 208,25 232,85 172,85" fill="none" stroke="#1f2a44" strokeWidth="1.5" />
          <line x1="148" y1="25" x2="232" y2="85" stroke="#ea580c" strokeWidth="3" />
          <line x1="208" y1="25" x2="172" y2="85" stroke="#1d4ed8" strokeWidth="3" />
          <text x="190" y="104" fontSize="10" textAnchor="middle" fill="#44536e">ずらした後(誇張)</text>
        </svg>
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>
            <span style={{ color: '#ea580c' }}>オレンジの対角線は伸びる</span> = 斜めに引っ張られている
          </li>
          <li>
            <span style={{ color: '#1d4ed8' }}>青の対角線は縮む</span> = 斜めに押されている
          </li>
          <li>向きは 45°、大きさはどちらも τ。向きを変えて見ると、せん断は引張と圧縮の組み合わせになる(主応力)</li>
        </ul>
      </Box>
    );
  if (scene === 4)
    return (
      <Box title="斜めのしわができるまで">
        <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs leading-relaxed">
          <li>せん断で、腹板は斜めに押され、斜めに引っ張られる(前の場面)</li>
          <li>押される向きは、細い柱を押すのと同じ。薄いと、ある大きさで横へ逃げる(映像2 の座屈)</li>
          <li>引っ張られる向きには波ができにくい。だから、しわの山はおおむね引っ張られる向きに伸びる</li>
        </ol>
        <p className="mt-1 text-xs text-ink-dim">波打ち始めるせん断応力 τcr は、腹板が薄いほど、補剛材の間隔が広いほど小さい(場面7・8)。</p>
      </Box>
    );
  if (scene === 5)
    return (
      <Box title="曲げを受けた腹板の応力">
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>上の縁がいちばん強く押され、高さの中ほどで 0、下の縁はいちばん強く引っ張られる(直線の分布)</li>
          <li>押される上の方は、映像5 の板と同じように波打とうとする</li>
          <li>引っ張られる下の方は、波を抑える。だから波は押される上の方に集中する</li>
        </ul>
        <p className="mt-1 text-xs text-ink-dim">
          σcr は、上の縁の圧縮応力で表します。映像5 の板(全体を同じ強さで押す)より、ずっと大きな応力まで波打ちません(場面8)。
        </p>
      </Box>
    );
  if (scene === 6)
    return (
      <Box title={`パネルと補剛材(記号は ${SRC} 11.4 に合わせる)`}>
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
      </Box>
    );
  if (scene === 7)
    return (
      <Box title="パネルが波打ち始める応力(周辺を単純支持とした計算)">
        <FitTex block className="text-base">{String.raw`\sigma_{cr}=k\,\dfrac{\pi^2E}{12(1-\nu^2)}\left(\dfrac{t}{b}\right)^2`}</FitTex>
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>
            <Tex>{'(t/b)^2'}</Tex> … 厚さ ÷ 高さ の2乗。厚さが半分なら 4分の1(映像5 と同じ)
          </li>
          <li>
            <Tex>{'k'}</Tex> … 押され方と支え方で決まる倍率。せん断は <Tex>{'k_\\tau=5.34+4\\,(b/a)^2'}</Tex>(a ≧ b。a &lt; b では <Tex>{'4+5.34\\,(b/a)^2'}</Tex>)で、せん断の応力 τcr に使う
          </li>
          <li>
            <Tex>{'\\pi^2E/\\{12(1-\\nu^2)\\}'}</Tex> = {Math.round(C_PLATE).toLocaleString()} N/mm²(鋼。<Tex>{'E'}</Tex> = 200,000、<Tex>{'\\nu'}</Tex> = 0.3)
          </li>
        </ul>
        <p className="mt-1 text-xs">
          例の腹板(高さ <Tex>{'b'}</Tex> = {EXW.b}mm、厚さ <Tex>{'t'}</Tex> = {EXW.t}mm)で計算すると(N/mm²):
        </p>
        <KTable />
        <p className="mt-1 text-xs text-ink-dim">
          曲げの k = {K_BEND} は、パネルが長いとき(波の長さが高さの約 0.7倍)の値。道示の記号に合わせて b を腹板の高さにしています。教科書では、せん断を短い辺で測って書くことが多い。
        </p>
      </Box>
    );
  if (scene === 8)
    return (
      <Box title="曲げとせん断の相関(一般論。弾性座屈、安全率なし)">
        <FitTex block className="text-base">{String.raw`\left(\dfrac{\sigma}{\sigma_{cr}}\right)^2+\left(\dfrac{\tau}{\tau_{cr}}\right)^2\le 1`}</FitTex>
        <Quarter xl="σ/σcr(曲げ)" yl="τ/τcr(せん断)" dotRef={dotRef} arcRef={arcRef} curveLabel="座屈の目安" />
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>
            横 = 曲げの割合(いまの <Tex>{'\\sigma'}</Tex> ÷ 曲げだけで波打つ <Tex>{'\\sigma_{cr}'}</Tex>)、縦 = せん断の割合(<Tex>{'\\tau'}</Tex> ÷ <Tex>{'\\tau_{cr}'}</Tex>)
          </li>
          <li>点が円の内側なら波打たない。曲げ 0.9 とせん断 0.436 は、それぞれ 1 より小さいが、合わせると円に届く(0.9² + 0.436² = 1)。この近似では、届いた所が座屈の目安</li>
          <li>映像7 の使用割合は足し算(三角)だった。こちらは2乗の足し算なので、円になる。片方が小さいうちは、もう片方の余裕はあまり減らない</li>
        </ul>
        <p className="mt-1 text-xs text-ink-dim">この形は、周辺を支えた長方形の板の計算・実験によく合う目安として、多くの教科書・基準で使われます。</p>
      </Box>
    );
  if (scene === 9)
    return (
      <Box title={`腹板の決まり(${SRC} 11.4)`}>
        <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs leading-relaxed">
          <li>腹板の厚さの下限: 高さ b の何分の1以上(下の表)。薄すぎる腹板は使わない</li>
          <li>垂直補剛材の間隔の上限: 曲げとせん断の「余裕の分け合い」の式で決める(下の式)</li>
          <li>補剛材の硬さ: 枠として動かないだけの硬さ(必要剛比)。曲がる枠では区切った意味がない</li>
        </ol>
        <p className="mt-1 text-xs leading-relaxed text-ink-dim">支点や荷重の載る所の補剛材は、これとは別に、荷重を受ける柱としても確かめる(II 11.5)。</p>
        <Quarter xl="曲げの割合" yl="せん断の割合" curveLabel="= 1" />
        <p className="text-xs leading-relaxed">間隔の式も、場面9 と同じ四分円の形。ただし割合を、波打つ応力そのものでなく、それを約 1.25 で割った値で測る(余裕を見る)。</p>
        <details className="mt-2 border-t border-studio-700 pt-2 text-xs">
          <summary className="cursor-pointer font-bold">式と、四分円と読める理由を見る</summary>
        <FitTex block className="text-base">{String.raw`\left(\dfrac{b}{100t}\right)^4\left[\left(\dfrac{\sigma}{345}\right)^2+\left\{\dfrac{\tau}{77+58\,(b/a)^2}\right\}^2\right]\le 1\quad(a/b>1)`}</FitTex>
        <FitTex block className="text-base">{String.raw`\left(\dfrac{b}{100t}\right)^4\left[\left(\dfrac{\sigma}{345}\right)^2+\left\{\dfrac{\tau}{58+77\,(b/a)^2}\right\}^2\right]\le 1\quad(a/b\le 1)`}</FitTex>
        <p className="text-xs leading-relaxed">
          <Tex>{'\\sigma'}</Tex> … 腹板の縁圧縮応力度、<Tex>{'\\tau'}</Tex> … 腹板のせん断応力度(N/mm²)。a/b ≦ 1.5。
        </p>
        <div className="mt-2 border-t border-studio-700 pt-2 text-xs leading-relaxed">
          <p className="font-bold">座屈の式に直すと(座屈ラボの読み方。原典の解説では未確認)</p>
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
          表-11.4.1(水平補剛材なし)・表-11.4.2。垂直補剛材の剛さ: 1個の断面二次モーメント <Tex>{'I_v\\ge bt^3/11\\cdot\\gamma_{v}'}</Tex>、<Tex>{'\\gamma_v=8.0\\,(b/a)^2'}</Tex>(II 11.4.4)。計算の応力が小さいときの割り増しの規定(最大 1.2)は省きました。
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
    return (
      <Box title={`合成応力度の照査(${SRC} 11.2.5)`}>
        <FitTex block className="text-base">{String.raw`\left(\dfrac{\sigma_b}{\sigma_a}\right)^2+\left(\dfrac{\tau_b}{\tau_a}\right)^2\le 1.2,\quad \sigma_b\le\sigma_a,\quad \tau_b\le\tau_a`}</FitTex>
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
    );
  }
  if (scene === 12)
    return (
      <Box title="座屈のあとの余力(張力場)の扱い">
        <ul className="mt-1 space-y-1 text-xs leading-relaxed">
          <li>
            <b>{SRC}</b> … ここで扱った II 11.4 の式(腹板厚・補剛材の間隔・剛さ)は、波打たないことを確かめる形で、座屈後の余力(張力場)の耐力を別に足してはいません。土木学会 鋼構造委員会 座屈基礎講座の資料(平成18年)は、張力場による座屈後強度を見込んで安全率を下げる形で調整している(純せん断で 1.25 など)と説明しています。
          </li>
          <li>
            <b>AISC 360(米国)・Eurocode 3(EN 1993-1-5、欧州)</b> … 条件付きで、座屈後のせん断耐力(張力場など)を評価します。
          </li>
          <li>張力場が働くには、帯の引張を受け止める補剛材とフランジが要ります。映像5 の「薄い板の余力は当てにしない」と同じく、見込むかどうかは基準の決めごとです。</li>
        </ul>
      </Box>
    );
  return null;
}

export default function Stage8() {
  const [scene, setScene] = useState(0);
  const [lab, setLab] = useState<Lab8>(LAB8_0);
  const dotRef = useRef<SVGCircleElement>(null);
  const arcRef = useRef<SVGPathElement>(null);
  // 相関の場面: 3D の点の位置を、横の欄のグラフへ毎フレーム写す
  const { canvasRef, capRef, show } = useShow(
    (c) => new Stage8Show(c),
    (sh) => {
      const d = dotRef.current;
      if (!d || !sh.pt.on) return;
      d.setAttribute('cx', String(QX(sh.pt.x)));
      d.setAttribute('cy', String(QY(sh.pt.y)));
      // 点が線に届いたら、線を赤く太くする(3D で波打つのと同時)
      const a = arcRef.current;
      if (a) {
        a.setAttribute('stroke', sh.pt.hit ? '#e11d48' : '#6d28d9');
        a.setAttribute('stroke-width', sh.pt.hit ? '3.6' : '2.2');
      }
    },
  );
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    show.current?.setScene(next);
  };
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
  const bar = (u: number, max: number, color: string) => (
    <div className="relative mt-1 h-4 w-full overflow-hidden rounded bg-studio-800">
      <span className="block h-full" style={{ width: `${Math.min(100, (u / max) * 100)}%`, background: u > 1 ? '#e11d48' : color }} />
      <span className="absolute top-0 h-full w-0.5 bg-ink" style={{ left: `${100 / max}%` }} />
    </div>
  );
  const btn = (on: boolean) => `h-9 rounded-lg border px-2 text-xs font-bold ${on ? 'border-gold bg-gold text-white' : 'border-studio-600'}`;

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
          <Side scene={scene} dotRef={dotRef} arcRef={arcRef} />
          {(scene === 0 || scene === 1 || scene === 5 || scene === 7 || scene === 10) && <StressLegend note={scene === 7 ? '左のパネルの色 = 一様な圧縮、真ん中 = 曲げ。せん断のパネルは色を付けていない。' : '腹板とフランジの色 = 曲げの応力。上が圧縮、下が引張。'} />}
        </>
      }
      lab={
        <Card title="腹板の厚さと補剛材を決める(道示 平成24年版 II 11.4)">
          <div>
            <p className="text-base font-bold">鋼種</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {GRADES.map((g) => (
                <button key={g} className={btn(lab.grade === g)} onClick={() => change({ grade: g as Grade })}>
                  {g}
                </button>
              ))}
            </div>
            <p className="mt-3 text-base font-bold">水平補剛材</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {([0, 1, 2] as const).map((n) => (
                <button key={n} className={btn(lab.nh === n)} onClick={() => change({ nh: n })}>
                  {n === 0 ? 'なし' : `${n}段`}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <LabSlider label="腹板の薄さ b/t" term="bt" hint={`b = 2000mm として t = ${v.t.toFixed(1)}mm`} value={lab.bt} min={80} max={320} step={2} show={String(lab.bt)} color="#6d28d9" onChange={(x) => change({ bt: x })} />
            <LabSlider label="補剛材の間隔 a/b" value={lab.ab} min={0.4} max={1.5} step={0.05} show={lab.ab.toFixed(2)} color="#1f2a44" onChange={(x) => change({ ab: x })} />
            <LabSlider label="縁の圧縮応力 σ" hint="N/mm²(腹板の上の縁)" value={lab.sigma} min={0} max={260} step={5} show={String(lab.sigma)} color="#1d4ed8" onChange={(x) => change({ sigma: x })} />
            <LabSlider label="せん断応力 τ" hint="N/mm²" value={lab.tau} min={0} max={150} step={5} show={String(lab.tau)} color="#6d28d9" onChange={(x) => change({ tau: x })} />
          </div>
          <div className="mt-3 text-sm">
            <p>
              垂直補剛材の間隔の式(11.4.3)= <b>{v.value.toFixed(2)}</b>
              <span className="text-ink-dim">(曲げ {v.xs.toFixed(2)} + せん断 {v.xt.toFixed(2)})</span>
            </p>
            {bar(v.value, 1.5, '#6d28d9')}
            <Quarter xl="曲げの割合" yl="せん断の割合" dot={[Math.sqrt(v.xs), Math.sqrt(v.xt)]} curveLabel="= 1" />
            <p className="text-xs text-ink-dim">
              点 = (√曲げの項, √せん断の項)。場面9・10 の四分円と同じ図で、点が円の外なら間隔の条件を満たしません。{v.value <= 1 ? '→ 11.4.3 の間隔の条件を満たす' : '→ 満たさない'}
            </p>
            <p className="mt-2">
              最小腹板厚(11.4.2): t = {v.t.toFixed(1)}mm {v.t >= minT ? '≧' : '<'} b/{MIN_THICK[lab.grade][lab.nh]} = {minT.toFixed(1)}mm → <b>{v.t >= minT ? 'OK' : 'NG'}</b>
            </p>
            <div className="mt-2">
              <p>強度の照査(11.2.5。座屈とは別)</p>
              <ul className="ml-4 list-disc text-xs leading-relaxed">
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
            </div>
            <p className="mt-2 text-xs text-ink-dim">
              参考(弾性座屈、安全率なし): σcr = {sCr.toFixed(0)}、τcr = {tCr.toFixed(0)} N/mm²、(σ/σcr)² + (τ/τcr)² = {((lab.sigma / sCr) ** 2 + (lab.tau / tCr) ** 2).toFixed(2)}
              {lab.nh > 0 ? '(水平補剛材の効果は入れていない値)' : ''}。σa = {al.sa}、τa = {al.ta} N/mm²(板厚 40mm 以下)。
              {lab.ab > 1.5 ? '' : ''}
            </p>
          </div>
        </Card>
      }
      note={`桁と腹板の絵は模式図で、波・しわの形と大きさ、色(応力)は計算結果ではありません。座屈応力は、周辺を単純支持とした弾性座屈の式(E = 200,000 N/mm²、ν = 0.3)です。道示の式・表は ${SRC} 11.2.5・11.4 の形で、計算の応力が小さいときの最小腹板厚・補剛材の省略の割り増し(最大 1.2)、補剛材の剛さの照査、腹板の上の縁より下の応力の違いなどは、実験室では扱っていません。`}
    />
  );
}
