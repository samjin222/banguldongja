// src/lib/preview/fallback.ts — v3.6 무료 사주 풀이 규칙 기반 폴백(결정론적 · ko/en/ja)
//
// Gemini 키가 없거나 호출이 실패해도 "짧은 2줄 요약"이 아니라 4개 카드(성격·2027 흐름·강점/함정·실천 팁)를
// 바로 읽을 수 있도록 만세력 데이터로 조립한다. 모든 문구는 만세력 사실(일간·일지 본기 십성·오행 분포·
// 2027 세운 천간/지지 십성)만 근거로 하며, 과장·공포·단정(용신/신살) 표현을 쓰지 않는다.
import type { FiveElement, Pillar, SajuResult } from "@/lib/saju/manseryeok";
import type { Locale } from "@/lib/i18n/config";
import { ELEMENT_LABELS, translateTenGod } from "@/lib/i18n/saju-terms";
import type { PreviewContent } from "./schema";

/** 세운 간지 "정미(丁未)"에서 언어별 표기용 한자 부분을 뽑는다 */
export function ganjiForLocale(ganji: string, locale: Locale): string {
  if (locale === "ko") return ganji;
  return ganji.match(/\(([^)]+)\)/)?.[1] ?? ganji;
}

type LocaleTables = {
  openingFull: string;
  openingNoHour: string;
  stemTrait: Record<string, string>;
  branchTrait: Record<string, string>;
  elemAdvice: Record<FiveElement, string>;
  closing: string;
  // 2027 세운
  yearIntro: (stemTG: string, branchTG: string) => string;
  yearPhrase: Record<string, { stem: string; branch: string }>;
  yearTip: Record<string, string>;
  keywords: Record<string, [string, string, string]>;
  yearFlow: string;
  boundaryNote: string;
  // 강점 / 함정
  strengthFrame: (dEl: string, sEl: string, stemStrength: string, strengthEl: string) => string;
  stemStrength: Record<string, string>;
  strengthEl: Record<FiveElement, string>;
  cautionFrame: (sEl: string, cautionEl: string, wEl: string, weakCaution: string, yearCaution: string) => string;
  cautionEl: Record<FiveElement, string>;
  weakCaution: Record<FiveElement, string>;
  yearCaution: Record<string, string>;
  // 실천 팁
  actionFrame: (actionStep: string) => string;
  actionStep: Record<FiveElement, string>;
  teaserHook: (year: number, ganji: string) => string;
};

