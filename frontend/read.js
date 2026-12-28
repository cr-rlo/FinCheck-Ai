// 사람이 적은 글자를 숫자로 읽고, 숫자를 읽기 쉬운 글자로 바꾸기

const EOK = 100_000_000; // 1억 원
// 빈칸과 자릿수 쉼표를 지운다. "4,5"처럼 뒤에 숫자 세 자리가 없는 쉼표는 남겨서 잘못 적었다고 알린다
const clean = (text) => String(text ?? "").replace(/\s/g, "").replace(/(\d),(?=\d{3}(?!\d))/g, "$1");

// "70", "70세", "만 70세", "4.59%" → 숫자. 읽을 수 없으면 NaN
export function readNumber(text) {
  const found = clean(text).match(/^만?(\d+(?:\.\d+)?)(?:세|살|%)?$/);
  return found ? Number(found[1]) : NaN;
}

// "5", "5억", "4억 5천만 원", "4억 5,500만", "50,000만 원" → 원. 단위가 없으면 억 원으로 본다
export function readEok(text) {
  const amount = clean(text).replace(/원$/, "");
  if (/^\d+(\.\d+)?$/.test(amount)) return Math.round(Number(amount) * EOK);
  const found = amount.match(/^(?:(\d+(?:\.\d+)?)억)?(?:(\d+)천만?)?(?:(\d+)만)?$/);
  if (!amount || !found) return NaN;
  const [eok, chun, man] = found.slice(1).map((number) => Number(number ?? 0));
  return Math.round(eok * EOK) + chun * 10_000_000 + man * 10_000;
}

// "3, 4억 5,000만" → 여러 금액. 뒤에 숫자 세 자리가 오는 쉼표는 자릿수 쉼표로 본다
export function readEokList(text) {
  if (!String(text ?? "").trim()) return [];
  return text.split(/,(?!\d{3}(?!\d))/).map(readEok);
}

// 1,279,000 → "127만 9천 원"
export function won(value) {
  const thousand = Math.round(value / 1000);
  const [eok, man, chun] = [Math.floor(thousand / 100_000), Math.floor((thousand % 100_000) / 10), thousand % 10];
  const parts = [eok && `${eok.toLocaleString("ko-KR")}억`, man && `${man.toLocaleString("ko-KR")}만`, chun && `${chun}천`].filter(Boolean);
  return parts.length ? `${parts.join(" ")} 원` : "0원";
}
