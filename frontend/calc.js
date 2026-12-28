import { TABLE } from "./payout.js";

const EOK = 100_000_000; // 1억 원

// 종신지급방식·정액형의 월지급금과 대출한도 (원). 표로 답할 수 없는 조건이면 이유를 돌려준다.
export function monthlyPayout({ age, price, type = "house" }) {
  const rows = TABLE[type];
  if (!rows) return { ok: false, reason: "주택 종류를 골라 주세요." };
  if (!Number.isInteger(age) || age < 55) return { ok: false, reason: "부부 중 나이가 적은 분이 55세보다 적으면 이 표로 계산할 수 없어요." };
  if (!(price > 0)) return { ok: false, reason: "집 시세를 적어 주세요." };

  const [, eok, pay, payCap, limit, limitCap] = rows[Math.min(age, 90) - 55];
  const homes = price / EOK;
  const thousand = Math.floor(Math.min((pay / eok) * homes, payCap)); // 12억 원이 넘는 집도 12억 원 칸에서 멈춘다
  const withdraw = Math.min(limit * homes, limitCap);

  return {
    ok: true,
    monthly: thousand * 1000,
    loanLimit: withdraw * 2 * 1000, // 표의 인출한도는 대출한도의 50%
    capped: thousand === payCap && homes > eok,
    over90: age > 90,
  };
}

// 몇 년 뒤 갚을 돈과 남는 돈 (원). HF 안내의 순서대로 매달 더한다: 월지급금 + 이자 + 연보증료
export function balanceAfter({ monthly, price, years, rate, homeGrowth = 0, initialFee = 0.01, yearlyFee = 0.0095 }) {
  let debt = price * initialFee;
  for (let month = 1; month <= years * 12; month += 1) {
    const interest = month === 1 ? 0 : debt * (rate / 12);
    debt += monthly + interest;
    debt += debt * (yearlyFee / 12);
  }
  const home = price * (1 + homeGrowth) ** years;
  return {
    received: monthly * years * 12,
    debt: Math.round(debt),
    home: Math.round(home),
    left: Math.max(0, Math.round(home - debt)), // 모자라도 상속인에게 청구하지 않는다
  };
}

// 몇 년 뒤마다 갚을 돈과 남는 돈. 막대, 표, 요약 문장이 모두 이 값을 쓴다. 먼 미래라서 100만 원 단위까지만 보여 준다.
export function futureRows({ monthly, price, rate, years = [5, 10, 15, 20] }) {
  const round = (value) => Math.round(value / 1_000_000) * 1_000_000;
  const at = (year) => balanceAfter({ monthly, price: Math.min(price, 12 * EOK), years: year, rate });
  const rows = years.map((year) => {
    const { received, debt } = at(year);
    return { year, received: round(received), debt: round(debt), left: Math.max(0, price - round(debt)) };
  });
  // 갚을 돈이 집값보다 커지는 첫 해. 40년 안에 없으면 null
  const cross = Array.from({ length: 40 }, (_, i) => i + 1).find((year) => at(year).debt > price) ?? null;
  return { rows, cross };
}

// 가입 조건 판정. 화면에는 이유와 근거를 함께 보여 준다.
export function checkEligibility({ myAge, spouseAge, korean, publicPrices, kind }) {
  const no = [];
  const ask = [];
  const oldest = Math.max(myAge, spouseAge ?? 0);
  const youngest = Math.min(myAge, spouseAge ?? myAge);
  const total = publicPrices.reduce((sum, price) => sum + price, 0);

  if (oldest < 55) no.push("부부 중 한 명은 55세 이상이어야 해요.");
  if (!korean) no.push("부부 중 한 명은 대한민국 국민이어야 해요.");
  if (["shop", "land", "presale", "nonresidential"].includes(kind)) no.push("상가, 토지, 분양권, 주거용이 아닌 오피스텔은 맡길 수 없어요.");
  if (publicPrices.length === 0) no.push("본인이나 배우자가 가진 집이 있어야 해요.");
  if (total > 12 * EOK) {
    if (publicPrices.length === 2) ask.push("공시가격 합이 12억 원을 넘어요. 3년 안에 한 채를 파는 조건이면 가입할 수 있어요.");
    else no.push("공시가격 등의 합이 12억 원을 넘어요.");
  }
  if (oldest >= 55 && youngest < 55) ask.push("나이 조건은 맞지만 부부 중 나이가 적은 분이 55세보다 적어 월지급금은 공사에 물어봐야 해요.");

  return { result: no.length ? "불가" : ask.length ? "조건부" : "가능", no, ask, total };
}

// 남은 주택담보대출을 주택연금에서 꺼낸 돈으로 갚을 수 있는지
export function loanPlan(loan, loanLimit) {
  if (loan <= loanLimit * 0.5) return { way: "일반 인출", short: 0 };
  return { way: "대출상환방식", short: Math.max(0, Math.round(loan - loanLimit * 0.9)) }; // short: 따로 마련할 돈
}
