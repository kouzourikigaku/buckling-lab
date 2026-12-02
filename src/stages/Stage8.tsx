import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ALLOW, C_PLATE, GRADE_COL, GRADES, K_BEND, MIN_THICK, NO_VSTIFF, SPACING, combinedCheck, impliedSafety, sigmaCrBend, spacingCheck, tauCr } from '../physics/web.ts';
import type { Grade } from '../physics/web.ts';
import { LAB8_0, Stage8Show, lab8Values } from '../three/stage8.ts';
import type { Lab8 } from '../three/stage8.ts';
import type { Ref } from 'react';
import { Card, LabMore, LabSlider, StoryShell, StressLegend, useShow } from '../ui/Story.tsx';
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
    body: '支点の近くを、縦に薄く切った板の束(左)と、横に薄く切って重ねた板(右)で考えます。つながっていなければ、左は隣どうしが上下にずれ(トランプの束をずらすように)、右は曲げると端で上下の板が前後にずれます。実際の桁は腹板でつながっていて、縦の切れ目には上下逆向きの力、横の切れ目には前後逆向きの力が働き合って、ずれを止めています。この逆向きの対がせん断力、1mm² あたりの大きさがせん断応力 τ(タウ)です。縦と横のせん断応力は、同じ大きさで必ず組になって働きます(右の欄)。中央に荷重を載せたこの桁では、左の支点から荷重の直前まで、せん断力の大きさは同じです。',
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
    head: '波打つ応力に余裕を見て、厚さと間隔を決める',
    body: '道路橋示方書(平成24年版)は、設計の荷重がかかっても、腹板のパネルそのものが波打たないように寸法を決めています(別の座屈を先に起こさせる、という意味ではありません)。決めるのは、腹板の厚さの下限、垂直補剛材の間隔の上限、補剛材の硬さの3つ。間隔の式は、前の場面の四分円を、波打つ応力を 1.25 で割った値で確かめる形です。点が半径 1 の円でなく、半径 0.8(= 1/1.25)の円の内側に入ればよい(右の図)。1.25 は一様な圧縮の 1.7 より小さい安全率で、波打っても斜めの引張で耐える余力(場面13)を見込んだ分です。',
  },
  {
    kicker: '水平補剛材',
    head: '曲げには、上の方に横の板',
    body: '曲げで波打つのは、押される上の方だけでした。そこで、上の方に横の板(水平補剛材)を付けて区切ります。位置は、1段なら上から 0.20b、2段なら 0.14b と 0.36b(b は腹板の高さ)。曲げに対してずっと強くなり、そのぶん腹板を薄くできます。',
  },
  {
    kicker: '座屈と強度',
    head: '「波打たないか」と「鋼が耐えるか」は別',
    body: '同じ腹板の同じ応力で、2つの照査をします。座屈の照査(11.4.3 の間隔の式)は、薄い板が形を保てずに波打たないかを見ます。比べる相手は波打つ応力で、腹板の薄さ b/t と補剛材の間隔 a/b で決まります。強度の照査(11.2.5 合成応力度)は、鋼そのものが、曲げとせん断を同時に受けても降伏しないかを見ます。比べる相手は許容応力度で、鋼の種類だけで決まります。右の例のように、補剛材の間隔を広げると、座屈の照査だけが厳しくなり、強度の照査は変わりません。式の形は似ていますが、見ているものが違うので、両方を確かめます。',
  },
  {
    kicker: '座屈のあと',
    head: '波打っても、斜めの引張で耐える。式には安全率で入る',
    body: 'せん断で波打った腹板は、すぐには壊れません。しわに沿った斜めの帯が引っ張られて荷重を運び、補剛材は押される柱、上下のフランジは弦になって、桁がトラス橋のように働きます。これを張力場と呼びます。では、計算式に張力場は入っているのか。道路橋示方書(平成24年版)II 11.4 の式に、張力場の耐力を足す項はありません。式はあくまで「波打たないか」を確かめる形です。張力場は、その安全率の大きさにだけ入っています。波打つ応力に対する安全率を、純圧縮の 1.7 から、純せん断では 1.25 まで下げているのが、張力場の余力を見込んだ分です(場面10)。米国の AISC や欧州の Eurocode 3 は、条件つきで張力場の耐力そのものを計算して足します。',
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
/** 場面10: 波打つ線(半径 1、点線)と、道示の間隔の式の線(半径 0.8 = 1/1.25、実線)。間の帯が 1.25倍の余裕 */
function QuarterMargin() {
  const S = 120;
  const ox = 40;
  const oy = 168;
  const X = (v: number) => ox + v * S;
  const Y = (v: number) => oy - v * S;
  const arc = (r: number) => `M${X(r)},${Y(0)} A${r * S},${r * S} 0 0 0 ${X(0)},${Y(r)}`;
  const r0 = 1 / 1.25;
  return (
    <svg viewBox="0 0 250 200" className="mx-auto mt-2 block w-full max-w-[320px]" role="img" aria-label="波打つ線と、道示の間隔の式の線">
      <path d={`${arc(1)} L${X(0)},${Y(r0)} A${r0 * S},${r0 * S} 0 0 1 ${X(r0)},${Y(0)} Z`} fill="#6d28d9" opacity={0.16} />
      <path d={`${arc(r0)} L${X(0)},${Y(0)} Z`} fill="#16a34a" opacity={0.1} />
      <path d={arc(1)} fill="none" stroke="#e11d48" strokeWidth={2} strokeDasharray="5 4" />
      <path d={arc(r0)} fill="none" stroke="#6d28d9" strokeWidth={2.4} />
      <line x1={X(0)} y1={Y(0)} x2={X(1.3)} y2={Y(0)} stroke="#1f2a44" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1.3)} stroke="#1f2a44" />
      {[0.8, 1].map((v) => (
        <g key={v} fontSize="9" fill="#44536e">
          <text x={X(v)} y={Y(0) + 11} textAnchor="middle">{v}</text>
          <text x={X(0) - 4} y={Y(v) + 3} textAnchor="end">{v}</text>
        </g>
      ))}
      <text x={X(1.3)} y={Y(0) + 24} fontSize="9.5" textAnchor="end" fill="#1f2a44">σ/σcr(曲げ)</text>
      <text x={X(0) + 4} y={Y(1.3) - 4} fontSize="9.5" fill="#1f2a44">τ/τcr(せん断)</text>
      <text x={X(0.72) + 4} y={Y(0.72) - 6} fontSize="9" fill="#e11d48">波打つ(半径 1)</text>
      <text x={X(0.06)} y={Y(0.16)} fontSize="8.5" fill="#15803d">道示の式で OK</text>
      <text x={X(0.06)} y={Y(0.16) + 11} fontSize="8.5" fill="#15803d">(半径 0.8 の内側)</text>
      <rect x={X(0.86)} y={Y(1.22)} width="9" height="9" fill="#6d28d9" opacity={0.3} />
      <text x={X(0.86) + 12} y={Y(1.22) + 8} fontSize="9" fill="#4c1d95">= 1.25倍の余裕</text>
    </svg>
  );
}

