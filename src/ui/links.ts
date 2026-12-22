/** 映像へのリンクと共有。#video-3・#video-A1 を付けたアドレスは、その映像を開く */
import { ORDER, TAGS, chapterName } from './lessons.tsx';

/** 迎え入れの場面がある映像(基本編 1〜6)の番号か */
export const hasTouch = (no: number) => no >= 1 && no <= 6;

/** 迎え入れの場面から見直す(アドレスの印が変わると、index.html が読み直す) */
export const playWelcome = (no: number) => {
  location.hash = `#welcome-${no}`;
};

const slug = (no: number) => TAGS[no] ?? String(no);
/** アドレスの #video-… が指す映像の番号。なければ null */
export function linkedVideo(): number | null {
  const m = /^#video-(\w+)$/.exec(location.hash);
  return (m && ORDER.find((n) => slug(n) === m[1])) ?? null;
}

/** 共有する。スマホは共有のメニュー、パソコンはリンクをコピーする。no を省くと座屈ラボの入口。戻り値 = 画面に出す知らせ */
export async function share(no?: number): Promise<string> {
  const url = location.origin + location.pathname + (no ? `#video-${slug(no)}` : '');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: '座屈ラボ', text: no ? `座屈ラボ ${chapterName(no)}` : '座屈ラボ — 柱はなぜ理論より早く折れるのか', url });
      return '';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return ''; // 自分で閉じたとき
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'リンクをコピーしました';
  } catch {
    window.prompt('このリンクをコピーしてください', url);
    return '';
  }
}
