/* Connection checks. A bar at the top says when the internet drops (and when it is back), and BE_net.why()
   tells a failed paper apart: "offline" (no internet), "blocked" (internet works but the papers host on pages.dev
   does not answer, e.g. a school or ISP filter) or "error" (the host answered, so the fault is ours). */
(function () {
  var PAPERS = String(window.PAPERS_BASE || "").replace(/\/+$/, "");
  function ping(url, ms) {   // resolves true if anything answers; no-cors means any HTTP reply counts
    return new Promise(function (ok) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; ok(false); } }, ms || 6000);
      fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "ping=" + Date.now(), { mode: "no-cors", cache: "no-store" })
        .then(function () { if (!done) { done = true; clearTimeout(t); ok(true); } }, function () { if (!done) { done = true; clearTimeout(t); ok(false); } });
    });
  }
  function why() {
    if (window.BE_LOCAL_APP) return Promise.resolve("error");   // the offline app on this computer needs no internet
    if (navigator.onLine === false) return Promise.resolve("offline");
    return Promise.all([ping(location.origin + "/robots.txt"), PAPERS ? ping(PAPERS + "/robots.txt") : Promise.resolve(true)]).then(function (r) {
      if (!r[0] && !r[1]) { bar(true); return "offline"; }
      return r[1] ? "error" : "blocked";
    });
  }
  var el, hideT;
  function bar(off) {
    if (window.BE_LOCAL_APP) return;   // offline app: being offline is normal there
    if (!el) {
      el = document.createElement("div"); el.className = "net-bar"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    clearTimeout(hideT);
    el.classList.toggle("is-back", !off);
    el.innerHTML = off ? '<span class="net-dot" aria-hidden="true"></span>You&rsquo;re offline. Check your internet connection; the page will carry on when it&rsquo;s back.'
      : '<span class="net-dot" aria-hidden="true"></span>Back online.';
    requestAnimationFrame(function () { el.classList.add("on"); });
    if (!off) hideT = setTimeout(function () { el.classList.remove("on"); }, 2500);
  }
  addEventListener("offline", function () { bar(true); });
  addEventListener("online", function () { bar(false); });
  function start() { if (navigator.onLine === false) bar(true); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  /* one sentence for an error line: tell(el, fallback) finds out why and writes it into el */
  function text(w, fallback) {
    return w === "offline" ? "You're offline. Check your internet connection and try again."
      : w === "blocked" ? "Your network can't reach our papers server (pages.dev). Try mobile data or another Wi-Fi, or turn off a VPN or ad blocker for this site."
      : fallback || "Something went wrong on our side. Try again in a minute.";
  }
  function tell(el, fallback) { el.textContent = "Checking your connection…"; return why().then(function (w) { el.textContent = text(w, fallback); return w; }); }
  window.BE_net = { why: why, ping: ping, text: text, tell: tell };
})();
