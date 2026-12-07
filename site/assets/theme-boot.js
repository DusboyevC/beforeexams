/* Runs in <head>, before anything is drawn, so the page never flashes the wrong theme.
   Light / dark: the student's own pick (be-theme2 = light | dark) wins; otherwise the device's setting.
   Look: classic (the normal site) or manga (be-look). First-time visitors always get classic; manga.js decides
   whether a signed-in student sees manga for the first time and keeps their choice with the account. */
(function () {
  var t = null, look = null;
  try { t = localStorage.getItem("be-theme2"); look = localStorage.getItem("be-look") || localStorage.getItem("be-look-try"); } catch (e) {}
  if (t !== "light" && t !== "dark") t = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  var root = document.documentElement;
  root.classList.toggle("dark", t === "dark");
  root.classList.toggle("manga", look === "manga");
  var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", look === "manga" ? (t === "dark" ? "#0b0b0b" : "#f3f0e8") : (t === "dark" ? "#0f1412" : "#f6f5f0"));
})();
