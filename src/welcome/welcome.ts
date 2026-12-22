// はじめての人を迎える場面(アドレスに #welcome・#welcome-2 のように付けて開いたときだけ。番号は、つながる先の映像)。
// 黄色い物を押す → 映像の最初の場面と同じ形・色に変わる → 映像の枠にぴったり収まり、そのまま映像が続く。
// 画面の上に重ねるだけで、下の画面には手を加えない。終わったら、すべて取り除く
import './welcome.css';
import { makeSound } from './sound.ts';
import { Act1 } from './act1.ts';
import { Act2 } from './act2.ts';
import { Act3 } from './act3.ts';
import { Act4 } from './act4.ts';
import { Act5, Act6 } from './act5.ts';
import { T, World, clamp, ease, lerp } from './world.ts';

/** 柱の入れ替え: 0.35 秒で右へ出ていき、0.35 秒で新しい柱が右から入る */
const slideAt = (go: number, times: number[]) => {
  for (const a of times) if (go > a && go < a + 0.7) return 16 * (go < a + 0.35 ? (go - a) / 0.35 : (a + 0.7 - go) / 0.35) ** 2;
  return 0;
};

const ACTS = [Act1, Act2, Act3, Act4, Act5, Act6];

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
  const no = /^#welcome-([1-6])/.exec(hash)?.[1]; // つながる先の映像の番号(なければ1)
  const again = !!no || hash.includes('again'); // 最初の物を、もう見たことがある人
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // 端末で動きを減らしている人には、飾りの動きを出さない
  const quiet = hash.includes('quiet'); // 音を消している人
  const app = document.getElementById('root')!;
  const root = document.createElement('section');
  root.className = 'wl';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', `押すと曲がり、映像${no ?? 1} につながります。スペースキーでも押せます`);
  document.body.append(root);
  const veil = el('div', 'wl-veil', root);
  const box = el('div', 'wl-box', root);
  const bg = el('div', 'wl-bg', box);
  const gl = el('canvas', 'wl-gl', box);
  const frame = el('div', 'wl-frame', box);
  const say = el('div', 'wl-say', frame);
  const word = el('p', 'wl-word', frame);
  const note = el('p', 'wl-note', frame, '');
  const curtain = el('div', 'wl-curtain', root);
  const skip = el('button', 'wl-skip', root, 'とばす');
  skip.type = 'button';
  say.setAttribute('aria-live', 'polite');
  word.setAttribute('aria-hidden', 'true');

  let world: World;
  try {
    // 書体を待つ(遅いときは待たずに始める)
    await Promise.race([document.fonts.load('900 40px "Welcome Gothic"', 'ぐ0').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    world = new ACTS[Number(no ?? 1) - 1](gl);
  } catch (e) {
    root.remove();
    throw e;
  }
  const { spec } = world;
  note.textContent = spec.note ?? '※曲がりは見やすく誇張しています';
  const tags = spec.tags.map((text) => el('div', 'wl-tag', box, text));
  const chars = letters(spec.word);
  word.append(...chars);
  if (spec.movie > 1) frame.classList.add('wl-side');
  word.style.fontSize = `calc(${spec.size} * var(--u))`;
  const sound = makeSound(quiet);
  app.inert = true;
  document.documentElement.style.overflow = 'hidden';
  window.scrollTo(0, 0);
  root.focus({ preventScroll: true });

  const st = { t: 0, th: 0, v: 0, k: 0, down: false, tap: 0, hold: 0, force: 0, idle: 0, go: 0, word: 0 };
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
  line(again ? spec.again : spec.first, '押してみて。');

  function step(dt: number) {
    st.t += dt;
    st.idle += dt;
    if (st.go) st.go += dt;
    const go = st.go;
    // 軽くたたいただけでも、少しの間は押していることにする
    const pressing = st.down || go > 0 || st.tap > 0;
    st.tap -= dt;
    // 放っておくと、ときどき軽く触れて誘う
    const nudge = !calm && !pressing && st.t > 1.6 && (st.idle + 1) % 2.6 < 0.34;
    st.k += ((pressing || nudge ? 1 : 0) - st.k) * (1 - Math.exp(-(pressing ? 26 : 16) * dt));
    if (pressing) st.hold += dt;
    st.force = st.k > 0.7 ? (pressing ? clamp(0.78 * (1 - Math.exp(-5 * st.hold)), 0.1) : nudge ? 0.12 : 0) : 0;
    // 定規: ばねの式を細かく進める
    const bent = spec.snap && !go && st.force < 0.62 ? 0 : st.force * 0.95;
    const steel = !!spec.swap;
    const goal = steel ? bent : lerp(bent, spec.settle[0], ease(go, spec.settle[1], spec.settle[1] + 0.8));
    const w = 2 * Math.PI * (st.force > 0 ? 5 : 4.3);
    const c = steel ? 1.7 * w : st.force > 0 ? w : 3.8;
    for (let i = 0; i < 4; i++) {
      st.v += ((-w * w * (st.th - goal) - c * st.v) * dt) / 4;
      st.th += (st.v * dt) / 4;
    }
    // 鋼の柱は曲がったまま。画面の外で、新しいまっすぐな柱に替わる
    if (spec.swap?.length && go > spec.swap[0] + 0.35) {
      st.th = spec.settle[0];
      st.v = 0;
    }
    // 曲がったら、あとは自動で進む(すぐ放しても、力は残す)
    if (!go && pressing && st.th > 0.22) {
      st.go = 0.001;
      st.word = 1;
      line('押すと、', '');
      sound.play('pop', 0.5);
    }
    if (go > T.arrow)
      cue('arrow', () => {
        st.word = 0;
        line(...spec.arrow);
      });
    if (go > T.pair) cue('pair', () => line(...spec.pair));
    spec.pops.forEach((t, i) => {
      if (go > t) cue(`pop${i}`, () => sound.play('pop', spec.pops.length > 3 ? 0.35 : 0.8));
    });
    if (go > T.why)
      cue('why', () => {
        line(...(spec.why ?? ['この「なんで」を、', 'とことん、見る。'] as [string, string]));
        sound.play('ding');
      });
    if (go > T.fly)
      cue('fly', () => {
        say.style.opacity = skip.style.opacity = '0';
      });
    if (go > T.fly + 0.25 && spec.seek !== undefined) cue('seek', () => window.dispatchEvent(new CustomEvent('seek-scene', { detail: spec.seek })));
    if (go > T.off) finish(true);
  }

  function draw() {
    const { go, t } = st;
    const fly = ease(go, T.fly, T.land);
    const col = ease(go, T.why - 0.2, T.why + 0.9);
    // 黄色い幕が開く
    curtain.style.clipPath = `circle(${150 * (1 - ease(t, 0.35, 1.05))}% at 50% 88%)`;
    // 枠: 画面いっぱい → 映像の場所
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
    const marks = world.draw({
      w, h, go, time: calm ? 0 : t, th: st.th, touch: st.k, force: st.force,
      // 映像の側で、見出しの分だけ絵を下げているのに合わせる(kit.ts の HeaderFit)
      shift: ((free - bot) * 0.5) / h,
      fit: 1 + (0.6 * (free + bot)) / h,
      slide: spec.swap ? slideAt(go, spec.swap) : 0,
    });
    tags.forEach((e, i) => {
      const { x, y, o } = marks[i];
      e.style.opacity = String(o);
      e.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    });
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
    st.tap = 0.55;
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
      // 後ろで進んでいた映像を、最初から
      window.dispatchEvent(new CustomEvent('replay-scene'));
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
