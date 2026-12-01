import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ALLOW, C_PLATE, GRADE_COL, GRADES, K_BEND, MIN_THICK, NO_VSTIFF, SPACING, combinedCheck, impliedSafety, kShear, sigmaCrBend, tauCr } from '../physics/web.ts';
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
    head: '桁の腹板が、波打つ',
    body: '映像7 までは柱でした。この映像は、橋の桁(けた)です。I形の桁は、上下のフランジが曲げを受け持ち、真ん中の腹板(ウェブ)がせん断を受け持ちます。腹板は高さが大きく、軽くするために薄く作るので、波打つ(座屈する)ことがあります。曲げの大きい中ほどでは上の方が、せん断の大きい支点の近くでは斜めに。',
  },
  {
    kicker: 'パネルとは',
    head: 'フランジと補剛材で囲まれた区画',
    body: '腹板には、ところどころに縦の板(垂直補剛材)を付けます。上下のフランジと垂直補剛材で囲まれた区画を「パネル」と呼び、周りが枠になって支えます。圧縮側に水平補剛材を付ければ、パネルはさらに小さく区切られます。腹板の座屈は、このパネルごとに考えます。これが、この映像でいう「パネル座屈」です。',
  },
  {
    kicker: '同じ式',
    head: '式は映像5 の板と同じ。k が変わる',
    body: 'パネルも板なので、座屈応力は映像5 と同じ式 σcr = k × π²E/{12(1 − ν²)} × (t/b)² で表せます。(t/b)² が効くので、薄いほど急に弱くなります。変わるのは座屈係数 k だけ。一様な圧縮では k = 4 でした。曲げとせん断では、力の分布が違うので k が変わります。',
  },
  {
    kicker: '曲げの座屈',
    head: '引張側が抑えるので、k = 23.9',
    body: '曲げでは、応力は上の縁の圧縮から下の縁の引張まで直線で変わります。波打つのは圧縮側だけで、引張側は板を引き伸ばして波を抑えます。そのため k = 23.9 と、一様な圧縮の約6倍になります。それでも腹板は高さに比べてとても薄いので、曲げの座屈は大事な照査です。',
  },
  {
    kicker: 'せん断の座屈',
    head: '斜めのしわ。補剛材の間隔で k が変わる',
    body: 'せん断は、板をずらす向きの力です。45°の向きに見ると、一方は引張、もう一方は圧縮になっています。その圧縮で波打ち、斜めのしわが寄ります(せん断座屈。座屈応力は τcr で表す)。k はパネルの縦横の比で変わり、補剛材の間隔 a を狭めるほど大きくなります。',
  },
  {
    kicker: '相関',
    head: '曲げとせん断が重なると、余裕が減る',
    body: '実際の桁では、曲げとせん断が同時に働きます。それぞれ単独なら座屈しない大きさでも、重なると座屈することがあります。一般には (σ/σcr)² + (τ/τcr)² ≦ 1 の形(四分円)で、両方をまとめて確かめます。',
  },
  {
    kicker: '道示 ①',
    head: '垂直補剛材の間隔の式は、同じ四分円',
    body: '道路橋示方書(平成24年版)は、腹板の座屈を、腹板の厚さと補剛材の間隔・剛さの規定(II 11.4)で防ぎます。垂直補剛材の間隔の式は、曲げとせん断の相関の形をしています。数字を座屈の式に直すと、k = 23.9・5.34・4 を約 1.25 で割った値と読めます。',
  },
  {
    kicker: '道示 ②',
    head: '水平補剛材は、圧縮側の 0.2b に',
    body: '曲げで波打つのは圧縮側なので、水平補剛材は圧縮フランジの近くに付けます(1段なら 0.20b、2段なら 0.14b と 0.36b)。曲げに対して強くなり、腹板を薄くできます。間隔の式の σ の分母は 345 → 900 → 3000、最小の腹板厚は b/152 → b/256 → b/310(SM400 の例)と変わります。',
  },
  {
    kicker: '合成応力度',
    head: '11.2.5 は強度の照査。座屈とは別',
    body: '道路橋示方書には (σb/σa)² + (τb/τa)² ≦ 1.2 という、似た形の式もあります(II 11.2.5 合成応力度の照査)。これは、断面の1点で、曲げの応力とせん断の応力が重なっても鋼が降伏しないかを見る強度の照査です。座屈の照査ではありません。比べる相手が許容応力度 σa・τa で、右辺が 1.2 です。',
  },
  {
    kicker: '座屈のあと',
    head: '斜めの引張で、まだ耐える(張力場)',
    body: 'せん断で波打った腹板は、すぐには壊れません。しわに沿った斜めの帯が引張で耐え、補剛材が柱として押され、トラスのように荷重を運び続けます(張力場)。道路橋示方書(平成24年版)の腹板の規定は、波打たないことを確かめる形で、この余力を見込みません。AISC(米国)や Eurocode 3(欧州)は見込みます。映像5 の「薄い板の余力」と同じ話です。',
  },
  {
    kicker: '実験室',
    head: '腹板の厚さと補剛材を決める',
    body: '腹板の薄さ、補剛材の間隔、水平補剛材の段数、曲げとせん断の応力を動かして、垂直補剛材の間隔の式(道示 II 11.4.3)と、最小の腹板厚(II 11.4.2)を確かめてください。',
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
function KTable({ hi }: { hi: 'comp' | 'bend' | 'shear' }) {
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
        {row('comp', '一様な圧縮', '4', `σcr = ${ex.comp.toFixed(0)}`)}
        {row('bend', '曲げ', '23.9', `σcr = ${ex.bend.toFixed(0)}`)}
        {row('shear', 'せん断(a = b)', '9.34', `τcr = ${ex.shear(1).toFixed(0)}`)}
      </tbody>
    </table>
  );
}

