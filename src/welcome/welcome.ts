// はじめての人を迎える場面(アドレスに #welcome を付けて開いたときだけ)。
// 黄色い定規を押す → 指が力の矢印に変わる → 映像1 の枠にぴったり収まり、そのまま映像が続く。
// 画面の上に重ねるだけで、下の画面には手を加えない。終わったら、すべて取り除く
import './welcome.css';
import { makeSound } from './sound.ts';
import { World, clamp, lerp } from './world.ts';

/** 始まってからの秒(押した瞬間 = 0) */
const T = { arrow: 1.3, pair: 3.5, why: 6.3, fly: 8.4, land: 9.6, off: 10.1 };
/** 映像1 の最初の場面で、定規がしなっている所(17 秒のうち 3.55 秒) */
const SEEK = 3.55 / 17;

const ease = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * x * (x * (6 * x - 15) + 10);
};
/** 少し行き過ぎて戻る */
const back = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a)) - 1;
  return t <= a ? 0 : 1 + 2.4 * x * x * x + 1.4 * x * x;
};
function el<E extends keyof HTMLElementTagNameMap>(name: E, cls: string, parent: Element, text = ''): HTMLElementTagNameMap[E] {
  const e = document.createElement(name);
  e.className = cls;
  e.textContent = text;
  parent.append(e);
  return e;
}
const letters = (s: string) =>
  [...s].map((c, i) => {
    const e = document.createElement('span');
    e.textContent = c;
    e.style.setProperty('--i', String(i));
    return e;
  });

