/* What's new: the newest entry of versions.json, shown to everyone on the home page as a slim bar that opens to the full list.
   "Got it" hides it until the next version. The admin page keeps the whole history. On the live site an entry shows
   only once it has a date (it went live); on localhost the newest entry shows anyway, for checking. */
(function () {
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), list = null;
  function newest() {
    return list = list || fetch("/assets/versions.json").then(function (r) { return r.json(); }).then(function (j) {
      return (j.versions || []).filter(function (v) { return v.date || local; })[0] || null;
    }).catch(function () { list = null; return null; });
  }
  function html() { return '<section class="news" hidden></section>'; }
  function fill(box) {
    if (box.dataset.bound) return; box.dataset.bound = "1";
    newest().then(function (v) {
      if (!v || store("be-news-seen") === v.v) { box.remove(); return; }
      // users see a few headline changes (v.highlights) and how many topical questions were fixed per subject (v.subjects);
      // the full added / fixed list stays in versions.json for the admin page
      var all = v.public || v.highlights || [].concat(v.added || [], (v.fixed || []).map(function (x) { return "Fixed: " + x; }), (v.removed || []).map(function (x) { return "Changed: " + x; }));
      var top = v.headline ? [v.headline] : all.slice(0, 3).map(function (x) { return x.split(/[:,.](?=\s|$)/)[0]; });
      if (v.subjects && v.subjects.length) all = all.concat(["Topical questions moved to the right topic or added: " + v.subjects.map(function (s) { return s[0] + " " + s[1]; }).join(" · ")]);
      box.innerHTML = '<div class="news-bar"><span class="news-tag">New in ' + esc(v.v) + '</span><p class="news-line">' + esc(top.join(" · ")) + '</p>' +
        '<button class="news-more" type="button" aria-expanded="false">See what&rsquo;s new</button><button class="news-x" type="button" aria-label="Got it, hide this">Got it</button></div>' +
        '<ul class="news-list" hidden>' + all.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '<li class="news-all"><a href="/updates/">All updates since 3.0</a></li></ul>';
      box.hidden = false;
      var more = box.querySelector(".news-more"), ul = box.querySelector(".news-list");
      more.addEventListener("click", function () { var open = ul.hidden; ul.hidden = !open; more.setAttribute("aria-expanded", String(open)); more.textContent = open ? "Show less" : "See what’s new"; });
      box.querySelector(".news-x").addEventListener("click", function () { store("be-news-seen", v.v); box.classList.add("is-going"); setTimeout(function () { box.remove(); }, 250); });
    });
  }
  function scan() { document.querySelectorAll(".news:not([data-bound])").forEach(fill); }
  function start() { var app = document.getElementById("app"); if (app && "MutationObserver" in window) new MutationObserver(scan).observe(app, { childList: true, subtree: true }); scan(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.BE_news = { html: html };
})();
