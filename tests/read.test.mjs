import assert from "node:assert/strict";
import test from "node:test";
import { readEok, readEokList, readNumber, won } from "../frontend/read.js";

const EOK = 100_000_000;

test("나이와 이자율은 단위를 붙여 적어도 읽는다", () => {
  for (const text of ["70", " 70 ", "70세", "만 70세", "70살"]) assert.equal(readNumber(text), 70, text);
  assert.equal(readNumber("4.59%"), 4.59);
  for (const text of ["", "4,59", "칠십", "7o", "-5", undefined]) assert.ok(Number.isNaN(readNumber(text)), String(text));
});

test("금액은 억, 천만, 만 단위와 쉼표를 붙여 적어도 읽는다", () => {
  const cases = [["5", 5], ["5억", 5], ["5억 원", 5], ["4.5", 4.5], ["4.5억", 4.5], ["4억 5천", 4.5], ["4억5천만원", 4.5], ["4억 5,500만 원", 4.55], ["4억 5천5백", NaN], ["50,000만 원", 5], ["45000만", 4.5], ["5천만 원", 0.5], ["0", 0], ["3.1", 3.1]];
  for (const [text, eok] of cases) assert.equal(readEok(text), Number.isNaN(eok) ? NaN : Math.round(eok * EOK), text);
  for (const text of ["", "원", "4,5", "3,50", "-1", "오억", "5억이요", "1.2.3"]) assert.ok(Number.isNaN(readEok(text)), text);
});

test("여러 집의 가격은 쉼표로 나누고, 자릿수 쉼표는 나누지 않는다", () => {
  assert.deepEqual(readEokList("3, 4"), [3 * EOK, 4 * EOK]);
  assert.deepEqual(readEokList("3억,4억 5,000만"), [3 * EOK, 4.5 * EOK]);
  assert.deepEqual(readEokList("35,000만 원"), [3.5 * EOK]);
  assert.deepEqual(readEokList("  "), []);
  assert.ok(readEokList("3,").some(Number.isNaN));
});

test("금액을 읽기 쉬운 말로 바꾼다", () => {
  assert.equal(won(1_279_000), "127만 9천 원");
  assert.equal(won(450_000_000), "4억 5,000만 원");
  assert.equal(won(500_000_000), "5억 원");
  assert.equal(won(1_278_600), "127만 9천 원"); // 천 원 단위로 반올림
  assert.equal(won(0), "0원");
});
