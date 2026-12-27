// src/lib/glossary/glossaryData.ts
// /glossary — 「사주 용어 한눈에」 한 페이지 정리 (v3.10)
// 초보 독자가 리포트의 용어(천간·지지·십신·대운·진태양시 등)를 바로 이해할 수 있게
// 6개 묶음 · 짧은 설명으로 정리한다.
export interface GlossaryTerm {
  term: string;
  hanja?: string;
  desc: string;
}

export interface GlossarySection {
  title: string;
  terms: GlossaryTerm[];
}

export interface GlossaryContent {
  kicker: string;
  title: string;
  intro: string;
  sections: GlossarySection[];
  note: string;
  ctaPreview: string;
  ctaProducts: string;
}

const KO: GlossaryContent = {
  kicker: "사주 용어 정리",
  title: "사주 용어, 한 페이지로 끝내기",
  intro: "리포트를 읽다가 막히는 낱말만 모아 두었습니다. 1분이면 충분해요.",
  sections: [
    {
      title: "① 사주의 뼈대",
      terms: [
        { term: "사주", hanja: "四柱", desc: "태어난 해·달·날·시의 네 기둥. 각 기둥은 천간·지지 한 글자씩이라 모두 여덟 글자예요." },
        { term: "팔자", hanja: "八字", desc: "사주의 여덟 글자. 흔히 말하는 '내 팔자'가 바로 이 여덟 글자예요." },
        { term: "천간", hanja: "天干", desc: "甲·乙·丙·丁·戊·己·庚·辛·壬·癸 10가지 기호로, 하늘의 기운을 나타내요." },
        { term: "지지", hanja: "地支", desc: "子·丑·寅·卯·辰·巳·午·未·申·酉·戌·亥 12가지 기호로, 땅과 계절의 흐름을 나타내요." },
        { term: "일간 (일원)", hanja: "日干", desc: "태어난 날의 천간. 사주에서 '나'를 상징하는 한가운데 글자예요 (예: 丁火)." },
        { term: "60갑자", hanja: "六十甲子", desc: "천간과 지지를 짝지어 돌아가는 60가지 조합. 같은 조합이 다시 오려면 60년이 걸려요." },
      ],
    },
    {
      title: "② 음양과 오행",
      terms: [
        { term: "음양", hanja: "陰陽", desc: "만물을 이루는 두 기운. 서로 반대이면서 맞물려 흐르고, 천간·지지에도 각각 음양이 있어요." },
        { term: "오행", hanja: "五行", desc: "木(목)·火(화)·土(토)·金(금)·水(수) 다섯 기운. 사주 여덟 글자를 오행으로 나눠 세요." },
        { term: "상생", hanja: "相生", desc: "목→화→토→금→수→목처럼 다음 기운을 낳아 주는 흐름이에요." },
        { term: "상극", hanja: "相剋", desc: "목→토→수→화→금→목처럼 서로 제어하는 흐름이에요." },
        { term: "과한/부족한 오행", desc: "여덟 글자에서 가장 많은 기운과 가장 적은 기운. 리포트의 성향 설명과 개운 조언의 근거가 돼요." },
      ],
    },
    {
      title: "③ 십신(十神) — '나'와 다른 글자의 관계",
      terms: [
        { term: "비견 · 겁재", hanja: "比肩 · 劫財", desc: "나와 같은 오행 — 자아, 자존심, 동료·경쟁자." },
        { term: "식신 · 상관", hanja: "食神 · 傷官", desc: "내가 낳아 주는 오행 — 표현, 재능, 일·창작." },
        { term: "편재 · 정재", hanja: "偏財 · 正財", desc: "내가 다스리는 오행 — 재물, 현실 감각, 사업." },
        { term: "편관 · 정관", hanja: "偏官 · 正官", desc: "나를 다스리는 오행 — 직장, 책임, 규율." },
        { term: "편인 · 정인", hanja: "偏印 · 正印", desc: "나를 낳아 주는 오행 — 배움, 자격, 보호·휴식." },
      ],
    },
    {
      title: "④ 운의 시간 — 대운·세운·월운",
      terms: [
        { term: "대운", hanja: "大運", desc: "10년마다 바뀌는 큰 운의 흐름. 지금 어느 대운을 지나는지가 그 시기의 큰 방향을 알려 줘요." },
        { term: "세운", hanja: "歲運", desc: "그해의 운. 2027년이면 丁未(정미)년 세운이라고 불러요." },
        { term: "월운", hanja: "月運", desc: "달마다의 운. 12개월 그래프와 월별 카드가 이걸 풀어 쓴 거예요." },
        { term: "대운수", desc: "첫 대운이 들어오는 나이. 태어난 날과 절기 사이의 거리로 계산해요." },
      ],
    },
    {
      title: "⑤ 방울동자가 계산하는 기준",
      terms: [
        { term: "절입", hanja: "節入", desc: "24절기에서 달이 바뀌는 시각. 월지는 생일이 아니라 절입을 기준으로 정해요." },
        { term: "진태양시", hanja: "眞太陽時", desc: "시계 시각을 출생지 경도에 맞춰 보정한 태양 시각. 서울 −32분, 부산 −24분처럼 지역이 다르면 보정도 달라요." },
        { term: "야자시", hanja: "夜子時", desc: "밤 11시~자정을 다음 날로 볼지 나누는 기준. 방울동자는 다음 날(익일)로 적용해요." },
        { term: "서머타임", desc: "과거 한국의 일광절약시간제(1948~51·1955~60·1987~88년). 이 기간 출생은 −60분을 함께 보정해요." },
        { term: "지장간", hanja: "藏干", desc: "지지 안에 숨은 천간. 겉으로 잘 드러나지 않는 기운이고, 본기는 그중 대표 기운이에요." },
      ],
    },
  ],
  note: "방울동자는 '용신'이나 '신살'처럼 유파마다 다르게 보는 단정적 용어는 쓰지 않아요. 엔진에 담긴 오행 분포와 십성·지장간으로만 근거를 세워 풀어 드립니다.",
  ctaPreview: "무료 사주 보러 가기",
  ctaProducts: "유료 리포트 보기",
};

