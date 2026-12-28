import { checkEligibility, futureRows, loanPlan, monthlyPayout } from "./calc.js";
import { BASE_DATE, SOURCE } from "./payout.js";
import { QUIZ } from "./quiz.js";
import { readEok, readEokList, readNumber, won } from "./read.js";

const EOK = 100_000_000;
const form = document.querySelector("#calc-form");
const summary = document.querySelector("#error-summary");
const stale = document.querySelector("#stale");
const result = document.querySelector("#result");

const [YEAR, MONTH, DAY] = BASE_DATE.split("-").map(Number); // 공사 표를 적용하기 시작한 날

// 1. 칸마다 읽는 방법과, 잘못 적었을 때 알려 줄 말
const isAge = (age) => Number.isInteger(age) && age >= 19 && age <= 120;
const AGE_HELP = "만 나이를 숫자로 적어 주세요. 예: 70";

function moneyProblem(value, example) {
  if (!Number.isFinite(value)) return `금액을 억 원 단위로 적어 주세요. 예: ${example}`;
  if (value > 100 * EOK) return `${won(value)}으로 읽혀요. 만 원으로 적었다면 뒤에 ‘만’을 붙여 주세요. 예: 50,000만`;
  return "";
}

const FIELDS = {
  myAge: { name: "내 나이", read: readNumber, problem: (age) => (isAge(age) ? "" : AGE_HELP) },
  spouseAge: { name: "배우자 나이", optional: true, read: readNumber, problem: (age) => (isAge(age) ? "" : AGE_HELP) },
  korean: { name: "국민 여부", read: (value) => value, problem: (value) => (value ? "" : "예와 아니요 중 하나를 골라 주세요.") },
  kind: { name: "집의 종류", read: (value) => value, problem: (value) => (value ? "" : "집의 종류를 하나 골라 주세요.") },
  price: { name: "시세", money: true, read: readEok, problem: (value) => moneyProblem(value || NaN, "4.5") },
  publicPrice: { name: "공시가격", money: true, read: readEok, problem: (value) => moneyProblem(value || NaN, "3.5") },
  others: { name: "다른 집의 공시가격", optional: true, money: true, read: readEokList, problem: (values) => values.map((value) => moneyProblem(value || NaN, "3, 4.5")).find(Boolean) ?? "" },
  loan: { name: "남은 주택담보대출", optional: true, money: true, read: readEok, problem: (value) => moneyProblem(value, "1.2") },
  rate: { name: "이자율", read: readNumber, problem: (rate) => (rate >= 0 && rate <= 20 ? "" : "0에서 20 사이의 숫자로 적어 주세요. 예: 4.59") },
};

function readField(id) {
  const text = String(new FormData(form).get(id) ?? "").trim();
  if (!text && FIELDS[id].optional) return { value: null, problem: "" };
  const value = FIELDS[id].read(text);
  return { value, problem: FIELDS[id].problem(value) };
}

// 2. 잘못 적은 칸 바로 밑에 고칠 방법 보여 주기
function showProblem(id) {
  const { problem } = readField(id);
  const field = document.getElementById(id);
  document.getElementById(`${id}-error`).textContent = problem;
  field.closest(".field").classList.toggle("wrong", Boolean(problem));
  if (problem && field.closest("details")) field.closest("details").open = true; // 접힌 칸의 오류도 보이게
  const inputs = field.matches("input") ? [field] : field.querySelectorAll("input");
  for (const input of inputs) input.setAttribute("aria-invalid", String(Boolean(problem)));
  return problem;
}

// 여러 칸이 잘못되면 위에 모아서 보여 주고, 누르면 그 칸으로 가기
function showSummary(wrong) {
  summary.replaceChildren();
  summary.hidden = wrong.length === 0;
  if (summary.hidden) return;
  const title = document.createElement("p");
  title.textContent = `고칠 곳이 ${wrong.length}개 있어요`;
  const list = document.createElement("ul");
  for (const { id, problem } of wrong) {
    const link = document.createElement("a");
    link.href = `#${id}`;
    link.textContent = `${FIELDS[id].name}: ${problem}`;
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const field = document.getElementById(id);
      (field.matches("input") ? field : field.querySelector("input")).focus();
    });
    const item = document.createElement("li");
    item.append(link);
    list.append(item);
  }
  summary.append(title, list);
  summary.focus();
}

// 금액을 적으면 어떻게 읽었는지 칸 밑에 보여 주기
function showReading(id) {
  const hint = document.getElementById(`${id}-hint`);
  const { value, problem } = readField(id);
  const values = [value ?? []].flat();
  hint.textContent = values.length && !problem ? `${values.map(won).join(", ")}으로 계산해요.` : hint.dataset.hint;
}

