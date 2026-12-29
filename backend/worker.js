// 물어볼 순서: 첫 모델 → 다른 모델 → 잠깐 쉬고 첫 모델에게 한 번 더
const TRIES = [
  { model: "gemini-3.5-flash-lite", rest: 0 },
  { model: "gemini-3.8-flash", rest: 0 },
  { model: "gemini-3.5-flash-lite", rest: 1500 }, // 1.5초 쉬기
];
const WAIT_TIME = 10000; // 한 번에 기다리는 시간: 10초

// HF 공식 자료 (내용을 짧게 정리한 것)
const FAQ = "https://bank.hf.go.kr/IBCC00M007"; // 주택연금 자주하는질문
const INFO = "https://bank.hf.go.kr/IBMN01M003"; // 주택연금 상품 안내

const DATA = [
  {
    title: "주택연금이란",
    keywords: ["뭐예요", "뭐에요", "뭔가요", "뭐야", "뭐임", "뭐지", "뭐죠", "뭔데", "무엇", "이란", "개념", "설명", "알려줘"],
    text: "주택연금은 55세 이상(부부 기준)인 고객이 소유한 주택을 담보로 맡기고, 매월 연금 방식 등으로 노후생활자금을 평생 대출받는 제도다. 한국주택금융공사가 보증하고 은행이 대출을 취급한다.",
    url: FAQ,
  },
  {
    title: "가입 나이와 국적",
    keywords: ["나이", "연령", "몇 살", "몇살", "살부터", "세부터", "55", "국적", "외국인", "부부", "조건", "자격", "요건"],
    text: "주택소유자 또는 배우자 중 한 명이 55세 이상이면 가입할 수 있다. 국적도 부부 중 한 명만 대한민국 국민이면 되고, 재외국민도 포함된다. 두 사람 모두 외국인이면 가입할 수 없다.",
    url: FAQ,
  },
  {
    title: "주택 가격과 주택 수",
    keywords: ["집값", "가격", "공시", "12억", "두 채", "두채", "2채", "세 채", "여러 채", "다주택", "2주택", "1주택", "조건", "자격", "요건"],
    text: "부부 기준으로 공시가격 등이 12억 원 이하인 1주택자, 또는 보유주택의 공시가격 등을 합한 금액이 12억 원 이하인 다주택자가 가입할 수 있다. 합산 금액이 12억 원을 넘는 2주택자는 3년 이내에 1주택을 처분하는 조건으로 가입할 수 있다.",
    url: FAQ,
  },
  {
    title: "가입할 수 있는 집과 없는 집",
    keywords: ["오피스텔", "상가", "땅", "토지", "분양권", "자녀 소유", "자녀 명의", "아들 집", "딸 집", "명의", "압류", "경매", "아파트", "빌라", "주택담보대출", "주담대", "대출이 남", "대출 남", "남은 대출", "기존 대출", "근저당", "빚"],
    text: "신청인 본인 소유이거나 부부가 공동으로 소유한 주택이어야 한다. 주거 목적으로 쓰는 오피스텔은 가능하다. 자녀나 형제 등 다른 사람이 소유한 주택, 주거 목적이 아닌 오피스텔, 상가, 토지, 분양권, 경매나 압류, 가압류, 가처분이 걸린 주택은 가입할 수 없다. 집에 주택담보대출이 남아 있으면 그 대출을 모두 갚아야 가입할 수 있다. 주택연금에서 목돈을 꺼내 갚을 수도 있는데, 꺼낼 수 있는 돈은 일반형이 대출한도의 50% 이내, 대출상환방식이 90% 이내다. 대출한도는 100세까지 받을 연금대출액을 지금 가치로 바꾼 금액이라 집값과 다르다.",
    url: FAQ,
  },
  {
    title: "매달 받는 금액이 정해지는 기준",
    keywords: ["얼마", "월지급금", "수령액", "받는 돈", "금액", "연금액", "예상", "매달", "매월", "줄어"],
    text: "월지급금은 나이와 주택가격에 따라 정해지고, 부부라면 나이가 더 적은 사람을 기준으로 한다. 부부 중 한 명이 사망해도, 배우자가 사망일부터 6개월 이내에 이어받는 절차를 마치면 월지급금은 줄지 않고 같은 금액이다. 나이가 많을수록, 주택가격이 높을수록 더 많이 받는다. 예상 금액은 공사 홈페이지의 주택연금 메뉴에 있는 예상연금조회에서 확인할 수 있다.",
    url: FAQ,
  },
  {
    title: "가입 후 집값이 바뀔 때",
    keywords: ["집값이 오르", "집값이 떨어", "집값 오르", "집값 떨어", "오르면", "떨어지면", "내리면", "하락", "상승", "변동"],
    text: "가입한 뒤 주택가격이 변해도, 처음 가입할 때 정해진 월지급금을 대출이 끝날 때까지 동일하게 지급한다.",
    url: FAQ,
  },
  {
    title: "보증료",
    keywords: ["보증료", "수수료", "비용", "가입비", "돈 드", "내야"],
    text: "2026년 3월 1일 이후 신규 신청 기준으로, 초기보증료는 주택가격의 1.0%를 처음에 한 번 내고 연보증료는 보증잔액의 연 0.95%를 매월 나누어 낸다. 대출상환방식의 연보증료는 1.0%다. 보증료는 현금으로 직접 내지 않고 대출잔액에 더해진다. 이와 별도로 법무사 비용, 등록면허세, 인지세, 감정평가수수료 같은 가입비용이 들 수 있다.",
    url: FAQ,
  },
  {
    title: "실제 거주와 지급 정지",
    keywords: ["거주", "살아야", "살지", "이사", "비워", "요양", "입원", "병원", "실버타운", "정지", "주민등록", "전입", "임대", "세를", "월세", "전세", "세놓", "보증금", "세입자"],
    text: "가입자와 배우자가 모두 1년 이상 담보주택에 살지 않거나, 모두 다른 곳으로 이사하면 연금 지급이 정지될 수 있다. 입원 등 공사가 인정하는 불가피한 사유로 미리 동의를 받은 경우는 제외한다. 이용 중에 이사하면 공사의 승인을 받아 담보주택을 새집으로 바꿀 수 있다. 다만 이사가 불가능하거나 월지급금이 달라질 수 있으므로 공사에 먼저 문의해야 한다. 담보주택을 세놓으려면 공사의 동의가 필요하다. 저당권방식은 보증금 없는 월세만 가능하고, 신탁방식은 보증금 있는 임대도 가능하다.",
    url: INFO,
  },
  {
    title: "가입할 때 실거주 예외",
    keywords: ["입원", "요양", "봉양", "자녀 집", "노인주거", "실거주", "가입할 때", "안 살아도"],
    text: "2026년 6월 1일 신규 신청부터, 부부 합산 1주택자가 입원이나 요양, 자녀의 봉양, 노인주거복지시설 입주처럼 공사가 인정하는 사유가 있으면 가입할 때 담보주택에 살고 있지 않아도 가입할 수 있다. 담보주택의 일부나 전부를 임대하려면 공사의 동의가 필요하다.",
    url: INFO,
  },
  {
    title: "가입자가 사망한 뒤",
    keywords: ["사망", "죽으면", "돌아가", "세상을", "상속", "승계", "물려", "남은 돈", "배우자가 받", "갚을 돈", "갚아야", "자녀가", "집값보다", "모자라"],
    text: "가입자가 사망하면 월지급금 지급이 중단된다. 배우자가 이어받으려면 사망일부터 6개월 이내에 승계(채무인수) 절차를 마쳐야 한다. 저당권방식은 배우자가 주택 소유권을 모두 넘겨받아야 하고, 신탁방식은 소유권 이전이 필요 없다. 이때 배우자는 가입할 때부터 계속 혼인관계에 있던 사람이어야 한다. 부부가 모두 사망하면 주택을 처분해 정산하고, 남은 금액은 상속인(신탁방식은 귀속권리자)에게 지급한다. 갚을 돈이 집값보다 커도 모자란 돈을 상속인에게 청구하지 않는다.",
    url: "https://bank.hf.go.kr/IBRE06M044",
  },
  {
    title: "해지와 재가입",
    keywords: ["해지", "취소", "중도", "그만", "재가입", "다시 가입", "환급", "돌려받"],
    text: "중도에 해지하면 같은 주택으로는 3년 동안 다시 가입할 수 없다. 다만 다시 가입할 때의 집값이, 처음 가입할 때의 집값에 당시 예상한 상승률을 적용한 금액보다 낮거나 같으면 3년 안에도 가입할 수 있다. 최초 연금 실행일부터 30일 이내에 대출금을 모두 갚고 약정 철회를 요청하면 초기보증료와 연보증료를 전액 돌려받는다. 2026년 3월 1일 이후 신규 신청자가 최초 연금 실행일부터 5년이 지나기 전에 대출금을 모두 갚고 해지하면, 초기보증료에서 이용기간에 비례한 금액을 뺀 나머지를 돌려받을 수 있다.",
    url: FAQ,
  },
  {
    title: "소득과 다른 연금",
    keywords: ["소득", "기초연금", "국민연금", "공무원연금", "공적연금", "다른 연금", "월급", "직장", "기초생활", "수급자"],
    text: "소득이 없어도 신청할 수 있고, 공무원연금 같은 공적연금을 받고 있어도 이용할 수 있다. 월지급금은 주택을 담보로 한 대출이라 소득에 포함되지 않으므로, 주택연금을 받아도 기초연금 같은 공적연금을 받는 데 불이익이 없다. 다만 기초생활수급자는 급여자격을 판정할 때 월지급금의 50%가 소득으로 반영되어, 수급액이 줄거나 수급자격을 잃을 수 있다.",
    url: FAQ,
  },
  {
    title: "주택연금 지킴이 통장",
    keywords: ["지킴이", "통장", "압류", "압류 방지"],
    text: "주택연금 지킴이 통장은 월지급금 중 250만 원 이하의 금액이 압류되지 않도록 보호하는 주택연금 수령 전용 통장이다.",
    url: FAQ,
  },
  {
    title: "공시가격과 시세의 차이",
    keywords: ["공시가격과 시세", "공시가격이랑 시세", "시세와 공시가격", "시세랑 공시가격"],
    text: "공시가격은 정부가 공시한 주택가격이고, 시세는 시장에서 형성되는 가격 수준이라 서로 같지 않을 수 있다. 주택연금 가입 시에는 공시가격 등의 주택가격 기준을 확인하고, 월지급금 산정에 쓰는 담보주택가격은 공사가 인정하는 인터넷 시세, 공시가격 또는 감정평가액 등의 평가 기준에 따라 정한다. 매매 희망가격을 그대로 적용하는 것은 아니다.",
    url: "https://www.hf.go.kr/cms/etcResourceDown.do?key=%24cms%24NIewTgpghgdg+gCRAWwnAChGBnAlieARRgEE4AmABnIFYBGSugZgDoAHAEwDMg&site=%24cms%24NYeyA#page=41",
  },
];