const EN: GlossaryContent = {
  kicker: "Saju glossary",
  title: "Saju terms in one page",
  intro: "Every word that might stop you while reading your report, in one short list. A minute is enough.",
  sections: [
    {
      title: "1. The Four Pillars",
      terms: [
        { term: "Saju", hanja: "四柱", desc: "The four pillars of birth year, month, day and hour. Each has a stem and a branch, making eight characters in all." },
        { term: "Palja", hanja: "八字", desc: "The eight characters of your chart." },
        { term: "Heavenly Stems", hanja: "天干", desc: "Ten symbols — 甲 乙 丙 丁 戊 己 庚 辛 壬 癸 — showing the energy of heaven." },
        { term: "Earthly Branches", hanja: "地支", desc: "Twelve symbols — 子 丑 寅 卯 辰 巳 午 未 申 酉 戌 亥 — showing the cycle of earth and the seasons." },
        { term: "Day Master", hanja: "日干", desc: "The stem of your birth day — the centre of the chart that represents 'me' (e.g. 丁火)." },
        { term: "60 Ganzhi", hanja: "六十甲子", desc: "The 60-step cycle made by pairing the 10 stems and 12 branches; the same pair returns every 60 years." },
      ],
    },
    {
      title: "2. Yin-Yang and the Five Elements",
      terms: [
        { term: "Yin and Yang", hanja: "陰陽", desc: "The two forces behind all things. Each stem and branch is itself yin or yang." },
        { term: "Five Elements", hanja: "五行", desc: "Wood, Fire, Earth, Metal and Water — every character in your chart is counted as one of these." },
        { term: "Generating cycle", hanja: "相生", desc: "Wood → Fire → Earth → Metal → Water → Wood: each element feeds the next." },
        { term: "Controlling cycle", hanja: "相剋", desc: "Wood → Earth → Water → Fire → Metal → Wood: each element checks the next." },
        { term: "Excess / lacking element", desc: "The most and least abundant elements in your eight characters — the basis of the report's advice." },
      ],
    },
    {
      title: "3. Ten Gods — how the other characters relate to me",
      terms: [
        { term: "Peer", hanja: "比肩 · 劫財", desc: "Same element as me — self, pride, colleagues and rivals." },
        { term: "Output", hanja: "食神 · 傷官", desc: "The element I produce — expression, talent, work and creation." },
        { term: "Wealth", hanja: "偏財 · 正財", desc: "The element I control — money, practicality, business." },
        { term: "Officer", hanja: "偏官 · 正官", desc: "The element that controls me — career, duty, discipline." },
        { term: "Resource", hanja: "偏印 · 正印", desc: "The element that produces me — learning, credentials, protection and rest." },
      ],
    },
    {
      title: "4. Cycles of fortune — Daewoon, Saeun, Wolun",
      terms: [
        { term: "Daewoon", hanja: "大運", desc: "The major luck cycle that changes every 10 years and sets the broad direction of that period." },
        { term: "Saeun", hanja: "歲運", desc: "The luck of the year — 2027 is the Jeongmi (丁未) year." },
        { term: "Wolun", hanja: "月運", desc: "The luck of each month, shown in the 12-month graph and monthly cards." },
        { term: "Starting age", desc: "The age at which the first 10-year cycle begins, calculated from the distance between birth and the solar term." },
      ],
    },
    {
      title: "5. How Bangul Dongja calculates",
      terms: [
        { term: "Solar-term entry", hanja: "節入", desc: "The moment a month changes at one of the 24 solar terms; the month branch follows this, not the calendar date." },
        { term: "True solar time", hanja: "眞太陽時", desc: "Clock time corrected for the Sun's actual position at your birthplace's longitude — Seoul −32 min, Busan −24 min." },
        { term: "Late-night Zi hour", hanja: "夜子時", desc: "Whether 11 p.m.–midnight belongs to the next day. Bangul Dongja uses the next day." },
        { term: "Daylight saving", desc: "Past Korean DST periods (1948–51, 1955–60, 1987–88) — births in those periods get a further −60 min correction." },
        { term: "Hidden stems", hanja: "藏干", desc: "The stems hidden inside a branch — subtle energy not shown on the surface; the main qi is its leading stem." },
      ],
    },
  ],
  note: "Bangul Dongja does not assert school-specific terms such as 'yongsin' or 'sinsal'. Every reading is grounded only in the element balance, Ten Gods and hidden stems in the engine's chart.",
  ctaPreview: "See my free chart",
  ctaProducts: "View paid reports",
};

