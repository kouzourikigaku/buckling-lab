/* 地図(A0)のマスに添える、座屈の形の小さな絵。色は力の種類ごと */

export const FORCE_COLOR: Record<string, string> = {
  comp: '#0b6fc2',
  bend: '#7c3aed',
  combo: '#4338ca',
  shear: '#0f9f6e',
  point: '#334155',
  rib: '#db2777',
};

const ink = '#1f2a44';
const steel = '#cbd5e1';

/** 矢印(x1,y1 → x2,y2) */
function Ar({ x1, y1, x2, y2, c }: { x1: number; y1: number; x2: number; y2: number; c: string }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = 4;
  const p = (da: number) => `${x2 - h * Math.cos(a + da)},${y2 - h * Math.sin(a + da)}`;
  return (
    <g stroke={c} fill={c} strokeWidth={1.6} strokeLinecap="round">
      <line x1={x1} y1={y1} x2={x2 - 2 * Math.cos(a)} y2={y2 - 2 * Math.sin(a)} />
      <polygon points={`${x2},${y2} ${p(0.5)} ${p(-0.5)}`} stroke="none" />
    </g>
  );
}

/** 正弦の波の線 */
const wave = (x0: number, x1: number, y: number, amp: number, n: number) => {
  let d = '';
  for (let i = 0; i <= 24; i++) {
    const x = x0 + ((x1 - x0) * i) / 24;
    d += `${i ? 'L' : 'M'}${x.toFixed(1)},${(y + amp * Math.sin((Math.PI * n * i) / 24)).toFixed(1)}`;
  }
  return d;
};

