// 고른 밝기를 기억해 두 화면에서 함께 쓰기.
// 밝은 화면이 잠깐 번쩍이지 않게, 화면을 그리기 전에 <head>에서 실행한다.
const page = document.documentElement;

// 브라우저가 저장을 막아 두었으면 기억하지 않고 그대로 진행하기
function savedTheme(value) {
  try {
    if (value) localStorage.setItem("theme", value);
    return localStorage.getItem("theme");
  } catch {
    return null;
  }
}

if (savedTheme() === "dark") page.dataset.theme = "dark";

document.addEventListener("DOMContentLoaded", () => {
  const themeButton = document.querySelector("#theme-button");
  const showLabel = () => {
    themeButton.textContent = page.dataset.theme === "dark" ? "라이트 모드" : "다크 모드";
  };
  showLabel();

  themeButton.addEventListener("click", () => {
    page.dataset.theme = page.dataset.theme === "dark" ? "light" : "dark";
    savedTheme(page.dataset.theme);
    showLabel();
  });
});
