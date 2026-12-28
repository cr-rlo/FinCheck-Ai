import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { monthlyPayout, balanceAfter, checkEligibility, futureRows, loanPlan } from "../frontend/calc.js";
import { QUIZ } from "../frontend/quiz.js";

const EOK = 100_000_000;
// 공사 엑셀에서 뽑은 원본 값. 표를 새로 만들 때 함께 바뀐다.
const official = JSON.parse(readFileSync(new URL("./payout-2026-06.json", import.meta.url)));

test("공사 표의 모든 칸과 1천 원 안에서 같다", () => {
  let cells = 0;
  let exact = 0;
  for (const type of ["house", "officetel"]) {
    for (const [age, row] of Object.entries(official[type])) {
      row.pay.forEach((pay, i) => {
        const got = monthlyPayout({ age: Number(age), price: (i + 1) * EOK, type }).monthly / 1000;
        assert.ok(Math.abs(got - pay) <= 1, `${type} ${age}세 ${i + 1}억: 표 ${pay}, 계산 ${got}`);
        cells += 1;
        exact += got === pay;
      });
      row.lim.forEach((lim, i) => {
        const got = monthlyPayout({ age: Number(age), price: (i + 1) * EOK, type }).loanLimit / 2000;
        assert.ok(Math.abs(got - lim) <= 1, `${type} ${age}세 ${i + 1}억 인출한도: 표 ${lim}, 계산 ${got}`);
      });
    }
  }
  assert.equal(cells, 864);
  console.log(`정확히 같은 칸 ${exact}/${cells}`);
});

test("공사 상품 화면의 예시와 같다", () => {
  assert.equal(monthlyPayout({ age: 70, price: 3 * EOK }).monthly, 923_000);
  assert.equal(monthlyPayout({ age: 70, price: 3 * EOK, type: "officetel" }).monthly, 746_000);
  assert.equal(monthlyPayout({ age: 65, price: 5 * EOK }).monthly, 1_264_000);
});

test("금융위원회가 발표한 평균 가입자 사례와 같다", () => {
  assert.equal(monthlyPayout({ age: 72, price: 4 * EOK }).monthly, 1_338_000);
});

test("시세 12억 원을 넘으면 12억 원으로 본다", () => {
  assert.equal(monthlyPayout({ age: 70, price: 20 * EOK }).monthly, monthlyPayout({ age: 70, price: 12 * EOK }).monthly);
  assert.equal(monthlyPayout({ age: 70, price: 20 * EOK }).monthly, 3_414_000);
  assert.equal(monthlyPayout({ age: 55, price: 20 * EOK }).monthly, 1_872_000); // 월 상한에 닿지 않는 나이
  assert.equal(monthlyPayout({ age: 55, price: 20 * EOK }).capped, true);
  assert.equal(monthlyPayout({ age: 55, price: 12 * EOK }).capped, false);
});

test("표로 답할 수 없는 조건은 금액 대신 이유를 준다", () => {
  for (const input of [{ age: 54, price: EOK }, { age: 65.5, price: EOK }, { age: 65, price: 0 }, { age: 65, price: NaN }, { age: 65, price: EOK, type: "shop" }]) {
    const result = monthlyPayout(input);
    assert.equal(result.ok, false);
    assert.ok(result.reason.length > 5);
    assert.equal(result.monthly, undefined);
  }
  assert.equal(monthlyPayout({ age: 91, price: EOK }).over90, true);
});

test("남은 대출을 갚는 방법은 대출한도의 50%와 90%에서 갈린다", () => {
  const { loanLimit } = monthlyPayout({ age: 70, price: 5 * EOK });
  assert.equal(loanLimit, 265_500_000);
  assert.deepEqual(loanPlan(132_750_000, loanLimit), { way: "일반 인출", short: 0 });
  assert.deepEqual(loanPlan(132_750_001, loanLimit), { way: "대출상환방식", short: 0 });
  assert.deepEqual(loanPlan(2 * EOK, loanLimit), { way: "대출상환방식", short: 0 });
  assert.deepEqual(loanPlan(238_950_000, loanLimit), { way: "대출상환방식", short: 0 });
  assert.deepEqual(loanPlan(3 * EOK, loanLimit), { way: "대출상환방식", short: 61_050_000 });
});

