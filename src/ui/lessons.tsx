// 映像ごとの「この映像で分かること」(最初の場面)と、「まとめ・確かめの問い・次の映像」(実験室)。
import { useState } from 'react';

export interface Lesson {
  title: string;
  /** この映像を見終えたら、説明できるようになること */
  goals: string[];
  /** 覚えておくこと(3つ) */
  points: string[];
  /** 確かめの問い。先に予想してから、答えを開く */
  quiz: { q: string; a: string }[];
}

export const LESSONS: Record<number, Lesson> = {
  1: {
    title: '曲げとテコ',
    goals: ['曲げに抵抗する力が、材料の量だけでなく断面の形で決まる理由', 'H形が、少ない鉄で曲げに強い理由'],
    points: [
      '曲げると片側が縮み、反対側が伸びる。伸び縮みは中立軸から遠いほど大きい。',
      '遠い所のバネは、力が大きく、テコの腕も長い。だから曲げにくさ I は距離の2乗で効く。',
      '鉄を中立軸から遠くに集めた H形は、同じ断面積の長方形より、ずっと曲げにくい。',
    ],
    quiz: [
      { q: '長方形の断面で、幅だけを2倍にすると、曲げにくさ I は何倍?(高さを2倍にしたときと比べて予想してから)', a: '2倍です(I = bh³/12 は幅 b に比例)。高さを2倍にすると8倍なので、同じ量の鉄を足すなら、高さを増やす方がずっと効きます。' },
      { q: '曲がった部材の、伸びも縮みもしない線を何と呼ぶ?', a: '中立軸です。曲げの応力は、中立軸からの距離に比例して大きくなります。' },
    ],
  },
  2: {
    title: 'オイラー座屈',
    goals: ['柱の座屈荷重が、長さの2乗に反比例する理由(曲げる力と戻す力の綱引き)', '支え方の違いを、有効座屈長で表すこと'],
    points: [
      '柱が少し曲がると、押す力 P × ずれ y が「曲げる力」になる。',
      '戻す力 EI × 1/ρ も y に比例する。だから P が π²EI/l² を超えると、どんなに小さな曲がりも戻せない。',
      '支え方の違いは、有効座屈長 le = K × l(同じ力で座屈する両端ピンの柱の長さ)に置きかえる。',
    ],
    quiz: [
      { q: '同じ柱で、長さを2倍にすると座屈荷重は?', a: '4分の1です(π²EI/l² は l² に反比例)。' },
      { q: '両端を固定した柱(le = 0.5 l)は、両端ピンの柱の何倍の力で座屈する?', a: '4倍です。le が半分なので、le² は4分の1になります。' },
    ],
  },
  3: {
    title: '理想と現実',
    goals: ['現実の柱が、理想の柱より小さな力で限界になる2つの理由', '降伏が、曲がりへの踏ん張りを弱める仕組み'],
    points: [
      '溶接の残留応力のせいで、先端が平均より早く降伏する。',
      '降伏した部分は力を保つが、それ以上は増やせない。曲がりへの踏ん張りが落ち、端ほど痛い(テコ)。',
      '初期たわみは押すと増幅される。2つが重なると、この例では理想の約 66% で限界になる。',
    ],
    quiz: [
      { q: '降伏した部分は、力を失うのか。それとも、力を増やせなくなるのか。', a: '力を増やせなくなります。降伏したときの力は支え続けますが、それ以上の曲がりに対しては踏ん張れません。' },
      { q: '先に降伏する場所が「先端」だと、なぜ痛いのか。', a: '曲げへの踏ん張りは、中立軸から遠いバネほどよく効くからです(映像1 のテコ)。端が踏ん張れなくなると、踏ん張りが大きく減ります。' },
    ],
  },
  4: {
    title: '設計曲線',
    goals: ['細長比パラメータ λ の意味', '設計曲線が、理想の線より下にある理由'],
    points: [
      'λ = √(σy/σe)。λ = 1 は、降伏とオイラー座屈が同じ力になる柱。',
      '不整の大きさは柱ごとに違うので、同じ長さでも強さは散らばり、点は帯になる。',
      '基準の設計曲線は、多くの試験・解析を踏まえて、その帯のほぼ下側を通る(λ ≦ 0.2 は低減なし)。',
    ],
    quiz: [
      { q: '理想の線との差がいちばん大きいのは、λ がどのあたりの柱?', a: 'λ = 1 の付近です。降伏とオイラー座屈が同時に迫るので、残留応力も初期たわみもよく効きます。' },
      { q: '同じ寸法の柱で、降伏応力 σy だけが高い鋼に変えると、λ は大きくなる? 小さくなる?', a: '大きくなります(λ は √σy に比例)。強い鋼ほど降伏の天井は上がりますが、座屈の影響を受けやすくなります。' },
    ],
  },
  5: {
    title: '板の座屈',
    goals: ['波打ち始める応力・耐えられる最大の強さ・設計で使う値の3つを区別すること', '幅厚比パラメータ R で、板の座屈を整理すること'],
    points: [
      '板が波打ち始める応力 σel は (t/b)² に比例する。支え方の効果は係数 k に入る。',
      'R = √(σy/σel)。柱の λ と同じ作り方の物差し。',
      '板は波打ったあとも縁で耐える(座屈後の余力)。設計値は、その余力を当てにしない。',
    ],
    quiz: [
      { q: '板の幅を半分にすると、σel は何倍?', a: '4倍です((t/b)² に比例)。厚みを2倍にしても4倍です。' },
      { q: '薄い板は、波打った瞬間に壊れるか。', a: 'いいえ。ふくらんだ中央は力を受けにくくなりますが、支えられた縁が力を受け続け、縁が降伏するまで耐えます。' },
    ],
  },
  6: {
    title: '座屈の照査',
    goals: ['局部座屈と全体座屈の照査が、どうつながっているか', '安全率を含まない限界値と、基準の許容応力度の違い'],
    points: [
      '① 局部座屈: R から σcl = σy × 低減率。',
      '② 全体座屈: λ から σcg。局部座屈の影響を掛けて σcz = σcg × σcl/σy。σy を σcl に置き換えるより低く、連成座屈の分を安全側に含める。',
      'ここでの σcl・σcz は安全率を含まない限界値。実際の設計は、基準の許容応力度・制限値と比べる。',
    ],
    quiz: [
      { q: '平均の応力が σcl にも σcg にも届いていないのに、柱が耐えられなくなるのはなぜか。', a: '柱がわずかに曲がると凹む側の板に圧縮が偏って先に波打ち、柱の踏ん張りが落ちて、さらに曲がるからです(連成座屈)。道示は σcl/σy を掛けて、この分も含めて見込みます。' },
      { q: '発生応力が σcz 以下なら、設計で OK と言えるか。', a: '言えません。σcz は安全率を含まない限界値です。道示(平成24年版)の許容応力度は、これをおよそ 1.7 で割った値です。' },
    ],
  },
  7: {
    title: 'はり柱',
    goals: ['軸力と曲げを同時に受ける柱で、使用割合を足して照査する理由', '軸力が曲げを増幅すること(α)'],
    points: [
      '軸力・強軸の曲げ・弱軸の曲げの使用割合を足して、1 以下かを見る(照査①)。',
      '軸力は曲げを増幅する。式では、曲げの使用割合を α = 1 − σc/(0.8σe) で割る。',
      '最も圧縮される角の板が局部座屈しないか(照査②)も、別に確かめる。',
    ],
    quiz: [
      { q: '曲げだけなら余裕のある柱に、軸力を足すと、曲げの使用割合(α で割った値)はどうなる?', a: '大きくなります。軸力が増えると α が小さくなり、曲げが増幅されるからです。' },
      { q: '照査①を満たせば、照査②は確かめなくてよいか。', a: 'よくありません。①は部材全体、②は最も圧縮される角の板の局部座屈を見ます。条件によって、どちらが厳しくなるかが変わります。' },
    ],
  },
  10: {
    title: 'はりの横倒れ座屈',
    goals: ['曲げられたはりが、ねじれながら横へ倒れる理由', '横に止めた点の間隔 l とフランジ幅 b から、曲げの限界値を下げるしくみ'],
    points: [
      '曲げで押される上のフランジは、押される柱と同じ。横へ逃げようとし、下のフランジは引張でまっすぐなので、はりはねじれる。',
      '止めた点の間隔 l が柱の長さにあたる。l/b から λb を出し、柱と同じ形の線で曲げの限界値を下げる。',
      '床版で直接固定された圧縮フランジ・箱形断面・弱軸の曲げでは、横倒れで下げない。',
    ],
    quiz: [
      { q: '横倒れしそうなはりで、フランジの幅 b を変えずに強くするには?', a: '圧縮フランジを横に止める点を増やし、間隔 l を短くします。l/b が小さくなり、λb が下がります。' },
      { q: '同じ断面のはりで、上のフランジが床版で固定されている場合は?', a: '横へ出られないので横倒れは起きず、曲げの限界値は下げません。' },
    ],
  },
  8: {
    title: '桁の腹板',
    goals: ['腹板が、せん断で斜めに、曲げで上の方だけ波打つ理由', '腹板を、寸法の決まり(厚さ・補剛材の位置・間隔・硬さ)で設計する流れ'],
    points: [
      'せん断を受けた板の中には、斜めの引張と斜めの圧縮がある。縮む斜めが波打つ。曲げでは押される上の方だけが波打つ。',
      '道示は、腹板の厚さの下限・水平補剛材の位置・垂直補剛材の間隔の上限・補剛材の硬さの4つで、パネルが波打たないようにする。',
      '腹板の座屈の条件(道示 11.4)と、断面の1点の強度の照査(11.2.5 合成応力度)は別物で、両方を確かめる。',
    ],
    quiz: [
      { q: '中央に荷重を載せた単純桁で、曲げの座屈の波が腹板の上の方だけに出るのはなぜ?', a: '曲げでは中立軸より上が圧縮、下が引張です。波打つのは押される側だけだからです(映像5 の板と同じ)。' },
      { q: '座屈の条件と強度の条件は、なぜ両方要るのか。', a: '座屈は板の形が安定を保てるか、強度は材料そのものが降伏しないかを見るからです。薄い腹板では座屈が、厚い腹板では強度が先に問題になりえます。' },
    ],
  },
  11: {
    title: '補剛板',
    goals: ['縦リブで区切ると、広い薄い板が強くなる理由', 'リブに必要な硬さと、補剛板の強さの決め方'],
    points: [
      'リブが節として働けば、幅 b の板が幅 b/n の板 n 枚になる。座屈係数は 4n²、幅厚比パラメータ RR は 1/n。',
      'リブが柔らかいと、リブごと板全体が座屈する。必要剛比 γl,req 以上の硬さで、リブの間のパネルが先に座屈する。それ以上硬くしても強くはならない。',
      '強さは RR で決める。リブのない板より控えめな線(0.5 < RR ≦ 1.0 で 1.5 − RR)で、RR ≦ 1.4 の範囲で使う。',
    ],
    quiz: [
      { q: 'リブを必要剛比の3倍の硬さにした。強さは3倍になる?', a: 'なりません。必要剛比でリブはすでに節として働き、パネルが先に座屈します。強さは RR で決まり、それ以上は増えません。' },
      { q: '同じ板で、縦リブを3本から5本に増やすと?', a: 'パネルの数 n が 4 から 6 になり、パネルの幅が狭くなります。RR が 2/3 倍になって強さが上がります(リブは必要剛比以上の硬さとして)。' },
    ],
  },
};

