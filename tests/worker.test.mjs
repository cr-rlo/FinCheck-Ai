import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../backend/worker.js";

// Worker의 요청과 응답을 로컬에서만 확인한다. 실제 API 키는 사용하지 않는다.
function post(question) {
  const request = new Request("https://worker.example/", {
    method: "POST",
    body: JSON.stringify({ question }),
  });
  return worker.fetch(request, { GEMINI_API_KEY: "test-only" });
}

// 모델 응답만 고정하고 자료 검색, 출처 선택, 답변 검사는 실제 Worker가 수행한다.
function mockGemini(t, result) {
  const prompts = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const body = JSON.parse(options.body);
    prompts.push(body.contents[0].parts[0].text);
    const text = JSON.stringify(result);
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  });
  return prompts;
}

test("공백과 301자 질문은 외부 요청 전에 거절한다", async (t) => {
  const prompts = mockGemini(t, {});
  for (const question of ["   ", "가".repeat(301)]) {
    assert.equal((await post(question)).status, 400);
  }
  assert.equal(prompts.length, 0);
});

test("두 채와 두채를 같은 자료로 연결하고 가입 나이 자료도 함께 보낸다", async (t) => {
  const prompts = mockGemini(t, { answer: "", used: [] });
  await post("두 채여도 가입할 수 있나요?");
  await post("두채여도 가입할 수 있나요?");
  const materials = prompts.map((text) => text.split("[질문]")[0]);
  assert.equal(materials.length, 2);
  assert.equal(materials[0], materials[1]);
  assert.match(materials[0], /주택 가격과 주택 수/);
  assert.match(materials[0], /가입 나이와 국적/);
});

test("유효한 자료 번호가 없으면 모델의 답변을 내보내지 않는다", async (t) => {
  mockGemini(t, { answer: "근거 없는 답변", used: [999] });
  const data = await (await post("보증료가 궁금해요")).json();
  assert.deepEqual(data.sources, []);
  assert.match(data.answer, /공식 자료에서 답을 찾지 못했어요/);
  assert.doesNotMatch(data.answer, /근거 없는 답변/);
});

test("숫자가 질문과 선택한 자료에 모두 없으면 답변에 경고를 붙인다", async (t) => {
  const answer = "가입 나이는 999세입니다.";
  mockGemini(t, { answer, used: [1] });
  const data = await (await post("가입 나이가 궁금해요")).json();
  assert.equal(data.sources[0].title, "가입 나이와 국적");
  assert.equal(data.answer, answer);
  assert.equal(data.check.passed, false);
  assert.match(data.check.problems.join(" "), /999세/);
});

test("가입 가능 여부를 물었을 때 주택 가격 조건 누락을 표시한다", async (t) => {
  mockGemini(t, { answer: "55세 이상이면 돼요.", used: [1, 2] });
  const data = await (await post("주택연금 가입 조건에 맞으면 가입할 수 있나요?")).json();
  assert.equal(data.check.passed, false);
  assert.match(data.check.problems.join(" "), /주택 가격 조건/);
});

test("답변에 지정된 자료만 반환하고 검사 결과를 함께 보낸다", async (t) => {
  mockGemini(t, { answer: "월지급금은 나이와 주택가격에 따라 정해져요.", used: [1] });
  const data = await (await post("매달 받는 금액은 얼마인가요?")).json();
  assert.deepEqual(data.sources.map((s) => s.title), ["매달 받는 금액이 정해지는 기준"]);
  assert.deepEqual(data.check, { passed: true, problems: [] });
});

test("금액 기준에 공시가격이라는 설명이 없으면 경고한다", async (t) => {
  mockGemini(t, { answer: "집값 기준은 12억 원이에요.", used: [1] });
  const data = await (await post("주택 가격 기준은 얼마인가요?")).json();
  assert.equal(data.sources[0].title, "주택 가격과 주택 수");
  assert.equal(data.check.passed, false);
  assert.match(data.check.problems.join(" "), /공시가격 등의 기준/);
});

test("공시가격이 기준을 초과했는데 답변이 이를 짚지 않으면 경고한다", async (t) => {
  mockGemini(t, { answer: "공시가격을 확인해 주세요.", used: [1] });
  const data = await (await post("공시가격 13억 원인 주택은 어떤가요?")).json();
  assert.equal(data.sources[0].title, "주택 가격과 주택 수");
  assert.equal(data.check.passed, false);
  assert.match(data.check.problems.join(" "), /넘는다는 점/);
});

test("집이 여러 채면 공시가격을 더해서 기준과 비교한다", async (t) => {
  const answer = "네, 가입할 수 있어요. 55세 이상이고 공시가격 등을 합한 금액이 12억 원 이하면 돼요.";
  mockGemini(t, { answer, used: [1, 2] });
  const over = await (await post("공시가격 7억, 6억 두 채인데 가입할 수 있나요?")).json();
  assert.match(over.check.problems.join(" "), /넘는다는 점/);
  const under = await (await post("공시가격 5억5천, 6억 두 채인데 가입할 수 있나요?")).json();
  assert.equal(under.check.passed, true);
});

