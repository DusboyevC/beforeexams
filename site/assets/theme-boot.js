/* Runs in <head>, before anything is drawn, so the page never flashes the wrong theme.
   The student's own pick (be-theme2 = light | dark) wins; otherwise the device's setting. */
(function () {
  var t = null;
  try { t = localStorage.getItem("be-theme2"); } catch (e) {}
  if (t !== "light" && t !== "dark") t = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.classList.toggle("dark", t === "dark");
  var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", t === "dark" ? "#0f1412" : "#f6f5f0");
})();