/**
 * 四分円の相関図。横 = 曲げの割合、縦 = せん断の割合。r = 円の半径。
 * box: 0〜1 の四角(σ ≦ σa・τ ≦ τa)を描いて円を中に切る。skip: 両方 0.45 以下の区画(照査しなくてよい)
 */
function Quarter(props: { r?: number; box?: boolean; skip?: boolean; xl: string; yl: string; dot?: [number, number]; dotRef?: Ref<SVGCircleElement>; curveLabel?: string }) {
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
      {props.skip && <rect x={X(0)} y={Y(0.45)} width={0.45 * S} height={0.45 * S} fill="#cbd5e1" opacity={0.55} />}
      {props.skip && (
        <text x={X(0.225)} y={Y(0.2)} fontSize="8.5" textAnchor="middle" fill="#475569">
          照査しない
        </text>
      )}
      <path d={`M${X(r)},${Y(0)} A${r * S},${r * S} 0 0 0 ${X(0)},${Y(r)} L${X(0)},${Y(0)} Z`} fill="#6d28d9" opacity={0.12} clipPath="url(#q-box)" />
      <path d={`M${X(r)},${Y(0)} A${r * S},${r * S} 0 0 0 ${X(0)},${Y(r)}`} fill="none" stroke="#6d28d9" strokeWidth={2.2} clipPath="url(#q-box)" />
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

function Side({ scene, dotRef }: { scene: number; dotRef: Ref<SVGCircleElement> }) {
  if (scene === 0)
    return (
      <Box title="桁の板の役目">
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>
            <Term id="flange">フランジ</Term> … 曲げを受け持つ。上は圧縮、下は引張(中央を押したとき)
          </li>
          <li>
            <Term id="web">腹板</Term> … 上下のフランジをつなぎ、せん断を受け持つ。曲げの応力も、上の圧縮から下の引張まで直線で受ける
          </li>
          <li>腹板は高さが大きく、薄い(例: 高さ 2000mm に厚さ 10〜15mm)。そのため座屈が問題になる</li>
        </ul>
      </Box>
    );
  if (scene === 1)
    return (
      <Box title={`パネルの寸法(記号は ${SRC} 11.4 に合わせる)`}>
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>
            <Tex>{'a'}</Tex> … 垂直補剛材の間隔。<Tex>{'b'}</Tex> … 上下のフランジの純間隔(腹板の板幅)。<Tex>{'t'}</Tex> … 腹板の厚さ
          </li>
          <li>補剛材の役目: パネルを区切って座屈を防ぐ/腹板の形を保つ/支点や荷重の集まる所で荷重を受ける(その補剛材は柱として設計する。II 11.5)</li>
          <li>水平補剛材は、垂直補剛材と反対の側に付けることが多い(絵もそうしています)</li>
        </ul>
        <p className="mt-1 text-xs text-ink-dim">
          映像5 の<Term id="rib">リブ</Term>で区切った区画も「パネル」と呼びますが、この映像では桁の腹板のパネルのことです。
        </p>
      </Box>
    );
  if (scene >= 2 && scene <= 4)
    return (
      <Box title="パネルの座屈応力(周辺を単純支持とした弾性座屈)">
        <FitTex block className="text-base">{String.raw`\sigma_{cr}=k\,\dfrac{\pi^2E}{12(1-\nu^2)}\left(\dfrac{t}{b}\right)^2`}</FitTex>
        {scene === 4 && (
          <FitTex block className="text-base">{String.raw`\tau_{cr}=k_\tau\,\dfrac{\pi^2E}{12(1-\nu^2)}\left(\dfrac{t}{b}\right)^2,\quad k_\tau=\begin{cases}5.34+4\,(b/a)^2 & (a\ge b)\\ 4+5.34\,(b/a)^2 & (a<b)\end{cases}`}</FitTex>
        )}
        <p className="text-xs leading-relaxed">
          <Tex>{'\\pi^2E/\\{12(1-\\nu^2)\\}'}</Tex> = {Math.round(C_PLATE).toLocaleString()} N/mm²(<Tex>{'E'}</Tex> = 200,000、<Tex>{'\\nu'}</Tex> = 0.3)。例の腹板は <Tex>{'b'}</Tex> = {EXW.b}mm、<Tex>{'t'}</Tex> = {EXW.t}mm(<Tex>{'b/t'}</Tex> ≒ {Math.round(EXW.b / EXW.t)})。単位は N/mm²。
        </p>
        <KTable hi={scene === 2 ? 'comp' : scene === 3 ? 'bend' : 'shear'} />
        {scene === 3 && <p className="mt-1 text-xs leading-relaxed">曲げの σcr は、圧縮の縁の応力で表します。k = {K_BEND} は、パネルが長いとき(波の長さが約 0.7b)の値です。</p>}
        {scene === 4 && (
          <div className="mt-1 text-xs leading-relaxed">
            <p>
              a/b = 2 → <Tex>{'k_\\tau'}</Tex> = {kShear(2, 1).toFixed(2)}、1 → {kShear(1, 1).toFixed(2)}、0.5 → {kShear(0.5, 1).toFixed(1)}。
            </p>
            <p className="text-ink-dim">教科書では、短い辺で測って τcr = (5.34 + 4(短い辺/長い辺)²) × … × (t/短い辺)² と書くことが多い。a &lt; b の式は、これを道示と同じ b の形に直したものです。</p>
          </div>
        )}
      </Box>
    );
  if (scene === 5)
    return (
      <Box title="曲げとせん断の相関(一般論。弾性座屈、安全率なし)">
        <FitTex block className="text-base">{String.raw`\left(\dfrac{\sigma}{\sigma_{cr}}\right)^2+\left(\dfrac{\tau}{\tau_{cr}}\right)^2\le 1`}</FitTex>
        <Quarter xl="σ/σcr(曲げ)" yl="τ/τcr(せん断)" dotRef={dotRef} curveLabel="座屈" />
        <p className="text-xs leading-relaxed">
          <Tex>{'\\sigma_{cr}'}</Tex> … 曲げだけのときの座屈応力(k = 23.9)。<Tex>{'\\tau_{cr}'}</Tex> … せん断だけのときの座屈応力。曲げ 0.9 とせん断 0.44 は、それぞれ単独なら座屈しないが、合わせると円に届く(0.9² + 0.44² ≒ 1)。
        </p>
        <p className="mt-1 text-xs text-ink-dim">この形は、周辺を支えた長方形の板の計算・実験によく合う目安として、多くの教科書・基準で使われます。</p>
      </Box>
    );
  if (scene === 6)
    return (
      <Box title={`垂直補剛材の間隔(${SRC} 11.4.3(2)、水平補剛材なし)`}>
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
        <Quarter xl="(b/100t)² σ/345" yl="(b/100t)² τ/(77+…)" curveLabel="= 1" />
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
  if (scene === 7)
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
  if (scene === 8) {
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
        <p className="mt-1 text-xs text-ink-dim">右辺の 1.2 は、2つの応力の最大が同時には起きにくいことなどを見込んだ値と読めますが、理由は原典の解説で確かめていません。</p>
      </Box>
    );
  }
  if (scene === 9)
    return (
      <Box title="座屈のあとの余力(張力場)の扱い">
        <ul className="mt-1 space-y-1 text-xs leading-relaxed">
          <li>
            <b>{SRC}</b> … 腹板の規定(11.4)は、腹板厚と補剛材の間隔・剛さで「波打たない」ことを確かめる形。張力場を見込む規定は、抜粋した範囲にはありません。
          </li>
          <li>
            <b>AISC 360(米国)・Eurocode 3(EN 1993-1-5、欧州)</b> … 条件を満たせば、せん断の座屈のあとの余力(張力場など)を耐力に見込めます。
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
  // 相関の場面: 3D の点の位置を、横の欄のグラフへ毎フレーム写す
  const { canvasRef, capRef, show } = useShow(
    (c) => new Stage8Show(c),
    (sh) => {
      const d = dotRef.current;
      if (!d || !sh.pt.on) return;
      d.setAttribute('cx', String(QX(sh.pt.x)));
      d.setAttribute('cy', String(QY(sh.pt.y)));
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
      scene={scene}
      total={SCENES.length}
      text={SCENES[scene]}
      onScene={go}
      canvasRef={canvasRef}
      capRef={capRef}
      hint="桁と腹板の絵は、しくみを示す模式図です(波・しわ・たわみは見やすく誇張。色は応力の向きと大きさの目安)・なぞると回転・2本指で移動と拡大縮小(PC は右ドラッグ・ホイール)"
      side={
        <>
          <Side scene={scene} dotRef={dotRef} />
          {(scene === 0 || scene === 2 || scene === 3 || scene === 7 || scene === 8) && <StressLegend note={scene === 2 ? '腹板の色 = 一様な圧縮。' : '腹板とフランジの色 = 曲げの応力。上が圧縮、下が引張。'} />}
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
            <p className="mt-2">
              最小腹板厚(11.4.2): t = {v.t.toFixed(1)}mm {v.t >= minT ? '≧' : '<'} b/{MIN_THICK[lab.grade][lab.nh]} = {minT.toFixed(1)}mm → <b>{v.t >= minT ? 'OK' : 'NG'}</b>
            </p>
            <p className="mt-2">
              合成応力度(11.2.5): {cc.applies ? `(σ/σa)² + (τ/τa)² = ${cc.value.toFixed(2)}(≦ 1.2 なら OK)` : 'σ・τ のどちらかが許容値の 45% 以下 → 照査しない'}。<b>{cc.ok ? 'OK' : 'NG'}</b>
            </p>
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