/** 波打つ応力に対する安全率(垂直補剛材のある腹板)。土木学会 座屈基礎講座の資料 p.50 */
function SafetyBars() {
  const rows: [string, number, string][] = [
    ['純圧縮', 1.7, '#1d4ed8'],
    ['純曲げ', 1.4, '#1f2a44'],
    ['純せん断', 1.25, '#6d28d9'],
  ];
  return (
    <div className="mt-2 border-t border-studio-700 pt-2 text-xs">
      <p className="font-bold">波打つ応力に対する安全率(垂直補剛材のある腹板)</p>
      {rows.map(([n, v, c]) => (
        <div key={n} className="mt-1 flex items-center gap-2">
          <span className="w-14 shrink-0">{n}</span>
          <span className="block h-3 rounded" style={{ width: `${(v / 1.8) * 70}%`, background: c }} />
          <span className="num font-bold">{v}</span>
        </div>
      ))}
      <p className="mt-1 leading-relaxed text-ink-dim">
        垂直補剛材のある腹板は、波打っても張力場(場面13)で耐える余力が期待できるので、その分だけ安全率を下げて調整している。間隔の式は、せん断の 1.25 で作られている(曲げの項も 1.25)。出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」pp.50・57。
      </p>
    </div>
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
        <svg viewBox="0 0 240 130" className="mx-auto mt-2 block w-full max-w-[280px]" role="img" aria-label="腹板の小さな四角に働く、縦の面と横の面のせん断応力">
          <defs>
            <marker id="ar8s" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 Z" fill="#6d28d9" />
            </marker>
          </defs>
          <rect x="85" y="30" width="70" height="70" fill="#eef2f7" stroke="#1f2a44" strokeWidth="1.5" />
          {/* 縦の面: 右の面は下向き、左の面は上向き(支点の近くの左の片と同じ向き。鉛直のせん断) */}
          <line x1="168" y1="38" x2="168" y2="90" stroke="#6d28d9" strokeWidth="2.4" markerEnd="url(#ar8s)" />
          <line x1="72" y1="92" x2="72" y2="40" stroke="#6d28d9" strokeWidth="2.4" markerEnd="url(#ar8s)" />
          {/* 横の面: 上の面は左向き、下の面は右向き(水平のせん断。縦の対と逆回り) */}
          <line x1="147" y1="18" x2="93" y2="18" stroke="#ea580c" strokeWidth="2.4" markerEnd="url(#ar8s)" />
          <line x1="93" y1="112" x2="147" y2="112" stroke="#ea580c" strokeWidth="2.4" markerEnd="url(#ar8s)" />
          <text x="180" y="70" fontSize="10" fill="#6d28d9">τ(鉛直)</text>
          <text x="8" y="70" fontSize="10" fill="#6d28d9">τ</text>
          <text x="152" y="14" fontSize="10" fill="#ea580c">τ(水平)</text>
          <text x="152" y="124" fontSize="10" fill="#ea580c">τ</text>
        </svg>
        <p className="text-xs leading-relaxed">
          腹板の小さな四角には、縦の面に上下の力(<span style={{ color: '#6d28d9' }}>紫</span> = 鉛直のせん断)、横の面に前後の力(<span style={{ color: '#ea580c' }}>橙</span> = 水平のせん断)が働きます。縦の対だけだと四角は回ってしまうので、同じ大きさの横の対が必ず組になります(共役せん断)。この映像で τ と書くのは、この1組の大きさです。次の場面の「ずらすと斜めにゆがむ」も、この組で押されたときの形です。
        </p>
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
        <p className="mt-1 text-xs leading-relaxed">
          目的は1つ: <b>設計の荷重で、補剛材に囲まれたパネルが波打たないこと</b>。そのために3つを決める。
        </p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs leading-relaxed">
          <li>腹板の厚さの下限(下の表): 曲げの応力が許容応力度いっぱいでも、曲げで波打たない厚さ(せん断は考えずに、座屈の照査の式から出した値)。ただし水平補剛材2段の b/310 は、溶接のひずみ・組み立てと運搬・板の面外の振動を考えた、座屈によらない限界</li>
          <li>垂直補剛材の間隔の上限: 曲げとせん断が重なっても波打たない間隔(下の図)</li>
          <li>補剛材の硬さ(必要剛比): パネルの縁が動かない硬さ。縁が動くと、区切った意味がなくなる</li>
        </ol>
        <QuarterMargin />
        <p className="text-xs leading-relaxed">
          前の場面の四分円(点線、半径 1)が「波打つ」線。道示の間隔の式は、その内側の半径 0.8 = 1/1.25 の円(実線)で確かめる形です。波打つ応力に対して 1.25倍の余裕(紫の帯)を見ていることになります。
        </p>
        <SafetyBars />
        <details className="mt-2 border-t border-studio-700 pt-2 text-xs">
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
  if (scene === 12)
    return (
      <Box title="張力場は、計算式に入るのか">
        <table className="mt-1 w-full text-xs">
          <thead>
            <tr className="text-ink-dim">
              <th className="text-left font-normal" />
              <th className="text-left font-normal">張力場の耐力の項</th>
              <th className="text-left font-normal">張力場の入り方</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="pr-2 align-top font-bold">{SRC} 11.4</td>
              <td className="pr-2 align-top">なし</td>
              <td className="align-top">波打つ応力に対する安全率を小さくする(純圧縮 1.7 → 純せん断 1.25)</td>
            </tr>
            <tr className="border-t border-studio-700">
              <td className="pr-2 align-top font-bold">AISC 360(米国)・Eurocode 3(EN 1993-1-5、欧州)</td>
              <td className="pr-2 align-top">あり(条件つき)</td>
              <td className="align-top">座屈後のせん断耐力(張力場など)を計算して、耐力に含める</td>
            </tr>
          </tbody>
        </table>
        <svg viewBox="0 0 300 92" className="mx-auto mt-2 block w-full max-w-[340px]" role="img" aria-label="道示の腹板のせん断の、使う範囲・余裕・張力場の余力の模式図">
          <rect x="10" y="30" width="184" height="22" fill="#16a34a" opacity="0.35" />
          <rect x="194" y="30" width="46" height="22" fill="#6d28d9" opacity="0.3" />
          <rect x="240" y="30" width="52" height="22" fill="#ea580c" opacity="0.18" stroke="#ea580c" strokeDasharray="4 3" />
          <line x1="240" y1="22" x2="240" y2="60" stroke="#e11d48" strokeWidth="2" />
          <text x="100" y="45" fontSize="10" textAnchor="middle" fill="#14532d">設計で使う範囲</text>
          <text x="217" y="45" fontSize="9" textAnchor="middle" fill="#4c1d95">1.25倍</text>
          <text x="266" y="45" fontSize="9" textAnchor="middle" fill="#9a3412">張力場</text>
          <text x="240" y="16" fontSize="9" textAnchor="middle" fill="#e11d48">波打つ τcr</text>
          <text x="194" y="72" fontSize="9" textAnchor="middle" fill="#4c1d95">τcr/1.25</text>
          <text x="266" y="72" fontSize="9" textAnchor="middle" fill="#9a3412">計算しない</text>
          <text x="10" y="86" fontSize="8.5" fill="#55637b">模式図(長さは目安。張力場の余力の大きさは腹板と補剛材で変わる)</text>
        </svg>
        <ul className="mt-1 space-y-1 text-xs leading-relaxed">
          <li>道示の式は、波打つ応力 τcr を 1.25 で割った所までしか使わない。張力場の余力(橙の点線)は計算しない</li>
          <li>その代わり、張力場の余力があるので、余裕(紫)を、一様な圧縮の 1.7 より小さい 1.25 にしている。「張力場は、安全率の大きさにだけ入っている」と読む</li>
          <li>張力場が働くには、帯の引張を受け止める補剛材とフランジが要る。垂直補剛材のある腹板だけが対象</li>
        </ul>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">
          出典: 土木学会 鋼構造委員会 座屈基礎講座「道路橋示方書と座屈設計事項」(平成18年)p.50「垂直補剛材を有する場合、張力場作用による座屈後強度が期待できる → 座屈強度に対する安全率の低減で調整」。平成24年版での位置づけは、同版の解説で確認してください。
        </p>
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
          <Side scene={scene} dotRef={dotRef} arcRef={arcRef} />
          {(scene === 0 || scene === 1 || scene === 5 || scene === 7 || scene === 10) && <StressLegend note={scene === 7 ? '左のパネルの色 = 一様な圧縮、真ん中 = 曲げ。右のせん断のパネルは、応力の大きさが面全体で同じなので、色の濃淡ではなく斜めの線で示す: 橙「\\」= 斜めの引張、青「/」= 斜めの圧縮(どちらも大きさ τ、45°)。' : '腹板とフランジの色 = 曲げの応力。上が圧縮、下が引張。'} />}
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
          <div className="mt-1.5 grid grid-cols-2 gap-x-3">
            <LabSlider label="薄さ b/t" term="bt" value={lab.bt} min={80} max={320} step={2} show={`${lab.bt}`} color="#6d28d9" onChange={(x) => change({ bt: x })} />
            <LabSlider label="間隔 a/b" value={lab.ab} min={0.4} max={1.5} step={0.05} show={lab.ab.toFixed(2)} color="#1f2a44" onChange={(x) => change({ ab: x })} />
            <LabSlider label="縁の圧縮 σ" value={lab.sigma} min={0} max={260} step={5} show={`${lab.sigma}(${Math.round((lab.sigma / al.sa) * 100)}%)`} color="#1d4ed8" onChange={(x) => change({ sigma: x })} />
            <LabSlider label="せん断 τ" value={lab.tau} min={0} max={150} step={5} show={`${lab.tau}(${Math.round((lab.tau / al.ta) * 100)}%)`} color="#6d28d9" onChange={(x) => change({ tau: x })} />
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
              b = 2000mm として、b/t = {lab.bt} なら t = {v.t.toFixed(1)}mm。σ は腹板の上の縁の圧縮応力、τ はせん断応力(N/mm²)。かっこ内は許容応力度 σa・τa に対する割合。鋼種・板厚・補剛材を変えても、σ と τ の値はそのまま。図の点 = (√曲げの項, √せん断の項)。場面9・10 の四分円と同じ図で、点が円の外なら間隔の条件を満たしません。最小腹板厚は b/{MIN_THICK[lab.grade][lab.nh]}。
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
