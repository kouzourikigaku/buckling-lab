// 式の中の記号(応力・許容値など)を、押すと説明が出るようにするための表。
// Tex・FitTex が式を描く前に tagSymbols で記号を \htmlData{sym=…}{…} で包み、押されたら用語の説明(GLOSSARY)を開く。
// 説明は「式と Q&A」の「記号」の表と同じ内容にそろえる。

/** 用語の説明と同じ形(glossary.tsx の Entry) */
export interface SymEntry {
  title: string;
  short: string;
  body: string;
  sym?: string;
  see?: string[];
}

/** 記号の説明。既存の用語(E・I・R・lambda・pe など)で足りるものは、ここには置かずにそちらを開く */
export const SYM_ENTRIES: Record<string, SymEntry> = {
  s_sig: {
    title: 'σ(応力)',
    short: '断面の中で、単位面積あたりに働いている力。',
    body: '力 ÷ 断面積。単位は N/mm²。式によって、断面の平均の応力のことも、断面の縁(端)の応力のこともあります。添え字 c は圧縮、t は引張。',
    see: ['stress', 'comp', 'tens'],
  },
  s_sy: {
    title: 'σy(降伏応力)',
    short: '鋼が降伏し、永久変形が生じ始める応力。',
    body: '鋼の種類で決まる材料の強さです(例: SM490Y で 355 N/mm²)。座屈の限界値は、どれも「σy × 低減率」の形で、σy を上限にして決めます。',
    sym: '鋼種で決まる',
    see: ['yield', 'py'],
  },
  s_sc: {
    title: 'σc(軸方向圧縮応力)',
    short: '柱を押す力(軸力)を、断面積で割った平均の圧縮応力。',
    body: '照査で「発生する応力」として、限界値・許容値と比べる側の値です。柱が曲がっていない前提の平均の値で、曲げによる応力は σbcy・σbcz として別に足します。',
    sym: 'σc = 軸力 ÷ 断面積',
    see: ['check', 'comp'],
  },
  s_st: {
    title: 'σt(軸方向引張応力)',
    short: '柱を引っ張る力を、断面積で割った平均の引張応力。',
    body: '軸力が引張のときの照査で使います。引張は曲げの圧縮を打ち消し、付加曲げは曲がりを戻す向きに働くので、増幅の係数 α は使いません(映像7)。',
    see: ['tens', 'hashira'],
  },
  s_sel: {
    title: 'σel(弾性局部座屈応力)',
    short: '傷のない理想の平らな板が、波打ち始める応力(理論値)。',
    body: '板の幅と厚み、支え方(座屈係数 k)で決まります。板が薄いほど小さい。現実の板は初めから少し反っているので、実際の強さはこれより下がることがあり、設計では幅厚比パラメータ R を通して使います。',
    sym: 'σel = kπ²E/{12(1 − ν²)} × (t/b)²',
    see: ['local', 'R', 'bt'],
  },
  s_scl: {
    title: 'σcl(局部座屈の限界値)',
    short: '板が局部座屈しないための、圧縮応力の限界値。',
    body: '幅厚比パラメータ R から低減率を選び、σy に掛けて求めます(R ≦ 0.7 で 1.0、R > 0.7 で 0.5/R²)。板が厚ければ σy と同じです。局部座屈の応力(σel)そのものではありません。基準では σcal(局部座屈に対する許容応力度)と書きます。道路橋示方書(平成24年版)の両縁支持板では、応力の勾配の係数 f も入ります(座屈ラボは一様な圧縮の f = 1)。',
    sym: 'σcl = σy × 低減率(R)',
    see: ['local', 'R'],
  },
  s_scal: {
    title: 'σcal(局部座屈に対する許容応力度)',
    short: '道路橋示方書(平成24年版)などの記号。座屈ラボの σcl を安全率で割った値。',
    body: '板が局部座屈しないための許容応力度です。照査②(最も圧縮される角の応力 ≦ σcal)の右辺に使います。局部座屈の応力そのものではなく、設計で許す値です。座屈ラボの σcl(安全率を含まない限界値)と式の形・低減率は同じで、安全率(およそ 1.7)で割った分だけ小さくなります。',
    sym: '≒ σcl ÷ 安全率(座屈ラボの σcl は安全率を含まない)',
    see: ['local', 'hashira'],
  },
  s_scg: {
    title: 'σcg(全体座屈応力)',
    short: '局部座屈を考慮しない、柱ごとの座屈の強さ。',
    body: '細長比パラメータ λ から低減率を選び(λ の区分式)、σy に掛けて求めます。板は波打たないものとした値で、薄い板の柱では、ここに σcl/σy を掛けて σcz にします。',
    sym: 'σcg = σy × 低減率(λ)',
    see: ['global', 'lambda', 'curve'],
  },
  s_sc0: {
    title: 'σc0(σcg の上限値)',
    short: '全体座屈の限界値の上限。座屈ラボでは σy。',
    body: 'λ が小さく、座屈より降伏が先に来る柱の、全体座屈の限界値の上限です。σcz = σcg × σcl/σc0 の分母にも使います。',
    sym: '= σy',
    see: ['global'],
  },
  s_scz: {
    title: 'σcz(局部座屈を考慮した全体座屈の限界値)',
    short: '柱ごとの座屈の限界値に、板の局部座屈の影響を掛けて下げた値。',
    body: '全体座屈の限界値 σcg に、局部座屈の割合 σcl/σy を掛けた値です(映像6)。σy を σcl に置き換えて計算し直すより低く、局部座屈と全体座屈の連成の分を安全側に含めます。軸力だけの照査では σc ≦ σcz、軸力と曲げの照査では、軸力の項の分母に使います。出典の記号では σcaz。',
    sym: 'σcz = σcg × σcl/σy',
    see: ['consider', 'global', 'local'],
  },
  s_se: {
    title: 'σe(オイラー座屈応力)',
    short: '傷のない理想の柱が、座屈する応力(理論値)。',
    body: 'オイラーの座屈荷重を断面積で割った値です。細長比 l/r が2倍になると 1/4 になります。軸力と曲げの照査では、軸力による曲げの増幅(α)に使い、強軸・弱軸で別の値(σey・σez)になります。',
    sym: 'σe = π²E/(l/r)²',
    see: ['pe', 'le', 'lambda', 'ampl'],
  },
  s_scr: {
    title: 'σcr(座屈応力)',
    short: '柱が座屈する(または降伏する)応力。',
    body: '理想の柱では、細長い柱はオイラー座屈応力 σe で座屈し、太く短い柱は σy で降伏します。その小さい方です。',
    sym: 'σcr = min(σy, σe)',
    see: ['pe', 'ideal'],
  },
  s_su: {
    title: 'σu(板の終局強度)',
    short: '波打った板が、全体として耐えられる平均の応力の限界。',
    body: '板は波打った後も、縁の近くで力を受け続けます。縁が降伏すると、板が受ける力は頭打ちになります。その時の平均の応力です(局部座屈の「限界」の方)。',
    see: ['local', 'beff'],
  },
  s_sedge: {
    title: 'σ縁(縁の応力)',
    short: '断面の端(縁)の応力。平均の応力に、曲げの応力を足したもの。',
    body: '柱が曲がると、曲がりの内側の縁で圧縮が最も大きくなります。この縁の応力が降伏に達する条件から、理論の式(ペリー・ロバートソンの式など)を作ります。',
    see: ['imp', 'stress'],
  },
  s_savg: {
    title: 'σ平均(平均の応力)',
    short: '板が受けている力を、板の全幅で平均した応力。',
    body: '波打った板では、中央は力を受けにくく、縁に力が集まります。平均の応力 ÷ 縁の応力 が、有効幅の割合です。',
    see: ['beff'],
  },
  s_sbc: {
    title: 'σbcy・σbcz(曲げによる圧縮縁応力)',
    short: '曲げによって、断面の圧縮側の縁に生じる応力(増幅する前の値)。',
    body: '添え字 y は強軸まわり、z は弱軸まわりの曲げ。軸力と曲げの照査では、軸力による増幅を見込んで α で割ります。1方向だけの話では σbc と書きます。',
    sym: '曲げモーメント ÷ 断面係数',
    see: ['axes', 'beamcol'],
  },
  s_sbt: {
    title: 'σbty・σbtz(曲げによる引張縁応力)',
    short: '曲げによって、断面の引張側の縁に生じる応力。',
    body: '軸力が引張のときの照査で、引張の縁の応力(σt + σbty + σbtz)を許容引張応力度 σta と比べるのに使います。',
    see: ['tens', 'axes'],
  },
  s_sbgy: {
    title: 'σbgy(強軸まわりの曲げの限界値)',
    short: '横倒れ座屈を考えた、強軸まわりの曲げの限界値(局部座屈は考慮しない)。',
    body: 'H形などを強軸まわりに曲げると、横にねじれて倒れることがあります(横倒れ座屈)。それを見込んで下げた限界値です(道示の σbagy は、これを安全率で割った許容応力度)。I形断面では、圧縮フランジの固定点の間隔 ÷ フランジ幅が大きいほど下がります。箱形断面・π形断面では下げません(道路橋示方書 平成24年版 II 3.2.1)。局部座屈は考慮しない値です。出典の記号では σbagy。',
    sym: '上限は σb0',
    see: ['ltb', 'axes'],
  },
  s_sb0: {
    title: 'σb0(曲げの限界値の上限)',
    short: '横倒れを考えない曲げの限界値。座屈ラボでは σy。',
    body: '弱軸まわりの曲げは横倒れしないので、弱軸の曲げの項の分母にはこれを使います。σbgy の上限でもあります。出典の記号では σbao。',
    sym: '= σy',
    see: ['axes', 'ltb'],
  },
  s_sta: {
    title: 'σta(許容引張応力度)',
    short: '引張に対する許容値。',
    body: '引張では座屈が起きないので、降伏応力を安全率で割った値が許容値になります。軸力が引張のときの照査で、引張の縁の応力と比べます。',
    see: ['tens', 'check'],
  },
  s_sey: {
    title: 'σey・σez(強軸・弱軸のオイラー座屈応力)',
    short: '強軸まわり・弱軸まわりに曲がるときの、オイラー座屈応力。',
    body: '細長比 l/r が軸ごとに違うので、値も違います。弱軸まわりは r が小さく細長いので、σez の方が小さい。増幅の係数 αy・αz に使います。',
    sym: 'σe = π²E/(l/r)²',
    see: ['pe', 'axes', 'ampl'],
  },
  s_srd: {
    title: 'σcd・σcyd・σczd(令和7年版の作用応力)',
    short: '道路橋示方書(令和7年版、部分係数法)で、荷重の係数を掛けて求めた応力。',
    body: 'σcd は軸方向圧縮応力、σcyd・σczd は強軸・弱軸まわりの曲げによる圧縮応力です。許容応力度法の σc・σbcy・σbcz にあたります(映像7「基準の版」)。',
    see: ['beamcol'],
  },
  s_slim: {
    title: '制限値(令和7年版の分母)',
    short: '道路橋示方書(令和7年版)で、許容応力度の代わりに使う値。',
    body: '① の分母(σcud・σcuyd・σcuzdo)は、軸力・強軸の曲げ・弱軸の曲げの、部材全体としての制限値。② の分母(σcrld・σcrlyd・σcrlzd)は、それぞれの局部座屈の制限値です。曲げの項に曲げ用の局部座屈の制限値を使えるのが、旧い形との違いです(映像7「基準の版」)。',
    see: ['beamcol', 'local'],
  },
  s_src: {
    title: 'σrc(残留応力の圧縮側の大きさ)',
    short: '溶接で生じ、押す前から鋼の中に残っている圧縮の応力。',
    body: '溶接した H形鋼では、フランジの先端に圧縮の残留応力が残ります。押した力の応力にこれが足されるので、先端は σy より小さい力で降伏し始めます(映像3)。',
    see: ['resid'],
  },
  s_alpha: {
    title: 'α(付加曲げの係数)',
    short: '軸力が曲げを増幅することを表す係数。曲げの使用割合を α で割る。',
    body: '曲がった柱を押すと、押す力 × ずれ の分だけ曲げが足され、曲げが増幅されます。増幅の倍率は 1/α。σe を 0.8 倍した値を使うので、増幅を早めに大きく見込みます。添え字 y は強軸、z は弱軸。α が 0 以下なら式は使えません。',
    sym: 'α = 1 − σc/(0.8σe)',
    see: ['ampl', 'pdelta'],
  },
  s_alphaImp: {
    title: 'α(不完全さの係数)',
    short: 'ユーロコードの設計曲線で、柱の初期不整の大きさを表す係数。',
    body: '初期たわみや残留応力の影響を、η = α(λ − 0.2) の形でまとめて表します。曲線 b は 0.34、曲線 c は 0.49 など、断面の種類で選びます。はり柱の増幅の係数 α とは別のものです。',
    sym: 'η = α(λ − 0.2)',
    see: ['imp', 'curve'],
  },
  s_eta: {
    title: 'η(初期不整の大きさ)',
    short: '柱の初期たわみ(と残留応力の影響)を、応力の割合で表した量。',
    body: '初期たわみによる曲げの応力 ÷ 平均の応力 にあたります。η が大きいほど、柱は理論(オイラー)より早く降伏します。η = 0 なら、曲がりのない理想の柱です。',
    see: ['imp', 'real'],
  },
  s_nu: {
    title: 'ν(ポアソン比)',
    short: '縦に縮めたとき、横にどれだけふくらむかの比。鋼で 0.3。',
    body: '板の座屈では、板が曲がるときに横方向にも変形するので、板の曲げの硬さに 1/(1 − ν²) が入ります。',
    sym: '鋼で 0.3',
    see: ['local'],
  },
  s_k: {
    title: 'k(板の座屈係数)',
    short: '板の支え方と、波の形で決まる係数。',
    body: '両方の縁が支えられた板(両縁支持板)は 4.0、片方の縁が自由な板(自由突出板)は 0.43。支えが強いほど大きく、板は座屈しにくい。安全率ではありません。力の分布でも変わり、桁の腹板のパネルでは、曲げで 23.9(長いパネル。引張側が波を抑える)、せん断で kτ = 5.34 + 4(b/a)²(a ≧ b。a は補剛材の間隔)です(映像8)。',
    sym: '両縁支持板 4.0、自由突出板 0.43、腹板の曲げ 23.9、せん断 5.34 + 4(b/a)²(a ≧ b)・4 + 5.34(b/a)²(a < b)',
    see: ['local', 'R'],
  },
  s_scrw: {
    title: 'σcr・τcr(パネルの座屈応力)',
    short: '桁の腹板のパネルが、曲げだけ(σcr)・せん断だけ(τcr)で座屈する応力(弾性)。',
    body: 'k × π²E/{12(1 − ν²)} × (t/b)²。b は上下のフランジの間(腹板の高さ)、t は腹板の厚さ。曲げの σcr は圧縮の縁の応力で表し、k = 23.9(長いパネル)。せん断の τcr は k = 5.34 + 4(b/a)²(a ≧ b)、4 + 5.34(b/a)²(a < b)。安全率は入っていません。',
    sym: '曲げ k = 23.9、せん断 5.34 + 4(b/a)²(a ≧ b)・4 + 5.34(b/a)²(a < b)',
    see: ['panel', 's_k'],
  },
  s_tau: {
    title: 'τ(せん断応力)',
    short: '板をずらす向きに働く応力。桁の腹板が受け持つ。',
    body: '桁のせん断力を腹板の断面積で割ったものが、腹板のせん断応力の目安です(道示 II 11.2.3 τb = S/Aw)。45°の向きに見ると、同じ大きさの引張と圧縮になっていて、その圧縮で腹板が斜めに波打ちます(せん断座屈)。添え字 b は曲げに伴うもの。',
    see: ['panel', 'web'],
  },
  s_sab: {
    title: 'σa・τa(許容応力度)',
    short: '鋼種で決まる、許容引張応力度 σa と許容せん断応力度 τa。',
    body: '道路橋示方書(平成24年版)II 3.2.1 の表の値(板厚 40mm 以下で SM400 は 140・80、SM490Y は 210・120 N/mm²)。合成応力度の照査(11.2.5)で、曲げの応力 σb・せん断の応力 τb と比べます。座屈の照査とは別です。',
    see: ['combined'],
  },
  s_sbw: {
    title: 'σb(曲げモーメントによる垂直応力度)',
    short: '桁の曲げによって、断面の1点に生じる垂直応力。',
    body: '合成応力度の照査(道示 II 11.2.5)で、許容引張応力度 σa と比べます。腹板の垂直補剛材の間隔の式(11.4.3)の σ は、腹板の縁の圧縮応力度です。',
    see: ['combined'],
  },
  s_gam: {
    title: 'γv・γh(補剛材の必要剛比)',
    short: '補剛材が枠として働くために必要な剛さの、腹板に対する比。',
    body: '道示 平成24年版 II 11.4.4・11.4.7: 補剛材1個の断面二次モーメント I ≧ bt³/11 × γ。垂直補剛材 γv = 8.0(b/a)²、水平補剛材 γh = 30(a/b)。',
    see: ['stiff'],
  },
  s_U: {
    title: 'U(使用割合の合計)',
    short: '軸力・強軸の曲げ・弱軸の曲げが、それぞれ限界値の何割を使うかの合計。',
    body: '1 以下なら OK。曲げの項は α で割った、増幅後の割合です。安全率は 1/U。ただし α が軸力で変わるので、荷重を何倍にできるかとは少し違います(質問と回答 Q11)。',
    sym: 'U ≦ 1、安全率 = 1/U',
    see: ['check', 'safety', 'beamcol'],
  },
  s_P: {
    title: 'P(押す力・軸力)',
    short: '柱を上から押す力。',
    body: '柱の軸の向きに働く力なので、軸力とも言います。断面積で割ると応力 σc になります。',
    see: ['load', 'pe'],
  },
  s_M: {
    title: 'M(曲げモーメント)',
    short: '部材を曲げようとする力の大きさ。力 × 腕の長さ。',
    body: '断面の中では、片側に圧縮、反対側に引張の応力を生みます。M = EI × 曲率(1/ρ)の関係で、曲がり具合と結びつきます。はり柱では、軸力 × ずれ の付加曲げ P × δ が足されます。',
    see: ['curv', 'pdelta'],
  },
  s_M0: {
    title: 'M₀(もとの曲げ)',
    short: '横からの力などによる、軸力で増幅される前の曲げ。',
    body: 'これに、押す力 × 中ほどのずれ の付加曲げ P × δ が足されます(映像7)。',
    see: ['pdelta', 'ampl'],
  },
  s_delta: {
    title: 'δ(中ほどのずれ)',
    short: '柱の中ほどが、まっすぐな線からどれだけ横にずれたか。',
    body: '押す力 P は、このずれの分だけ曲げを足します(P × δ)。押さないときのずれを δ₀ とすると、押した後は およそ δ₀/(1 − σc/σe) に増えます。',
    sym: 'δ ≈ δ₀/(1 − σc/σe)',
    see: ['pdelta', 'ampl'],
  },
  s_Rcurv: {
    title: 'ρ(曲がりの半径)',
    short: '曲がった部材を円の一部とみたときの、円の半径。',
    body: '小さいほどきつく曲がっています。1/ρ が曲率(曲がり具合)で、曲げモーメントとは M = EI × 1/ρ の関係です。板の幅厚比パラメータ R とは別のものです。',
    sym: 'M = EI × 1/ρ',
    see: ['curv', 'E', 'I'],
  },
  s_A: {
    title: 'A(断面積)',
    short: '断面の面積。',
    body: '軸力を断面積で割ると応力になります。断面二次半径 r = √(I/A) にも使います。',
    see: ['I'],
  },
  s_lr: {
    title: 'l/r(細長比)',
    short: '柱の長さ(有効座屈長)÷ 断面二次半径。柱の細長さ。',
    body: '大きいほど細長く、座屈しやすい。オイラー座屈応力は σe = π²E/(l/r)²。細長比パラメータ λ とは別の量で、λ は材料の強さ σy も入れて無次元にしたものです。',
    sym: 'r = √(I/A)',
    see: ['lambda', 'le', 'pe'],
  },
};

