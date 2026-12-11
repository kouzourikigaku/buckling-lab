// 迎え入れの場面の音。録音は使わず、その場で計算して鳴らす
const TAU = Math.PI * 2;
type State = { p: number; r: number };
const make: Record<string, [number, (d: number, s: State) => number]> = {
  pop: [0.18, (d, s) => { s.p += (TAU * 560 * (0.6 + 0.4 * Math.min(1, d / 0.04))) / s.r; return 0.3 * Math.sin(s.p) * Math.min(1, d / 0.002) * Math.exp(-28 * d); }],
  tap: [0.08, (d, s) => { s.p += (TAU * 800) / s.r; return 0.22 * Math.sin(s.p) * Math.exp(-80 * d); }],
  ding: [1.2, (d) => [880, 1108.7, 1318.5].reduce((v, f, i) => { const e = Math.max(0, d - i * 0.07); return v + 0.09 * Math.sin(TAU * f * e) * Math.exp(-5 * e); }, 0)],
};

export function makeSound(quiet: boolean) {
  let ac: AudioContext | null = null;
  const cache: Record<string, AudioBuffer> = {};
  return {
    /** 画面に触れたときに呼ぶ(ブラウザは、触れるまで音を出せない) */
    wake() {
      if (quiet || ac) return;
      try {
        ac = new AudioContext();
      } catch {
        /* 音が出なくても動く */
      }
    },
    play(name: 'pop' | 'tap' | 'ding', gain = 0.8) {
      if (!ac) return;
      const c = ac;
      cache[name] ??= (() => {
        const [dur, fn] = make[name];
        const n = Math.round(dur * c.sampleRate);
        const b = c.createBuffer(1, n, c.sampleRate);
        const a = b.getChannelData(0);
        const s = { p: 0, r: c.sampleRate };
        for (let i = 0; i < n; i++) a[i] = fn(i / s.r, s) * Math.min(1, (n - i) / 200);
        return b;
      })();
      const s = c.createBufferSource();
      const g = c.createGain();
      s.buffer = cache[name];
      g.gain.value = gain;
      s.connect(g).connect(c.destination);
      s.start();
    },
    close() {
      void ac?.close();
    },
  };
}