export const LESSON_COUNT = Object.keys(LESSONS).length;

/** 次の映像を開く(App が受け取る) */
export const openStageNo = (n: number) => window.dispatchEvent(new CustomEvent('open-stage', { detail: n }));

/** 章の並び(App の中の番号)。9 は応用編の入口の「座屈照査の地図」で、基本編6 の次に置く */
export const ORDER = [1, 2, 3, 4, 5, 6, 9, 10, 7, 8, 11];
export const MAP_NO = 9;
/** 応用編の章の呼び方(App の中の番号 → A0〜)。基本編は「映像1〜6」 */
export const TAGS: Record<number, string> = { 9: 'A0', 10: 'A1', 7: 'A2', 8: 'A3', 11: 'A5' };
/** 章の呼び方「映像3「理想と現実」」「A1「はりの横倒れ座屈」」 */
export const chapterName = (n: number) => `${TAGS[n] ?? `映像${n}`}「${n === MAP_NO ? '座屈照査の地図' : LESSONS[n]?.title ?? ''}」`;
const nextOf = (no: number) => ORDER[ORDER.indexOf(no) + 1];

/** 次の章の名前。最後の映像の次は、補足「式と Q&A」の最初の章 */
export function nextChapterName(no: number) {
  const n = nextOf(no);
  return n ? chapterName(n) : '補足「式と Q&A」';
}