test("첫 두 달의 대출잔액이 공사 설명과 같다", () => {
  const input = { monthly: 1_000_000, price: 4 * EOK, rate: 0.046 };
  const fee = 0.0095 / 12;
  const month1 = (4_000_000 + 1_000_000) * (1 + fee);
  const month2 = (month1 + 1_000_000 + month1 * (0.046 / 12)) * (1 + fee);
  assert.equal(balanceAfter({ ...input, years: 1 / 12 }).debt, Math.round(month1));
  assert.equal(balanceAfter({ ...input, years: 2 / 12 }).debt, Math.round(month2));
});

test("갚을 돈이 집값보다 커도 남는 돈은 음수가 되지 않는다", () => {
  const result = balanceAfter({ monthly: 1_264_000, price: 5 * EOK, years: 35, rate: 0.0459 });
  assert.ok(result.debt > result.home);
  assert.equal(result.left, 0);
});

test("막대와 표에 쓰는 값은 갚을 돈과 남는 돈을 더하면 집값이 된다", () => {
  const { monthly } = monthlyPayout({ age: 70, price: 5 * EOK });
  const { rows, cross } = futureRows({ monthly, price: 5 * EOK, rate: 0.0459 });
  assert.deepEqual(rows.map((row) => row.year), [5, 10, 15, 20]);
  assert.deepEqual(rows.map((row) => row.debt), [113_000_000, 255_000_000, 442_000_000, 689_000_000]);
  assert.deepEqual(rows.map((row) => row.left), [387_000_000, 245_000_000, 58_000_000, 0]);
  assert.equal(cross, 17);
  assert.ok(balanceAfter({ monthly, price: 5 * EOK, years: 16, rate: 0.0459 }).debt <= 5 * EOK);
  assert.ok(balanceAfter({ monthly, price: 5 * EOK, years: 17, rate: 0.0459 }).debt > 5 * EOK);
  // 12억 원이 넘는 집은 12억 원으로 연금을 정하지만, 남는 돈은 실제 집값에서 뺀다
  const big = futureRows({ monthly: 3_414_000, price: 30 * EOK, rate: 0.0459 });
  assert.equal(big.rows[0].left, 30 * EOK - big.rows[0].debt);
  assert.deepEqual(big.rows.map((row) => row.debt), futureRows({ monthly: 3_414_000, price: 12 * EOK, rate: 0.0459 }).rows.map((row) => row.debt));
  assert.equal(futureRows({ monthly: 100_000, price: 30 * EOK, rate: 0 }).cross, null);
});

test("가입 조건의 경계", () => {
  const base = { myAge: 60, spouseAge: 58, korean: true, publicPrices: [5 * EOK], kind: "house" };
  const result = (change) => checkEligibility({ ...base, ...change }).result;
  assert.equal(result({}), "가능");
  assert.equal(result({ publicPrices: [12 * EOK] }), "가능");
  assert.equal(result({ publicPrices: [12 * EOK + 1] }), "불가");
  assert.equal(result({ publicPrices: [7 * EOK, 6 * EOK] }), "조건부");
  assert.equal(result({ publicPrices: [5 * EOK, 4 * EOK, 4 * EOK] }), "불가");
  assert.equal(result({ publicPrices: [4 * EOK, 4 * EOK, 4 * EOK] }), "가능");
  assert.equal(result({ myAge: 54, spouseAge: 54 }), "불가");
  assert.equal(result({ myAge: 52, spouseAge: 57 }), "조건부");
  assert.equal(result({ myAge: 55, spouseAge: null }), "가능");
  assert.equal(result({ korean: false }), "불가");
  assert.equal(result({ kind: "shop" }), "불가");
  assert.equal(result({ kind: "officetel" }), "가능");
  assert.equal(result({ publicPrices: [] }), "불가");
});

test("확인 문제마다 고를 수 있는 정답과 공사 원문이 있다", () => {
  assert.equal(QUIZ.length, 4);
  for (const { question, choices, right, quote, from } of QUIZ) assert.ok(question && choices[right] && quote && from);
});
