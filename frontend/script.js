// 1. 내 백엔드 주소
const SERVER_URL = "https://fincheck-ai.ek789200.workers.dev/";

// 2. HTML에서 필요한 것 찾아오기
const page = document.documentElement;
const themeButton = document.querySelector("#theme-button");

const questionInput = document.querySelector("#question");
const submitButton = document.querySelector("#submit-button");
const message = document.querySelector("#message");

const houseTitle = document.querySelector("#house-title");
const myQuestion = document.querySelector("#my-question");
const answer = document.querySelector("#answer");
const evidenceBox = document.querySelector("#evidence-box");

// 3. 화면 모드 버튼을 누르면 밝기 바꾸기
themeButton.addEventListener("click", () => {
  if (page.dataset.theme === "dark") {
    page.dataset.theme = "light";
    themeButton.textContent = "다크 모드";
  } else {
    page.dataset.theme = "dark";
    themeButton.textContent = "라이트 모드";
  }
});

// 4. 서버에 질문을 보내고 답변 받아오기
async function getAnswer(question) {
  const response = await fetch(SERVER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: question }),
  });

  if (!response.ok) {
    throw new Error(`서버 오류: ${response.status}`);
  }

  return await response.json();
}

// 5. 검사 결과와 답변에 사용한 공식 자료를 화면에 보여 주기
function showEvidence(sources, check) {
  evidenceBox.replaceChildren(); // 예전 근거 지우기

  // 근거가 없으면 숨기고 끝내기
  if (sources.length === 0) {
    evidenceBox.hidden = true;
    return;
  }

  // 검사 결과
  const result = document.createElement("p");
  result.style.marginTop = "20px";

  const resultTitle = document.createElement("strong");
  resultTitle.textContent = check?.passed
    ? "✅ 숫자와 조건을 자료와 대조했어요"
    : "⚠️ 담당자 확인이 필요해요";
  result.append(resultTitle);

  for (const problem of check?.problems ?? []) {
    result.append(document.createElement("br"), `- ${problem}`);
  }

  // 근거 자료
  const list = document.createElement("div");
  list.className = "evidence";

  sources.forEach((source, index) => {
    const item = document.createElement("div");
    item.className = index % 2 === 0 ? "age-line" : "price-line"; // 파랑, 노랑 번갈아 쓰기

    const content = document.createElement("p");

    const title = document.createElement("strong");
    title.textContent = source.title;

    const link = document.createElement("a");
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "HF에서 확인하기";
    link.style.color = "inherit";

    content.append(title, document.createElement("br"), source.text, " ", link);
    item.append(content);
    list.append(item);
  });

  const note = document.createElement("p");
  note.className = "source";
  note.textContent = "한국주택금융공사 공개 자료를 짧게 정리한 내용이에요.";

  evidenceBox.append(result, list, note);
  evidenceBox.hidden = false;
}

// 6. 답변 확인하기 버튼을 눌렀을 때
submitButton.addEventListener("click", async () => {
  const question = questionInput.value.trim();

  // 빈칸이면 안내하고 여기서 멈추기
  if (question === "") {
    message.textContent = "궁금한 점을 먼저 적어 주세요.";
    questionInput.focus();
    return;
  }

  // 예시를 지우고 내 질문 보여 주기
  houseTitle.textContent = "어떤 점이 궁금하세요?";
  myQuestion.textContent = question;
  answer.textContent = "답변을 가져오고 있어요...";
  evidenceBox.hidden = true;
  message.textContent = "이름, 전화번호 같은 개인정보는 적지 마세요.";
  myQuestion.scrollIntoView({ behavior: "smooth", block: "center" });

  // 기다리는 동안 버튼을 또 누르지 못하게 막기
  submitButton.disabled = true;

  try {
    const data = await getAnswer(question);
    answer.textContent = data.answer;
    showEvidence(data.sources ?? [], data.check);
    questionInput.value = "";
  } catch (error) {
    console.error(error);
    answer.textContent = "서버와 연결하지 못했어요. 잠시 후 다시 눌러 주세요.";
  } finally {
    submitButton.disabled = false;
  }
});