const TABLES: Record<Locale, LocaleTables> = {
  ko: {
    openingFull: "사주 8글자를 펼쳐 보면, ",
    openingNoHour: "태어난 시각을 제외한 년·월·일 6글자로 사주를 펼쳐 보면, ",
    stemTrait: {
      갑: "곧고 당당하게 위로 뻗는 나무의 기운을 타고났어요. 앞장서서 방향을 제시하고, 한번 세운 목표는 느리더라도 끝까지 밀고 나가는 추진력이 있어요.",
      을: "부드럽게 휘어지면서도 끈질기게 자라는 덩굴의 기운을 타고났어요. 섬세하게 상황을 읽고 사람들 사이에서 유연하게 적응하며 자기 자리를 넓혀 가요.",
      병: "태양처럼 환하게 주변을 비추는 불의 기운을 타고났어요. 감정 표현이 솔직하고 분위기를 밝혀 주며, 여러 사람 앞에서 자연스럽게 빛을 발하는 힘이 있어요.",
      정: "촛불처럼 은은하지만 오래 타는 불의 기운을 타고났어요. 따뜻한 시선으로 상대의 마음을 잘 읽고, 한 가지에 깊이 몰입해 전문성을 쌓는 데 강해요.",
      무: "큰 산처럼 듬직하게 자리를 지키는 흙의 기운을 타고났어요. 믿음직한 태도로 주변의 신뢰를 얻고, 어려운 상황에서도 중심을 잡아 주는 사람이에요.",
      기: "골고루 기름진 논밭처럼 포용력이 넓은 흙의 기운을 타고났어요. 세심하게 살피고 챙기는 데 능하며, 맡은 일을 묵묵히 다져 내실을 만들어요.",
      경: "단단한 쇠처럼 맺고 끊음이 분명한 금의 기운을 타고났어요. 옳고 그름을 가리는 기준이 뚜렷하고, 결단이 필요한 순간에 과감하게 움직여요.",
      신: "잘 다듬어진 보석처럼 섬세하게 반짝이는 금의 기운을 타고났어요. 미적 감각과 완성도에 대한 기준이 높고, 작은 디테일까지 놓치지 않는 꼼꼼함이 있어요.",
      임: "깊고 넓은 바다처럼 생각이 넓은 물의 기운을 타고났어요. 유연하게 흐르며 큰 그림을 그리는 데 강하고, 새로운 환경에도 빠르게 적응해요.",
      계: "촉촉한 이슬비처럼 섬세하게 스며드는 물의 기운을 타고났어요. 직관과 감수성이 좋아 남들이 놓친 분위기까지 읽어내며, 조용히 깊이를 더해 가요.",
    },
    branchTrait: {
      비견: "일지의 본기 십성은 비견으로, 자기 생각과 주관이 분명하고 동료와 나란히 경쟁하며 성장하는 타입이에요.",
      겁재: "일지의 본기 십성은 겁재로, 승부욕과 추진력이 강하고 과감하게 판을 바꾸는 결단력이 있어요.",
      식신: "일지의 본기 십성은 식신으로, 먹고 즐기고 표현하는 것에 재능이 있고 꾸준히 결과물을 만들어 내요.",
      상관: "일지의 본기 십성은 상관으로, 재치와 표현력이 뛰어나고 틀에 박힌 방식을 바꾸는 아이디어가 많아요.",
      편재: "일지의 본기 십성은 편재로, 기회를 빨리 포착하고 활동 무대를 넓히는 데 능한 타입이에요.",
      정재: "일지의 본기 십성은 정재로, 현실 감각이 뛰어나고 성실하게 벌어 계획적으로 지키는 타입이에요.",
      편관: "일지의 본기 십성은 편관으로, 책임감과 돌파력이 강하고 압박 속에서 오히려 집중력이 올라가요.",
      정관: "일지의 본기 십성은 정관으로, 예의와 규율을 중시하고 조직 안에서 신망을 얻기 쉬운 타입이에요.",
      편인: "일지의 본기 십성은 편인으로, 남다른 관점과 직관이 뛰어나 전문 분야를 깊이 파는 데 강해요.",
      정인: "일지의 본기 십성은 정인으로, 배움과 자격을 쌓는 데 강하고 주변의 도움과 후원을 잘 받아요.",
    },
    elemAdvice: {
      wood: "부족한 나무 기운은 아침 산책이나 새로운 배움, 초록색 소품으로 채워 주면 좋아요.",
      fire: "부족한 불 기운은 햇볕 쬐기와 밝은 사람과의 대화, 따뜻한 색 소품으로 채워 주면 좋아요.",
      earth: "부족한 흙 기운은 규칙적인 식사와 정리 정돈, 흙을 만지는 원예 활동으로 채워 주면 좋아요.",
      metal: "부족한 금 기운은 미루던 정리 정돈과 결단 연습, 흰색·금속 소품으로 채워 주면 좋아요.",
      water: "부족한 물 기운은 충분한 수분 섭취와 독서, 잠들기 전 명상으로 채워 주면 좋아요.",
    },
    closing: "타고난 결을 알면 나를 다루는 법이 한결 쉬워져요. 타고난 결은 억지로 바꾸기보다 잘 다룰 때 빛나요. 이 기질을 무기로 삼으면 2027년이 한층 편안해집니다.",
    yearIntro: (stemTG, branchTG) =>
      `2027 정미(丁未)년은 천간 ${stemTG}의 기운과 지지 ${branchTG}의 기운이 함께 들어오는 해예요.`,
    yearPhrase: {
      비견: { stem: "내 힘으로 주도권을 잡으려는 기운", branch: "독립심과 자존감이 높아지는 기운" },
      겁재: { stem: "경쟁과 변화가 몰아치는 기운", branch: "과감한 승부욕이 올라오는 기운" },
      식신: { stem: "표현과 성과가 자연스레 따라오는 기운", branch: "먹고 즐기며 여유가 생기는 기운" },
      상관: { stem: "재능과 아이디어가 밖으로 뻗는 기운", branch: "틀을 깨고 새롭게 시도하는 기운" },
      편재: { stem: "새로운 기회와 활동 무대가 넓어지는 기운", branch: "사람을 통해 돈과 정보가 들어오는 기운" },
      정재: { stem: "성실한 만큼 안정된 결실이 쌓이는 기운", branch: "계획적인 소비가 재물을 지켜 주는 기운" },
      편관: { stem: "책임과 압박을 뚫고 나가는 추진력의 기운", branch: "치열하게 부딪히며 실력을 증명하는 기운" },
      정관: { stem: "인정과 신뢰가 자리를 잡아 가는 기운", branch: "규율과 예의로 신망을 얻는 기운" },
      편인: { stem: "생각이 깊어지고 새로운 배움에 눈뜨는 기운", branch: "재정비와 공부에 힘이 실리는 기운" },
      정인: { stem: "주변의 도움과 좋은 소식이 따르는 기운", branch: "자격과 문서처럼 토대가 단단해지는 기운" },
    },
    yearTip: {
      비견: "내 뜻을 세우되 주변과 힘을 합치면 성과가 두 배가 돼요.",
      겁재: "과감하게 도전하되 큰 지출은 하루만 미뤄 보세요.",
      식신: "떠오른 아이디어를 사람들에게 보여 줄 수 있는 결과물로 만들어 보세요.",
      상관: "하고 싶은 말은 부드럽게 다듬어 표현하면 훨씬 잘 통해요.",
      편재: "새로운 사람을 만나는 건 좋지만 큰 투자는 서두르지 마세요.",
      정재: "단순한 가계부 하나를 정해 꾸준히 지키는 것만으로 충분해요.",
      편관: "잠과 체력을 지키는 것이 올해 가장 강한 무기가 돼요.",
      정관: "공식적인 절차와 예의를 갖추면 인정이 자연스레 따라와요.",
      편인: "배움과 휴식의 시간을 떼어 두면 좋은 아이디어가 찾아와요.",
      정인: "도움은 감사히 받고, 서류와 자격은 미리 정리해 두세요.",
    },
    keywords: {
      비견: ["주도권", "독립", "건강한 경쟁"],
      겁재: ["과감한 도전", "지출 관리", "인간관계 정리"],
      식신: ["표현과 성과", "먹거리와 건강", "여유"],
      상관: ["재능 발휘", "새로운 시도", "말조심"],
      편재: ["새로운 기회", "활동 무대 확장", "즉흥 지출 주의"],
      정재: ["안정된 수입", "계획적 소비", "내실"],
      편관: ["책임과 압박", "돌파력", "체력 관리"],
      정관: ["승진과 인정", "규율", "공식적인 자리"],
      편인: ["새로운 배움", "직관", "재정비"],
      정인: ["귀인의 도움", "자격과 문서", "휴식"],
    },
    yearFlow: "큰 결정은 서두르지 말고 흐름을 타고 움직일 때 가장 좋은 결실이 나와요. 기회가 보이면 먼저 작게 시도하고 반응을 보며 키워 가는 방식이 잘 맞아요.",
    boundaryNote: "태어난 날이 절기 경계일 수 있어 월주가 달라질 수 있음을 함께 기억해 주세요.",
    strengthFrame: (dEl, sEl, stemStrength, strengthEl) =>
      `타고난 ${dEl} 기운과 ${sEl} 기운이 힘을 합쳐 ${stemStrength}이 강점이에요. ${strengthEl} 이 힘은 맡은 일을 끝까지 해내고 주변 사람이 자연스레 기대하게 되는 신뢰로 이어져요. 이 강점을 의식하고 쓰면 올해의 기회를 붙잡기 쉬워요.`,
    stemStrength: {
      갑: "목표를 세우고 밀고 나가는 추진력",
      을: "상황을 유연하게 읽는 적응력",
      병: "분위기를 밝히고 사람을 모으는 힘",
      정: "한 우물을 깊이 파는 집중력",
      무: "중심을 잡아 주는 듬직함",
      기: "세심하게 챙기고 다져 내는 내실",
      경: "기준이 분명한 결단력",
      신: "디테일을 살리는 완성도",
      임: "큰 그림을 그리는 넓은 생각",
      계: "분위기를 읽는 섬세한 직관",
    },
    strengthEl: {
      wood: "성장하려는 기운이 앞장서서 새 길을 여는 데 유리하게 작용해요.",
      fire: "열정이 주변까지 퍼져 사람들의 마음을 움직이는 데 강해요.",
      earth: "중심을 단단히 잡아 주어 어떤 일이든 꾸준히 완성해 내요.",
      metal: "맺고 끊음이 깔끔해 중요한 순간에 흔들리지 않고 결정해요.",
      water: "생각이 깊고 유연해서 막힌 상황에서도 우회로를 찾아내요.",
    },
    cautionFrame: (sEl, cautionEl, wEl, weakCaution, yearCaution) =>
      `다만 ${sEl} 기운이 넘칠 때는 ${cautionEl} 부족한 ${wEl} 기운을 소홀히 하면 ${weakCaution} 올해는 특히 ${yearCaution} 넘치는 기운은 나눠 주고 부족한 기운은 채워 주는 균형 감각이 올해의 열쇠예요.`,
    cautionEl: {
      wood: "욕심이 앞서 무리하게 확장하다 지치기 쉬워요.",
      fire: "감정이 앞서 말이나 결정이 성급해지기 쉬워요.",
      earth: "고집이 세져 변화를 받아들이는 속도가 느려질 수 있어요.",
      metal: "기준이 너무 날카로워져 사람에게 차갑게 보일 수 있어요.",
      water: "생각이 많아져 결정을 미루거나 마음이 흔들리기 쉬워요.",
    },
    weakCaution: {
      wood: "새로운 시도를 게을리하면 답답함이 쌓여요.",
      fire: "열정을 식힌 채 무기력해지기 쉬워요.",
      earth: "기반이 흔들려 일상의 리듬이 무너지기 쉬워요.",
      metal: "정리와 결단을 미루면 일이 어지러워져요.",
      water: "쉬지 못하고 소진되면 지혜가 마르기 쉬워요.",
    },
    yearCaution: {
      비견: "주관이 지나쳐 고집으로 비치지 않게 주의하세요.",
      겁재: "충동적인 지출과 무리한 경쟁을 조심하세요.",
      식신: "즐기는 데만 빠져 게을러지지 않게 하세요.",
      상관: "말이 앞서 관계를 상하게 하지 않도록 다정하게 표현하세요.",
      편재: "즉흥적인 투자와 큰 지출은 하루만 미뤄 보세요.",
      정재: "융통성 없는 지출 계획에 갇히지 않도록 하세요.",
      편관: "혼자 다 짊어지려다 몸과 마음을 소진하지 않게 하세요.",
      정관: "규칙에만 매여 유연함을 잃지 않도록 하세요.",
      편인: "생각만 서성이다 실행을 미루지 않게 하세요.",
      정인: "도움을 당연하게 여기거나 의존에 머물지 않도록 하세요.",
    },
    actionFrame: (actionStep) =>
      `오늘 하루만이라도 ${actionStep} 잠들기 전에는 오늘 잘한 일 세 가지를 적어 보세요. 사소한 실천이 1년의 흐름을 내 편으로 만듭니다.`,
    actionStep: {
      wood: "아침에 10분 산책하고 새로운 것 하나를 배워 보세요.",
      fire: "햇볕을 쬐며 밝은 사람에게 먼저 안부를 전해 보세요.",
      earth: "식사 시간을 일정하게 지키고 책상을 5분만 정리해 보세요.",
      metal: "미뤄 둔 결정 하나를 오늘 안으로 끝내 보세요.",
      water: "물 한 잔을 천천히 마시고 10분만 조용히 쉬어 보세요.",
    },
    teaserHook: (year, ganji) =>
      `${year}년 ${ganji}의 12개월 월별 흐름과 재물·직업 타이밍, 30년 대운은 유료 리포트에서 이어집니다.`,
  },

  en: {
    openingFull: "Reading all eight characters of your chart, ",
    openingNoHour: "Reading the six characters (year, month, and day) without the birth hour, ",
    stemTrait: {
      갑: "you were born with the energy of a tall tree reaching straight up. You step forward to set the direction, and once you choose a goal you push it through to the end.",
      을: "you were born with the energy of a vine that bends softly yet keeps growing. You read situations with care and adapt gracefully among people, steadily widening your place.",
      병: "you were born with the sun-like energy of fire that lights up everyone around you. You express feelings openly, brighten the mood, and naturally shine in front of a crowd.",
      정: "you were born with the energy of a candle that burns quietly for a long time. You read hearts with a warm eye and go deep into one craft to build real expertise.",
      무: "you were born with the steady energy of a great mountain. People trust your dependable bearing, and you keep everyone centered even in hard times.",
      기: "you were born with the fertile energy of a well-tended field. You are attentive and generous, and you quietly tend what you are given until it bears fruit.",
      경: "you were born with the hard energy of steel with clear edges. Your standards of right and wrong are sharp, and you act boldly when a decision is needed.",
      신: "you were born with the refined energy of a polished jewel. You have an eye for beauty and finish, and you never miss the small details.",
      임: "you were born with the deep, wide energy of the ocean. You think broadly, draw the big picture, and adapt quickly to new surroundings.",
      계: "you were born with the gentle energy of soft rain. Your intuition and sensitivity pick up moods others miss, and you add depth quietly over time.",
    },
    branchTrait: {
      비견: "Your day branch holds the Friend ten god, so your own opinions are clear and you grow best when moving alongside peers.",
      겁재: "Your day branch holds the Rob Wealth ten god, so you have a strong competitive drive and the courage to change the board boldly.",
      식신: "Your day branch holds the Eating God ten god, so you have a gift for enjoying, expressing, and steadily producing results.",
      상관: "Your day branch holds the Hurting Officer ten god, so you are witty and expressive, full of ideas that break the mold.",
      편재: "Your day branch holds the Indirect Wealth ten god, so you spot opportunities quickly and thrive on a wider stage.",
      정재: "Your day branch holds the Direct Wealth ten god, so you are practical, hardworking, and careful with money.",
      편관: "Your day branch holds the Seven Killings ten god, so your sense of responsibility and drive are strong, and pressure sharpens your focus.",
      정관: "Your day branch holds the Direct Officer ten god, so you value courtesy and order and easily earn trust in organizations.",
      편인: "Your day branch holds the Indirect Resource ten god, so your perspective is original and you excel at digging deep into a specialty.",
      정인: "Your day branch holds the Direct Resource ten god, so you learn well, collect qualifications, and receive support from others.",
    },
    elemAdvice: {
      wood: "To fill the Wood you lack, try a morning walk, a new lesson, or green accents around your desk.",
      fire: "To fill the Fire you lack, get some sunlight, talk with bright people, and add warm colors to your space.",
      earth: "To fill the Earth you lack, keep regular meals, tidy your space, and try gardening or a hands-on craft.",
      metal: "To fill the Metal you lack, finish one postponed cleanup or decision, and use white or metal accents.",
      water: "To fill the Water you lack, drink enough water, read a little daily, and meditate before sleep.",
    },
    closing: "Knowing this natural grain makes it much easier to work with yourself.",
    yearIntro: (stemTG, branchTG) =>
      `2027, the year of the Fire Goat, brings the ${stemTG} ten god on the heavenly stem and the ${branchTG} ten god on the earthly branch.`,
    yearPhrase: {
      비견: { stem: "the will to take the lead on your own terms grows stronger", branch: "independence and self-respect take firm root" },
      겁재: { stem: "competition and change sweep in at full force", branch: "a bold competitive spirit rises up" },
      식신: { stem: "expression and results follow naturally", branch: "enjoying food and leisure brings fresh energy" },
      상관: { stem: "talent and ideas reach outward", branch: "you feel ready to break the mold and try something new" },
      편재: { stem: "new opportunities and a wider stage open up", branch: "money and information come through people" },
      정재: { stem: "steady effort stacks up into stable results", branch: "careful spending protects your wealth" },
      편관: { stem: "a drive builds to push through pressure and responsibility", branch: "you prove your ability through fierce effort" },
      정관: { stem: "recognition and trust settle into place", branch: "discipline and courtesy earn you credibility" },
      편인: { stem: "thoughts deepen and new learning catches your eye", branch: "your energy gathers around study and resetting" },
      정인: { stem: "help from others and good news follow you", branch: "your foundation, like documents and credentials, grows solid" },
    },
    yearTip: {
      비견: "Set your own course, but join hands with others and the result doubles.",
      겁재: "Say yes to bold challenges, but sleep on big purchases first.",
      식신: "Turn your ideas into something you can show people.",
      상관: "Say what you think, and wrap it in kindness so it lands well.",
      편재: "Meeting new people is lucky; rushing a big investment is not.",
      정재: "One simple budget, kept faithfully, is all you need.",
      편관: "Protecting your sleep and health is your strongest weapon this year.",
      정관: "Follow the official steps with courtesy and recognition will follow.",
      편인: "Set aside time to study and rest; good ideas will find you.",
      정인: "Accept help with thanks and keep your paperwork in order.",
    },
    keywords: {
      비견: ["Taking the lead", "Independence", "Healthy rivalry"],
      겁재: ["Bold challenge", "Spending guard", "Ties that clear"],
      식신: ["Express & produce", "Healthy appetite", "Room to breathe"],
      상관: ["Show your talent", "New attempts", "Kind words"],
      편재: ["Fresh chance", "Wider stage", "Mindful spending"],
      정재: ["Steady income", "Planned spending", "Solid ground"],
      편관: ["Responsibility", "Push through", "Health care"],
      정관: ["Recognition", "Discipline", "Official stage"],
      편인: ["Deep learning", "Intuition", "Reset"],
      정인: ["Help from others", "Credentials", "Rest"],
    },
    yearFlow: "Make big decisions not in haste, but by moving with the current — that is when the best fruit appears.",
    boundaryNote: "Your birth date may sit on a solar-term boundary, so the month pillar could differ.",
    strengthFrame: (dEl, sEl, stemStrength, strengthEl) =>
      `With your innate ${dEl} energy and your strong ${sEl} behind you, your ${stemStrength} is your real strength. ${strengthEl} This power carries you to finish what you start and makes people naturally lean on you.`,
    stemStrength: {
      갑: "drive to set a goal and see it through",
      을: "flexibility to read and adapt to any situation",
      병: "gift for brightening a room and gathering people",
      정: "focus to go deep into one craft",
      무: "steady presence that keeps everyone centered",
      기: "careful eye that tends and strengthens things",
      경: "clear-cut decisiveness",
      신: "eye for detail that brings polish",
      임: "broad mind that draws the big picture",
      계: "delicate intuition that reads the mood",
    },
    strengthEl: {
      wood: "That growing energy helps you open new paths ahead of others.",
      fire: "That passion spreads to others and moves their hearts.",
      earth: "That solid center lets you finish whatever you begin.",
      metal: "That clean cut keeps you steady when a decision matters.",
      water: "That deep, flexible mind finds a way around any blockage.",
    },
    cautionFrame: (sEl, cautionEl, wEl, weakCaution, yearCaution) =>
      `Still, when ${sEl} runs too high, ${cautionEl} Neglecting your ${wEl} makes it easier to ${weakCaution} This year, take special care not to ${yearCaution}`,
    cautionEl: {
      wood: "ambition can outrun your strength and leave you exhausted.",
      fire: "feelings can rush your words or decisions.",
      earth: "stubbornness can slow you down on needed change.",
      metal: "sharp standards can make you seem cold to others.",
      water: "too many thoughts can delay your choices or shake your resolve.",
    },
    weakCaution: {
      wood: "put off new attempts, and then feel stuck.",
      fire: "lose your spark and drift into low energy.",
      earth: "lose your rhythm and find daily life wobbling.",
      metal: "push off tidying up, and let tasks pile up.",
      water: "burn out without rest, and feel your wisdom run dry.",
    },
    yearCaution: {
      비견: "let strong opinions look like stubbornness.",
      겁재: "make impulsive purchases or join pointless competition.",
      식신: "indulge so much that you lose momentum.",
      상관: "let quick words hurt a relationship.",
      편재: "jump into a big purchase or investment — sleep on it first.",
      정재: "get stuck in a rigid budget with no flexibility.",
      편관: "carry everything alone and burn out.",
      정관: "follow rules so tightly that you lose flexibility.",
      편인: "keep thinking and postpone action.",
      정인: "take help for granted or lean on others too long.",
    },
    actionFrame: (actionStep) =>
      `Even for today, ${actionStep} Before sleep, write down three things you did well today. Small habits like this turn the year's flow to your side.`,
    actionStep: {
      wood: "take a 10-minute morning walk and learn one new thing.",
      fire: "get some sunlight and send a warm hello to someone first.",
      earth: "keep your meal times steady and tidy your desk for just five minutes.",
      metal: "finish one decision you have been putting off.",
      water: "drink a glass of water slowly and rest quietly for ten minutes.",
    },
    teaserHook: (year, ganji) =>
      `The month-by-month flow of ${year} (${ganji}), your wealth and career timing, and the 30-year major luck cycles continue in the paid report.`,
  },

  ja: {
    openingFull: "四柱八字を広げてみると、",
    openingNoHour: "出生時刻を除いた年・月・日の6文字で見ると、",
    stemTrait: {
      갑: "まっすぐ上へ伸びる大木の気を生まれ持っています。先頭に立って方向を示し、一度決めた目標はゆっくりでも最後までやり抜く推進力があります。",
      을: "しなやかに曲がりながらもしぶとく伸びるつる草の気を生まれ持っています。細やかに状況を読み、人の中で柔軟に適応して自分の居場所を広げていきます。",
      병: "太陽のように周囲を明るく照らす火の気を生まれ持っています。感情表現が素直で場を明るくし、人の前で自然に輝く力があります。",
      정: "ろうそくのように静かですが長く燃える火の気を生まれ持っています。温かいまなざしで相手の心を読み、一つのことに深く没頭して専門性を築きます。",
      무: "大きな山のようにどっしりと構える土の気を生まれ持っています。頼もしい態度で周囲の信頼を得て、難しい時にも軸を保ってくれます。",
      기: "よく肥えた田畑のように包容力の広い土の気を生まれ持っています。細やかに気を配り世話をするのが得意で、任されたことを黙々と積み上げます。",
      경: "硬い鉄のようにけじめのすっきりした金の気を生まれ持っています。善悪の基準が明確で、決断が必要な時に思い切って動きます。",
      신: "磨かれた宝石のように繊細に輝く金の気を生まれ持っています。美意識と完成度の基準が高く、小さな細部まで見逃さない丁寧さがあります。",
      임: "深く広い海のように視野の広い水の気を生まれ持っています。柔軟に流れながら大きな絵を描くのが得意で、新しい環境にもすぐ慣れます。",
      계: "しっとりと降る霧雨のように細やかに染み込む水の気を生まれ持っています。直感と感受性が良く、人が見落とす雰囲気まで読み取ります。",
    },
    branchTrait: {
      비견: "日支の本気の十神は比肩で、自分の考えと主体性がはっきりしており、仲間と並んで競い合いながら成長するタイプです。",
      겁재: "日支の本気の十神は劫財で、勝負心と推進力が強く、思い切って局面を変える決断力があります。",
      식신: "日支の本気の十神は食神で、食べて楽しみ表現することに才能があり、着実に成果を作り出します。",
      상관: "日支の本気の十神は傷官で、機知と表現力に優れ、型にはまらない新しいアイデアが豊富です。",
      편재: "日支の本気の十神は偏財で、チャンスを素早くつかみ、活躍の場を広げるのが得意です。",
      정재: "日支の本気の十神は正財で、現実感覚に優れ、誠実に稼いで計画的に守るタイプです。",
      편관: "日支の本気の十神は偏官で、責任感と突破力が強く、プレッシャーの中でむしろ集中力が高まります。",
      정관: "日支の本気の十神は正官で、礼儀と規律を重んじ、組織の中で信頼を得やすいタイプです。",
      편인: "日支の本気の十神は偏印で、独自の視点と直感に優れ、専門分野を深く掘り下げるのが得意です。",
      정인: "日支の本気の十神は正印で、学びと資格を積み重ねるのが得意で、周囲の助けや後押しを受けやすいです。",
    },
    elemAdvice: {
      wood: "不足する木の気は、朝の散歩や新しい学び、緑色の小物で補うとよいでしょう。",
      fire: "不足する火の気は、日光浴や明るい人との会話、暖色の小物で補うとよいでしょう。",
      earth: "不足する土の気は、規則正しい食事や整理整頓、土に触れる園芸で補うとよいでしょう。",
      metal: "不足する金の気は、先延ばしにしていた整理や決断の練習、白や金属の小物で補うとよいでしょう。",
      water: "不足する水の気は、十分な水分補給や読書、寝る前の瞑想で補うとよいでしょう。",
    },
    closing: "生まれ持った性質が分かると、自分との付き合い方がぐっと楽になります。この性質を武器にすれば、2027年はもっと楽に進めます。",
    yearIntro: (stemTG, branchTG) =>
      `2027年 丁未年は、天干に${stemTG}が、地支に${branchTG}が巡る年です。`,
    yearPhrase: {
      비견: { stem: "自分の力で主導権を握ろうとする気", branch: "独立心と自尊心が高まる気" },
      겁재: { stem: "競争と変化が押し寄せる気", branch: "思い切った勝負心が湧き上がる気" },
      식신: { stem: "表現と成果が自然についてくる気", branch: "食べて楽しみ余裕が生まれる気" },
      상관: { stem: "才能とアイデアが外へ伸びる気", branch: "型を破って新しく試したくなる気" },
      편재: { stem: "新しい機会と活躍の場が広がる気", branch: "人を通じてお金と情報が入る気" },
      정재: { stem: "誠実な分だけ安定した実りが積み上がる気", branch: "計画的な支出が財を守る気" },
      편관: { stem: "責任とプレッシャーを押し切る推進力の気", branch: "激しくぶつかって実力を証明する気" },
      정관: { stem: "評価と信頼が定着していく気", branch: "規律と礼儀で信望を得る気" },
      편인: { stem: "考えが深まり新たな学びに目覚める気", branch: "立て直しと学びに力が入る気" },
      정인: { stem: "周囲の助けと良い知らせが伴う気", branch: "資格や書類のように土台が固まる気" },
    },
    yearTip: {
      비견: "手柄を分け合うと、成果は二倍になって返ってきます。",
      겁재: "思い切った挑戦は良いものの、財布のひもは固く結びましょう。",
      식신: "浮かんだアイデアを、人に見せられる形にしてみましょう。",
      상관: "思ったことは、やわらかい言葉に包んで伝えましょう。",
      편재: "新しい人に会うのは吉。大きな買い物は一晩置きましょう。",
      정재: "シンプルな家計簿を作り、それを守りましょう。",
      편관: "睡眠と体調を守ることが何よりの武器になります。",
      정관: "正式な手順を踏めば、評価が自然とついてきます。",
      편인: "学びと休みの時間を作ると、ひらめきが訪れます。",
      정인: "助けは素直に受け、書類や手続きは整えておきましょう。",
    },
    keywords: {
      비견: ["主導権", "独立", "良き競争"],
      겁재: ["思い切った挑戦", "出費の管理", "人間関係の整理"],
      식신: ["表現と成果", "食と健康", "余裕"],
      상관: ["才能発揮", "新しい試み", "言葉づかい"],
      편재: ["新しい機会", "活躍の場", "衝動買い注意"],
      정재: ["安定した収入", "計画的な支出", "内実"],
      편관: ["責任とプレッシャー", "突破力", "体調管理"],
      정관: ["昇進と評価", "規律", "公式の場"],
      편인: ["新しい学び", "直感", "立て直し"],
      정인: ["貴人の助け", "資格と書類", "休息"],
    },
    yearFlow: "大きな決断は急がず、流れに乗って動くときに最も良い実りが現れます。チャンスが見えたら小さく試し、反応を見ながら育てていくとよく合います。",
    boundaryNote: "生まれた日が節気の境界にあたり、月柱が変わる可能性もあります。",
    strengthFrame: (dEl, sEl, stemStrength, strengthEl) =>
      `生まれ持った${dEl}の気と強い${sEl}の気が力を合わせ、${stemStrength}があなたの強みです。${strengthEl} この力は任されたことを最後までやり遂げ、周囲から自然に頼られる信頼へとつながります。この強みを意識して使うと、努力が自然と結果に変わります。`,
    stemStrength: {
      갑: "目標を決めてやり抜く推進力",
      을: "状況を柔軟に読み取る適応力",
      병: "場を明るくし人を集める力",
      정: "一つのことを深く掘り下げる集中力",
      무: "周囲の軸となって支える頼もしさ",
      기: "細やかに気を配り内実を固める力",
      경: "基準が明確な決断力",
      신: "細部を生かす完成度",
      임: "大きな絵を描く広い視野",
      계: "雰囲気を読む繊細な直感",
    },
    strengthEl: {
      wood: "成長しようとする気が先頭に立ち、新しい道を開くのに向いています。",
      fire: "情熱が周囲に広がり、人の心を動かすのが得意です。",
      earth: "軸をしっかり保ち、どんなことも最後までやり遂げます。",
      metal: "けじめがすっきりしており、大事な場面でもぶれずに決められます。",
      water: "深く柔軟に考えるため、行き詰まった場面でも抜け道を見つけます。",
    },
    cautionFrame: (sEl, cautionEl, wEl, weakCaution, yearCaution) =>
      `ただし${sEl}の気が強く出すぎると、${cautionEl} 不足する${wEl}の気をおろそかにすると、${weakCaution} 今年は特に、${yearCaution}に気をつけてください。強く出すぎる気は分け合い、不足する気を日々で補うバランス感覚が今年の鍵です。`,
    cautionEl: {
      wood: "欲が先走って無理に広げようとし、疲れやすくなります。",
      fire: "感情が先に立ち、言葉や決断がせっかちになりやすいです。",
      earth: "頑固になり、変化を受け入れるまで時間がかかることがあります。",
      metal: "基準が鋭くなりすぎて、人に冷たく見られることがあります。",
      water: "考えが多くなり、決断を先延ばしにしたり心が揺れやすくなります。",
    },
    weakCaution: {
      wood: "新しい挑戦を怠ると、もどかしさがたまります。",
      fire: "情熱を冷ましすぎると、無気力になりやすいです。",
      earth: "土台が揺れて、毎日のリズムが崩れやすいです。",
      metal: "整理と決断を先延ばしにすると、物事が乱れます。",
      water: "休まず消耗すると、知恵が枯れやすくなります。",
    },
    yearCaution: {
      비견: "主体性が強すぎて頑固に見えること",
      겁재: "衝動的な出費と無理な競争",
      식신: "遊びに夢中になって気を緩めること",
      상관: "言葉が先に立って関係を傷つけること",
      편재: "思いつきの投資や大きな出費",
      정재: "節約にこだわりすぎて融通を失うこと",
      편관: "一人で抱え込んで心身をすり減らすこと",
      정관: "規則にしばられて柔軟さを失うこと",
      편인: "考えばかりが先に進み、実行を延ばすこと",
      정인: "助けを当たり前と思ったり、依存してしまったりすること",
    },
    actionFrame: (actionStep) =>
      `今日一日だけでも、${actionStep} 寝る前に、今日よくできたことを三つ書いてみましょう。小さな実践が1年の流れを味方にします。`,
    actionStep: {
      wood: "朝10分の散歩と、新しいことを一つ学んでみてください。",
      fire: "日光を浴び、明るい人に自分から挨拶してみてください。",
      earth: "食事の時間を一定にし、机を5分だけ片付けてみてください。",
      metal: "先延ばしにしていた決断を一つ、今日中に終わらせてみてください。",
      water: "水を一杯ゆっくり飲み、10分だけ静かに休んでみてください。",
    },
    teaserHook: (year, ganji) =>
      `${year}年（${ganji}）の月ごとの流れ、金運・仕事のタイミング、30年の大運は有料レポートで続きます。`,
  },
};