// 3. 결과 화면 만들기
function add(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  result.append(element);
  return element;
}
function addList(items, className) {
  const list = add("ul", "", className);
  list.append(...items.map((text) => Object.assign(document.createElement("li"), { textContent: text })));
}

const TITLES = { 가능: "가입 조건에 맞아요", 조건부: "조건을 더 확인해야 해요", 불가: "지금 조건으로는 가입하기 어려워요" };

function showResult({ myAge, spouseAge, korean, kind, price, publicPrice, others, loan, rate }) {
  result.replaceChildren();
  const publicPrices = [publicPrice, ...(others ?? [])];
  const check = checkEligibility({ myAge, spouseAge, korean: korean === "yes", publicPrices, kind });
  const title = add("h2", TITLES[check.result]);
  title.id = "result-title";
  title.tabIndex = -1;
  const people = `만 ${myAge}세${spouseAge ? `, 배우자 만 ${spouseAge}세` : ""}`;
  add("p", `적은 조건: ${people}, 시세 ${won(price)}, 공시가격 합 ${won(check.total)}${loan ? `, 남은 대출 ${won(loan)}` : ""}`, "basis");
  if (check.no.length + check.ask.length) addList([...check.no, ...check.ask]);
  const canJoin = check.result !== "불가";
  if (canJoin) showPayout({ age: Math.min(myAge, spouseAge ?? myAge), kind, price, loan, rate });

  add("h3", "상담 때 물어볼 것");
  addList(questionsFor({ canJoin, price, publicPrices, loan }), "questions");
  if (canJoin) {
    add("h3", "가입 전에 확인해 보세요", "quiz-title");
    add("p", "자주 잘못 알고 있는 내용이에요. 답을 고르면 공사 원문을 보여 드려요.", "basis quiz-guide");
    QUIZ.forEach(addQuiz);
  }

  const link = add("a", "공사 상품 안내에서 확인하기", "source-link");
  Object.assign(link, { href: SOURCE, target: "_blank", rel: "noopener" });

  const print = add("button", "상담용으로 인쇄하기", "second");
  print.id = "print-button";
  print.type = "button";
  print.addEventListener("click", () => window.print());
}

function questionsFor({ canJoin, price, publicPrices, loan }) {
  if (!canJoin) return ["어떤 조건이 바뀌면 가입할 수 있나요?"];
  return [
    loan && "대출을 갚고 나면 매달 얼마를 받나요?",
    price < 2.5 * EOK && publicPrices.length === 1 && "기초연금을 받고 있는데, 더 많이 주는 우대형으로 가입할 수 있나요?",
    "감정평가비와 등기 비용은 얼마이고 누가 내나요?",
    "저당권방식과 신탁방식 중 우리 집에는 무엇이 맞나요?",
  ].filter(Boolean);
}

// 고르면 바로 맞았는지와 공사 원문을 보여 준다
function addQuiz({ question, choices, right, why, quote }, index) {
  const box = add("fieldset", "", "choices quiz");
  box.append(Object.assign(document.createElement("legend"), { textContent: question }));
  const reply = document.createElement("p");
  reply.setAttribute("role", "status");
  choices.forEach((choice, i) => {
    const label = document.createElement("label");
    const input = Object.assign(document.createElement("input"), { type: "radio", name: `quiz${index}` });
    input.addEventListener("change", () => {
      reply.textContent = `${i === right ? "맞아요." : `답은 ‘${choices[right]}’예요.`} ${why} 공사 원문: “${quote}”`;
    });
    label.append(input, choice);
    box.append(label);
  });
  box.append(reply);
}

function showPayout({ age, kind, price, loan, rate }) {
  const pay = monthlyPayout({ age, price, type: kind });
  if (!pay.ok) return;

  add("h3", loan ? "대출이 없을 때 매달 받는 돈" : "매달 받는 돈");
  add("p", `약 ${won(pay.monthly)}`, "amount");
  if (loan) add("p", "대출을 갚으려고 목돈을 꺼내면 그만큼 매달 받는 돈이 이보다 줄어요.");
  if (pay.capped) add("p", "이 나이에서는 집값이 더 비싸도 매달 받는 돈이 같아요.");
  if (pay.over90) add("p", "공사 표가 90세까지라 90세 금액을 보여 드려요.");
  add("p", `만 ${age}세 기준, 평생 같은 금액을 받는 방식이에요. 공사 월지급금 일람표(${YEAR}년 ${MONTH}월 ${DAY}일 신청분부터)로 계산했어요.`, "basis");

  if (loan) {
    const plan = loanPlan(loan, pay.loanLimit);
    add("h3", "남은 대출 갚기");
    add("p", plan.short ? `주택연금에서 꺼낼 수 있는 돈으로 다 갚기에는 약 ${won(plan.short)}이 모자라요.` : `${plan.way}으로 목돈을 꺼내서 다 갚을 수 있는 범위예요.`);
  } else {
    showFuture({ monthly: pay.monthly, price, rate });
  }
}