export async function startWelcome(hash: string) {
  const again = hash.includes('again'); // 定規をもう見たことがある人
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // 端末で動きを減らしている人には、飾りの動きを出さない
  const quiet = hash.includes('quiet'); // 音を消している人
  const app = document.getElementById('root')!;
  const root = document.createElement('section');
  root.className = 'wl';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', '黄色い定規。押すと曲がり、映像1 につながります。スペースキーでも押せます');
  document.body.append(root);
  const veil = el('div', 'wl-veil', root);
  const box = el('div', 'wl-box', root);
  const bg = el('div', 'wl-bg', box);
  const gl = el('canvas', 'wl-gl', box);
  const frame = el('div', 'wl-frame', box);
  const say = el('div', 'wl-say', frame);
  const word = el('p', 'wl-word', frame);
  const note = el('p', 'wl-note', frame, '※曲がりは見やすく誇張しています');
  const push = el('div', 'wl-tag', root, '押す力');
  const curtain = el('div', 'wl-curtain', root);
  const skip = el('button', 'wl-skip', root, 'とばす');
  skip.type = 'button';
  say.setAttribute('aria-live', 'polite');
  word.setAttribute('aria-hidden', 'true');
  const chars = letters('ぐにゃ。');
  word.append(...chars);

  let world: World;
  try {
    // 書体を待つ(遅いときは待たずに始める)
    await Promise.race([document.fonts.load('900 40px "Welcome Gothic"', 'ぐ0').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    world = new World(gl);
  } catch (e) {
    root.remove();
    throw e;
  }
  const sound = makeSound(quiet);
  app.inert = true;
  document.documentElement.style.overflow = 'hidden';
  window.scrollTo(0, 0);
  root.focus({ preventScroll: true });

  const st = { t: 0, th: 0, v: 0, k: 0, down: false, hold: 0, force: 0, idle: 0, go: 0, word: 0 };
  let raf = 0;
  let over = false;
  const cues = new Set<string>();
  const cue = (key: string, fn: () => void) => {
    if (cues.has(key)) return;
    cues.add(key);
    fn();
  };
  const line = (dim: string, big: string) => {
    say.replaceChildren();
    el('p', 'dim', say).append(...letters(dim));
    el('p', 'big', say).append(...letters(big));
  };
  line(again ? 'さっきの定規。もう1回、' : 'この定規を、', '押してみて。');

  function step(dt: number) {
    st.t += dt;
    st.idle += dt;
    if (st.go) st.go += dt;
    const go = st.go;
    const pressing = st.down || go > 0;
    // 放っておくと、ときどき軽く触れて誘う
    const nudge = !calm && !pressing && st.t > 1.6 && (st.idle + 1) % 2.6 < 0.34;
    st.k += ((pressing || nudge ? 1 : 0) - st.k) * (1 - Math.exp(-(pressing ? 26 : 16) * dt));
    if (pressing) st.hold += dt;
    st.force = st.k > 0.7 ? (pressing ? clamp(0.78 * (1 - Math.exp(-5 * st.hold)), 0.1) : nudge ? 0.12 : 0) : 0;
    // 定規: ばねの式を細かく進める
    const goal = lerp(st.force * 0.95, 0.88, ease(go, T.pair, T.pair + 0.8));
    const w = 2 * Math.PI * (st.force > 0 ? 5 : 4.3);
    const c = st.force > 0 ? w : 3.8;
    for (let i = 0; i < 4; i++) {
      st.v += ((-w * w * (st.th - goal) - c * st.v) * dt) / 4;
      st.th += (st.v * dt) / 4;
    }
    // 曲がったら、あとは自動で進む(すぐ放しても、力は残す)
    if (!go && st.down && st.th > 0.22) {
      st.go = 0.001;
      st.word = 1;
      line('押すと、', '');
      sound.play('pop', 0.5);
    }
    if (go > T.arrow)
      cue('arrow', () => {
        st.word = 0;
        line('この、押す力を', '矢印にすると。');
      });
    if (go > T.arrow + 0.75) cue('pop', () => sound.play('pop'));
    if (go > T.pair) cue('pair', () => line('真ん中で、支えて', '両側から、押す。'));
    if (go > T.pair + 1.15) cue('pop2', () => sound.play('pop'));
    if (go > T.why)
      cue('why', () => {
        line('この「なんで」を、', 'とことん、見る。');
        sound.play('ding');
      });
    if (go > T.fly)
      cue('fly', () => {
        say.style.opacity = skip.style.opacity = '0';
      });
    if (go > T.fly + 0.25) cue('seek', () => window.dispatchEvent(new CustomEvent('seek-scene', { detail: SEEK })));
    if (go > T.off) finish(true);
  }

  function draw() {
    const { go, t } = st;
    const fly = ease(go, T.fly, T.land);
    const col = ease(go, T.why - 0.2, T.why + 0.9);
    // 黄色い幕が開く
    curtain.style.clipPath = `circle(${150 * (1 - ease(t, 0.35, 1.05))}% at 50% 88%)`;
    // 枠: 画面いっぱい → 映像1 の場所
    const W = innerWidth;
    const H = innerHeight;
    const vbox = document.querySelector<HTMLElement>('[data-vbox]');
    let x0 = 0, y0 = 0, w = W, h = H, hdr = 0;
    if (fly > 0 && vbox) {
      const q = vbox.getBoundingClientRect();
      x0 = lerp(0, q.left, fly);
      y0 = lerp(0, q.top, fly);
      w = lerp(W, q.width, fly);
      h = lerp(H, q.height, fly);
      hdr = vbox.querySelector<HTMLElement>('[data-hdr]')?.offsetHeight ?? 0;
    }
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    Object.assign(box.style, {
      left: `${x0}px`,
      top: `${y0}px`,
      width: `${w}px`,
      height: `${h}px`,
      borderRadius: `${16 * Math.min(1, fly * 4)}px`,
      boxShadow: fly > 0 && fly < 1 ? `0 18px 60px rgba(27,53,112,${0.35 * Math.sin(Math.PI * fly)})` : '',
      opacity: String(1 - ease(go, T.land, T.off)),
    });
    veil.style.opacity = String(1 - ease(go, T.fly + 0.5, T.land));
    bg.style.opacity = String(col);
    note.style.opacity = String(1 - fly);
    const free = Math.max(0, hdr - 36);
    const bot = w / h < 1.2 ? 56 : 0;
    const p = world.draw({
      w, h, time: calm ? 0 : t, th: st.th, touch: st.k, force: st.force, col, fly,
      gone: ease(go, T.arrow + 0.35, T.arrow + 0.75),
      a1: back(go, T.arrow + 0.6, T.arrow + 1.05),
      a2: back(go, T.pair + 1.1, T.pair + 1.5),
      pair: ease(go, T.pair, T.pair + 1.4),
      turn: ease(go, T.pair - 0.1, T.pair + 1.5),
      leave: ease(go, T.pair + 0.35, T.pair + 1.3),
      ful: back(go, T.pair + 0.25, T.pair + 0.75),
      // 映像の側で、見出しの分だけ絵を下げているのに合わせる(kit.ts の HeaderFit)
      shift: ((free - bot) * 0.5) / h,
      fit: 1 + (0.6 * (free + bot)) / h,
    });
    push.style.opacity = String(clamp((go - T.arrow - 0.8) * 4) * (1 - clamp((go - T.pair) * 4)));
    push.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -100%)`;
    // しなる「ぐにゃ。」
    word.style.opacity = String(st.word);
    if (st.word) {
      const a0 = st.th * 0.66;
      const n = chars.length * 0.92;
      const slope = (q: number) => a0 * (2 * q - q * q);
      let x = 0, y = 0, prev = 0;
      chars.forEach((e, i) => {
        const mid = (i + 0.5) * 0.92;
        const am = slope((prev + mid) / 2 / n);
        const a = slope(mid / n);
        x += Math.cos(am) * (mid - prev);
        y += Math.sin(am) * (mid - prev);
        prev = mid;
        e.style.transform = `translate(${x - 0.5}em, ${y}em) rotate(${a}rad) skewX(${a * -14}deg)`;
      });
    }
  }

  const press = () => {
    if (st.go) return;
    sound.wake();
    sound.play('tap');
    st.down = true;
    st.hold = st.idle = 0;
  };
  const release = () => {
    st.down = false;
    st.idle = 0;
  };
  gl.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    press();
    try {
      gl.setPointerCapture(e.pointerId);
    } catch {
      /* なくても動く */
    }
  });
  gl.addEventListener('pointerup', release);
  gl.addEventListener('pointercancel', release);
  gl.addEventListener('contextmenu', (e) => e.preventDefault());
  // 下の画面のショートカットへ渡さない
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.type === 'keydown') (document.activeElement === skip ? root : skip).focus({ preventScroll: true });
      return;
    }
    if (e.key === 'Escape') finish(false);
    if ((e.key === ' ' || e.key === 'Enter') && document.activeElement !== skip) {
      e.preventDefault();
      if (e.type === 'keydown' && !e.repeat) press();
      if (e.type === 'keyup') release();
    }
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  skip.onclick = () => finish(false);

  function finish(guide: boolean) {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    app.inert = false;
    document.documentElement.style.overflow = '';
    // 読み直しても、もう一度は出さない
    history.replaceState(null, '', location.pathname + location.search);
    const clean = () => {
      world.dispose();
      sound.close();
      root.remove();
    };
    if (guide) {
      clean();
      setTimeout(coach, 900);
    } else {
      root.style.pointerEvents = 'none';
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).onfinish = clean;
    }
  }

  let last = performance.now();
  const loop = (now: number) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    step(dt);
    if (over) return;
    draw();
    raf = requestAnimationFrame(loop);
  };
  draw();
  raf = requestAnimationFrame(loop);
}

/** 「次へ」のボタンの上に、ひとことだけ案内を出す(触るか、少したつと消える) */
function coach() {
  const b = document.querySelector<HTMLElement>('[data-next]');
  if (!b) return;
  const e = el('div', 'wl-coach', document.body, 'ここを押すと、つづき');
  const q = b.getBoundingClientRect();
  e.style.left = `${q.right - e.offsetWidth}px`;
  e.style.top = `${q.top - e.offsetHeight - 14}px`;
  requestAnimationFrame(() => e.classList.add('on'));
  const kinds = ['pointerdown', 'resize', 'keydown', 'scroll'];
  const off = () => {
    e.classList.remove('on');
    setTimeout(() => e.remove(), 400);
    for (const k of kinds) window.removeEventListener(k, off);
  };
  for (const k of kinds) window.addEventListener(k, off);
  setTimeout(off, 10000);
}