const FALLBACK_BRANCH_TRAIT: Record<Locale, string> = {
  ko: "일지에는 자신만의 리듬으로 묵묵히 살아가는 기질이 담겨 있어요.",
  en: "Your day branch carries a quiet temperament that moves at its own steady rhythm.",
  ja: "日支には、自分だけのリズムで黙々と歩む気質が宿っています。",
};

const DEFAULT_YEAR_PHRASE: Record<Locale, { stem: string; branch: string }> = {
  ko: { stem: "새로운 흐름이 열리는 기운", branch: "삶의 토대가 다져지는 기운" },
  en: { stem: "a new flow opening up", branch: "a season for strengthening your foundation" },
  ja: { stem: "新しい流れが開く気", branch: "暮らしの土台が固まる気" },
};

function pick<T>(map: Record<string, T>, key: string, fallback: T): T {
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : fallback;
}

interface PreviewContext {
  day: Pillar;
  dayEl: FiveElement;
  strongest: [FiveElement, number];
  weakest: [FiveElement, number];
  isNoHour: boolean;
  stemTG: string;
  branchTG: string;
  boundary: boolean;
}

function buildContext(saju: SajuResult): PreviewContext {
  const entries = Object.entries(saju.fiveElements) as [FiveElement, number][];
  const sortedDesc = [...entries].sort((a, b) => b[1] - a[1]);
  const sortedAsc = [...entries].sort((a, b) => a[1] - b[1]);
  return {
    day: saju.pillars.day,
    dayEl: saju.pillars.day.stemElement,
    strongest: sortedDesc[0],
    weakest: sortedAsc[0],
    isNoHour: saju.pillars.hour === null,
    stemTG: saju.targetYearFortune.stemTenGod,
    branchTG: saju.targetYearFortune.branchTenGod,
    boundary: saju.boundary.yearBoundaryUncertain || saju.boundary.monthBoundaryUncertain,
  };
}