export function Pict({ id, color }: { id: number; color: string }) {
  const c = color;
  let body: React.ReactNode = null;
  switch (id) {
    case 1: // 板の局部座屈
      body = (
        <>
          <rect x={10} y={6} width={28} height={24} rx={1.5} fill={steel} stroke={ink} strokeWidth={1} />
          <path d={wave(12, 36, 12, 3, 3)} stroke={c} strokeWidth={1.8} fill="none" />
          <path d={wave(12, 36, 24, -3, 3)} stroke={c} strokeWidth={1.8} fill="none" />
          <Ar x1={2} y1={18} x2={9} y2={18} c={ink} />
          <Ar x1={46} y1={18} x2={39} y2={18} c={ink} />
        </>
      );
      break;
    case 2: // 柱の座屈
    case 3: // 連成
      body = (
        <>
          <path d="M24,8 Q34,19 24,32" stroke={c} strokeWidth={4} fill="none" strokeLinecap="round" />
          {id === 3 && <path d="M27.5,11 l2,1.5 l-1,2 l2,1.5 l-1,2 l2,1.5 l-1,2 l2,1.5" stroke={ink} strokeWidth={1} fill="none" />}
          <Ar x1={24} y1={0} x2={24} y2={7} c={ink} />
          <rect x={18} y={32} width={12} height={3} fill={ink} />
        </>
      );
      break;
    case 12: // 骨組
      body = (
        <>
          <path d="M10,32 Q9,20 16,10 L38,10 Q39,22 38,32" stroke={c} strokeWidth={3} fill="none" strokeLinejoin="round" />
          <path d="M10,32 L10,10 L36,10 L36,32" stroke={steel} strokeWidth={1.2} strokeDasharray="2 2" fill="none" />
          <Ar x1={16} y1={1} x2={16} y2={8} c={ink} />
          <Ar x1={38} y1={1} x2={38} y2={8} c={ink} />
          <rect x={6} y={32} width={8} height={3} fill={ink} />
          <rect x={34} y={32} width={8} height={3} fill={ink} />
        </>
      );
      break;
    case 4: // 圧縮フランジの張り出し
      body = (
        <>
          <rect x={6} y={14} width={36} height={8} fill={steel} stroke={ink} strokeWidth={1} />
          <path d={wave(6, 42, 13, -3, 4)} stroke={c} strokeWidth={2} fill="none" />
          <line x1={6} y1={22} x2={42} y2={22} stroke={ink} strokeWidth={2.4} />
          <Ar x1={0} y1={18} x2={5} y2={18} c={ink} />
          <Ar x1={48} y1={18} x2={43} y2={18} c={ink} />
        </>
      );
      break;
    case 5: // 腹板の曲げ座屈
      body = (
        <>
          <rect x={8} y={6} width={32} height={24} fill={steel} stroke={ink} strokeWidth={1} />
          <line x1={6} y1={6} x2={42} y2={6} stroke={ink} strokeWidth={2.5} />
          <line x1={6} y1={30} x2={42} y2={30} stroke={ink} strokeWidth={2.5} />
          <ellipse cx={17} cy={12} rx={5} ry={3.4} fill="none" stroke={c} strokeWidth={1.8} />
          <ellipse cx={31} cy={12} rx={5} ry={3.4} fill="none" stroke={c} strokeWidth={1.8} />
          <line x1={8} y1={18} x2={40} y2={18} stroke={ink} strokeWidth={0.8} strokeDasharray="2 2" />
        </>
      );
      break;
    case 6: // 横倒れ
      body = (
        <>
          <path d="M4,14 Q24,4 44,14" stroke={c} strokeWidth={3} fill="none" />
          <path d="M4,26 L44,26" stroke={ink} strokeWidth={2.4} />
          <path d="M4,14 L4,26 M44,14 L44,26" stroke={ink} strokeWidth={1.2} />
          <path d="M24,9 L24,26" stroke={steel} strokeWidth={1.5} />
          <path d="M30,30 a6,4 0 1 0 -12,0" stroke={c} strokeWidth={1.4} fill="none" />
        </>
      );
      break;
    case 7: // はり柱
      body = (
        <>
          <path d="M22,8 Q33,19 22,32" stroke={c} strokeWidth={4} fill="none" strokeLinecap="round" />
          <Ar x1={22} y1={0} x2={22} y2={7} c={ink} />
          <Ar x1={44} y1={19} x2={32} y2={19} c={ink} />
          <rect x={16} y={32} width={12} height={3} fill={ink} />
        </>
      );
      break;
    case 8: // せん断
      body = (
        <>
          <rect x={8} y={6} width={32} height={24} fill={steel} stroke={ink} strokeWidth={1} />
          {[0, 1, 2].map((i) => (
            <ellipse key={i} cx={16 + i * 8} cy={24 - i * 6} rx={7} ry={2.6} transform={`rotate(-38 ${16 + i * 8} ${24 - i * 6})`} fill="none" stroke={c} strokeWidth={1.7} />
          ))}
          <Ar x1={14} y1={2} x2={36} y2={2} c={ink} />
          <Ar x1={34} y1={34} x2={12} y2={34} c={ink} />
        </>
      );
      break;
    case 10: // 集中荷重で腹板
      body = (
        <>
          <rect x={8} y={4} width={32} height={24} fill={steel} stroke={ink} strokeWidth={1} />
          <line x1={6} y1={28} x2={42} y2={28} stroke={ink} strokeWidth={2.5} />
          <path d="M18,28 Q24,14 30,28" stroke={c} strokeWidth={2.2} fill="none" />
          <Ar x1={24} y1={36} x2={24} y2={30} c={c} />
        </>
      );
      break;
    case 9: // 支点上補剛材
      body = (
        <>
          <rect x={10} y={4} width={28} height={24} fill={steel} stroke={ink} strokeWidth={1} />
          <line x1={8} y1={28} x2={40} y2={28} stroke={ink} strokeWidth={2.5} />
          <line x1={8} y1={4} x2={40} y2={4} stroke={ink} strokeWidth={2.5} />
          <path d="M24,5 Q30,16 24,27" stroke={c} strokeWidth={4} fill="none" />
          <Ar x1={24} y1={36} x2={24} y2={30} c={ink} />
        </>
      );
      break;
    case 11: // 補剛板
      body = (
        <>
          <rect x={8} y={6} width={32} height={24} rx={1.5} fill={steel} stroke={ink} strokeWidth={1} />
          {[16, 24, 32].map((x) => (
            <line key={x} x1={x} y1={6} x2={x} y2={30} stroke={c} strokeWidth={2.4} />
          ))}
          {[12, 20, 28, 36].map((x, i) => (
            <ellipse key={x} cx={x} cy={18} rx={2.2} ry={7} fill="none" stroke={ink} strokeWidth={0.9} opacity={i % 2 ? 0.5 : 0.9} />
          ))}
          <Ar x1={24} y1={0} x2={24} y2={5} c={ink} />
        </>
      );
      break;
  }
  return (
    <svg viewBox="0 0 48 36" className="h-9 w-12 shrink-0" aria-hidden>
      {body}
    </svg>
  );
}

/** 列の見出しの小さな絵: 板・部材・骨組 */
export function ScalePict({ s }: { s: string }) {
  return (
    <svg viewBox="0 0 40 22" className="mx-auto h-5 w-9" aria-hidden>
      {s === 'plate' && <path d={wave(6, 34, 11, 4, 2)} stroke={ink} strokeWidth={2} fill="none" />}
      {s === 'member' && <path d="M20,2 Q27,11 20,20" stroke={ink} strokeWidth={3} fill="none" />}
      {s === 'frame' && <path d="M8,21 L8,4 L32,4 L32,21" stroke={ink} strokeWidth={2.4} fill="none" />}
    </svg>
  );
}