const AGE_TITLE = "가입 나이와 국적";
const PRICE_TITLE = "공시가격과 시세의 차이";
const HOUSE_TITLE = "주택 가격과 주택 수";

// 띄어쓰기를 없애서 "두 채"와 "두채"를 똑같이 보기
function removeSpaces(text) {
  return text.replace(/\s/g, "");
}

// 핵심 단어로 관련 자료를 최대 3개 찾기. 하나도 없으면 자료 전체를 주기
function findDocs(question) {
  const cleanQuestion = removeSpaces(question);

  // 두 가격의 뜻이나 차이를 묻는 질문에는 해당 설명 자료를 먼저 사용한다.
  if (/공시가격/.test(cleanQuestion) && /시세|시장가격|실거래가/.test(cleanQuestion)
      && /같|차이|다르|다른|구분|뭐|무슨/.test(cleanQuestion)
      && !asksToJoin(question)) {
    return DATA.filter((doc) => doc.title === PRICE_TITLE);
  }

  const found = DATA
    .map((doc) => {
      const words = [...new Set(doc.keywords.map(removeSpaces))];
      return { doc, score: words.filter((word) => cleanQuestion.includes(word)).length };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.doc);

  if (found.length === 0) return DATA;

  // 가입할 수 있는지 묻는 질문이면 나이와 주택 자료를 꼭 함께 주기
  if (/가입|가능|되나|돼|될까|됨/.test(cleanQuestion)) {
    for (const title of [AGE_TITLE, HOUSE_TITLE]) {
      const doc = DATA.find((item) => item.title === title);
      if (!found.includes(doc)) found.push(doc);
    }
  }
  return found;
}

const BUSY = "지금은 답변을 만들지 못했어요. 잠시 후 다시 눌러 주세요. 계속 안 되면 한국주택금융공사(1688-8114)에 문의해 주세요.";
const TOO_MANY = "질문이 너무 많아요. 1분 뒤에 다시 물어봐 주세요.";
const NOT_FOUND = "공식 자료에서 답을 찾지 못했어요. 주택연금에 대해 다르게 물어보시거나 한국주택금융공사(1688-8114)에 문의해 주세요.";

// AI에게 미리 알려 줄 규칙
const RULES = `
너는 한국의 주택연금을 쉽게 설명하는 도우미야.
- 반드시 [공식 자료]에 적힌 내용만 사용해서 답해. 네가 원래 알던 내용은 쓰지 마.
- 숫자, 기간, 조건은 자료에 적힌 그대로 써. 순서나 조건을 바꾸거나 빼지 마.
- 자료에 "공시가격 등"이라고 적혀 있으면 "공시가격 등"으로, "주택가격"이라고 적혀 있으면 "주택가격"으로 그대로 써.
- 결론부터 말해. 질문에 나온 나이, 공시가격, 주택 수가 조건에 맞지 않으면 "가입하기 어려워요"라고 먼저 분명히 말해.
- 질문에 나온 조건이 맞으면 그 조건은 맞다고 말하고, 가입된다고 단정하지 말고 나이 조건과 주택 조건을 둘 다 알려 줘.
- [확인된 사실]이 있으면 그 판단을 그대로 따라. 다르게 판단하지 말고, 확인된 사실이라는 말은 답변에 쓰지 마.
- 자료에 가입할 수 없다고 적힌 집을 물으면 그것도 답이야. 가입할 수 없다고 답하고 그 자료 번호를 used에 넣어.
- 주택이 여러 채일 때는 공시가격 등을 "합한 금액"이라고 꼭 써.
- 줄임말, 반말, 오타가 있어도 질문의 뜻을 헤아려서 답해.
- used에는 답변에 실제로 사용한 자료의 번호만 넣어.
- 자료에 답이 없거나 주택연금과 관련 없는 질문이면 used를 빈 배열로 둬.
- 쉬운 말과 존댓말로 3문장 이내로 답해.
- 별표나 샵 같은 꾸밈 기호는 쓰지 마.
`;

// 글에서 "55세", "12억", "0.95%" 같은 숫자만 모두 꺼내기
function findNumbers(text) {
  // 12,000의 쉼표를 지우고, 55살은 55세와 같은 말로 보기
  const clean = removeSpaces(text.replace(/(\d),(?=\d{3})/g, "$1")).replace(/(\d)살/g, "$1세");
  const numbers = clean.match(/\d+(?:\.\d+)?(?:%|억|만|세|년|개월|월|일|주택|채)?/g) ?? [];
  return numbers.map((number) => number.replace(/\.0+(?=\D|$)/, "")); // 1.0%와 1%를 같게 보기
}

// 질문에 적힌 공시가격이 모두 몇 억인지 구하기. 집이 여러 채면 더한다
function officialPriceTotal(question) {
  const clean = removeSpaces(question);
  const part = clean.split("공시가격")[1]?.split(/시세|대출/)[0] ?? "";
  const prices = [...part.matchAll(/(\d+(?:\.\d+)?)억(?:(\d)천)?/g)] // "7억", "6억5천"
    .map(([, eok, thousand]) => Number(eok) + Number(thousand ?? 0) / 10);
  const several = /두챈|세챈|[세네]채|두채|[2-9]채|[두세]집|[2-9]주택|각각/.test(clean);
  const total = several ? prices.reduce((sum, price) => sum + price, 0) : (prices[0] ?? 0);
  return Number(total.toFixed(1)); // 0.1 + 0.2 같은 계산의 작은 오차 없애기
}

// 질문에 나온 나이 모두 꺼내기: "57세", "52살"
function findAges(question) {
  // 음수 부호와 소수점까지 읽어 비정상 입력이 정상 나이로 바뀌지 않게 한다.
  const normalized = question.normalize("NFKC").replace(/[−–—]/g, "-");
  return [...normalized.matchAll(/([+-]?\s*\d+(?:\.\d+)?)\s*(?:세|살)/g)]
    .map((found) => Number(removeSpaces(found[1])));
}

function hasInvalidAge(question) {
  // 130은 입력 오류 확인용 범위이며, HF의 가입 상한을 뜻하지 않는다.
  return findAges(question).some((age) => !Number.isInteger(age) || age < 0 || age > 130);
}

// 집이 두 채라고 했는지
function hasTwoHouses(question) {
  return /두채|두챈|2채|두집|2주택/.test(removeSpaces(question));
}

// "가입할 수 있나요?"처럼 가입 가능 여부를 묻는 질문인지
function asksToJoin(question) {
  const clean = removeSpaces(question);
  return /가능|돼|되나|되요|되는지|됩니까|될까|됨|할수있/.test(clean) && !/몇살|외국인|국적|해지|재가입|다시가입/.test(clean);
}

// 공시가격 없이 시세만 적었는지
function hasOnlyMarketPrice(question) {
  const clean = removeSpaces(question);
  return !clean.includes("공시가격") && /(?:시세|집값|매매가|실거래가)\D{0,6}\d+(?:\.\d+)?억|억(?:원)?(?:짜리)?(?:집|아파트|빌라|주택(?!담보|연금))/.test(clean);
}

// 나이와 공시가격은 AI가 잘못 판단할 수 있어서, 서버가 먼저 비교해 알려 주기
function checkQuestion(question) {
  if (!asksToJoin(question)) return [];
  const facts = [];
  const ages = findAges(question);
  const oldest = Math.max(...ages);
  if (ages.length > 0 && oldest >= 55) {
    facts.push(`${oldest}세가 55세 이상이라 나이 조건은 맞는다. 첫 문장에서 나이 조건은 맞는다고 말하고, 이어서 공시가격 등의 조건을 알려 줘.`);
  } else if (ages.length > 0) {
    facts.push(`질문에 나온 나이(${ages.join("세, ")}세)는 모두 55세보다 적다. 가입하기 어렵다고 먼저 말하고, 부부 중 한 명이 55세 이상이어야 한다고 알려 줘.`);
  }

  const total = officialPriceTotal(question);
  if (total > 12 && hasTwoHouses(question)) {
    facts.push(`공시가격의 합계는 ${total}억 원으로 12억 원을 넘는다. 2주택자이므로 3년 이내에 1주택을 처분하는 조건으로 가입할 수 있다는 것과 나이 조건을 꼭 답해.`);
  } else if (total > 12) {
    facts.push(`공시가격은 ${total}억 원으로 12억 원을 넘어 가입하기 어렵다. 1주택을 처분하는 조건은 2주택자에게만 해당한다.`);
  } else if (total > 0) {
    facts.push(`공시가격은 ${total}억 원으로 12억 원 이하라서 주택 가격 조건에 맞는다. 나이 조건도 함께 알려 줘.`);
  } else if (hasOnlyMarketPrice(question)) {
    facts.push("가입 기준은 시세가 아니라 공시가격 등이다. 어렵다고 단정하지 말고, 공시가격 등이 12억 원 이하인지 확인하라고 답해. 부부 중 한 명이 55세 이상이어야 한다는 조건도 알려 줘.");
  }
  return facts;
}

// AI 답변을 공식 자료와 대조해서 문제점 찾기
function checkAnswer(answer, sources, question) {
  const problems = [];
  const sourceText = sources.map((source) => source.text).join(" ");

  const total = officialPriceTotal(question);

  // 검사 1. 답변 속 숫자가 자료나 질문에 있는지 (집 여러 채의 공시가격을 더한 금액도 써도 된다)
  const allowed = new Set([...findNumbers(sourceText), ...findNumbers(question), `${total}억`]);
  const wrongNumbers = [...new Set(findNumbers(answer))].filter((number) => !allowed.has(number));
  if (wrongNumbers.length > 0) {
    problems.push(`자료에 없는 숫자가 있어요: ${wrongNumbers.join(", ")}`);
  }

  // 검사 2. 공시가격과 다른 가격을 헷갈리지 않았는지
  if (findNumbers(answer).includes("12억") && !answer.includes("공시가격")) {
    problems.push("12억 원이 공시가격 등의 기준이라는 설명이 빠졌어요.");
  }
  if (answer.includes("공시가격") && !sourceText.includes("공시가격")) {
    problems.push("자료에 없는 공시가격이라는 말을 썼어요.");
  }

  // 검사 3. "가입할 수 있나요?"에 답할 때 나이와 주택 조건이 둘 다 있는지
  const cleanQuestion = removeSpaces(question);
  const usedJoinData = sources.some((source) => [AGE_TITLE, HOUSE_TITLE].includes(source.title));

  // 나이나 가격 하나만 안 맞아도 가입하기 어려우므로, 그렇게 답했으면 나머지 조건은 없어도 된다
  const ages = findAges(question);
  const cannotJoin = (ages.length > 0 && Math.max(...ages) < 55) || (total > 12 && !hasTwoHouses(question));
  const saidNo = /어렵|어려|수없|안돼|안됩|불가/.test(removeSpaces(answer));

  if (asksToJoin(question) && usedJoinData && !(cannotJoin && saidNo)) {
    if (!answer.includes("55세")) problems.push("나이 조건도 확인해야 해요.");
    if (!answer.includes("공시가격")) problems.push("주택 가격 조건도 확인해야 해요.");
  }

  // 검사 4. 질문 속 공시가격이 12억 원을 넘는데, 어렵다는 말이나 처분 조건이 빠졌는지
  if (total > 12 && !/어렵|어려|수없|안돼|안됩|불가|처분/.test(removeSpaces(answer))) {
    problems.push("공시가격이 12억 원을 넘는다는 점을 분명히 말하지 않았어요.");
  }
  if (total > 12 && hasTwoHouses(question) && !answer.includes("처분")) {
    problems.push("한 채를 3년 이내에 처분하면 가입할 수 있다는 예외가 빠졌어요.");
  }
  if (total > 12 && !hasTwoHouses(question) && !saidNo) {
    problems.push("처분하는 조건은 2주택자에게만 해당해요.");
  }

  // 검사 5. 부부 중 한 명만 맞으면 되는 조건을 "두 사람 모두"로 바꾸지 않았는지
  if (/(?:모두|둘다)(?:만?55세이상|(?:대한민국|한국)(?:국민|국적))이?(?:어|여|셔)야/.test(removeSpaces(answer))) {
    problems.push("나이와 국적은 부부 중 한 명만 맞으면 돼요.");
  }

  // 검사 6. 나이가 맞거나 시세만 적었는데 가입하기 어렵다고 단정하지 않았는지 (나이와 주택 자료만 쓴 답일 때)
  const onlyJoinData = sources.every((source) => [AGE_TITLE, HOUSE_TITLE].includes(source.title));
  const startsWithNo = /가입하기어려|가입할수없/.test(removeSpaces(answer.split(".")[0]));
  if (asksToJoin(question) && onlyJoinData && startsWithNo && !cannotJoin && total <= 12) {
    if (hasOnlyMarketPrice(question)) problems.push("시세가 아니라 공시가격 등으로 판단해야 해요.");
    else if (ages.length > 0) problems.push("부부 중 한 명이 55세 이상이면 나이 조건은 맞아요.");
  }

  return { passed: problems.length === 0, problems };
}

// 이 서버를 부를 수 있는 화면 주소: 내 웹사이트와 내 컴퓨터 테스트용
const ALLOWED_SITES = ["https://cr-rlo.github.io", "http://127.0.0.1:8000"];

// 허락한 화면에서만 답변을 읽을 수 있게 하기
function makeHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_SITES.includes(origin) ? origin : ALLOWED_SITES[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

// 한 사람이 1분에 10번까지만 질문할 수 있게 하기
const LIMIT = 10;
const ONE_MINUTE = 60 * 1000;
const visitors = new Map(); // 접속 주소마다 질문한 시각을 잠깐 기억하는 곳

// 긴 주소(IPv6)는 한 사람이 뒷부분을 계속 바꿀 수 있어서 앞의 네 칸만 보기
function visitorKey(ip) {
  if (!ip.includes(":")) return ip;
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1); // ::ffff:1.2.3.4는 짧은 주소(IPv4)
  const [front, back] = ip.split("::").map((part) => part.split(":").filter(Boolean));
  const zeros = back ? Array(8 - front.length - back.length).fill("0") : []; // "::"로 줄인 0 되살리기
  return [...front, ...zeros, ...(back ?? [])].slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(":");
}

function isTooMany(ip) {
  const key = visitorKey(ip);
  const now = Date.now();
  const recent = (visitors.get(key) ?? []).filter((time) => now - time < ONE_MINUTE);
  if (recent.length >= LIMIT) return true;

  visitors.delete(key); // 지웠다 넣으면 맨 뒤로 가서, 맨 앞이 가장 오래된 사람이 된다
  visitors.set(key, [...recent, now]);
  if (visitors.size > 1000) visitors.delete(visitors.keys().next().value); // 너무 쌓이면 가장 오래된 사람만 지우기
  return false;
}

// 모델 하나에게 질문하고 답변만 꺼내 오기
async function askModel(model, prompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: RULES }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      // 답변과 사용한 자료 번호를 정해진 모양(JSON)으로 받기
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            answer: { type: "STRING" },
            used: { type: "ARRAY", items: { type: "INTEGER" } },
          },
          required: ["answer", "used"],
        },
      },
    }),
    signal: AbortSignal.timeout(WAIT_TIME), // 너무 오래 걸리면 그만 기다리기
  });

  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(`오류 ${response.status}: ${detail.error?.message ?? "이유를 알 수 없음"}`);
  }

  const data = await response.json();
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join("");

  const result = JSON.parse(text);
  if (typeof result.answer !== "string" || !Array.isArray(result.used)) {
    throw new Error("답변 모양이 달라요.");
  }
  // 자료는 골랐는데 답이 비었으면 실패로 보고 다음 모델에게 다시 묻기
  if (result.used.length > 0 && result.answer.trim() === "") {
    throw new Error("답변이 비었어요.");
  }
  return result;
}

