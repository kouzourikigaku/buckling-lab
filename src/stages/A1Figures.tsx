import type { RefObject } from 'react';
import { elasticMoment } from '../physics/ltb.ts';
import { COUPLED_END } from '../three/stageA1.ts';
import { FitTex } from '../ui/Tex.tsx';

const card = 'rounded-xl border border-studio-600 bg-white px-3 py-2 text-[13px]';
const button = 'rounded-lg border border-studio-600 px-2 py-2 font-bold text-comp hover:bg-blue-50';

export function Projection({scene, axis, stop, flip, reverse}: {
  scene: number; axis: RefObject<SVGGElement | null>; stop: (time: number | null) => void;
  flip: () => void; reverse: boolean;
}) {
  const twist = scene === 3;
  return <div className={card}>
    {scene !== 5 && <>
      <div className="flex justify-between gap-1 font-bold">
        <span>{twist ? '中央の断面を左端から見る' : '左端から¼の位置を上から見る'}</span>
        <span className="text-teal-700">{twist ? '緑は弱軸' : '緑は接線'}</span>
      </div>
      <svg viewBox="0 0 324 142" className="mx-auto max-h-36 w-full" role="img" aria-label="黒い曲げモーメントを緑の軸に投影した茶色の成分">
        <g transform={twist ? 'translate(119 71)' : 'translate(130 38)'}>
          <path d={twist ? 'M0 -65V65' : 'M-103 0H103'} stroke="#94a3b8" strokeDasharray="3 3" />
          <g key={scene} ref={axis}>
            {twist && <path d="M-32 -40H32M-32 40H32M0 -40V40" stroke="#a7d8d7" strokeWidth="7" />}
            <path d={twist ? 'M0 -70V70' : 'M-99 0H99'} stroke="#007e79" strokeWidth="2" />
            <line stroke="#bb5105" strokeWidth="7" strokeLinecap="round" />
          </g>
          <path d={twist ? 'M0 0H98m-9 -5l9 5 -9 5' : 'M0 0V98m-5 -9l5 9 5 -9'} fill="none" stroke="#1e293b" strokeWidth="2.6"/>
          <path data-drop="" stroke="#b45309" strokeWidth="1.5" strokeDasharray="4 3" />
          <circle r="3" fill="#1e293b"/>
          <text x={twist ? 105 : 10} y={twist ? 4 : 99} fontWeight="bold">M</text>
        </g>
        <text x="222" y="117" fill="#a34202" fontSize="12" fontWeight="bold">{twist ? '茶：横曲げ成分' : '茶：ねじり成分'}</text>
      </svg>
      <p>黒い矢印 M は、もとの曲げの回転軸です。緑の軸に落とした影（茶色）を見てください。</p>
      <FitTex block>{twist ? 'M_{y}=M\\sin\\theta\\approx M\\theta' : "T\\approx M u'"}</FitTex>
      <p className="mb-2 text-xs">{twist ? 'θ は断面のねじれ角（ラジアン）。小さい角度での近似です。' : 'u は横変位、u′ は桁に沿った横変位の傾き。中央では u が最大でも u′ はゼロです。'}</p>
    </>}
    <div className="flex flex-wrap gap-1">
      {scene !== 5 && <button className={button} onClick={() => stop(6)}>{twist ? 'ねじれだけ' : '横曲がりだけ'}</button>}
      <button className={button} onClick={() => stop(COUPLED_END)}>両方で止める</button>
      <button className={button} onClick={flip} aria-pressed={reverse}>{reverse ? '向きを戻す' : '逆に乱す'}</button>
      <button className={button} onClick={() => stop(null)}>▶ 再生</button>
    </div>
  </div>;
}

// H 600×300×10×20、薄肉近似。EIy と GJ は N mm²、EIw は N mm⁴。
const iy = 2 * 20 * 300 ** 3 / 12 + 560 * 10 ** 3 / 12;
const j = (2 * 300 * 20 ** 3 + 560 * 10 ** 3) / 3;
const iw = 20 * 300 ** 3 / 12 * 580 ** 2 / 2;
const critical = elasticMoment(12000, 200000 * iy, 77000 * j, 200000 * iw) / 1e6;

export function Stability({ratio, change}: {ratio:number; change:(v:number)=>void}) {
  const gain = ratio ** 2;
  return <div className={card}>
    <div className="flex justify-between font-bold">
      <span>等曲げ M　{(ratio * critical).toFixed(0)} kN·m</span>
      <span>限界 Mcr　{critical.toFixed(0)} kN·m</span>
    </div>
    <input className="my-2 w-full accent-teal-700" aria-label="曲げと弾性限界の比" type="range" min="0.5" max="1.5" step="0.01" value={ratio} onChange={e=>change(Number(e.target.value))}/>
    <div className="flex gap-2">{[0.7,1,1.3].map(v=><button className={button} key={v} onClick={()=>change(v)}>{v === 1 ? '限界' : v+'倍'}</button>)}</div>
    <FitTex block>{'(M/M_{cr})^2='+ratio.toFixed(2)+'^2='+gain.toFixed(2)}</FitTex>
    {[1,gain].map((v,i)=><div key={i} className="my-1 flex items-center gap-2">
      <span className="w-14">{i ? '一巡後' : '乱れ'}</span>
      <span className="flex-1 rounded bg-slate-100"><span style={{width:(100*v/2.25)+'%'}} className={'block h-2 rounded '+(i?'bg-teal-700':'bg-slate-400')}/></span>
    </div>)}
    <b>{gain === 1 ? 'つり合う（安定限界）' : gain < 1 ? '小さくなる（安定）' : '大きくなる（不安定）'}</b>
    <p className="mt-1 text-xs">操作すると一巡後で停止します。一次モードの静的な比較です。時間変化や座屈後の変形量は予測しません。場面3の断面、長さ12 m、E = 200、G = 77 GPa の弾性例です。</p>
  </div>;
}

export function MomentDiagram() {
  return <div className={card}>
    <b>曲げモーメントの分布　同じ最大値で比較</b>
    <svg viewBox="0 0 320 97" className="w-full" role="img" aria-label="等曲げでは長方形、中央集中荷重では三角形の分布">
      <path d="M10 10h140v50H10Z M170 60l70 -50 70 50Z" stroke="#007e79" fill="#ccfbf1" strokeWidth="2"/>
      <path d="M10 10H310" stroke="#475569" strokeDasharray="4 3"/>
      <g fontSize="12" textAnchor="middle"><text x="80" y="84">等曲げ</text><text x="240" y="84">中央集中荷重</text></g>
    </svg>
    <p>曲げが小さい区間は変形の増幅に寄与しにくくなります。一方、上フランジに載る鉛直荷重は、断面が傾くとさらに倒す側に作用し得ます。</p>
  </div>;
}