// 집값이 그대로일 때 갚을 돈과 남는 돈. 막대는 눈으로 보는 용도라서 낭독기에는 숨기고, 같은 값을 표로 읽어 준다
function showFuture({ monthly, price, rate }) {
  const { rows, cross } = futureRows({ monthly, price, rate: rate / 100 });
  const leftText = (left) => (left > 0 ? `남는 돈 ${won(left)}` : "남는 돈 없음");

  add("h3", `집값이 그대로 ${won(price)}이면 나중에 얼마가 남을까요?`);
  add("p", cross
    ? `약 ${cross}년 뒤부터 갚을 돈이 집값보다 커져요. 그래도 매달 받는 돈은 그대로이고, 모자란 돈을 가족에게 청구하지 않아요.`
    : "40년이 지나도 갚을 돈이 집값보다 적어요.");

  const chart = add("div", "", "chart");
  chart.setAttribute("aria-hidden", "true");
  const guide = Object.assign(document.createElement("p"), { className: "basis", textContent: "막대 전체가 집값이고, 색칠한 부분이 갚을 돈이에요." });
  chart.append(guide);
  for (const { year, debt, left } of rows) {
    const row = document.createElement("div");
    row.innerHTML = '<strong></strong><div class="bar"><span></span></div><p class="bar-text"><span></span><span></span></p>';
    row.querySelector("strong").textContent = `${year}년 뒤`;
    row.querySelector(".bar span").style.width = `${Math.min(100, (debt / price) * 100)}%`;
    const [debtLabel, leftLabel] = row.querySelectorAll(".bar-text span");
    debtLabel.textContent = `갚을 돈 ${won(debt)}`;
    leftLabel.textContent = leftText(left);
    chart.append(row);
  }

  const table = add("table", "");
  table.innerHTML = '<caption>같은 내용을 표로 보기 (원)</caption><thead><tr><th scope="col">기간</th><th scope="col">받은 돈</th><th scope="col">갚을 돈</th><th scope="col">남는 돈</th></tr></thead><tbody></tbody>';
  for (const { year, received, debt, left } of rows) {
    const row = table.tBodies[0].insertRow();
    row.innerHTML = `<th scope="row">${year}년</th>`;
    for (const [name, value] of [["받은 돈", received], ["갚을 돈", debt], ["남는 돈", left]]) {
      const cell = row.insertCell();
      cell.dataset.name = name; // 표가 좁아지면 금액 앞에 보여 줄 이름
      cell.textContent = value ? won(value).replace(/ 원$/, "") : "0";
    }
  }
  add("p", `이자율 연 ${rate}%가 계속된다고 보고 계산했어요. 갚을 돈에는 받은 돈, 이자, 보증료가 들어 있어요. 실제 이자율은 6개월마다 바뀌어요.`, "basis");
}

// 4. 계산하기를 누르기 전에는 칸을 검사하지 않고, 그 뒤에는 칸을 떠날 때마다 검사하기
let submitted = false;

form.addEventListener("submit", (event) => {
  event.preventDefault();
  submitted = true;
  const wrong = Object.keys(FIELDS).map((id) => ({ id, problem: showProblem(id) })).filter(({ problem }) => problem);
  showSummary(wrong);
  if (wrong.length) return;

  showResult(Object.fromEntries(Object.keys(FIELDS).map((id) => [id, readField(id).value])));
  stale.textContent = "";
  result.hidden = false;
  document.querySelector("#result-title").focus();
});

form.addEventListener("input", ({ target }) => {
  if (FIELDS[target.name]?.money) showReading(target.name);
  if (target.name === "rate" && !readField("rate").problem) document.querySelector("#rate-now").textContent = readField("rate").value;
  if (result.hidden) return;
  // 옛 결과를 새 조건의 결과로 오해하지 않게 알리고, 인쇄도 막기
  stale.textContent = "조건이 바뀌었어요. 다시 계산해 주세요. 아래는 바뀌기 전의 결과예요.";
  document.querySelector("#print-button").disabled = true;
});
form.addEventListener("focusout", ({ target }) => {
  if (submitted && FIELDS[target.name]) showProblem(target.name);
});