test("여러 채의 공시가격을 더한 금액은 자료에 없는 숫자로 보지 않는다", async (t) => {
  mockGemini(t, { answer: "공시가격 등을 합한 금액이 13억 원이라 12억 원을 넘어요. 3년 이내에 1주택을 처분하는 조건이면 55세 이상부터 가입할 수 있어요.", used: [1, 2] });
  const data = await (await post("공시가격 7억, 6억 두 채인데 가입할 수 있나요?")).json();
  assert.deepEqual(data.check, { passed: true, problems: [] });
});

test("1%와 1.0%, 55살과 55세를 같은 숫자로 본다", async (t) => {
  mockGemini(t, { answer: "초기보증료는 주택가격의 1%예요.", used: [1] });
  assert.equal((await (await post("보증료가 궁금해요")).json()).check.passed, true);
  t.mock.reset();
  mockGemini(t, { answer: "부부 중 한 명이 55살 이상이면 돼요.", used: [1] });
  assert.equal((await (await post("나이가 궁금해요")).json()).check.passed, true);
});

test("자료를 골랐는데 답이 비었으면 다른 모델에게 다시 묻는다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls += 1;
    const text = JSON.stringify({ answer: calls === 1 ? "" : "초기보증료는 주택가격의 1.0%예요.", used: [1] });
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  });
  const data = await (await post("보증료가 궁금해요")).json();
  assert.equal(calls, 2);
  assert.match(data.answer, /1\.0%/);
});

test("1분에 10번까지만 받고, 긴 주소는 뒷부분을 바꿔도 같은 사람으로 센다", async (t) => {
  mockGemini(t, { answer: "초기보증료는 주택가격의 1.0%예요.", used: [1] });
  const ask = async (ip) => {
    const request = new Request("https://worker.example/", {
      method: "POST",
      headers: { "CF-Connecting-IP": ip },
      body: JSON.stringify({ question: "보증료가 궁금해요" }),
    });
    return (await worker.fetch(request, { GEMINI_API_KEY: "test-only" })).json();
  };
  for (let i = 1; i <= 10; i += 1) assert.equal((await ask(`2001:db8:1:2::${i}`)).busy, undefined);
  assert.equal((await ask("2001:db8:1:2:ffff::1")).busy, true);
  assert.equal((await ask("2001:db8:1:3::1")).busy, undefined);
  assert.equal((await ask("203.0.113.5")).busy, undefined);
});

test("부부 중 한 명이면 되는 조건을 두 사람 모두로 바꾸면 경고한다", async (t) => {
  const wrong = [
    "55세 이상이어야 하고, 두 사람 모두 대한민국 국민이어야 해요.",
    "부부 모두 55세 이상이어야 해요.",
  ];
  const right = [
    "부부 중 한 명만 55세 이상이고 대한민국 국민이면 돼요.",
    "두 사람 모두 외국인이면 가입할 수 없어요.",
    "두 분 모두 55세 이상이라 나이 조건은 맞아요.",
  ];
  for (const answer of [...wrong, ...right]) {
    mockGemini(t, { answer, used: [1] });
    const data = await (await post("나이와 국적 조건이 궁금해요")).json();
    assert.equal(/한 명만 맞으면/.test(data.check.problems.join(" ")), wrong.includes(answer), answer);
    t.mock.reset();
  }
});

test("서버가 나이와 공시가격을 비교해 AI에게 알려 준다", async (t) => {
  const prompts = mockGemini(t, { answer: "", used: [] });
  await post("남편은 57세, 저는 52세인데 가입할 수 있나요?");
  await post("저 50살, 남편 53살인데 가입돼요?");
  await post("공시가격 7억, 6억 두 채인데 가입할 수 있나요?");
  await post("공시가격 5억 집인데 가입할 수 있나요?");
  await post("보증료가 궁금해요");
  assert.match(prompts[0], /57세가 55세 이상이라 나이 조건은 맞는다/);
  assert.match(prompts[1], /50세, 53세\)는 모두 55세보다 적다/);
  assert.match(prompts[2], /합계는 13억 원으로 12억 원을 넘는다.*처분/);
  assert.match(prompts[3], /5억 원으로 12억 원 이하/);
  assert.doesNotMatch(prompts[4], /확인된 사실/);
});

test("나이 조건이 맞는 부부에게 어렵다고 답하면 경고한다", async (t) => {
  const question = "남편은 57세, 저는 52세인데 가입할 수 있나요?";
  const age = /나이 조건은 맞아요/; // 일치하는 단어가 없어 전체 자료를 보내므로 나이는 2번, 주택은 3번이다
  mockGemini(t, { answer: "가입하기 어려워요. 부부 중 한 명이 55세 이상이면 가입할 수 있습니다.", used: [2, 3] });
  assert.match((await (await post(question)).json()).check.problems.join(" "), age);
  t.mock.reset();
  mockGemini(t, { answer: "네, 나이 조건은 맞아요. 부부 중 한 명이 55세 이상이면 되고, 공시가격 등이 12억 원 이하여야 해요.", used: [2, 3] });
  assert.equal((await (await post(question)).json()).check.passed, true);
});