/** 次の章を開く(次の映像。最後の映像の次は補足の最初の章) */
export function openNextChapter(no: number) {
  const n = nextOf(no);
  if (n) openStageNo(n);
  else window.dispatchEvent(new CustomEvent('open-formulas', { detail: { tab: '3つの照査' } }));
}

/** 最初の場面に出す「この映像で分かること」 */
export function LessonGoals({ no }: { no: number }) {
  const l = LESSONS[no];
  if (!l) return null;
  return (
    <div className="rounded-xl border border-comp/40 bg-studio-900 px-3 py-2">
      <p className="text-xs font-bold text-comp">この映像で、説明できるようになること</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] leading-relaxed">
        {l.goals.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
    </div>
  );
}

function Quiz({ q, a, i }: { q: string; a: string; i: number }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-lg border border-studio-600 bg-studio-950 p-2">
      <p className="text-sm">
        <span className="mr-1 font-bold text-comp">問{i + 1}</span>
        {q}
      </p>
      {open ? (
        <p className="mt-1 border-l-4 border-green-600 pl-2 text-sm leading-relaxed">{a}</p>
      ) : (
        <button onClick={() => setOpen(true)} aria-expanded={false} className="mt-1 min-h-11 rounded-lg border border-studio-600 px-3 text-sm font-bold text-comp">
          予想してから、答えを見る
        </button>
      )}
    </li>
  );
}