// 순서대로 물어보고, 먼저 성공한 답변 쓰기
async function askGemini(prompt, apiKey) {
  for (const { model, rest } of TRIES) {
    try {
      if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest));
      const result = await askModel(model, prompt, apiKey);
      return { ...result, model };
    } catch (error) {
      console.error(`${model} 실패: ${error.message}`); // Cloudflare 기록에 이유 남기기
    }
  }
  return null; // 세 번 다 실패
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = makeHeaders(origin);

    // 1. 브라우저가 "보내도 돼?" 하고 먼저 물어보면 허락하기
    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    // 2. 주소를 그냥 열어 봤을 때 보여 줄 말
    if (request.method !== "POST") {
      return Response.json({ answer: "FinCheck AI 서버가 켜져 있어요." }, { headers });
    }

    // 다른 웹사이트에서 온 질문은 돌려보내기
    if (origin && !ALLOWED_SITES.includes(origin)) {
      return Response.json({ error: "허락하지 않은 사이트예요." }, { status: 403, headers });
    }

    // 3. 화면이 보낸 질문 꺼내기
    let question = "";
    try {
      const data = await request.json();
      question = String(data.question ?? "").trim();
    } catch {
      return Response.json({ error: "질문을 읽지 못했어요." }, { status: 400, headers });
    }

    // 4. 질문이 비었거나 너무 길면 돌려보내기
    if (question === "" || question.length > 300) {
      return Response.json({ error: "질문은 1~300자로 적어 주세요." }, { status: 400, headers });
    }

    // 짧은 시간에 너무 많이 물어보면 AI를 부르지 않고 안내하기
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip && isTooMany(ip)) {
      return Response.json({ answer: TOO_MANY, sources: [], busy: true }, { headers });
    }

    // 비정상 나이는 AI 호출 및 가입 판단보다 먼저 확인한다.
    if (hasInvalidAge(question)) {
      return Response.json({
        answer: "적어 주신 나이가 올바른지 확인해 주세요. 만 나이를 0 이상의 정수로 다시 입력해 주세요.",
        sources: [],
      }, { headers });
    }

    // 5. 숨겨 둔 API 키가 있는지 확인하기
    if (!env.GEMINI_API_KEY) {
      return Response.json({ error: "서버에 API 키가 없어요." }, { status: 500, headers });
    }

    // 6. 공식 자료를 찾아 번호를 붙이고, 질문과 함께 AI에게 보내기
    const docs = findDocs(question);
    const materials = docs.map((doc, i) => `${i + 1}. (${doc.title}) ${doc.text}`).join("\n");
    const facts = checkQuestion(question).map((fact) => `- ${fact}`).join("\n");
    const prompt = `[공식 자료]\n${materials}\n\n${facts ? `[확인된 사실]\n${facts}\n\n` : ""}[질문]\n${question}`;

    try {
      const result = await askGemini(prompt, env.GEMINI_API_KEY);

      // 세 번 다 실패하면 오류 대신 안내 문구 보내기
      if (result === null) {
        return Response.json({ answer: BUSY, sources: [], busy: true }, { headers });
      }

      // 7. AI가 실제로 사용한 자료만 근거로 남기기
      const sources = docs
        .filter((doc, i) => result.used.includes(i + 1))
        .map(({ title, text, url }) => ({ title, text, url }));

      // 근거가 하나도 없으면 AI 답변을 쓰지 않기
      if (sources.length === 0) {
        return Response.json({ answer: NOT_FOUND, sources: [] }, { headers });
      }

      // 8. 답변을 자료와 대조하고 검사 결과까지 돌려주기
      const answer = result.answer.trim();
      const check = checkAnswer(answer, sources, question);
      return Response.json({ answer, sources, check, model: result.model }, { headers });
    } catch (error) {
      console.error(error);
      return Response.json({ error: "AI 답변을 가져오지 못했어요." }, { status: 502, headers });
    }
  },
};