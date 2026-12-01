import { useState } from 'react';
import type { ReactNode } from 'react';
import { C_PLATE, K_BEND, kShear, sigmaCrBend, tauCr } from '../physics/web.ts';
import { Stage8Show } from '../three/stage8.ts';
import type { Lab8 } from '../three/stage8.ts';
import { StoryShell, StressLegend, useShow } from '../ui/Story.tsx';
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

function Side({ scene }: { scene: number }) {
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
  return null;
}

export default function Stage8() {
  const [scene, setScene] = useState(0);
  const [lab] = useState<Lab8>({ bt: 150, ab: 1, nh: 0, sigma: 120, tau: 60 });
  const { canvasRef, capRef, show } = useShow((c) => new Stage8Show(c));
  const go = (n: number) => {
    const next = Math.max(0, Math.min(SCENES.length - 1, n));
    setScene(next);
    show.current?.setScene(next);
  };
  void lab;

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
          <Side scene={scene} />
          {(scene === 0 || scene === 2 || scene === 3) && <StressLegend note={scene === 2 ? '腹板の色 = 一様な圧縮。' : '腹板とフランジの色 = 曲げの応力。上が圧縮、下が引張。'} />}
        </>
      }
      note={`桁と腹板の絵は模式図で、波・しわの形と大きさ、色(応力)は計算結果ではありません。座屈応力は、周辺を単純支持とした弾性座屈の式(E = 200,000 N/mm²、ν = 0.3)です。道示の式・表は ${SRC} 11.2.5・11.4 の形です。`}
    />
  );
}
