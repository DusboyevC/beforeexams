/* Light / dark switch in the top bar, drawn as a dot-matrix sun or moon (dots.js). theme-boot.js already set the class. */
(function () {
  var root = document.documentElement;
  function dark() { return root.classList.contains("dark"); }
  function setDark(on) {
    root.classList.add("theme-swap"); root.classList.toggle("dark", on);
    try { localStorage.setItem("be-theme2", on ? "dark" : "light"); } catch (e) {}
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", on ? "#0f1412" : "#f6f5f0");
    setTimeout(function () { root.classList.remove("theme-swap"); }, 450);
    document.dispatchEvent(new CustomEvent("be-theme", { detail: { dark: on } }));
  }
  function mount() {
    var bar = document.querySelector(".topbar-actions"); if (!bar || document.getElementById("themeDots") || !window.BE_dotSwitch) return;
    var b = window.BE_dotSwitch({ id: "themeDots", label: ["Switch to light theme", "Switch to dark theme"], pics: { on: "moon", off: "sun" },
      get: dark, set: setDark, tone: { on: "#c3b4ff", off: "#ffad5c" } });
    b.classList.add("theme-dots");
    bar.appendChild(b);   // at the end of the bar; the snow switch (season.js) goes right after it
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