test("두 채의 합계가 기준을 넘으면 처분 조건이 빠졌는지 확인한다", async (t) => {
  mockGemini(t, { answer: "합한 공시가격이 12억 원을 넘어서 가입하기 어려워요. 나이는 55세 이상이어야 해요.", used: [1, 2] });
  const data = await (await post("공시가격 7억, 6억 두 채인데 가입할 수 있나요?")).json();
  assert.match(data.check.problems.join(" "), /예외가 빠졌어요/);
});

test("시세만 적은 질문은 공시가격을 확인하라고 안내한다", async (t) => {
  const question = "시세 14억 집인데 가입할 수 있나요?";
  const prompts = mockGemini(t, { answer: "가입하기 어려워요. 공시가격 등이 12억 원 이하이고 55세 이상이어야 해요.", used: [2, 3] });
  const data = await (await post(question)).json();
  assert.match(prompts[0], /시세가 아니라 공시가격/);
  assert.match(data.check.problems.join(" "), /시세가 아니라/);
  await post("집에 주택담보대출이 2억 원 남아 있는데 가입할 수 있나요?");
  assert.doesNotMatch(prompts[1], /확인된 사실/);
  await post("저는 70세, 집 시세가 5억 원이면 매달 얼마 받나요?");
  assert.doesNotMatch(prompts[2], /확인된 사실/);
});

test("세 채의 합계가 기준을 넘으면 처분 조건으로 가입된다고 하지 않는다", async (t) => {
  const question = "집이 세 채고 공시가격 합치면 14억인데 돼요?";
  const prompts = mockGemini(t, { answer: "공시가격 합계가 12억 원을 넘어도 1주택을 처분하는 조건으로 가입돼요. 55세 이상이어야 해요.", used: [1, 2] });
  assert.match((await (await post(question)).json()).check.problems.join(" "), /2주택자에게만/);
  assert.match(prompts[0], /2주택자에게만/);
});

test("한 조건이 안 맞아 어렵다고 바르게 답하면 다른 조건이 없어도 경고하지 않는다", async (t) => {
  mockGemini(t, { answer: "가입하기 어려워요. 공시가격이 12억 원을 넘어요.", used: [1, 2] });
  assert.deepEqual((await (await post("공시가격 15억 아파트 한 채인데 가능해요?")).json()).check.problems, []);
  t.mock.reset();
  mockGemini(t, { answer: "가입하기 어려워요. 부부 중 한 명이 55세 이상이어야 해요.", used: [2] });
  assert.deepEqual((await (await post("저는 50살이고 남편은 53살인데 가입돼요?")).json()).check.problems, []);
});
test("공시가격과 시세의 차이는 전용 공식 자료를 검색한다", async (t) => {
  const answer = "공시가격과 시세는 다를 수 있어요. 가입 가격 기준과 월지급금 산정에 쓰는 담보주택 평가액은 구분해요.";
  const prompts = mockGemini(t, { answer, used: [1] });
  const data = await (await post("공시가격이랑 시세는 같은거 아닌가요?")).json();
  assert.match(prompts[0], /공시가격과 시세의 차이/);
  assert.equal(data.sources[0].title, "공시가격과 시세의 차이");
  assert.equal(data.check.passed, true);
});

test("음수, 너무 큰 연령, 소수 나이는 모델 호출 전에 거절한다", async (t) => {
  const prompts = mockGemini(t, {});
  for (const question of ["-64세인데 가입가능한가요", "−64세인데 가입할 수 있나요?", "－64살인데 가입돼요?", "200세인데 가입가능한가요", "54.5세인데 가입돼요?", "남편 57세, 아내 -52세인데 가입할 수 있나요?"]) {
    const data = await (await post(question)).json();
    assert.match(data.answer, /나이가 올바른지 확인/);
    assert.deepEqual(data.sources, []);
    assert.equal(data.check, undefined);
  }
  assert.equal(prompts.length, 0);
});

test("유효한 0세, 54세, 55세 및 57세·52세의 나이 조건은 기존 방식으로 판정한다", async (t) => {
  const prompts = mockGemini(t, { answer: "", used: [] });
  for (const question of ["0세인데 가입 가능한가요?", "54세인데 가입 가능한가요?", "55세인데 가입 가능한가요?", "남편은 57세 저는 52세인데 가입 가능한가요?"]) {
    await post(question);
  }
  assert.match(prompts[0], /나이\(0세\)는 모두 55세보다 적다/);
  assert.match(prompts[1], /나이\(54세\)는 모두 55세보다 적다/);
  assert.match(prompts[2], /55세가 55세 이상이라 나이 조건은 맞는다/);
  assert.match(prompts[3], /57세가 55세 이상이라 나이 조건은 맞는다/);
});
