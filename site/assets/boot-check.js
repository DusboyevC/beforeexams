/* One-time repair for browsers that got a new page but an old stylesheet and app code from the previous offline helper
   (sw.js before 3.12 served saved copies first). If the stylesheet loaded is not the one this page expects, the old
   helper and its saved app files are cleared and the page reloads once. Saved papers and notes (be-files, be-notes) stay.
   WANT must match --be-css in style.css. */
(function () {
  var WANT = "320";
  function check() {
    var v = String(getComputedStyle(document.documentElement).getPropertyValue("--be-css") || "").replace(/["'\s]/g, "");
    if (v === WANT) return;
    try { if (sessionStorage.getItem("be-repair") === WANT) return; sessionStorage.setItem("be-repair", WANT); } catch (e) { return; }
    var jobs = [];
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
    if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^be-(shell|data|libs)/.test(k); }).map(function (k) { return caches.delete(k); })); }));
    Promise.all(jobs).then(function () { location.reload(); }, function () { location.reload(); });
  }
  if (document.readyState === "complete") check(); else window.addEventListener("load", check);
})();
