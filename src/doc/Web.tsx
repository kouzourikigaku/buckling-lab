// 補足「腹板の座屈のしくみ」: A3 から外した、座屈係数 k・曲げとせん断の相関・張力場。
import type { ReactNode } from 'react';
import { C_PLATE, K_BEND } from '../physics/web.ts';
import { FitTex, Tex } from '../ui/Tex.tsx';
import { Box, EXW, KTable, Quarter, SRC } from './webParts.tsx';
import { MovieLink, P } from './ui.tsx';
import { Term } from '../ui/glossary.tsx';

function H2({ children }: { children: ReactNode }) {
  return <h2 className="jp mt-6 border-l-4 border-comp pl-2.5 text-lg font-bold leading-snug">{children}</h2>;
}

export default function Web({ onStage }: { onStage: (n: number) => void }) {
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <P>
        橋の桁の腹板は、道路橋示方書(平成24年版)では寸法の決まり(厚さ・補剛材の位置・間隔・硬さ)で設計します(A3)。この章は、その決まりの裏にある、腹板の役目とせん断で斜めに波打つわけ、波打つ応力の求め方・曲げとせん断の重なり・波打ったあとの粘り(張力場)をまとめたものです。
      </P>
      <section id="wb-sh" className="scroll-mt-4">
        <H2>腹板の役目と、せん断で斜めに波打つわけ</H2>
        <P>桁を押すと下へたわみ、上のフランジは縮み、下のフランジは伸びます。曲げは主に上下のフランジが受け持ちます(映像1 のテコと同じ)。真ん中の腹板は、上下のフランジをつなぎ、桁が縦に「ずれる」のを止めています。</P>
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
        <P>支点の近くを、縦に薄く切った板の束で考えます。つながっていなければ、隣どうしが上下にずれます(トランプの束をずらすように)。実際の桁は腹板でつながっていて、縦の切れ目には上下逆向きの力、横の切れ目には前後逆向きの力が働き合って、ずれを止めています。この逆向きの対がせん断力、1mm² あたりの大きさがせん断応力 τ です。中央に荷重を載せた桁では、左の支点から荷重の直前まで、せん断力の大きさは同じです。</P>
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
          <line x1="147" y1="18" x2="93" y2="18" stroke="#0f9f6e" strokeWidth="2.4" markerEnd="url(#ar8s)" />
          <line x1="93" y1="112" x2="147" y2="112" stroke="#0f9f6e" strokeWidth="2.4" markerEnd="url(#ar8s)" />
          <text x="180" y="70" fontSize="10" fill="#6d28d9">τ(鉛直)</text>
          <text x="8" y="70" fontSize="10" fill="#6d28d9">τ</text>
          <text x="152" y="14" fontSize="10" fill="#0f9f6e">τ(水平)</text>
          <text x="152" y="124" fontSize="10" fill="#0f9f6e">τ</text>
        </svg>
        <p className="text-xs leading-relaxed">
          腹板の小さな四角には、縦の面に上下の力(<span style={{ color: '#6d28d9' }}>紫</span> = 鉛直のせん断)、横の面に前後の力(<span style={{ color: '#0f9f6e' }}>緑</span> = 水平のせん断)が働きます。縦の対だけだと四角は回ってしまうので、同じ大きさの横の対が必ず組になります(共役せん断)。A3 で τ と書くのは、この1組の大きさです。下の「ずらすと斜めにゆがむ」も、この組で押されたときの形です。
        </p>
      </Box>
        <P>腹板の上に小さな四角を描き、上の辺と下の辺を逆向きにずらすと、四角は斜めにゆがみ(平行四辺形)、斜めの一方は伸び、もう一方は縮みます。せん断を受けた板の中には、斜めの引張と斜めの圧縮が隠れています。押される斜めの向きは細い柱と同じで、薄いと横へ逃げて波打ちます(せん断座屈)。</P>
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
      </section>
      <section id="wb-k" className="scroll-mt-4">
        <H2>波打ちにくさは、倍率 k で比べる</H2>
        <P>同じ大きさのパネルでも、押され方で波打ちにくさが違います。その倍率が座屈係数 k です。一様な圧縮(映像5)の 4 に対して、曲げは 23.9(どちらも長い板の値)。引っ張られる下半分が支えてくれるので、約6倍強い。せん断は正方形のパネルで 9.34 で、補剛材の間隔を狭めるほど大きくなります。座屈する応力は映像5 と同じ式で、k だけが変わります。</P>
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
      </section>
      <section id="wb-int" className="scroll-mt-4">
        <H2>曲げとせん断は、余裕を分け合う</H2>
        <P>実際の桁では、曲げとせん断が同時に働きます。曲げは、それだけなら波打つ大きさの 9割。せん断も、それだけなら波打たない大きさ。それでも2つを合わせると波打ちます。2つは、波打ちにくさの余裕を分け合っているのです(A2 の使用割合と同じ考え方)。下の図の点が四分円に届くと、座屈の目安に達します(よく使われる近似です)。</P>
<Box title="曲げとせん断の相関(一般論。弾性座屈、安全率なし)">
        <FitTex block className="text-base">{String.raw`\left(\dfrac{\sigma}{\sigma_{cr}}\right)^2+\left(\dfrac{\tau}{\tau_{cr}}\right)^2\le 1`}</FitTex>
        <Quarter xl="σ/σcr(曲げ)" yl="τ/τcr(せん断)" dot={[0.9, 0.436]} curveLabel="座屈の目安" />
        <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
          <li>
            横 = 曲げの割合(いまの <Tex>{'\\sigma'}</Tex> ÷ 曲げだけで波打つ <Tex>{'\\sigma_{cr}'}</Tex>)、縦 = せん断の割合(<Tex>{'\\tau'}</Tex> ÷ <Tex>{'\\tau_{cr}'}</Tex>)
          </li>
          <li>点が円の内側なら波打たない。曲げ 0.9 とせん断 0.436 は、それぞれ 1 より小さいが、合わせると円に届く(0.9² + 0.436² = 1)。この近似では、届いた所が座屈の目安</li>
          <li>A2 の使用割合は足し算(三角)だった。こちらは2乗の足し算なので、円になる。片方が小さいうちは、もう片方の余裕はあまり減らない</li>
        </ul>
        <p className="mt-1 text-xs text-ink-dim">この形は、周辺を支えた長方形の板の計算・実験によく合う目安として、多くの教科書・基準で使われます。</p>
      </Box>
      </section>
      <section id="wb-tf" className="scroll-mt-4">
        <H2>波打っても、斜めの引張で耐える。式には安全率で入る</H2>
        <P>せん断で波打った腹板は、すぐには壊れません。しわに沿った斜めの帯が引っ張られて荷重を運び、補剛材は押される柱、上下のフランジは弦になって、桁がトラス橋のように働きます。これを張力場と呼びます。では、計算式に張力場は入っているのか。道路橋示方書(平成24年版)II 11.4 の式に、張力場の耐力を足す項はありません。式はあくまで「波打たないか」を確かめる形です。張力場は、その安全率の大きさにだけ入っています。波打つ応力に対する安全率を、純圧縮の 1.7 から、純せん断では 1.25 まで下げているのが、張力場の余力を見込んだ分です(A3「③ 垂直補剛材の間隔」)。米国の AISC や欧州の Eurocode 3 は、条件つきで張力場の耐力そのものを計算して足します。</P>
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
      </section>
      <MovieLink n={8} label="桁の腹板(寸法で決める)" onStage={onStage} />
    </div>
  );
}