interface Sym {
  /** 場所ごとの読み替え(SymScope)に使う名前 */
  key: string;
  /** 式(LaTeX)の中での書き方の正規表現(捕捉のかっこは使わない) */
  re: string;
  id: string;
}

/** \sigma_{cl} と \sigma_cl(1文字なら {} なしも)の両方に合う形 */
const g = (cmd: string, sub?: string) =>
  sub === undefined
    ? `\\\\${cmd}(?![a-zA-Z_])`
    : sub.length === 1
      ? `\\\\${cmd}_(?:\\{${sub}\\}|${sub}(?![a-zA-Z]))`
      : `\\\\${cmd}_\\{${sub}\\}`;
/** 1文字の記号(\dfrac などの命令の中でなく、前後が小文字・添え字でない。EI のような大文字の並びは別々に拾う) */
const L = (c: string) => `(?<!\\\\[a-zA-Z]*)(?<![a-z_^])${c}(?![a-z_])`;

// 先に書いたものが優先(長い書き方を先に)
const SYMS: Sym[] = [
  { key: 'sedge', re: `\\\\sigma_\\{\\\\text\\{縁\\}\\}`, id: 's_sedge' },
  { key: 'savg', re: `\\\\sigma_\\{\\\\text\\{平均\\}\\}`, id: 's_savg' },
  { key: 'Itext', re: `I_\\{\\\\text\\{[^{}]*\\}\\}`, id: 'I' },
  { key: 'beff', re: `b_\\{\\\\text\\{有効\\}\\}`, id: 'beff' },
  { key: 'Mtext', re: `M_\\{\\\\text\\{[^{}]*\\}\\}`, id: 's_M' },
  // 文字の部分(\text{…} など)は触らない
  { key: '', re: `\\\\(?:text|mathrm|operatorname|textbf|mathbf)\\{[^{}]*\\}`, id: '' },
  ...(['crlzd', 'crlyd', 'crld', 'cuzdo', 'cuyd', 'cud'].map((s) => ({ key: 'lim', re: g('sigma', s), id: 's_slim' }))),
  ...(['czd', 'cyd', 'cd'].map((s) => ({ key: 'rd', re: g('sigma', s), id: 's_srd' }))),
  { key: 'sbagy', re: g('sigma', 'bagy'), id: 's_sbgy' },
  { key: 'sbao', re: g('sigma', 'bao'), id: 's_sb0' },
  { key: 'scaz', re: g('sigma', 'caz'), id: 's_scz' },
  { key: 'scal', re: g('sigma', 'cal'), id: 's_scal' },
  { key: 'sbcy', re: g('sigma', 'bcy'), id: 's_sbc' },
  { key: 'sbcz', re: g('sigma', 'bcz'), id: 's_sbc' },
  { key: 'sbty', re: g('sigma', 'bty'), id: 's_sbt' },
  { key: 'sbtz', re: g('sigma', 'btz'), id: 's_sbt' },
  { key: 'sbgy', re: g('sigma', 'bgy'), id: 's_sbgy' },
  { key: 'sb0', re: g('sigma', 'b0'), id: 's_sb0' },
  { key: 'sbc', re: g('sigma', 'bc'), id: 's_sbc' },
  { key: 'sel', re: g('sigma', 'el'), id: 's_sel' },
  { key: 'scl', re: g('sigma', 'cl'), id: 's_scl' },
  { key: 'scg', re: g('sigma', 'cg'), id: 's_scg' },
  { key: 'scz', re: g('sigma', 'cz'), id: 's_scz' },
  { key: 'sc0', re: g('sigma', 'c0'), id: 's_sc0' },
  { key: 'scr', re: g('sigma', 'cr'), id: 's_scr' },
  { key: 'src', re: g('sigma', 'rc'), id: 's_src' },
  { key: 'sta', re: g('sigma', 'ta'), id: 's_sta' },
  { key: 'sey', re: g('sigma', 'ey'), id: 's_sey' },
  { key: 'sez', re: g('sigma', 'ez'), id: 's_sey' },
  { key: 'tcr', re: g('tau', 'cr'), id: 's_scrw' },
  { key: 'ta', re: g('tau', 'a'), id: 's_sab' },
  { key: 'tau', re: `${g('tau', 'b')}|${g('tau')}`, id: 's_tau' },
  { key: 'sa', re: g('sigma', 'a'), id: 's_sab' },
  { key: 'sbw', re: g('sigma', 'b'), id: 's_sbw' },
  { key: 'gam', re: `${g('gamma', 'v')}|${g('gamma', 'h')}`, id: 's_gam' },
  { key: 'ktau', re: `k_(?:\\\\tau|\\{\\\\tau\\})`, id: 's_k' },
  { key: 'sy', re: g('sigma', 'y'), id: 's_sy' },
  { key: 'sc', re: g('sigma', 'c'), id: 's_sc' },
  { key: 'st', re: g('sigma', 't'), id: 's_st' },
  { key: 'se', re: g('sigma', 'e'), id: 's_se' },
  { key: 'su', re: g('sigma', 'u'), id: 's_su' },
  { key: 'sig', re: g('sigma'), id: 's_sig' },
  { key: 'alpha', re: `${g('alpha', 'y')}|${g('alpha', 'z')}|${g('alpha')}`, id: 's_alpha' },
  { key: 'lambda', re: `\\\\bar\\{\\\\lambda\\}|${g('lambda')}`, id: 'lambda' },
  { key: 'eta', re: g('eta'), id: 's_eta' },
  { key: 'nu', re: g('nu'), id: 's_nu' },
  { key: 'delta', re: `${g('delta', '0')}|${g('delta')}`, id: 's_delta' },
  { key: 'M0', re: `M_(?:\\{0\\}|0)`, id: 's_M0' },
  { key: 'Pe', re: `P_(?:\\{e\\}|e(?![a-zA-Z]))|P_\\{cr\\}`, id: 'pe' },
  { key: 'le', re: `l_(?:\\{e\\}|e(?![a-zA-Z]))(?:\\^\\{\\\\,2\\})?`, id: 'le' },
  { key: 'Ie', re: `I_(?:\\{e\\}|e(?![a-zA-Z]))`, id: 'I' },
  { key: 'lr', re: `(?<![\\\\a-zA-Z_^])l(?:_(?:[yze]|\\{[yze]\\}))?\\s*/\\s*r(?:_(?:[yz]|\\{[yz]\\}))?(?![a-zA-Z_])`, id: 's_lr' },
  { key: 'bt', re: `(?<![\\\\a-zA-Z_^])b\\s*/\\s*t(?![a-zA-Z_])|\\(t/b\\)`, id: 'bt' },
  { key: 'E', re: L('E'), id: 'E' },
  { key: 'I', re: L('I'), id: 'I' },
  { key: 'A', re: L('A'), id: 's_A' },
  { key: 'R', re: L('R'), id: 'R' },
  { key: 'rho', re: g('rho'), id: 's_Rcurv' },
  { key: 'k', re: L('k'), id: 's_k' },
  { key: 'U', re: L('U'), id: 's_U' },
  { key: 'P', re: L('P'), id: 's_P' },
  { key: 'M', re: L('M'), id: 's_M' },
];

const RE = new RegExp(SYMS.map((s) => `(${s.re})`).join('|'), 'g');

/** 場所ごとの読み替え: 記号の名前(key)→ 開く説明の id。null なら押せなくする */
export type SymOverride = Record<string, string | null>;

/** 式の中の記号を \htmlData{sym=id}{…} で包む */
export function tagSymbols(tex: string, over?: SymOverride): string {
  return tex.replace(RE, (m: string, ...groups: unknown[]) => {
    const i = groups.findIndex((v, j) => j < SYMS.length && v !== undefined);
    const s = SYMS[i];
    if (!s || !s.id) return m;
    const id = over && s.key in over ? over[s.key] : s.id;
    return id ? `\\htmlData{sym=${id}}{${m}}` : m;
  });
}

/** よく使う読み替え(同じ物を渡すと、描き直しが少ない) */
export const OVER_CURV: SymOverride = { R: 's_Rcurv' };
export const OVER_EULER: SymOverride = { R: 's_Rcurv', k: null };
export const OVER_IMP: SymOverride = { alpha: 's_alphaImp' };
/** 映像8: σcr はパネルの座屈応力 */
export const OVER_WEB: SymOverride = { scr: 's_scrw' };