function buildDayMasterTitle(ctx: PreviewContext, locale: Locale): string {
  const el = ELEMENT_LABELS[locale][ctx.dayEl];
  const { stem, stemHanja, branch, branchHanja } = ctx.day;
  if (locale === "en") return `${stemHanja}${branchHanja} Day Master · ${el} energy`;
  if (locale === "ja") return `${stemHanja}${branchHanja} 日干 · ${el}の気`;
  return `${stem}${branch} 일간 · ${el}의 기운`;
}

/** AI 없이 만세력 데이터만으로 만드는 v3.6 구조화 무료 풀이 (ko/en/ja) */
export function buildFallbackPreview(saju: SajuResult, locale: Locale): PreviewContent {
  const T = TABLES[locale];
  const c = buildContext(saju);
  const el = ELEMENT_LABELS[locale];
  const { day, dayEl, strongest, weakest } = c;
  const dEl = el[dayEl];
  const sEl = el[strongest[0]];
  const wEl = el[weakest[0]];
  const year = saju.targetYearFortune.year;
  const ganji = ganjiForLocale(saju.targetYearFortune.ganji, locale);
  const stemTG = translateTenGod(c.stemTG, locale);
  const branchTG = translateTenGod(c.branchTG, locale);

  const opening = c.isNoHour ? T.openingNoHour : T.openingFull;
  const stemTrait = pick(T.stemTrait, day.stem, T.closing);
  const branchTrait = pick(T.branchTrait, day.branchTenGod, FALLBACK_BRANCH_TRAIT[locale]);
  const elemAdvice = T.elemAdvice[weakest[0]];

  let personalityText: string;
  if (locale === "ko") {
    personalityText = [
      `${opening}일간은 ${day.stem}(${day.stemHanja})으로 ${stemTrait}`,
      `${branchTrait} 오행 분포는 ${sEl} ${strongest[1]}개로 가장 넉넉하고 ${wEl} ${weakest[1]}개로 가장 적어요. ${elemAdvice}`,
      T.closing,
    ].join("\n\n");
  } else if (locale === "ja") {
    personalityText = [
      `${opening}日干は${day.stemHanja}で、${stemTrait}`,
      `${branchTrait} 五行は${sEl}が${strongest[1]}個で最も多く、${wEl}が${weakest[1]}個で最も少なくなっています。${elemAdvice}`,
      T.closing,
    ].join("\n\n");
  } else {
    personalityText = [
      `${opening}your Day Master is ${day.stemHanja}, and ${stemTrait}`,
      `${branchTrait} Your Five Elements show ${sEl} at ${strongest[1]} (most plentiful) and ${wEl} at ${weakest[1]} (lowest). ${elemAdvice}`,
      T.closing,
    ].join("\n\n");
  }

  const phrase = pick(T.yearPhrase, c.stemTG, DEFAULT_YEAR_PHRASE[locale]);
  const kws = pick(T.keywords, c.stemTG, [
    locale === "ko" ? "새로운 흐름" : locale === "ja" ? "新しい流れ" : "New flow",
    locale === "ko" ? "균형" : locale === "ja" ? "バランス" : "Balance",
    locale === "ko" ? "실천" : locale === "ja" ? "実践" : "Action",
  ]);
  const tip = pick(T.yearTip, c.stemTG, "");
  let yearOutlookText: string;
  if (locale === "ko") {
    yearOutlookText = `${T.yearIntro(stemTG, branchTG)} 천간의 ${stemTG}은 ${phrase.stem}이고, 지지의 ${branchTG}은 ${phrase.branch}이에요. 올해의 흐름을 관통하는 키워드는 '${kws.join("', '")}'예요. ${T.yearFlow} ${tip}${c.boundary ? ` ${T.boundaryNote}` : ""}`.trim();
  } else if (locale === "ja") {
    yearOutlookText = `${T.yearIntro(stemTG, branchTG)} 天干の${stemTG}は${phrase.stem}、地支の${branchTG}は${phrase.branch}を表します。今年の流れを貫くキーワードは「${kws.join("」「")}」です。${T.yearFlow} ${tip}${c.boundary ? ` ${T.boundaryNote}` : ""}`.trim();
  } else {
    yearOutlookText = `${T.yearIntro(stemTG, branchTG)} On the stem, ${stemTG} points to ${phrase.stem}, and on the branch, ${branchTG} points to ${phrase.branch}. The keywords running through the year are '${kws.join("', '")}'. ${T.yearFlow} ${tip}${c.boundary ? ` ${T.boundaryNote}` : ""}`.trim();
  }

  const strength = T.strengthFrame(
    dEl,
    sEl,
    pick(T.stemStrength, day.stem, dEl),
    T.strengthEl[strongest[0]]
  );
  const caution = T.cautionFrame(
    sEl,
    T.cautionEl[strongest[0]],
    wEl,
    T.weakCaution[weakest[0]],
    pick(T.yearCaution, c.stemTG, locale === "ko" ? "무리한 확장을 조심하세요." : locale === "ja" ? "無理な広げすぎ" : "overextending yourself")
  );
  const actionTip = T.actionFrame(T.actionStep[weakest[0]]);

  return {
    dayMasterTitle: buildDayMasterTitle(c, locale),
    personality: personalityText,
    yearOutlook: yearOutlookText,
    keywords: [...kws],
    strength,
    caution,
    actionTip,
    teaserHook: T.teaserHook(year, ganji),
  };
}