const JA: GlossaryContent = {
  kicker: "四柱推命 用語集",
  title: "四柱推命の用語を1ページで",
  intro: "レポートを読んでいて詰まりやすい言葉だけを集めました。1分で読めます。",
  sections: [
    {
      title: "① 四柱の骨組み",
      terms: [
        { term: "四柱", hanja: "四柱", desc: "生まれた年・月・日・時の四本の柱。各柱に天干・地支が一文字ずつあり、合わせて八文字になります。" },
        { term: "八字", desc: "四柱の八文字。「自分の八字」とはこの八文字のことです。" },
        { term: "天干", hanja: "天干", desc: "甲・乙・丙・丁・戊・己・庚・辛・壬・癸の10種類。天の気を表します。" },
        { term: "地支", hanja: "地支", desc: "子・丑・寅・卯・辰・巳・午・未・申・酉・戌・亥の12種類。大地と季節の巡りを表します。" },
        { term: "日干（日元）", hanja: "日干", desc: "生まれた日の天干。命式の中心で「自分」を象徴する文字です（例：丁火）。" },
        { term: "六十干支", hanja: "六十甲子", desc: "天干と地支を組み合わせた60通りの巡り。同じ組み合わせが再び来るのは60年後です。" },
      ],
    },
    {
      title: "② 陰陽と五行",
      terms: [
        { term: "陰陽", hanja: "陰陽", desc: "万物を成す二つの気。天干・地支にもそれぞれ陰陽があります。" },
        { term: "五行", hanja: "五行", desc: "木・火・土・金・水の五つの気。八文字を五行に分けて数えます。" },
        { term: "相生", hanja: "相生", desc: "木→火→土→金→水→木のように、次の気を生み出す流れ。" },
        { term: "相剋", hanja: "相剋", desc: "木→土→水→火→金→木のように、互いに抑え合う流れ。" },
        { term: "過剰／不足の五行", desc: "八文字で最も多い気と最も少ない気。レポートの助言の根拠になります。" },
      ],
    },
    {
      title: "③ 十神 — 「自分」と他の文字の関係",
      terms: [
        { term: "比肩・劫財", hanja: "比肩 · 劫財", desc: "自分と同じ五行 — 自我、仲間、競争相手。" },
        { term: "食神・傷官", hanja: "食神 · 傷官", desc: "自分が生む五行 — 表現、才能、仕事。" },
        { term: "偏財・正財", hanja: "偏財 · 正財", desc: "自分が治める五行 — 財運、現実感覚、事業。" },
        { term: "偏官・正官", hanja: "偏官 · 正官", desc: "自分を治める五行 — 仕事、責任、規律。" },
        { term: "偏印・正印", hanja: "偏印 · 正印", desc: "自分を生む五行 — 学び、資格、保護・休息。" },
      ],
    },
    {
      title: "④ 運の時間 — 大運・歳運・月運",
      terms: [
        { term: "大運", hanja: "大運", desc: "10年ごとに変わる大きな運の流れ。今どの大運にいるかがその時期の方向を示します。" },
        { term: "歳運", hanja: "歳運", desc: "その年の運。2027年は丁未（ジョンミ）年の歳運です。" },
        { term: "月運", hanja: "月運", desc: "月ごとの運。12か月グラフと月別カードがこれを解き明かしたものです。" },
        { term: "大運数", desc: "最初の大運が入る年齢。生まれた日と節気の距離から計算します。" },
      ],
    },
    {
      title: "⑤ パンウルドンジャの計算基準",
      terms: [
        { term: "節入", hanja: "節入", desc: "24節気で月が変わる瞬間。月支は誕生日ではなく節入を基準に決まります。" },
        { term: "真太陽時", hanja: "眞太陽時", desc: "時計の時刻を出生地の経度に合わせて補正した太陽の時刻。ソウル −32分、プサン −24分など地域で変わります。" },
        { term: "夜子時", hanja: "夜子時", desc: "午後11時〜0時を翌日とするかどうかの基準。パンウルドンジャは翌日として計算します。" },
        { term: "サマータイム", desc: "過去の韓国の夏時間（1948〜51・1955〜60・1987〜88年）。その期間の出生は−60分を併せて補正します。" },
        { term: "蔵干", hanja: "藏干", desc: "地支の中に隠れた天干。表面に出にくい気で、本気はその代表的な気です。" },
      ],
    },
  ],
  note: "パンウルドンジャは「用神」や「神煞」のように流派で見解が分かれる断定は使いません。エンジンの五行分布・十神・蔵干だけを根拠に読み解きます。",
  ctaPreview: "無料の四柱推命を診てみる",
  ctaProducts: "有料レポートを見る",
};

export const GLOSSARY: Record<"ko" | "en" | "ja", GlossaryContent> = { ko: KO, en: EN, ja: JA };
