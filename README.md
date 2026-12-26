[![FinCheck AI · 주택연금 질문에 답하고, 근거까지 확인해요](docs/cover.webp)](https://cr-rlo.github.io/FinCheck-Ai/frontend/)

<p align="center">
  <strong><a href="https://cr-rlo.github.io/FinCheck-Ai/frontend/">서비스 체험하기 ↗</a></strong>
  &nbsp; · &nbsp; <a href="backend/worker.js#L154-L192">답변 검사 코드</a>
  &nbsp; · &nbsp; <a href="tests/worker.test.mjs">테스트 사례</a>
</p>

# FinCheck AI

**“집이 두 채여도 주택연금에 가입할 수 있나요?”**

이 질문에 AI가 나이 조건만 설명한다면, 정작 질문자는 집이 두 채일 때 무엇을 확인해야 하는지 알기 어렵습니다. FinCheck AI는 주택연금 질문에 답하면서 **답변에 쓰인 숫자와 주요 조건을 검사하고, 사용자가 직접 확인할 수 있는 근거를 함께 보여 줍니다.**

한국주택금융공사(HF)의 공개 자료를 활용한 개인 학습 프로젝트입니다. 가입 가능 여부의 최종 판단은 [HF 공식 안내](https://www.hf.go.kr/ko/sub03/sub03_02_05_04.do)와 상담을 통해 확인해 주세요.

## 화면 미리보기

<table>
  <tr>
    <th width="58%">넓은 화면에서 질문하기</th>
    <th width="42%">좁은 화면에서 답변 기다리기</th>
  </tr>
  <tr>
    <td><img src="docs/desktop.webp" alt="질문 입력란과 나이, 주택 가격 근거를 나란히 배치한 첫 화면"></td>
    <td><img src="docs/chat.gif" alt="집 일러스트 아래로 질문과 답변 말풍선이 차례로 나타나는 과정"></td>
  </tr>
</table>

위 이미지는 화면 설계 시안입니다. 첫 화면에는 예시 답변이 표시됩니다. 답변에 연결된 자료가 있으면 말풍선 아래에서 검사 결과와 근거 자료를 확인할 수 있습니다.

## 답변을 어디까지 믿을 수 있을까?

가입 조건을 묻는 질문에 모델이 어떻게 답했는지에 따라 화면에 표시할 내용을 구분했습니다.

| 모델이 돌려준 내용 | 사용자에게 보여 주는 내용 |
| --- | --- |
| 유효한 자료 번호가 하나도 없음 | 생성한 문장을 숨기고 공식 자료에서 답을 찾지 못했다는 안내를 표시합니다. |
| 출처는 있지만 질문과 근거에 없는 숫자가 등장함 | 답변을 유지하고 **담당자 확인이 필요해요** 문구와 해당 숫자를 표시합니다. |
| 가입 가능 여부를 묻는 질문에서 나이만 설명하고 공시가격 기준을 빠뜨림 | 해당 검사 조건에 맞으면 누락된 주택 가격 조건을 알려 줍니다. |
| 유효한 출처가 있고 검사 규칙에 걸리지 않음 | 답변과 함께 근거 요약, HF 원문 링크, 대조 결과를 표시합니다. |

### 질문 하나가 답변이 되기까지

1. **자료 검색** · [`findDocs()`](backend/worker.js#L103-L126)가 질문과 키워드에서 공백을 제거합니다. ‘두 채’와 ‘두채’를 같은 표현으로 처리하고, 일치하는 키워드가 많은 자료를 최대 3개 고릅니다. 일치하는 자료가 없으면 전체 자료를 전달합니다.
2. **관련 조건 보완** · ‘가입’, ‘가능’ 등의 표현이 있으면 나이·국적 자료와 주택 가격·주택 수 자료를 추가합니다. 질문이 집의 수에만 집중돼 있어도 모델이 다른 가입 조건을 함께 참고할 수 있습니다.
3. **답변과 출처 연결** · [Cloudflare Worker](backend/worker.js#L294-L324)가 자료에 번호를 붙여 질문과 함께 Gemini에 보냅니다. 모델이 반환한 자료 번호를 서버에 저장된 제목, 요약, 원문 주소와 연결합니다.
4. **규칙 검사와 표시** · [`checkAnswer()`](backend/worker.js#L154-L192)가 숫자, 공시가격 표현, 주요 가입 조건 누락, 가격 기준 초과에 대한 설명을 검사합니다. [`showEvidence()`](frontend/script.js#L44-L98)가 결과와 근거를 화면에 표시합니다.

> **검사 범위**  
> 질문에 나온 숫자를 답변에 다시 사용해도 숫자 검사를 통과할 수 있습니다. 같은 숫자를 잘못된 조건에 연결하거나 문장의 의미가 바뀌는 오류까지는 판별하기 어렵습니다. 자료 번호가 유효해도 답변의 모든 문장이 해당 자료로 뒷받침된다는 보장은 없습니다.

## 기술 구성

| 구성 | 사용 기술 | 역할 |
| --- | --- | --- |
| [웹 화면](frontend/index.html) | HTML, CSS, JavaScript · GitHub Pages | 질문 입력, 대화형 답변, 근거 표시, 반응형 화면, 다크 모드 |
| [서버](backend/worker.js) | Cloudflare Workers | 입력값 검사, 자료 검색, API 키 관리, 모델 호출과 답변 검사 |
| 답변 생성 | Gemini API | 전달받은 자료에서 답변을 작성하고 참고한 자료 번호를 반환 |
| [테스트](tests/worker.test.mjs) | Node.js · node:test | 외부 API 없이 Worker의 응답과 경고 동작 재현 |

[자료 목록](backend/worker.js#L10-L92)은 HF 자주하는 질문과 보도자료를 13개 항목으로 요약해 코드에 저장했습니다. 원문이 바뀌면 요약과 검사 기준도 직접 갱신해야 합니다.

## 직접 실행하기

[배포된 페이지](https://cr-rlo.github.io/FinCheck-Ai/frontend/)에서 바로 질문할 수 있습니다. 질문 내용은 Cloudflare Worker를 거쳐 Gemini API로 전송됩니다. **이름, 연락처, 주소 등 개인정보는 입력하지 마세요.**

### 내 컴퓨터에서 화면 열기

```bash
git clone https://github.com/cr-rlo/FinCheck-Ai.git
cd FinCheck-Ai
python3 -m http.server 8000 --bind 127.0.0.1 --directory frontend
```

브라우저에서 [http://127.0.0.1:8000](http://127.0.0.1:8000)을 엽니다. 이 명령은 웹 화면만 실행합니다. 질문을 보내면 [`SERVER_URL`](frontend/script.js#L1-L2)에 설정된 배포 서버로 요청이 전달됩니다.

<details>
<summary>본인 계정으로 백엔드 배포하기</summary>

1. Cloudflare Workers에서 새 Worker를 만들고 [backend/worker.js](backend/worker.js)를 모듈 형식으로 등록합니다.
2. Worker 설정에서 `GEMINI_API_KEY`를 **Secret**으로 등록합니다. 실제 키는 프런트엔드나 Git 저장소에 넣지 않습니다.
3. [모델 호출 목록](backend/worker.js#L1-L7)에서 본인 계정으로 사용할 수 있는 모델을 확인하고 Worker를 배포합니다.
4. [frontend/script.js](frontend/script.js#L1-L2)의 `SERVER_URL`을 본인 Worker 주소로 변경합니다.

</details>

### API 키 없이 테스트하기

Node.js 24 환경에서 저장소 최상위 폴더를 열고 실행합니다. 별도 패키지 설치는 필요하지 않습니다.

```bash
node --test tests/worker.test.mjs
```

테스트에서는 Gemini 응답을 미리 정한 값으로 대체합니다. 자료 검색부터 사용자에게 보낼 결과를 구성하는 과정까지 실제 Worker 코드를 실행합니다.

- **입력과 검색** · 빈 질문과 301자 입력 거절, 띄어쓰기 차이와 가입 조건 자료 보완
- **출처와 숫자** · 잘못된 자료 번호 차단, 질문과 근거에 없는 숫자 경고, 선택된 자료만 반환
- **조건 누락** · 주택 가격 조건 누락, 공시가격 설명 누락, 기준 초과 설명 누락

이 테스트는 서버가 정해진 규칙대로 동작하는지 확인합니다. 실제 모델의 답변 정확도와 배포 서버의 가용성은 별도로 확인해야 합니다.
