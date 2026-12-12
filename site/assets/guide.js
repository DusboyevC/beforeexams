/* 3.4 tips card and tour.
   - The tips card: on up to 10 visits per device, once the record room has been scrolled past, a small card in the bottom right of the home page suggests the look
     (classic or manga), light or dark, and snow on or off, with switches that work right there, and offers the tour. It stays until it is put away: "No need", the close button or Skip in the tour hide it for good;
     otherwise it comes back on the next visit (counted once per visit, in be-tips-count).
   - The tour: a short walk through the main parts of the page. A light ring sits on each part, with a card that
     explains it. Next, Back, Skip; arrow keys and Esc work. Parts that are not on screen (a phone hides some
     header buttons) are left out. It can be started again any time from the menu ("Tour and tips").
   It only reads the page: every switch here presses the site's own button for it (manga.js, theme.js, season.js). */
(function () {
  "use strict";
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  var root = document.documentElement;
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  function $(s) { return document.querySelector(s); }
  function shown(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 4 && r.height > 4 && cs.visibility !== "hidden" && cs.display !== "none";
  }
  function onHome() { var h = location.hash || "#/"; return /^#\/?(\?.*)?$/.test(h); }   // the library, with or without a subject open
  function signUpBtn() {
    return [].slice.call(document.querySelectorAll(".topbar button, .topbar a")).filter(function (b) { return /sign up/i.test(b.textContent) && shown(b); })[0] || null;
  }

  /* ---------- the tips card ---------- */
  var SW = {
    look: { btn: "#lookBtn", name: "Look", state: function () { return root.classList.contains("manga") ? "Manga" : "Classic"; }, hint: "Classic or manga ink" },
    theme: { btn: "#themeDots", name: "Theme", state: function () { return root.classList.contains("dark") ? "Dark" : "Light"; }, hint: "Easy on the eyes at night" },
    snow: { btn: "#snowBtn", name: "Snow", state: function () { var b = $("#snowBtn"); return b && /off/i.test(b.getAttribute("aria-label") || "") ? "On" : "Off"; }, hint: "Winter snow on the page" }
  };
  function tipsHTML() {
    var rows = Object.keys(SW).filter(function (k) { return document.querySelector(SW[k].btn); }).map(function (k) {
      var s = SW[k];
      return '<li><span class="tips-txt"><b>' + s.name + '</b><small>' + s.hint + '</small></span>' +
        '<button type="button" class="tips-sw" data-tips-sw="' + k + '" aria-label="' + s.name + ': ' + s.state() + '. Change it"><span>' + s.state() + '</span>' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg></button></li>';
    }).join("");
    return '<button type="button" class="tips-x" aria-label="Close tips">&times;</button>' +
      '<p class="tips-eyebrow">Tips</p><h2 class="tips-title" id="beTipsTitle">Make BeforeExams yours</h2>' +
      '<ul class="tips-list">' + rows + '</ul>' +
      '<div class="tips-actions"><button type="button" class="tips-tour">Take the 1-minute tour</button><button type="button" class="tips-later">No need</button></div>';
  }
  function paintTips() {
    var box = $("#beTips"); if (!box) return;
    box.querySelectorAll("[data-tips-sw]").forEach(function (b) {
      var s = SW[b.dataset.tipsSw]; b.querySelector("span").textContent = s.state(); b.setAttribute("aria-label", s.name + ": " + s.state() + ". Change it");
    });
  }
  function closeTips(forGood) {
    var box = $("#beTips"); if (!box) return;
    if (forGood) store("be-tips-seen", "1");
    box.classList.remove("on"); setTimeout(function () { box.remove(); }, 320);
  }
  /* never over the first choice: on the home page it waits until the hero film has been scrolled past */
  function pastRoom() { var h = $("#hero"); if (!h || !shown(h)) return true; return h.getBoundingClientRect().bottom < innerHeight * .35; }
  var waiting = false;
  function waitForScroll() {
    if (waiting) return; waiting = true;
    var go = function () { if (!pastRoom()) return; removeEventListener("scroll", go); waiting = false; showTips(); };
    addEventListener("scroll", go, { passive: true });
  }
  function showTips(now) {
    if ($("#beTips") || $(".tour-hole") || !onHome()) return;
    if (!now && !pastRoom()) { waitForScroll(); return; }
    if ($("#whoAsk:not([hidden])") || $(".auth-overlay.on") || $("dialog[open]")) { setTimeout(showTips, 4000); return; }
    var box = document.createElement("aside");
    box.id = "beTips"; box.className = "tips-card"; box.setAttribute("role", "dialog"); box.setAttribute("aria-labelledby", "beTipsTitle");
    box.innerHTML = tipsHTML();
    document.body.appendChild(box);
    box.addEventListener("click", function (e) {
      var sw = e.target.closest("[data-tips-sw]");
      if (sw) { var b = document.querySelector(SW[sw.dataset.tipsSw].btn); if (b) b.click(); setTimeout(paintTips, 60); return; }   // trying a switch keeps the card
      if (e.target.closest(".tips-x") || e.target.closest(".tips-later")) { closeTips(true); return; }
      if (e.target.closest(".tips-tour")) { closeTips(false); tour(true); }
    });
    void box.offsetWidth; box.classList.add("on");
  }
  document.addEventListener("be-look", paintTips);

  /* ---------- the tour ---------- */
  var STEPS = [
    { el: function () { return $(".lib-head") || $("#hero"); }, title: "Pick your level, then a subject", text: "Choose IGCSE or AS & A Level here (or click a pile at the end of the film), then a subject. We take you straight to its topics and papers." },
    { el: function () { return $(".finder-box"); }, title: "Search anything", text: "Type a subject, a topic, a year or a paper number, like “biology 2024 paper 2”." },
    { el: function () { return shown($("#topLinks")) ? $("#topLinks") : $("#tabbar"); }, title: "Everything has its place", text: "Topicals, past papers, practice and notes are always here, on every page." },
    { el: function () { return $(".cf-sec .cf-card.is-active") || $(".cf-sec .cf-stage"); }, title: "The biggest topics", text: "The topics with the most questions in your subject. Drag or use the arrows; click the front one to open it." },
    { el: function () { return $("#lookBtn"); }, title: "Classic or manga", text: "Switch the whole site between the classic look and black-and-white manga ink. Your choice is remembered." },
    { el: function () { return $("#themeDots"); }, title: "Light or dark", text: "Dark is easier on the eyes at night. It is remembered too." },
    { el: function () { return $("#snowBtn"); }, title: "Snow on or off", text: "Winter snow on the page. Turn it off if it distracts you." },
    { el: signUpBtn, title: "Keep your progress", text: "A free account saves your scores, ticks and stars on every device, and opens every topical." }
  ];
  var T = null;
  function tour(fromCard) {
    if (T) return;
    if (!onHome()) location.hash = "#/";
    var steps = STEPS.filter(function (s) { return shown(s.el()); });   // a phone hides some header buttons: those stops are left out of the count too
    T = { i: 0, steps: steps, back: document.activeElement, fromCard: !!fromCard };
    var veil = document.createElement("div"); veil.className = "tour-veil"; veil.setAttribute("aria-hidden", "true");
    var hole = document.createElement("div"); hole.className = "tour-hole"; hole.setAttribute("aria-hidden", "true");
    var card = document.createElement("div"); card.className = "tour-card"; card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-labelledby", "tourTitle");
    document.body.appendChild(veil); document.body.appendChild(hole); document.body.appendChild(card);
    T.veil = veil; T.hole = hole; T.card = card;
    card.addEventListener("click", function (e) {
      if (e.target.closest(".tour-next")) step(T.i + 1);
      else if (e.target.closest(".tour-back")) step(T.i - 1);
      else if (e.target.closest(".tour-skip")) end(true);
    });
    document.addEventListener("keydown", keys, true);
    addEventListener("resize", place); addEventListener("scroll", place, { passive: true });
    setTimeout(function () { step(0); }, onHome() ? 0 : 500);
  }
  function keys(e) {
    if (!T) return;
    if (e.key === "Escape") { e.preventDefault(); end(false); }
    else if (e.key === "ArrowRight") { e.preventDefault(); step(T.i + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); step(T.i - 1); }
    else if (e.key === "Tab") {   // keep focus inside the card
      var f = [].slice.call(T.card.querySelectorAll("button")); if (!f.length) return;
      var a = f.indexOf(document.activeElement);
      if (e.shiftKey && a <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  }
  function step(i) {
    if (!T) return;
    if (i >= T.steps.length) { end(true); return; }
    if (i < 0) return;
    T.i = i;
    var s = T.steps[i], el = s.el();
    if (!shown(el)) { step(i + (i >= T.i ? 1 : -1)); return; }
    T.card.classList.remove("on");
    T.card.innerHTML = '<p class="tour-n">' + (i + 1) + ' of ' + T.steps.length + '</p><h2 id="tourTitle">' + s.title + '</h2><p class="tour-t">' + s.text + '</p>' +
      '<div class="tour-dots" aria-hidden="true">' + T.steps.map(function (x, k) { return '<span' + (k === i ? ' class="on"' : '') + '></span>'; }).join("") + '</div>' +
      '<div class="tour-actions"><button type="button" class="tour-skip">Skip</button><span>' + (i ? '<button type="button" class="tour-back">Back</button>' : '') +
      '<button type="button" class="tour-next">' + (i === T.steps.length - 1 ? 'Done' : 'Next') + '</button></span></div>';
    var r = el.getBoundingClientRect(), fits = r.top > 80 && r.bottom < innerHeight - 220;
    if (!fits) {   // bring it into view; a tall part goes near the top so the card fits underneath it
      var head = 84, roomBelow = r.height + 250 < innerHeight - head;
      if (roomBelow) scrollTo({ top: r.top + scrollY - head, behavior: calm.matches ? "auto" : "smooth" });
      else el.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
    }
    setTimeout(function () { if (!T) return; place(); T.card.classList.add("on"); T.card.querySelector(".tour-next").focus({ preventScroll: true }); setTimeout(place, 420); }, fits ? 30 : 480);
  }
  function place() {
    if (!T) return;
    var el = T.steps[T.i].el(); if (!el) return;
    var r = el.getBoundingClientRect(), pad = 8;
    var top = Math.max(6, r.top - pad), left = Math.max(6, r.left - pad), w = Math.min(innerWidth - 12, r.width + pad * 2), h = Math.min(innerHeight - 12, r.bottom + pad - top);
    T.hole.style.cssText = "top:" + top + "px;left:" + left + "px;width:" + w + "px;height:" + h + "px";
    var c = T.card, cw = c.offsetWidth, ch = c.offsetHeight, gap = 14;
    var below = top + h + gap + ch < innerHeight - 8, above = top - gap - ch > 8;
    var right = left + w + gap + cw < innerWidth - 8, leftSide = left - gap - cw > 8, ct, cl;
    if (below || above) { ct = below ? top + h + gap : top - gap - ch; cl = Math.min(innerWidth - cw - 12, Math.max(12, left + w / 2 - cw / 2)); }
    else if (right || leftSide) { cl = right ? left + w + gap : left - gap - cw; ct = Math.min(innerHeight - ch - 12, Math.max(12, top + h / 2 - ch / 2)); }   // a tall part: the card stands beside it
    else { ct = Math.max(8, innerHeight - ch - 12); cl = Math.min(innerWidth - cw - 12, Math.max(12, left + w / 2 - cw / 2)); }
    c.style.top = ct + "px"; c.style.left = cl + "px";
  }
  function end(forGood) {
    if (!T) return;
    if (forGood) { store("be-tour-done", "1"); store("be-tips-seen", "1"); }
    var fromCard = T.fromCard;
    document.removeEventListener("keydown", keys, true);
    removeEventListener("resize", place); removeEventListener("scroll", place);
    var t = T; T = null;
    [t.veil, t.hole, t.card].forEach(function (x) { x.classList.add("off"); setTimeout(function () { x.remove(); }, 300); });
    if (t.back && t.back.focus && document.body.contains(t.back)) t.back.focus({ preventScroll: true });
    if (!forGood && fromCard) setTimeout(showTips, 400);   // closed with Esc: the card comes back, it was not put away
  }

  /* ---------- the way back in: "Tour and tips" in the menu's Tools list ---------- */
  function mountLink() {
    var col = document.querySelectorAll("#libMenu .nav-col")[1];
    if (!col || document.getElementById("tourLink")) return;
    var a = document.createElement("a"); a.href = "#"; a.id = "tourLink"; a.setAttribute("role", "button");
    a.innerHTML = '<b>Tour and tips</b><small>A one-minute walk through the site</small>';
    a.addEventListener("click", function (e) { e.preventDefault(); var m = document.getElementById("libMenu"); if (m && m.closest("details")) m.closest("details").open = false; tour(false); });
    col.appendChild(a);
  }

  function start() {
    mountLink();
    var n = +store("be-tips-count") || 0, counted = false;
    try { counted = sessionStorage.getItem("be-tips-v") === "1"; } catch (e) {}
    if (store("be-tips-seen") || (n >= 10 && !counted)) return;   // put away, or already shown on 10 visits
    if (!counted) { store("be-tips-count", String(n + 1)); try { sessionStorage.setItem("be-tips-v", "1"); } catch (e) {} }
    setTimeout(showTips, 7000);
    addEventListener("hashchange", function () { if (!store("be-tips-seen")) setTimeout(showTips, 1500); });   // first opened on another page: it shows once they reach the home page
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.BE_guide = { tour: tour, tips: function () { showTips(true); } };
})();