/** 実験室の下に出す「まとめ・確かめの問い・次の映像」 */
export function LessonWrap({ no, onRestart }: { no: number; onRestart: () => void }) {
  const l = LESSONS[no];
  if (!l) return null;
  return (
    <section className="mt-4 rounded-2xl border-2 border-studio-600 bg-studio-900 p-3 sm:p-4" aria-label={`${TAGS[no] ?? `映像${no}`} のまとめ`}>
      <h3 className="text-base font-bold">{TAGS[no] ?? `映像${no}`} のまとめ</h3>
      <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
        {l.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      <h3 className="mt-3 text-base font-bold">確かめの問い</h3>
      <ul className="mt-1 space-y-2">
        {l.quiz.map((x, i) => (
          <Quiz key={x.q} q={x.q} a={x.a} i={i} />
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => openNextChapter(no)} className="min-h-12 rounded-xl bg-comp px-5 py-1.5 text-left text-studio-950">
          <span className="block text-base font-bold leading-tight">次の章へ ▶</span>
          <span className="block text-xs font-bold leading-tight opacity-80">{nextChapterName(no)}</span>
        </button>
        <button onClick={onRestart} className="h-12 rounded-xl border border-studio-600 px-4 text-sm font-bold">
          この映像を最初から見る
        </button>
      </div>
    </section>
  );
}
