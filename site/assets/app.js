(function () {
  "use strict";

  var app = document.getElementById("app");
  var DONE = null;   // years ticked as done per topic page, counted once per page draw
  function doneOf(tid) { if (!DONE) { DONE = {}; if (window.BE_marks) window.BE_marks.list("done").forEach(function (x) { var k = x.key.split(":")[0]; DONE[k] = (DONE[k] || 0) + 1; }); } return DONE[tid] || 0; }
  var tyPaint = null;   // the open topic page repaints its ticks when marks arrive from the account
  if (window.BE_marks) window.BE_marks.onChange(function () { if (tyPaint && document.getElementById("tyProgress")) tyPaint(); });
  var DATA = null;
  var SESSION = { m: "Feb/Mar", s: "May/Jun", w: "Oct/Nov" };
  var SESSION_ORDER = { m: 0, s: 1, w: 2 };
  var ICONS = {
    maths: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
    physics: '<circle cx="12" cy="12" r="1"/><path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z"/><path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"/>',
    chemistry: '<path d="M4.5 3h15M6 3v16a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V3M6 14h12"/>',
    biology: '<path d="m10 16 1.5 1.5M14 8l-1.5-1.5M15 2c-1.8 3-1.8 6.6 0 9.6s1.8 6.6 0 9.6M9 2.4c1.8 3 1.8 6.6 0 9.6s-1.8 6.6 0 9.6M7.5 8h9M7.5 16h9"/>',
    cs: '<rect x="14" y="14" width="4" height="6" rx="2"/><rect x="6" y="4" width="4" height="6" rx="2"/><path d="M6 20h4M14 10h4M6 14h2v6M14 4h2v6"/>'
  };
  var I = {
    search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    arrow: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>',
    back: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 19l-7-7 7-7"/></svg>',
    check: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    ext: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    dl: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
    file: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    split: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/></svg>',
    layers: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/></svg>'
  };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var BASE = String(window.PAPERS_BASE || "").replace(/\/+$/, "");
  function fileUrl(p) { return BASE + p.split("/").map(encodeURIComponent).join("/"); }
  function subj(key) { return DATA.subjects.find(function (s) { return s.key === key; }) || null; }
  function comp(s, n) { return s.components.find(function (c) { return c.number === n; }) || null; }
  function groupName(s, n) { return (s.topicalGroups && s.topicalGroups[n]) || "Paper " + n; }
  var LEVEL_NAME = { ig: "IGCSE", al: "AS & A Level" };
  function levelOf(s) { return s && s.level === "ig" ? "ig" : "al"; }
  function currentLevel(params) {
    var s = subj(params.get("subject"));
    if (s) return levelOf(s);
    var lv = params.get("level") || store("be-level");
    return lv === "ig" ? "ig" : "al";
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* theme */
  try { localStorage.removeItem("be-theme"); } catch (e) {}   // the old 2.x theme key; the light theme came back in 2.9 as be-theme2 (theme-boot.js, theme.js)

  /* the logo always returns to the untouched home page */
  document.querySelector(".brand").addEventListener("click", function (e) {
    e.preventDefault();
    store("be-last", ""); store("be-level", "");
    if (window.BE_filmReset) window.BE_filmReset();
    if (location.hash === "#/") render(); else location.hash = "#/";
    window.scrollTo({ top: 0, behavior: "instant" });
  });

  /* Library menu: hover opens it on a computer, tap opens it on a phone */
  var libMenu = document.getElementById("libMenu"), libBtn = document.getElementById("libBtn");
  function menuOpen(on) { libMenu.classList.toggle("open", on); libBtn.setAttribute("aria-expanded", String(on)); }
  function jumpTo(selector) {
    var el = document.querySelector(selector);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 90, behavior: "instant" });
  }
  libBtn.addEventListener("click", function (e) {
    e.preventDefault();
    menuOpen(!libMenu.classList.contains("open"));   // "More" / "Menu" opens the list, it is not a page
  });
  document.addEventListener("click", function (e) { if (!libMenu.contains(e.target)) menuOpen(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { menuOpen(false); libMenu.classList.add("shut"); if (libMenu.contains(document.activeElement)) document.activeElement.blur(); } });
  var hovT;   // a short grace time, so the list does not vanish while the pointer travels from the button to it
  libMenu.addEventListener("mouseenter", function () { clearTimeout(hovT); libMenu.classList.add("hov"); });
  libMenu.addEventListener("mouseleave", function () { libMenu.classList.remove("shut"); clearTimeout(hovT); hovT = setTimeout(function () { libMenu.classList.remove("hov"); }, 350); });
  libBtn.addEventListener("focus", function () { libMenu.classList.remove("shut"); });
  libMenu.querySelectorAll("a[href]").forEach(function (a) {
    if (a !== libBtn) a.addEventListener("click", function () { menuOpen(false); libMenu.classList.add("shut"); libMenu.classList.remove("hov"); a.blur(); });
  });
  function openMode(mode) {
    var p = new URLSearchParams(), last = new URLSearchParams(store("be-last") || ""), here = parse().params.get("subject") || last.get("subject");
    if (here) p.set("subject", here);
    if (mode !== "topicals" || !p.get("subject")) p.set("mode", mode);
    store("be-last", p.toString());
    go("/", p);
    jumpTo(p.get("subject") ? ".section-head" : ".lib-head");
  }
  libMenu.querySelectorAll("[data-goto]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); openMode(a.dataset.goto); });
  });
  document.querySelectorAll("#topLinks [data-goto]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); openMode(a.dataset.goto); });
  });
  /* the top links and the phone tab bar show where you are */
  function paintNav() {
    var r = parse(), mode = r.params.get("mode") || (r.path === "/" && r.params.get("subject") ? "topicals" : "");
    var top = /^\/practice/.test(r.path) ? "practice" : r.path === "/" ? mode : /^\/view\//.test(r.path) ? "" : /^\/notes\//.test(r.path) ? "notes" : /^\/topic\//.test(r.path) ? "topicals" : "";
    document.querySelectorAll("#topLinks [data-top]").forEach(function (a) { if (a.dataset.top === top) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    var tab = /^\/practice/.test(r.path) ? "practice" : r.path === "/saved" ? "saved" : r.path === "/account" ? "account" : /^\/(about|admin|support|grades|worksheet)$/.test(r.path) ? "" : "lib";
    document.querySelectorAll("#tabbar [data-tab]").forEach(function (a) { if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  }
  window.addEventListener("hashchange", paintNav);
  /* the floating bar is as wide as what it holds (links, buttons and toggles change with sign-in and install), never wider than the window */
  function fitPill() {
    var inner = document.querySelector(".topbar-inner"), act = document.querySelector(".topbar-actions"), brand = inner && inner.querySelector(".brand");
    if (!inner || !act || !brand) return;
    var need = Math.ceil(brand.getBoundingClientRect().width + act.scrollWidth + 52);
    document.documentElement.style.setProperty("--pill-w", need + "px");
  }
  window.addEventListener("resize", fitPill);
  if (window.ResizeObserver) new ResizeObserver(fitPill).observe(document.querySelector(".topbar-actions"));
  setTimeout(fitPill, 0); setTimeout(fitPill, 1500);

  /* routing */
  function parse() {
    var h = location.hash.replace(/^#/, "") || "/";
    var q = h.indexOf("?");
    var path = q >= 0 ? h.slice(0, q) : h;
    var params = new URLSearchParams(q >= 0 ? h.slice(q + 1) : "");
    return { path: path, params: params };
  }
  setTimeout(function () { paintNav(); }, 0);
  function go(path, params, replace) {
    var qs = params ? params.toString() : "";
    var target = "#" + path + (qs ? "?" + qs : "");
    if (replace) history.replaceState(null, "", target); else location.hash = target;
    render(); paintNav();
  }

  /* index */
  var PAPERS = [], TOPICALS = [], BY_ID = {};
  function index() {
    PAPERS = DATA.papers.map(function (r) {
      return { id: r[0], kind: "paper", subject: r[1], code: r[2], year: r[3], session: r[4], component: r[5], variant: r[6], qp: r[7], ms: r[8], extra: r[9] || [] };
    });
    TOPICALS = DATA.topicals.map(function (r) {
      return { id: r[0], kind: "topical", subject: r[1], code: r[2], component: r[3], topic: r[4], name: r[5], questions: r[6], years: r[7], qp: r[8] };
    });
    PAPERS.concat(TOPICALS).forEach(function (p) { BY_ID[p.id] = p; });
  }
  function paperNo(p) { return String(p.component) + (p.variant == null ? "" : p.variant); }

  var BOOK = { cs: "#B9A6E8", biology: "#8FD06A", chemistry: "#7FA9F0", physics: "#5FD0A4", maths: "#F0AA45" };
  function bookColor(key) { return BOOK[key.replace(/^ig-/, "")] || "var(--forest)"; }

  /* shortcuts to the tools students miss when they only browse papers */
  function quickRow() {
    var ICON = { mock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>', sheet: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>', mcq: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>', grade: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-5"/>', off: '<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/>' };
    var go = function (href, key, title, sub) { return '<a class="quick-item q-' + key + '" href="' + href + '"><span class="q-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + ICON[key] + '</svg></span><span class="q-txt"><b>' + title + '</b><span>' + sub + '</span></span></a>'; };
    return '<nav class="quick" aria-label="Tools">' + go("#/account", "mock", "Take a timed mock", "A real paper against the clock") + go("#/worksheet", "sheet", "Make a worksheet", "Mix topics and years into one PDF") +
      go("#/practice", "mcq", "Practise multiple choice", "Marked as you answer") + go("#/grades", "grade", "Grade calculator", "Real Cambridge thresholds") + (window.BE_offline && window.BE_offline.ok ? go("#/saved", "off", "Save a subject offline", "Revise with no internet") : '') + '</nav>';
  }
  /* "Download it your way": the download choices most students never find, shown on the home page with a tiny picture of
     each (question pages Q, mark scheme pages M), and a button into the biggest topic of their own subject */
  function downloadWays(lv, forced) {
    var s = shelfSubject(lv, forced); if (!s) return "";
    var top = TOPICALS.filter(function (t) { return t.subject === s.key && (DATA.years || {})[t.id]; }).sort(function (a, b) { return (b.questions || 0) - (a.questions || 0); })[0];
    if (!top) return "";
    function stack(kind) {
      var pages = kind === "both" ? ["q", "m", "q", "m"] : kind === "q" ? ["q", "q", "q", "q"] : ["m", "m", "m", "m"];
      return '<span class="dw-stack" aria-hidden="true">' + pages.map(function (p, i) { return '<i class="dw-page dw-' + p + '" style="--i:' + i + '"><b>' + (p === "q" ? "Q" : "MS") + '</b><s></s><s></s><s></s></i>'; }).join("") + '</span>';
    }
    var ways = [["both", "Questions + mark schemes", "Each question followed by its marking, ready to check yourself."], ["q", "Questions only", "A clean paper to sit like the real exam."], ["m", "Mark schemes only", "Just the answers, to mark a paper you already did."]];
    return '<section class="dw panel" aria-labelledby="dwTitle"><div class="dw-head"><div><p class="label-caps dw-eyebrow">Free with every topic</p><h2 id="dwTitle" class="dw-title">Download it your way</h2>' +
      '<p class="dw-sub">Pick any years of a topic and get them as <b>one PDF</b>, newest first, numbered from 1, with a cover page.</p></div>' +
      '<a class="mini primary dw-go" href="#/topic/' + top.id + '">Try it on ' + esc(baseName(top)) + '</a></div>' +
      '<div class="dw-grid">' + ways.map(function (w) { return '<a class="dw-way" href="#/topic/' + top.id + '">' + stack(w[0]) + '<b>' + w[1] + '</b><span>' + w[2] + '</span></a>'; }).join("") + '</div>' +
      '<p class="dw-more"><span>Also: tick years as done, make a worksheet from several topics, or practise multiple choice online with instant marking.</span><a href="#/worksheet">Worksheet maker</a><a href="#/practice">Practice</a>' + (window.BE_offline && window.BE_offline.ok ? '<a href="#/saved?s=' + s.key + '">Save a whole subject offline</a>' : '') + '</p></section>';
  }
  /* topic shelf: the biggest topics (most questions) of the student's subject, as 3D book covers.
     Swipe, arrows or the side covers move it; the front cover opens the topic. */
  function shelfSubject(lv, forced) {
    if (forced) return forced;   // on a subject's page the shelf always shows that subject
    var pick = subj(store("be-shelf")); if (pick && levelOf(pick) === lv) return pick;   // the subject chosen on the shelf itself
    var last = new URLSearchParams(store("be-last") || "").get("subject"), s = subj(last);
    if (s && levelOf(s) === lv) return s;
    return DATA.subjects.filter(function (x) { return levelOf(x) === lv; })[0] || null;
  }
  /* 3.4 topic record wall (replaces the 3D book shelf): every topic of the subject stands on a shelf as a record spine.
     Pointing at a spine lifts it; choosing one sends it flying up onto the wall, where its sleeve hangs and the disc slides
     out from behind it under a tonearm. The sleeve, the disc and "Open topic" open the topic. Sleeve art is drawn in CSS
     from the topic itself (number, paper, a pattern picked from its name), so every topic has its own cover. */
  var RW_INKS = [["#f08a3c", "#1d4ed8"], ["#e5484d", "#f5d90a"], ["#12a594", "#0b3d3a"], ["#8e4ec6", "#ffb224"], ["#3e63dd", "#ff6369"], ["#d6409f", "#1f2937"],
    ["#46a758", "#fef3c7"], ["#f76b15", "#0c4a6e"], ["#0090ff", "#fde68a"], ["#e54666", "#134e4a"], ["#ffc53d", "#5b21b6"], ["#29a383", "#7c2d12"]];
  var RW_SPINES = ["#c2410c", "#0f766e", "#1d4ed8", "#a21caf", "#ca8a04", "#15803d", "#be123c", "#4338ca", "#0e7490", "#b45309", "#6d28d9", "#9f1239", "#047857", "#1e40af", "#a16207", "#334155"];
  function rwHash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rwList(s) {
    var seen = {};
    return TOPICALS.filter(function (t) { return t.subject === s.key; }).map(function (t) {
      var g = topicGroup(t), q = g.reduce(function (a, x) { return a + (x.questions || 0); }, 0);
      var years = topicRows(g).map(function (r) { return r.year; }).filter(Boolean);
      return { t: g[0], q: q, key: g[0].component + "|" + baseName(t), span: years.length ? Math.min.apply(null, years) + "–" + Math.max.apply(null, years) : (t.years || "") };
    }).filter(function (x) { if (seen[x.key]) return false; seen[x.key] = 1; return true; })
      .sort(function (a, b) { return String(a.t.component).localeCompare(String(b.t.component), undefined, { numeric: true }) || String(a.t.topic || "").localeCompare(String(b.t.topic || ""), undefined, { numeric: true }); })
      .slice(0, 60);
  }
  function rwSleeve(s, x, i) {   // the cover: two inks, a pattern, the topic number big, the paper on a band down the side
    var t = x.t, h = rwHash(t.id + baseName(t)), ink = RW_INKS[h % RW_INKS.length], pat = (h >> 4) % 4, num = String(t.topic || i + 1);
    return '<span class="rw-art p' + pat + '" style="--a1:' + ink[0] + ';--a2:' + ink[1] + '" aria-hidden="true">' +
      '<span class="rw-art-num n' + Math.min(3, num.length) + '">' + esc(num) + '</span>' +
      '<span class="rw-art-band" style="--bl:' + Math.max(8, baseName(t).length) + '"><b>' + esc(baseName(t)) + '</b><small>' + esc(groupName(s, t.component).replace(/\s*\(.*\)$/, "")) + '</small></span>' +
      '<span class="rw-art-tag">BeforeExams · ' + esc(s.name) + '</span></span>';
  }
  /* 3.4 topic carousel: GrandZone's glassy cover-flow, without pictures. The front poster in the middle, its
     neighbours turned away behind glass, the light behind it in the front poster's colour. Arrows, play/pause,
     dots, drag, wheel, keys and autoplay (pauses on hover, focus, off screen, and with reduced motion).
     The front poster opens a preview with the way into the topic. */
  var CF_HUES = [32, 160, 265, 200, 340, 120, 15, 290, 185, 55];
  var CF_SVG = { prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>', next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>', play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M8 5.5v13l11-6.5z"/></svg>' };
  function cfPoster(x, big) {
    return '<div class="cf-poster' + (big ? ' is-big' : '') + '" style="--h:' + x.hue + '">' +
      '<div class="cf-poster-top"><span>' + esc(x.paper) + '</span><span title="' + x.q + ' questions">' + x.q + ' Qs</span></div>' +
      '<div class="cf-poster-cc n' + Math.min(3, x.num.length) + (x.num.indexOf(".") > -1 ? ' dot' : '') + '" aria-hidden="true">' + esc(x.num) + '</div>' +
      '<div class="cf-poster-bottom"><b>' + esc(x.title) + '</b><span>' + esc(x.span || "All years") + '</span></div></div>';
  }
  function shelfRow(lv, forced) {
    var s = shelfSubject(lv, forced); if (!s) return "";
    var seen = {}, list = TOPICALS.filter(function (t) { return t.subject === s.key; }).map(function (t) {
      var g = topicGroup(t), q = g.reduce(function (a, x) { return a + (x.questions || 0); }, 0);
      return { t: g[0], q: q, key: g[0].component + "|" + baseName(t) };
    }).filter(function (x) { if (seen[x.key]) return false; seen[x.key] = 1; return true; })
      .sort(function (a, b) { return b.q - a.q; }).slice(0, 9);
    if (list.length < 3) return "";
    var cards = list.map(function (x, i) {
      var t = x.t, years = topicRows(topicGroup(t)).map(function (r) { return r.year; }).filter(Boolean);
      return { id: t.id, q: x.q, num: String(t.topic || i + 1), title: baseName(t), paper: groupName(s, t.component).replace(/\s*\(.*\)$/, ""),
        span: years.length ? Math.min.apply(null, years) + "–" + Math.max.apply(null, years) : (t.years || ""), hue: CF_HUES[i % CF_HUES.length] };
    });
    var tabs = DATA.subjects.filter(function (x) { return levelOf(x) === lv; }).map(function (x) {
      return '<button type="button" class="shelf-subj" data-shelf-subj="' + esc(x.key) + '" aria-pressed="' + (x.key === s.key) + '" style="--sc:' + bookColor(x.key) + '">' + esc(x.name) + '</button>';
    }).join("");
    var n = cards.length;
    return '<section class="shelf cf-sec" aria-label="Biggest topics in ' + esc(s.name) + '"><div class="shelf-head"><h2 class="recent-title">Biggest topics in ' + LEVEL_NAME[levelOf(s)] + ' ' + esc(s.name) + '</h2></div>' +
      '<div class="shelf-subjs" role="group" aria-label="Subject">' + tabs + '</div>' +
      '<div class="cf" role="region" aria-roledescription="carousel" aria-label="Biggest topics" tabindex="-1" style="--hue:' + cards[0].hue + '">' +
      '<script type="application/json" class="cf-data">' + JSON.stringify(cards).replace(/</g, "\\u003c") + '</script>' +
      '<div class="cf-stage">' + cards.map(function (c, i) {
        return '<div class="cf-card" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' of ' + n + '" data-i="' + i + '" style="--h:' + c.hue + '">' +
          '<button type="button" class="cf-hit" aria-label="' + esc(c.title) + '"></button>' + cfPoster(c) + '</div>';
      }).join("") + '</div>' +
      '<div class="cf-bar"><div class="cf-now" aria-live="polite"><span class="cf-thumb" aria-hidden="true"></span><span class="cf-now-text"><b></b><small></small></span></div>' +
      '<div class="cf-ctrl"><button type="button" class="cf-btn" data-cf="-1" aria-label="Previous topic">' + CF_SVG.prev + '</button>' +
      '<button type="button" class="cf-btn is-main" data-cf-play aria-label="Pause" aria-pressed="true">' + CF_SVG.pause + '</button>' +
      '<button type="button" class="cf-btn" data-cf="1" aria-label="Next topic">' + CF_SVG.next + '</button></div>' +
      '<div class="cf-dots" aria-hidden="true">' + cards.map(function () { return "<span></span>"; }).join("") + '</div></div>' +
      '</div></section>';
  }
  /* opening a topic from the carousel: the poster swings open like a book cover, the pages grow to fill the screen, then the topic page appears */
  function openBook(card, c) {
    var href = "#/topic/" + c.id;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { location.hash = href.slice(1); return; }
    var r = card.getBoundingClientRect();
    var o = document.createElement("div"); o.className = "book-open cf-book"; o.setAttribute("aria-hidden", "true");
    o.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;--c1:oklch(.66 .18 " + c.hue + ");--c2:oklch(.3 .1 " + c.hue + ")";
    o.innerHTML = '<div class="bo-pages"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="bo-cover">' + card.querySelector(".cf-poster").outerHTML + '</div>';
    document.body.appendChild(o);
    o.style.setProperty("--tx", (innerWidth / 2 - (r.left + r.width / 2)) + "px"); o.style.setProperty("--ty", (innerHeight / 2 - (r.top + r.height / 2)) + "px");
    o.style.setProperty("--s", Math.max(innerWidth / r.width, innerHeight / r.height) * 1.05);
    void o.offsetWidth; o.classList.add("is-open");
    setTimeout(function () { location.hash = href.slice(1); }, 880);
    setTimeout(function () { o.classList.add("is-done"); setTimeout(function () { o.remove(); }, 400); }, 1020);
  }
  function bindShelf() {
    var root = app.querySelector(".cf"); if (!root) return;
    app.querySelectorAll("[data-shelf-subj]").forEach(function (t) {
      t.addEventListener("click", function () {
        if (t.getAttribute("aria-pressed") === "true") return;
        store("be-shelf", t.dataset.shelfSubj);
        var here = parse().params; if (here.get("subject")) { here.set("subject", t.dataset.shelfSubj); location.hash = "#/?" + here.toString(); return; }   // on a subject page the whole page follows the chip
        var sec = app.querySelector(".shelf"), tmp = document.createElement("div");
        tmp.innerHTML = shelfRow(levelOf(subj(t.dataset.shelfSubj))); var next = tmp.firstElementChild; if (!next) return;
        next.classList.add("is-swapping"); sec.replaceWith(next); bindShelf();
        var btn = next.querySelector('[data-shelf-subj="' + t.dataset.shelfSubj + '"]'); if (btn) btn.focus();
      });
    });
    var cards = JSON.parse(root.querySelector(".cf-data").textContent), n = cards.length, at = 0;
    var els = [].slice.call(root.querySelectorAll(".cf-card")), dots = [].slice.call(root.querySelectorAll(".cf-dots span"));
    var stage = root.querySelector(".cf-stage"), playBtn = root.querySelector("[data-cf-play]");
    var calm = matchMedia("(prefers-reduced-motion: reduce)"), playing = !calm.matches, hover = false, seen = false;
    function place() {
      els.forEach(function (el, i) {
        var off = i - at; if (off > n / 2) off -= n; if (off < -n / 2) off += n;
        var abs = Math.abs(off);
        el.style.setProperty("--off", off); el.style.setProperty("--abs", abs); el.style.zIndex = String(10 - abs);
        el.classList.toggle("is-active", off === 0);
        if (abs > 2) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
        var hit = el.querySelector(".cf-hit"); hit.tabIndex = abs > 2 ? -1 : 0;
        hit.setAttribute("aria-label", (off === 0 ? "Open topic: " : "") + cards[i].title);
        if (off !== 0) untilt(el);
      });
      var c = cards[at];
      root.style.setProperty("--hue", c.hue);
      var th = root.querySelector(".cf-thumb"); th.style.setProperty("--h", c.hue); th.textContent = c.num;
      root.querySelector(".cf-now-text b").textContent = c.title;
      root.querySelector(".cf-now-text small").textContent = c.q + " questions · " + (c.span || "All years");
      dots.forEach(function (d, i) { d.classList.toggle("on", i === at); });
    }
    function go(i) { at = ((i % n) + n) % n; place(); }
    function setPlay(p) { playing = p; playBtn.innerHTML = p ? CF_SVG.pause : CF_SVG.play; playBtn.setAttribute("aria-label", p ? "Pause" : "Play"); playBtn.setAttribute("aria-pressed", String(p)); }
    setPlay(playing);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }, { threshold: .2 }).observe(root); else seen = true;
    var timer = setInterval(function () {
      if (!document.body.contains(root)) { clearInterval(timer); return; }
      if (playing && !hover && seen && !document.hidden) go(at + 1);
    }, 5200);
    root.addEventListener("mouseenter", function () { hover = true; }); root.addEventListener("mouseleave", function () { hover = false; });
    root.addEventListener("focusin", function () { hover = true; }); root.addEventListener("focusout", function () { hover = false; });
    root.querySelectorAll("[data-cf]").forEach(function (b) { b.addEventListener("click", function () { go(at + +b.dataset.cf); }); });
    playBtn.addEventListener("click", function () { setPlay(!playing); });
    root.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(at + 1); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(at - 1); }
    });
    /* wheel or trackpad over the cards moves only the cards: one card per notch, with a short pause */
    var acc = 0, lockedUntil = 0;
    stage.addEventListener("wheel", function (e) {
      if (e.ctrlKey) return;
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (!d) return;
      e.preventDefault();
      var now = performance.now(); if (now < lockedUntil) return;
      acc += e.deltaMode === 1 ? d * 16 : d; if (Math.abs(acc) < 40) return;
      var dir = acc > 0 ? 1 : -1; acc = 0; lockedUntil = now + 320; go(at + dir);
    }, { passive: false });
    var drag = null;
    stage.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, moved: false }; });
    stage.addEventListener("pointermove", function (e) {
      if (drag) { var dx = e.clientX - drag.x; if (Math.abs(dx) > 48) { go(at + (dx < 0 ? 1 : -1)); drag = { x: e.clientX, moved: true }; } }
      var el = e.target.closest(".cf-card.is-active"); if (el) tilt(el, e); 
    });
    stage.addEventListener("pointerup", function () { setTimeout(function () { drag = null; }, 0); });
    stage.addEventListener("pointercancel", function () { drag = null; });
    stage.addEventListener("pointerout", function (e) { var el = e.target.closest(".cf-card.is-active"); if (el && !el.contains(e.relatedTarget)) untilt(el); });
    stage.addEventListener("click", function (e) {
      var hit = e.target.closest(".cf-hit"); if (!hit) return;
      if (drag && drag.moved) return;
      var i = +hit.parentNode.dataset.i;
      if (i === at) { e.preventDefault(); openBook(hit.parentNode, cards[i]); } else go(i);
    });
    /* the front card follows the mouse: a small 3D tilt, a glare under the cursor, the layers in parallax */
    function tilt(el, e) {
      if (e.pointerType !== "mouse" || calm.matches) return;
      var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--rx", ((.5 - y) * 24).toFixed(2) + "deg"); el.style.setProperty("--ry", ((x - .5) * 28).toFixed(2) + "deg");
      el.style.setProperty("--gx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
      el.style.setProperty("--px", ((x - .5) * 2).toFixed(3)); el.style.setProperty("--py", ((y - .5) * 2).toFixed(3));
    }
    function untilt(el) { ["--rx", "--ry", "--gx", "--gy", "--px", "--py"].forEach(function (p) { el.style.removeProperty(p); }); }
    place();
  }
  /* 3.4 home hero: the record room (replaces the scroll film of papers lifting out of a book).
     A sunlit room: a window, an armchair, a turntable on a low cabinet, and a floating shelf of records.
     Step 1, the level: two sleeves hang on the wall, IGCSE and AS & A Level; pointing at one slides its disc out.
     Step 2, the subject: the chosen level's subjects stand on the shelf as record spines. Pointing at one lifts it;
     choosing it sends it flying up onto the wall, its disc slides out and spins under the tonearm, and the page
     glides down to that subject's topics and papers. Sleeve art is drawn in CSS: no image files. */
  var heroLv = null, heroStage = null;
  var LV_INK = { ig: ["#e0a25e", "#2a1a0c"], al: ["#5cc39c", "#0c2a20"] };
  function rrArt(c1, c2, pat, big, title, small, tag) {
    return '<span class="rw-art p' + pat + '" style="--a1:' + c1 + ';--a2:' + c2 + '" aria-hidden="true">' +
      '<span class="rw-art-num n' + Math.min(4, Math.max(1, String(big).length)) + '">' + esc(big) + '</span>' +
      '<span class="rw-art-band" style="--bl:' + Math.max(8, title.length) + '"><b>' + esc(title) + '</b><small>' + esc(small) + '</small></span>' +
      '<span class="rw-art-tag">' + esc(tag) + '</span></span>';
  }
  function subjCount(key) {
    var p = 0, t = 0;
    PAPERS.forEach(function (x) { if (x.subject === key) p++; });
    TOPICALS.forEach(function (x) { if (x.subject === key) t++; });
    return { papers: p, topicals: t };
  }
  function subjArt(s) {
    var c = bookColor(s.key), h = rwHash(s.key), n = subjCount(s.key);
    return rrArt(c, ["#1d2b53", "#3a1f0f", "#14352c", "#3b1d4a", "#40210d"][h % 5], h % 4, s.code || "", s.name, n.papers + " papers", "BeforeExams · " + LEVEL_NAME[levelOf(s)]);
  }
  function lvArt(k) {
    var n = DATA.subjects.filter(function (s) { return levelOf(s) === k && !s.comingSoon; }).length;
    return rrArt(LV_INK[k][0], LV_INK[k][1], k === "ig" ? 2 : 0, k === "ig" ? "IG" : "AL", LEVEL_NAME[k], n + " subjects", "Cambridge International");
  }
  var RR_DISC = '<span class="rw-disc" aria-hidden="true"><span class="rw-label"><b></b></span></span>';
  var RR_ARM = '<svg class="rw-arm" viewBox="0 0 60 150" aria-hidden="true"><circle cx="44" cy="14" r="11"/><circle cx="44" cy="14" r="4" class="rw-arm-hub"/><path d="M44 14 L40 112 L26 136"/><rect x="18" y="130" width="14" height="10" rx="2" transform="rotate(-30 25 135)"/></svg>';
  function heroWall(want) {
    var slot = document.getElementById("heroWall"); if (!slot || !DATA || !DATA.subjects) return;
    var lv = want === "" ? null : (want || heroLv);   // nothing is remembered between visits: every page load starts at step 1
    var stage = lv ? "subject" : "level";
    if (slot.firstChild && lv === heroLv && stage === heroStage) return;
    var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    /* remember where everything stands now, so after the change each piece can glide to its new place (FLIP) */
    var was = null, oldSec = slot.firstChild;
    if (oldSec && oldSec.classList && !calm) {
      was = { spines: {}, rec: null, head: null, h: oldSec.offsetHeight, fromLv: heroLv };
      oldSec.querySelectorAll("[data-rr-subj]").forEach(function (e) { was.spines[e.dataset.rrSubj] = e.getBoundingClientRect(); });
      var oc = oldSec.querySelector(".rr-rec.is-chosen .rw-sleeve") || (lv && oldSec.querySelector('[data-rr-lv="' + lv + '"] .rw-sleeve')) || oldSec.querySelector(".rr-one .rw-sleeve");
      if (oc) was.rec = oc.getBoundingClientRect();
      var oh = oldSec.querySelector(".rwh-head"); if (oh) was.head = oh.getBoundingClientRect();
    }
    heroLv = lv; heroStage = stage;
    var room = '<div class="rr-window" aria-hidden="true"><i></i><i></i><i></i></div><div class="rr-beams" aria-hidden="true"></div>' +
      '<div class="rr-chair" aria-hidden="true"><i></i></div>' +
      '<div class="rr-cab" aria-hidden="true"><span class="rr-tt"><i class="rr-plat"></i><i class="rr-tarm"></i></span><span class="rr-plant"><i></i><i></i><i></i></span></div>' +
      '<span class="rr-fp" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>';
    var subs = lv ? DATA.subjects.filter(function (s) { return levelOf(s) === lv && !s.comingSoon; }) : [];
    var html = '<section class="rr" data-stage="' + stage + '" aria-label="Choose your level and subject">' + room +
      '<div class="rr-top"><span class="rr-step">' + (stage === "level" ? "Step 1 of 2" : "Step 2 of 2") + '</span>' +
        '<span class="rr-ask" aria-live="polite">' + (stage === "level" ? "Pick your level" : "Pick your " + esc(LEVEL_NAME[lv]) + " subject") + '</span>' +
        (stage === "subject" ? '<button type="button" class="rr-back" data-rr-back>&larr; Change level</button>' : '') + '</div>' +
      '<div class="rr-info"></div>';
    if (stage === "level") {
      html += '<div class="rr-wall rr-two">' + ["ig", "al"].map(function (k, i) {
        var nn = DATA.subjects.filter(function (s) { return levelOf(s) === k && !s.comingSoon; }).length;
        return '<button type="button" class="rr-rec" data-rr-lv="' + k + '" style="--d:' + i + '" aria-label="' + LEVEL_NAME[k] + '">' +
          RR_DISC.replace("<b></b>", "<b>" + (k === "ig" ? "IG" : "AL") + "</b>").replace('class="rw-disc"', 'class="rw-disc" style="--lb:' + LV_INK[k][0] + '"') +
          '<span class="rw-sleeve">' + lvArt(k) + '</span><span class="rr-cap"><b>' + LEVEL_NAME[k] + '</b><small>' + nn + ' subjects</small></span></button>';
      }).join("") + '</div>';
    } else {
      html += '<div class="rr-wall rr-one"><div class="rw-stage"><button type="button" class="rw-rec" data-rr-back aria-label="Change level" title="Change level">' + RR_DISC + '<span class="rw-sleeve"></span></button>' + RR_ARM + '</div></div>' +
        '<div class="rw-now rr-now"><span class="rw-now-art" aria-hidden="true"></span><span class="rw-now-txt"><b></b><small></small></span></div>';
    }
    function spineHTML(s, i) {
      var n = subjCount(s.key);
      return '<button type="button" class="rr-spine" data-rr-subj="' + esc(s.key) + '" style="--sp:' + bookColor(s.key) + ';--i:' + i + ';--hv:' + (rwHash(s.key) % 4) + '" aria-label="' + esc(LEVEL_NAME[levelOf(s)] + " " + s.name) + '">' +
        '<span class="rr-spine-t' + (s.name.length > 9 ? ' long' : '') + '" aria-hidden="true">' + esc(s.name) + '</span><span class="rr-spine-c" aria-hidden="true">' + esc(s.code || "") + '</span>' +
        '<span class="rw-tip" aria-hidden="true"><b>' + esc(s.name) + '</b> · ' + (stage === "level" ? LEVEL_NAME[levelOf(s)] : n.papers + " papers · " + n.topicals + " topic sets") + '</span></button>';
    }
    var groups = stage === "level" ? ["ig", "al"].map(function (k) { return { k: k, list: DATA.subjects.filter(function (s) { return levelOf(s) === k && !s.comingSoon; }) }; }) : [{ k: lv, list: subs }], idx = 0;
    html += '<div class="rr-shelf"><div class="rr-spines">' + groups.map(function (g) {
      return '<div class="rr-group"><div class="rr-row">' + g.list.map(function (s) { return spineHTML(s, idx++); }).join("") + '</div>' +
        (stage === "level" ? '<span class="rr-tag">' + LEVEL_NAME[g.k] + '</span>' : '') + '</div>';
    }).join("") + '</div></div><div class="rr-floor" aria-hidden="true"></div></section>';
    var head = document.querySelector(".rwh-head");   // the page's own headline, numbers and buttons live on the room's left wall
    if (head && slot.contains(head)) head.parentNode.removeChild(head);
    slot.innerHTML = html;
    var sec = slot.firstChild;
    if (head) { head.classList.remove("wrap"); sec.querySelector(".rr-info").appendChild(head); document.querySelector(".rwh").classList.add("has-room"); }
    if (was && sec.animate) {
      sec.classList.add("rr-flip", "is-in");
      var EASE = "cubic-bezier(.2, .8, .2, 1)", fresh = 0;
      var flip = function (el, from, dur, delay) {   // play the element from its old box to its new one
        var to = el.getBoundingClientRect(); if (!to.width || !to.height) return;
        var dx = from.left - to.left, dy = from.bottom - to.bottom, sx = from.width / to.width, sy = from.height / to.height;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < .01 && Math.abs(sy - 1) < .01) return;
        el.style.transformOrigin = "0 100%";
        el.animate([{ transform: "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")" }, { transform: "none" }], { duration: dur, delay: delay || 0, easing: EASE, fill: "backwards" })
          .finished.then(function () { el.style.transformOrigin = ""; }, function () {});
      };
      sec.animate([{ height: was.h + "px" }, { height: sec.offsetHeight + "px" }], { duration: 620, easing: EASE });
      sec.querySelectorAll("[data-rr-subj]").forEach(function (e, i) {
        var from = was.spines[e.dataset.rrSubj];
        if (from) flip(e, from, 720, i * 25);
        else e.animate([{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: 260 + (fresh++) * 55, easing: EASE, fill: "backwards" });
      });
      var nr = sec.querySelector(".rr-one .rw-sleeve") || (was.fromLv && sec.querySelector('[data-rr-lv="' + was.fromLv + '"] .rw-sleeve'));
      if (nr && was.rec) flip(nr, was.rec, 700);
      sec.querySelectorAll(".rr-rec").forEach(function (b) { if (!nr || !b.contains(nr)) b.animate([{ opacity: 0, transform: "translateY(18px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: 300, easing: EASE, fill: "backwards" }); });
      var nh = sec.querySelector(".rwh-head"); if (nh && was.head) flip(nh, was.head, 620);
      [".rr-top", ".rr-now"].forEach(function (q) { var el = sec.querySelector(q); if (el) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 320, fill: "backwards" }); });
      setTimeout(function () { sec.classList.remove("rr-flip"); }, 1100);
    }
    requestAnimationFrame(function () { sec.classList.add("is-in"); }); setTimeout(function () { sec.classList.add("is-in"); }, 60);
    function chooseLevel(k, btn) {
      if (btn) btn.classList.add("is-chosen");
      if (!calm) sec.querySelectorAll("[data-rr-subj]").forEach(function (e, i) {
        if (levelOf(subj(e.dataset.rrSubj)) === k) return;
        e.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(40px) rotate(" + (i % 2 ? 6 : -6) + "deg)" }], { duration: 420, delay: (i % 5) * 35, easing: "cubic-bezier(.5, 0, .75, 0)", fill: "forwards" });
        var tg = e.closest(".rr-group").querySelector(".rr-tag"); if (tg) tg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
      });
      setTimeout(function () {
        heroWall(k);
        if (window.BE_setLevel) window.BE_setLevel(k, true);   // the library below follows
        var nb = document.querySelector(".rr-spine"); if (nb && btn) nb.focus({ preventScroll: true });
      }, calm ? 0 : 520);
    }
    sec.querySelectorAll("[data-rr-lv]").forEach(function (b) { b.addEventListener("click", function () { chooseLevel(b.dataset.rrLv, b); }); });
    sec.querySelectorAll("[data-rr-back]").forEach(function (back) {   // the Change level button, and the level's record on the wall
      back.addEventListener("click", function () { heroWall(""); var f = document.querySelector("[data-rr-lv]"); if (f) f.focus({ preventScroll: true }); });
    });
    var wall = sec, sleeve = sec.querySelector(".rr-one .rw-sleeve"), disc = sec.querySelector(".rr-one .rw-disc"), busy = 0;
    function show(s, label) {   // the chosen (or waiting) record on the wall
      if (!sleeve) return;
      sleeve.innerHTML = s ? subjArt(s) : lvArt(lv);
      sec.querySelector(".rw-now-art").innerHTML = s ? subjArt(s) : lvArt(lv);
      disc.style.setProperty("--lb", s ? bookColor(s.key) : LV_INK[lv][0]); disc.querySelector("b").textContent = s ? (s.code || "") : (lv === "ig" ? "IG" : "AL");
      sec.querySelector(".rw-now-txt b").textContent = s ? s.name : LEVEL_NAME[lv];
      sec.querySelector(".rw-now-txt small").textContent = label;
      sec.querySelector(".rr-now").classList.toggle("is-empty", !s);
      sec.style.setProperty("--glow", s ? bookColor(s.key) : LV_INK[lv][0]);
    }
    function out() { wall.classList.remove("is-out"); void wall.offsetWidth; wall.classList.add("is-out"); }
    if (stage === "subject") {
      show(null, "Waiting for a subject");
      out();
    }
    sec.querySelectorAll("[data-rr-subj]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = subj(b.dataset.rrSubj); if (!s) return;
        if (stage === "level") { chooseLevel(levelOf(s), null); return; }   // a spine in step 1 picks its level and subject at once
        var tok = ++busy;
        sec.querySelectorAll("[data-rr-subj]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        var go = function () {   // open the subject, then glide down to its topics and papers once they are on the page
          if (tok !== busy || !window.BE_openSubject) return;
          window.BE_openSubject(s.key);
          var tries = 0, land = function () {
            var el = document.querySelector(".section-head");
            if (el && !document.querySelector("#app .sk-page")) { var y = el.getBoundingClientRect().top + scrollY - 78; if (Math.abs(scrollY - y) > 40) window.scrollTo({ top: y, behavior: calm ? "auto" : "smooth" }); return; }
            if (++tries < 40) setTimeout(land, 80);
          };
          setTimeout(land, 120);
        };
        if (calm || !b.animate) { show(s, "Now opening"); out(); setTimeout(go, 300); return; }
        wall.classList.remove("is-out"); wall.classList.add("is-swap");
        var a = b.getBoundingClientRect(), r = sleeve.getBoundingClientRect(), g = document.createElement("div");   // the spine flies up and becomes the sleeve
        g.className = "rw-fly"; g.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;--sp:" + bookColor(s.key);
        document.body.appendChild(g);
        var anim = g.animate([{ transform: "translate(" + (a.left - r.left) + "px," + (a.top - r.top) + "px) scale(" + (a.width / r.width) + "," + (a.height / r.height) + ")" }, { transform: "translate(0,0) scale(1)" }],
          { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)" });
        setTimeout(function () { if (tok === busy) show(s, "Now opening · " + subjCount(s.key).papers + " papers"); }, 280);
        var done = function () { if (!g.parentNode) return; g.remove(); if (tok !== busy) return; wall.classList.remove("is-swap"); out(); setTimeout(go, 750); };
        anim.onfinish = done; setTimeout(done, 1000);   // a page in the background may not run the animation
      });
    });
  }
  /* a teacher's joke for AS & A Level Biology students: the daily hours go up by one every day */
  function bioMeme() {
    var prof = window.BE_study && window.BE_study.profile(), subs = (prof && prof.subjects) || [];
    if (subs.indexOf("biology") < 0) return '';
    var start = store("be-bio-start"), today = new Date().toISOString().slice(0, 10);
    if (!start) { start = today; store("be-bio-start", start); }
    var h = 2 + Math.max(0, Math.round((Date.parse(today) - Date.parse(start)) / 864e5));
    return '<p class="bio-meme"><span aria-hidden="true">🧬</span> ' + (h <= 24 ? 'Every day you have to study biology for at least <b>' + h + ' hours</b>.' : 'Every day you have to study biology for at least <b>24 hours</b>. There are no more hours left. Sleep is optional.') + '</p>';
  }
  /* an unfinished practice round (marks kind "session", saved by practice.js as the student answers): a big card at the top to carry on */
  function resumeCard() {
    var M = window.BE_marks; if (!M) return '';
    var off = +store("be-resume-off") || 0;   // 3.41: Not now puts away every unfinished round; only a round answered in after that comes back
    var r = M.list("session").filter(function (m) { return m.d && !m.d.done && m.d.href && m.d.answered && m.d.answered < m.d.total && Date.now() - m.t < 30 * 864e5 && m.t > off; })[0];
    if (!r) return '';
    var d = r.d, left = d.total - d.answered, pc = Math.round(d.answered / d.total * 100), miss = (d.miss || []).length, x = subj(d.subject);
    return '<section class="resume panel" id="resumeCard" aria-labelledby="resumeTitle" data-glow="' + esc(String(d.subject || "site").replace(/^ig-/, "")) + '">' +
      '<div class="resume-main"><p class="label-caps resume-eyebrow">Unfinished practice</p><h2 class="resume-title" id="resumeTitle">Continue where you left off</h2>' +
      '<p class="resume-what"><b>' + esc(d.name || "Practice") + '</b>' + (x ? ' · ' + esc((x.level === "ig" ? "IGCSE " : "A Level ") + x.name) : '') + '</p>' +
      '<div class="pc-bar" role="progressbar" aria-label="Questions answered" aria-valuemin="0" aria-valuemax="' + d.total + '" aria-valuenow="' + d.answered + '"><i style="width:' + Math.max(pc, 2) + '%"></i></div>' +
      '<p class="resume-figs"><span><b>' + d.answered + '</b> of ' + d.total + ' answered</span><span><b>' + d.right + '</b> correct</span>' + (miss ? '<span><b>' + miss + '</b> ' + (miss === 1 ? 'mistake' : 'mistakes') + '</span>' : '') + '</p></div>' +
      '<div class="resume-actions"><a class="mini primary resume-go" href="' + esc(d.href) + '">Continue · ' + left + (left === 1 ? ' question' : ' questions') + ' left</a>' +
      '<a class="mini" href="#/account?s=ps-' + esc(r.key) + '">See this round</a><button class="resume-hide" type="button" data-resume-hide="' + esc(r.key) + '">Not now</button></div></section>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-resume-hide]"); if (!b) return;
    store("be-resume-off", String(Date.now())); // every unfinished round stops showing here; they stay in the account
    var c = document.getElementById("resumeCard"); if (c) (c.closest(".resume-top") || c).remove();
  });
  /* the continue card goes above the intro film or comic, so a returning student sees it first */
  function placeResume() {
    var c = document.getElementById("resumeCard"), hero = document.getElementById("hero");
    if (!c || !hero) return;
    var top = document.getElementById("mstory") || hero, slot = document.createElement("div");
    slot.className = "wrap resume-top"; slot.appendChild(c); top.parentNode.insertBefore(slot, top);
  }
  /* the last topics and papers this device opened */
  function recentRow() {
    var seen = {}, list = (window.BE_marks ? window.BE_marks.recent() : []).filter(function (x) {   // older entries have no group: fall back to the title without its year
      var k = x.group || String(x.title).replace(/ · \d{4}$/, ""); if (seen[k]) return false; seen[k] = 1; return true;
    }).slice(0, 4);
    if (!list.length) return '';
    return '<section class="recent" aria-label="Continue where you left off"><div class="recent-head"><h2 class="recent-title">Continue where you left off</h2><button class="mini recent-clear" type="button" id="recentClear">Clear</button></div><div class="recent-list">' +
      list.map(function (r) { return '<a class="panel recent-item" href="' + esc(r.href) + '" data-glow="' + esc(String(r.subject || "site").replace(/^ig-/, "")) + '"><b>' + esc(r.title) + '</b><span>' + esc(r.sub || "") + '</span></a>'; }).join("") + '</div></section>';
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest("#recentClear")) return;
    try { localStorage.removeItem("be-recent"); } catch (x) {}
    var r = document.querySelector(".recent"); if (r) r.remove();
  });
  function libraryView(params) {
    var sKey = params.get("subject");
    var s = subj(sKey);
    document.body.setAttribute("data-glow", s ? s.key.replace(/^ig-/, "") : "site");   // the colour of the subject actually shown (the last subject can be reopened after the router set it)
    var mode = ["papers", "notes", "guide", "trends", "tips"].indexOf(params.get("mode")) >= 0 ? params.get("mode") : "topicals";
    var lv = currentLevel(params);
    store("be-level", lv);
    var html = '<main class="page"><div class="wrap">' +
      '<div class="finder" id="library"><label class="finder-box">' + I.search.replace('width="16" height="16"', 'width="20" height="20"') +
        '<input id="finder" type="search" autocomplete="off" placeholder="Try ' + FINDER_HINTS[hintAt] + '" aria-label="Search all subjects, papers and topics"></label>' +
        '<div class="finder-results" id="finderResults" hidden></div>' + finderChips(lv) + '</div>' + resumeCard() + subjectsBanner(lv) +
      (s ? '' : statStrip()) + (s || !window.BE_news ? '' : window.BE_news.html()) + newYearCard() + (!window.BE_qotd ? '' : window.BE_qotd.html(lv)) + (s ? '' : promoCards(lv)) + downloadWays(lv, s) + (s || !window.BE_about ? '' : window.BE_about.html()) + joinBanner() + bioMeme() + quickRow() + recentRow() + shelfRow(lv, s) +
      '<div class="lib-head"><h2 class="lib-title">Choose a subject</h2>' +
      '<div class="seg level-seg" role="tablist" aria-label="Level">' +
        '<button role="tab" data-level="ig" aria-selected="' + (lv === "ig") + '">IGCSE</button>' +
        '<button role="tab" data-level="al" aria-selected="' + (lv === "al") + '">AS &amp; A Level</button></div></div>' +
      '<div class="subjects">' + DATA.subjects.filter(function (x) { return levelOf(x) === lv; }).sort(function (a, b) {
        var mine = (window.BE_study.profile() || {}).subjects || [];
        return (mine.indexOf(b.key) >= 0) - (mine.indexOf(a.key) >= 0);
      }).map(function (x) {
        var np = PAPERS.filter(function (p) { return p.subject === x.key; }).length;
        var nt = TOPICALS.filter(function (p) { return p.subject === x.key; }).length;
        var nn =(DATA.notes || []).filter(function (n) { return n[0] === x.key; }).length;
        return '<button class="panel subject-card" style="--book:' + bookColor(x.key) + '" data-glow="' + x.key.replace(/^ig-/, "") + '" data-subject="' + x.key + '" aria-pressed="' + (s && s.key === x.key) + '">' +
          '<span class="subject-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + ICONS[x.key.replace(/^ig-/, "")] + '</svg></span>' +
          '<span class="subject-name">' + esc(x.name) + '</span>' +
          '<span class="font-code subject-code">' + esc([].concat(x.legacy, [x.code]).join(" / ")) + '</span>' +
          (x.comingSoon ? '<span class="subject-count">Coming soon</span>' :
            '<span class="subject-nums"><span><b>' + np + '</b> papers</span><span><b>' + nt + '</b> topicals</span>' + (nn ? '<span><b>' + nn + '</b> notes</span>' : '') + '</span>') + '</button>';
      }).join("") + '</div>' +
      '';

    if (!s) {
      var wanted = params.get("mode") ? { papers: "past papers", notes: "revision notes", topicals: "topical questions", guide: "exam guide", trends: "topic trends" }[mode] : "topical questions, past papers and revision notes";
      html += '<div class="hint">' + I.layers + ' Choose a subject to see its ' + wanted + '.</div>';
    } else {
      html += '<section><div class="section-head" style="--sec-book:' + bookColor(s.key) + '"><div><h2>' + esc(s.name) + '</h2><p>' + LEVEL_NAME[levelOf(s)] + ' · Cambridge ' + esc([].concat(s.legacy, [s.code]).join(" and ")) + '</p></div>' +
        '<div class="seg" role="tablist" aria-label="What to practise">' +
        '<button role="tab" data-mode="topicals" aria-selected="' + (mode === "topicals") + '"><span class="tab-long">Topical questions</span><span class="tab-short">Topicals</span></button>' +
        '<button role="tab" data-mode="papers" aria-selected="' + (mode === "papers") + '"><span class="tab-long">Past papers</span><span class="tab-short">Papers</span></button>' +
        '<button role="tab" data-mode="notes" aria-selected="' + (mode === "notes") + '"><span class="tab-long">Revision notes</span><span class="tab-short">Notes</span></button>' +
        '<button role="tab" data-mode="guide" aria-selected="' + (mode === "guide") + '"><span class="tab-long">Exam guide</span><span class="tab-short">Guide</span></button>' +
        '<button role="tab" data-mode="trends" aria-selected="' + (mode === "trends") + '">Trends</button>' +
        '<button role="tab" data-mode="tips" aria-selected="' + (mode === "tips") + '"><span class="tab-long">Examiner tips</span><span class="tab-short">Tips</span></button>' +
        '</div>' + secTools(s) + '</div>' +
        (mode === "topicals" && MCQ_KEYS.indexOf(s.key) >= 0 && promoNew("practice") ? '<a class="off-strip prac-strip" href="#/practice?subject=' + s.key + '"><span class="off-strip-ic" aria-hidden="true">' + PRAC_IC + '</span><span class="off-strip-txt"><b>Practise ' + esc(s.name) + ' multiple choice online</b><span>Real past questions, marked the moment you answer</span></span><span class="off-strip-go">Practise</span></a>' : '') +
        ((mode === "topicals" || mode === "papers") && !s.comingSoon && window.BE_offline && window.BE_offline.ok && promoNew("offline") ? '<a class="off-strip" href="#/saved?s=' + s.key + '"><span class="off-strip-ic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11M7.5 9.5 12 14l4.5-4.5"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg></span><span class="off-strip-txt"><b>Take ' + esc(s.name) + ' offline</b><span>All of it (<span data-offsize="' + s.key + '">…</span>) or only the papers and years you need</span></span><span class="off-strip-go">Choose</span></a>' : '') +
        (mode === "tips" ? '<div id="tipsBox" class="tips">' + BE_skel("doc", "Loading examiner tips…", true) + '</div>' : mode === "trends" ? '<div id="trendsBox" class="trends">' + BE_skel("chart", "Loading trends…", true) + '</div>' : mode === "guide" ? guideView(s) : s.comingSoon && mode !== "notes" ? comingSoon(s) : mode === "topicals" ? topicalsView(s, params) : mode === "papers" ? papersView(s, params) : notesList(s)) + '</section>';
    }
    html += howItWorks() + '</div></main>' + footer();
    app.innerHTML = html;
    placeResume();
    if (window.BE_offpack) window.BE_offpack.fill(app);
    if (s && mode === "trends") window.BE_trends.mount(s);
    if (s && mode === "tips") window.BE_tips.mount(s);

    app.querySelectorAll(".subject-card").forEach(function (b) {
      b.addEventListener("mouseenter", function () { if (window.BE_highlight) window.BE_highlight(b.dataset.subject); });
      b.addEventListener("mouseleave", function () { if (window.BE_highlight) window.BE_highlight(null); });
    });
    app.querySelectorAll("[data-subject]").forEach(function (b) {
      b.addEventListener("click", function () { var p = new URLSearchParams(); p.set("subject", b.dataset.subject); if (mode !== "topicals") p.set("mode", mode); store("be-last", p.toString()); go("/", p);
        var head = document.querySelector(".section-head"); if (head) window.scrollTo({ top: head.getBoundingClientRect().top + scrollY - 90, behavior: "smooth" }); });
    });
    app.querySelectorAll("[data-mode]").forEach(function (b) {
      b.addEventListener("click", function () { var p = new URLSearchParams(); p.set("subject", s.key); if (b.dataset.mode !== "topicals") p.set("mode", b.dataset.mode); store("be-last", p.toString()); go("/", p); });
    });
    app.querySelectorAll("[data-go]").forEach(function (b) { b.addEventListener("click", function () { location.hash = b.dataset.go; }); });
    app.querySelectorAll("[data-level]").forEach(function (b) {
      b.addEventListener("click", function () { setLevel(b.dataset.level, false); });
    });
    app.querySelectorAll("[data-set]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = new URLSearchParams(params.toString());
        var kv = b.dataset.set.split("=");
        if (kv[1]) p.set(kv[0], kv[1]); else p.delete(kv[0]);
        store("be-last", p.toString());
        go("/", p, true);
      });
    });
    bindFinder(); bindShelf(); heroWall();
    var search = app.querySelector("#q");
    if (search) {
      search.addEventListener("input", function () {
        var p = new URLSearchParams(params.toString());
        if (search.value) p.set("q", search.value); else p.delete("q");
        history.replaceState(null, "", "#/?" + p.toString());
        var grid = app.querySelector("#coverGrid");
        grid.outerHTML = coverGrid(s, p);
      });
      if (params.get("q")) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
    }
  }


  /* stats and countdown; exam start dates are estimates until Cambridge publishes each timetable */
  var EXAM_STARTS = [[1, 24, "Feb/March"], [3, 26, "May/June"], [9, 1, "Oct/Nov"]];
  function nextExam() {
    var now = new Date(), y = now.getFullYear();
    var dates = EXAM_STARTS.concat([[EXAM_STARTS[0][0], EXAM_STARTS[0][1], EXAM_STARTS[0][2], 1]]).map(function (e) {
      return { when: new Date(y + (e[3] || 0), e[0], e[1]), name: e[2] };
    });
    var n = dates.filter(function (d) { return d.when > now; })[0];
    return { days: Math.ceil((n.when - now) / 864e5), name: n.name, year: n.when.getFullYear() };
  }
  function statStrip() {
    var t = totals(), mine = window.BE_study.nextExam(), e = nextExam();
    return '<p class="lib-facts"><b>' + t.papers.toLocaleString() + '</b> past papers, <b>' + t.ms.toLocaleString() + '</b> mark schemes and <b>' + t.topicals.toLocaleString() + '</b> topical sets. ' +
      (window.BE_season && window.BE_season.active ? '' : '<span class="lib-count">' + (mine ? '<b>' + mine.days + '</b> days to your ' + esc(mine.name) + ' exam.' : '<b>' + e.days + '</b> days until ' + e.name + ' exams, about.') + '</span>') + '</p>';   // in the winter season the countdown lives in the winter card
  }


  /* search across every subject */
  var FIND_SUBJECT = { physics: "physics", phy: "physics", phys: "physics", chemistry: "chemistry", chem: "chemistry", biology: "biology", bio: "biology",
    maths: "maths", math: "maths", mathematics: "maths", cs: "cs", computer: "cs", computing: "cs" };
  var FIND_SESSION = { feb: "m", february: "m", mar: "m", march: "m", fm: "m", may: "s", jun: "s", june: "s", mj: "s", oct: "w", october: "w", nov: "w", november: "w", on: "w" };
  function findStem(w) {
    if (/^moments?$/.test(w)) return "turning";
    return w.length > 6 ? w.slice(0, w.length - 3) : w;
  }
  function readQuery(raw) {
    var q = { words: [] };
    raw.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).forEach(function (w, i, all) {
      var m;
      if (/^20(1[5-9]|2\d)$/.test(w)) q.year = Number(w);
      else if (/^\d{4}$/.test(w)) q.code = w;
      else if (w === "igcse") q.level = "ig";
      else if (w === "alevel" || w === "as" || (w === "a" && all[i + 1] === "level")) q.level = "al";
      else if (w === "level" && all[i - 1] === "a") return;
      else if (FIND_SUBJECT[w]) q.subject = FIND_SUBJECT[w];
      else if (w === "science" && q.subject === "cs") return;
      else if (FIND_SESSION[w]) q.session = FIND_SESSION[w];
      else if (w === "paper" || w === "p") return;
      else if ((m = w.match(/^p?(\d{1,2})$/))) q.paper = m[1];
      else q.words.push(w);
    });
    return q;
  }
  function findAll(raw) {
    var q = readQuery(raw);
    var subjects = DATA.subjects.filter(function (x) {
      return (!q.level || levelOf(x) === q.level) && (!q.subject || x.key.replace(/^ig-/, "") === q.subject) &&
        (!q.code || [].concat(x.legacy, [x.code]).indexOf(q.code) >= 0);
    });
    var keys = subjects.map(function (x) { return x.key; });
    var out = [];
    if ((q.subject || q.code) && !q.words.length && !q.year && !q.session && !q.paper) {
      subjects.forEach(function (x) { out.push({ href: "#/?subject=" + x.key, title: x.name + " " + x.code, sub: LEVEL_NAME[levelOf(x)], tag: "Subject" }); });
    }
    if (q.words.length) {
      TOPICALS.filter(function (t) {
        var name = t.name.toLowerCase(), span = yearSpan(t);
        return keys.indexOf(t.subject) >= 0 && q.words.every(function (w) { return name.indexOf(findStem(w)) >= 0; }) && (!q.year || (span[0] <= q.year && q.year <= span[1]));
      }).forEach(function (t) {
        var x = subj(t.subject);
        out.push({ href: "#/view/" + t.id, title: t.name, sub: LEVEL_NAME[levelOf(x)] + " " + x.name + " · " + groupName(x, t.component), tag: "Topical" });
      });
    } else if (q.year || q.session || q.paper) {
      PAPERS.filter(function (p) {
        return keys.indexOf(p.subject) >= 0 && (!q.year || p.year === q.year) && (!q.session || p.session === q.session) &&
          (!q.paper || (q.paper.length === 1 ? String(p.component) === q.paper : paperNo(p) === q.paper));
      }).sort(function (a, b) { return (b.year - a.year) || (SESSION_ORDER[b.session] - SESSION_ORDER[a.session]) || paperNo(a).localeCompare(paperNo(b), undefined, { numeric: true }); })
        .forEach(function (p) {
          var x = subj(p.subject);
          out.push({ href: "#/view/" + p.id, title: x.name + " Paper " + paperNo(p), sub: LEVEL_NAME[levelOf(x)] + " · " + p.code + " · " + SESSION[p.session] + " " + p.year, tag: "Paper" });
        });
    }
    return out;
  }
  var FINDER_HINTS = ["physics 2023 paper 4", "electricity", "biology 2024 paper 2", "enzymes", "chemistry 2021 paper 1", "photosynthesis", "maths 2022 paper 3", "organic chemistry", "computer science 2023", "trigonometry"];
  var hintAt = Math.floor(Math.random() * FINDER_HINTS.length);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(function () {
    var box = app.querySelector("#finder");
    if (!box || box.value || box === document.activeElement || document.hidden) return;
    hintAt = (hintAt + 1) % FINDER_HINTS.length;
    box.placeholder = "Try " + FINDER_HINTS[hintAt];
  }, 4000);
  /* search ideas under the box, for the student's level; a tap fills the search */
  var CHIP_IDEAS = { ig: ["electricity", "enzymes", "organic chemistry", "algebra", "algorithms", "paper 4 2024"], al: ["kinematics", "photosynthesis", "organic chemistry", "integration", "databases", "paper 1 2025"] };
  function finderChips(lv) {
    return '<div class="finder-chips" id="finderChips" aria-label="Search ideas"><span>Try</span>' + (CHIP_IDEAS[lv === "ig" ? "ig" : "al"]).map(function (w) { return '<button type="button" class="finder-chip" data-q="' + esc(w) + '">' + esc(w) + '</button>'; }).join("") + '</div>';
  }
  function bindFinder() {
    var box = app.querySelector("#finder"), wrap = app.querySelector(".finder"), list = app.querySelector("#finderResults");
    var active = -1;
    function links() { return list.querySelectorAll("a"); }
    function mark() { [].forEach.call(links(), function (a, i) { a.classList.toggle("active", i === active); }); }
    function show() {
      var raw = box.value.trim();
      active = -1;
      if (!raw) { list.hidden = true; return; }
      var hits = findAll(raw);
      list.innerHTML = hits.length ? hits.slice(0, 8).map(function (h) {
        return '<a href="' + h.href + '"><span class="finder-tag">' + h.tag + '</span><span class="finder-main"><b>' + esc(h.title) + '</b><small>' + esc(h.sub) + '</small></span></a>';
      }).join("") + (hits.length > 8 ? '<p class="finder-more">' + (hits.length - 8).toLocaleString() + ' more. Add a subject, year or paper number to narrow it down.</p>' : '')
        : '<p class="finder-more">Nothing found. Try a subject, a year, a paper number or a word from a topic name.</p>';
      list.hidden = false;
      clearTimeout(box._miss);   // nothing found: noted once the student stops typing, so half-typed words don't count
      if (!hits.length && raw.length >= 3) box._miss = setTimeout(function () { if (box.value.trim() === raw && window.BE_admin && BE_admin.searchMiss) BE_admin.searchMiss(raw); }, 1500);
    }
    box.addEventListener("input", show);
    var chips = app.querySelector("#finderChips");
    if (chips) chips.addEventListener("click", function (e) { var b = e.target.closest("[data-q]"); if (!b) return; box.value = b.dataset.q; box.focus(); show(); });
    box.addEventListener("focus", show);
    box.addEventListener("keydown", function (e) {
      var n = links().length;
      if (e.key === "ArrowDown" && n) { e.preventDefault(); active = (active + 1) % n; mark(); }
      else if (e.key === "ArrowUp" && n) { e.preventDefault(); active = (active - 1 + n) % n; mark(); }
      else if (e.key === "Enter" && n) { e.preventDefault(); links()[Math.max(active, 0)].click(); }
      else if (e.key === "Escape") { box.value = ""; list.hidden = true; }
    });
    list.addEventListener("mousedown", function (e) { e.preventDefault(); });
    box.addEventListener("blur", function () { list.hidden = true; });
  }

  function guideView(s) {
    var g = (window.BE_EXAMS || {})[s.key];
    if (!g) return '<div class="panel empty"><h3>The exam guide is coming</h3></div>';
    var alevel = g.papers[0].as !== undefined;
    return '<div class="guide"><section class="panel st-box gc-cta"><div><h2>Grade calculator</h2><p class="st-note">Type your marks and see the grade they would get, using Cambridge&rsquo;s real thresholds.</p></div><a class="mini primary" href="#/grades?subject=' + s.key + '">Open the calculator</a></section>' +
      '<section class="panel st-box"><h2>Who takes which papers</h2><ul class="static-list">' + g.routes.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join("") + '</ul></section>' +
      '<section class="panel st-box"><h2>The papers</h2><div class="table-wrap"><table class="tbl"><thead><tr><th>Paper</th><th>Time</th><th>Marks</th>' +
      (alevel ? '<th>AS weight</th><th>A Level weight</th>' : '<th>Weight</th>') + '<th>Covers</th></tr></thead><tbody>' +
      g.papers.map(function (p) {
        return '<tr><td><b>Paper ' + p.n + '</b><small>' + esc(p.name) + '</small></td><td>' + esc(p.time) + '</td><td>' + p.marks + '</td>' +
          (alevel ? '<td>' + (esc(p.as) || "–") + '</td><td>' + (esc(p.a) || "–") + '</td>' : '<td>' + esc(p.weight) + '</td>') + '<td>' + esc(p.covers) + '</td></tr>';
      }).join("") + '</tbody></table></div></section>' +
      '<section class="panel st-box"><h2>Syllabus topics</h2><ul class="static-list guide-topics">' + s.topics.map(function (t) { return '<li>' + esc(t.name) + '</li>'; }).join("") + '</ul>' +
      '<p class="st-note">From the Cambridge syllabus for ' + esc(g.syllabus) + '. Check with your teacher, as your exam year may use a different syllabus.</p></section></div>';
  }
  function comingSoon(s) {
    return '<div class="panel empty"><span class="subject-icon" style="margin:0 auto">' + I.layers + '</span><h3>' + esc(s.name) + ' ' + esc(s.code) + ' is on its way</h3>' +
      '<p>The topical questions and past papers for this subject are being prepared now. Revision notes are listed under <b>Revision notes</b> as they are finished.</p></div>';
  }
  function notesList(s) {
    var list = (DATA.notes || []).filter(function (n) { return n[0] === s.key; });
    if (!list.length) return '<div class="panel empty"><span class="subject-icon" style="margin:0 auto">' + I.file + '</span><h3>Revision notes are coming</h3><p>Notes for ' + esc(s.name) + ' are being written. Topicals and past papers are ready now.</p></div>';
    return '<p class="notes-intro">Short, complete notes for every topic, written to the mark schemes: the definitions examiners want, the equations, worked examples and the common mistakes. Free for everyone.</p>' +
      '<div class="notes-get"><button class="mini primary" type="button" data-notes-pdf="' + s.key + '">Download all as PDF</button>' + (window.BE_offline && window.BE_offline.ok ? '<a class="mini" href="#/saved?s=' + s.key + '">Save all for offline</a>' : '') + '<span class="muted">' + list.length + ' topics in one file, ready to print or keep</span></div>' +
      '<ul class="panel rows notes-rows">' + list.map(function (n) {
        var slug = n[3].split("/").pop().replace(/\.html$/, "");
        return '<li class="row"><span class="pnum">' + esc(n[1]) + '</span><a class="row-main" href="#/notes/' + s.key + '/' + slug + '"><span class="row-title">' + esc(n[2]) + '</span><span class="row-sub">' + esc(n[4]) + '</span></a>' +
          '<span class="row-links"><a class="mini primary" href="#/notes/' + s.key + '/' + slug + '">Read</a></span></li>';
      }).join("") + '</ul>';
  }
  function notesView(key, slug) {
    var s = subj(key);
    var list = (DATA.notes || []).filter(function (n) { return n[0] === key; });
    var i = -1; list.forEach(function (n, k) { if (n[3].split("/").pop() === slug + ".html") i = k; });
    if (!s || i < 0) { app.innerHTML = '<main class="page"><div class="wrap"><div class="panel empty"><h3>Notes not found</h3><p><a class="mini primary" href="#/">Back to the library</a></p></div></div></main>'; return; }
    var n = list[i], prev = list[i - 1], next = list[i + 1];
    var link = function (x, label) { return x ? '<a class="mini" href="#/notes/' + key + '/' + x[3].split("/").pop().replace(/\.html$/, "") + '">' + label + '</a>' : '<span></span>'; };
    app.innerHTML = '<main class="page"><div class="wrap notes-wrap"><a class="back" href="#/?subject=' + key + '&mode=notes">' + I.back + ' ' + esc(s.name) + ' notes</a>' +
      '<p class="label-caps eyebrow">' + LEVEL_NAME[levelOf(s)] + ' · ' + esc(s.name) + ' ' + esc(s.code) + '</p>' +
      '<div class="notes-get"><button class="mini" type="button" data-notes-pdf="' + key + '" data-notes-one="' + esc(n[3]) + '">Download PDF</button><button class="mini save-off" id="noteSave" type="button" hidden>Save for offline</button></div>' +
      '<article class="notes" id="notesBody">' + BE_skel("doc", "Loading the notes…", true) + '</article>' +
      '<nav class="notes-nav">' + link(prev, "← " + (prev ? esc(prev[2]) : "")) + link(next, (next ? esc(next[2]) : "") + " →") + '</nav></div></main>' + footer();
    window.scrollTo(0, 0);
    wireSave(document.getElementById("noteSave"), { id: "n-" + key + "-" + slug, title: n[2] + " notes", sub: s.name + " " + s.code + " · Revision notes", href: "#/notes/" + key + "/" + slug, paths: [], data: [n[3]] });
    fetch(n[3]).then(function (r) { return r.text(); }).then(BE_hold).then(function (h) { var el = document.getElementById("notesBody"); if (el) el.innerHTML = h; })
      .catch(function () { var el = document.getElementById("notesBody"); if (el) el.innerHTML = '<p>These notes could not load. Check your connection and refresh.</p>'; });
  }
  /* notes as a PDF: the notes in a hidden frame with the site's own note styles in light colours, then the browser's
     print dialog, where "Save as PDF" keeps them as a file. One topic, or every topic of a subject with a cover line. */
  function printNotes(key, one) {
    var s = subj(key), list = (DATA.notes || []).filter(function (n) { return n[0] === key && (!one || n[3] === one); });
    if (!s || !list.length) return;
    toast(list.length > 1 ? "Getting " + list.length + " topics ready…" : "Getting the PDF ready…");
    Promise.all(list.map(function (n) { return fetch(n[3]).then(function (r) { if (!r.ok) throw new Error(); return r.text(); }); })).then(function (parts) {
      var old = document.getElementById("notesPrint"); if (old) old.remove();
      var f = document.createElement("iframe"); f.id = "notesPrint"; f.setAttribute("aria-hidden", "true");
      f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
      document.body.appendChild(f);
      var title = (list.length > 1 ? s.name + " revision notes" : list[0][2] + " · " + s.name + " notes") + " · BeforeExams";
      var d = f.contentDocument;
      d.open();
      d.write('<!doctype html><html data-theme="light"><head><meta charset="utf-8"><title>' + esc(title) + '</title><link rel="stylesheet" href="/assets/style.css">' +
        '<style>html,body{background:#fff!important;color:#1a1a18}body{margin:0;padding:0}main.page::before{display:none!important}.notes{font-size:11pt;line-height:1.55;color:#1a1a18}.notes h1{font-size:18pt;margin:0 0 8pt}.pn-topic{break-before:page}.pn-topic:first-of-type{break-before:auto}' +
        '.pn-cover{margin:0 0 18pt;padding-bottom:10pt;border-bottom:1px solid #ccc;font:600 10pt/1.4 system-ui,sans-serif;color:#555}@page{margin:16mm 15mm}</style></head><body>' +
        '<div class="pn-cover">' + esc(LEVEL_NAME[levelOf(s)] + " · " + s.name + " " + s.code + " · Revision notes · BeforeExams (free at beforexams.com)") + '</div>' +
        parts.map(function (h) { return '<section class="pn-topic notes">' + h + '</section>'; }).join("") + '</body></html>');
      d.close();
      var go = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast("Printing didn't open. Try again."); } };
      var link = d.querySelector("link"); if (link && !link.sheet) link.addEventListener("load", function () { setTimeout(go, 150); }); else setTimeout(go, 150);
    }).catch(function () { toast("The notes couldn't load. Check your connection and try again."); });
  }
  /* notes as a PDF: ready-made files in /notes-pdf/ (pipeline/build_notes_pdf.py), saved straight to the device.
     If a file isn't there (notes added since the last build) or can't be fetched, the print dialog above is the fallback. */
  function downloadNotes(key, one) {
    var s = subj(key); if (!s) return;
    var n = one && (DATA.notes || []).filter(function (x) { return x[0] === key && x[3] === one; })[0];
    var url = "/notes-pdf/" + key + "/" + (one ? one.split("/").pop().replace(/\.html$/, "") : "all") + ".pdf";
    var name = (n ? n[2] + " - " + s.name + " notes" : s.name + " revision notes") + " - BeforeExams.pdf";
    toast("Downloading…");
    fetch(url).then(function (r) { if (!r.ok || !/pdf/.test(r.headers.get("content-type") || "")) throw new Error(); return r.blob(); }).then(function (blob) {
      var a = document.createElement("a"), u = URL.createObjectURL(blob);
      a.href = u; a.download = name.replace(/[\/:*?"<>|]/g, ""); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      toast("Saved to your downloads");
    }).catch(function () { printNotes(key, one); });
  }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-notes-pdf]"); if (b) downloadNotes(b.dataset.notesPdf, b.dataset.notesOne || null); });
  function setLevel(lv, fromFilm) {
    var p = new URLSearchParams();
    if (lv) { p.set("level", lv); store("be-level", lv); }
    var keep = parse().params.get("mode");
    if (keep) p.set("mode", keep);
    store("be-last", p.toString());
    if (!fromFilm && window.BE_filmLevel && lv) window.BE_filmLevel(lv);
    var y = window.scrollY; go("/", p, true); window.scrollTo(0, y);
  }
  window.BE_setLevel = function (lv, fromFilm) { if (lv) setLevel(lv, fromFilm); };

  function emailLink() { return '<span>Email: <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a></span>'; }
  function contactLinks() {
    return '<span>Instagram: <a href="https://www.instagram.com/dusboyevc" target="_blank" rel="noopener">@dusboyevc</a></span>' +
      '<span>Telegram: <a href="https://t.me/dusboyevc" target="_blank" rel="noopener">@dusboyevc</a></span>' + emailLink();
  }
  function ramziddinLinks() {
    return '<b>Ramziddin</b><span>Instagram: <a href="https://www.instagram.com/magnetarsfr8" target="_blank" rel="noopener">@magnetarsfr8</a></span><span>Telegram: <a href="https://t.me/ramziddin_fr" target="_blank" rel="noopener">@ramziddin_fr</a></span>' +
      '<span>LinkedIn: <a href="https://www.linkedin.com/in/ramziddin-fayzullayev-9b756531a/" target="_blank" rel="noopener">Ramziddin Fayzullayev</a></span>' +
      '<span>Email: <a href="mailto:ramziddinfayzullayev9@gmail.com">ramziddinfayzullayev9@gmail.com</a></span>';
  }
  /* the Explore links stay in index.html for crawlers; on the page the footer carries them */
  var exploreNav = document.querySelector("nav.explore");
  if (exploreNav) exploreNav.remove();
  function footer() { return window.BE_FOOTER || ""; }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-foot-mode]");
    if (a) { e.preventDefault(); openMode(a.dataset.footMode); }
  });
  function totals() {
    return { papers: PAPERS.length, topicals: TOPICALS.length, ms: PAPERS.filter(function (p) { return p.ms; }).length };
  }
  function locked() { return Boolean(window.BE_auth && window.BE_auth.enabled); }
  /* what the site has, each with a small picture of the feature itself */
  function features() {
    var years = [2026, 2025, 2024, 2023, 2022].map(function (y, i) { return '<i' + (i === 1 || i === 2 ? ' class="on"' : '') + '>' + y + '</i>'; }).join("");
    var card = function (href, attr, title, text, pic) { return '<a class="panel feat" href="' + href + '"' + attr + '><div class="feat-pic">' + pic + '</div><h3>' + title + '</h3><p>' + text + '</p></a>'; };
    return '<section class="explain feats-wrap"><h2 class="explain-title">Every question from 2015 to 2026, filed under its topic.</h2><div class="feats">' +
      card("/#/?mode=topicals", ' data-foot-mode="topicals"', "Topical questions by chapter and year", "Every past question sorted by chapter, then split by year. Open one year or join several into one PDF.", '<div class="fp-chips">' + years + '</div><div class="fp-line"><b>Ch 4</b> Biological molecules</div>') +
      card("#/account", "", "Your marks, question by question", "After a mock, type the mark for each question. Every question is matched to its topic, so you see which topics cost you marks.", '<div class="fp-qm"><i class="good">Q1 8/8</i><i class="good">Q2 6/7</i><i class="low">Q3 2/9</i><i class="mid">Q4 5/8</i></div>') +
      card("#/practice", "", "Multiple choice practice online", "Answer on screen, see right or wrong straight away and get your score at the end.", '<div class="fp-abcd"><i>A</i><i class="good">B</i><i>C</i><i class="bad">D</i></div>') +
      card("#/grades", "", "Grade calculator", "Turn a dial for each paper and see your grade, using Cambridge&rsquo;s real thresholds for each exam series.", '<div class="fp-grade"><b>A*</b><span><i style="width:78%"></i></span></div>') +
      card("#/account", "", "Timed mock tests", "Sit a real past paper against the clock, mark it with the mark scheme and track your scores.", '<div class="fp-timer">1:14:59</div>') +
      card("#/worksheet", "", "Worksheet maker", "Mix any topics and years into one PDF, shuffled and numbered from 1, with or without mark schemes.", '<div class="fp-sheet"><i><b>1</b></i><i><b>2</b></i><i><b>3</b></i></div>') +
      '</div></section>';
  }
  function howItWorks() {   // the library ends with what the site does; the step by step version lives on About
    return features();
  }
  function stepsList() {
    return '<section class="explain" id="how"><h2 class="explain-title">How to use it</h2><ol class="how-list">' +
      '<li><b>Pick your level and subject.</b> IGCSE or AS &amp; A Level, then Mathematics, Physics, Chemistry, Biology or Computer Science.</li>' +
      '<li><b>Choose topicals or past papers.</b> Topicals group every past question on one topic; past papers are the full exams by year and series.</li>' +
      '<li><b>Check with the mark scheme.</b> Every paper opens with its mark scheme, and <b>Side by side</b> shows both together. Topicals have the mark scheme after each question.</li>' +
      '<li><b>Track what you&rsquo;ve done.</b> Sit timed mocks and mark them question by question, tick the years you&rsquo;ve done and star questions to come back to.</li></ol></section>';
  }
  /* an address that matches nothing: the 404 tank (sink404.js, loaded only when needed), with the way back */
  function notFound(path) {
    document.body.setAttribute("data-view", "account");
    app.innerHTML = '<main class="page"><div class="wrap" id="nfSink"><section class="sink"><p class="sink-code">Error 404</p><h1 class="sink-title">This page went overboard</h1>' +
      '<div class="sink-actions"><a class="mini primary" href="#/">Back to the library</a></div></section></div></main>' + footer();
    window.scrollTo(0, 0);
    function go() { var el = document.getElementById("nfSink"); if (el && window.BE_sink) window.BE_sink(el, "#" + path); }
    if (window.BE_sink) go();
    else { var s = document.createElement("script"); s.src = "/assets/sink404.js"; s.onload = go; document.head.appendChild(s); }
  }
  function accountView(params) {
    var u = window.BE_auth && window.BE_auth.user();
    window.scrollTo(0, 0);
    if (!u) {
      var perks = [["key", "Every topical opens", "Year-by-year PDFs, joined downloads, practice and worksheets."],
        ["clock", "Timed mocks, marked question by question", "Your scores are saved, so you see which topics are getting better."],
        ["check", "Ticked years and starred questions", "Pick up exactly where you stopped, on your phone or laptop."],
        ["retry", "Wrong answers to retry", "Multiple choice questions you missed come back until you get them."]];
      var ic = { key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>', clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>', check: '<path d="M4 12.5l5 5L20 6.5"/>', retry: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6M4 3.5v5h5"/>' };
      app.innerHTML = '<main class="page"><div class="wrap account-page"><section class="acc-out">' +
        '<div class="acc-out-main"><h1>Keep your revision in one place</h1><p class="acc-out-lede">A free account remembers what you&rsquo;ve done, on every device. No subscription, no paywall, and everything still works without one.</p>' +
        '<div class="acc-out-actions"><button class="mini primary acc-pop" id="accountUp" type="button">Create a free account</button><button class="mini" id="accountLogin" type="button">Log in</button></div></div>' +
        '<ul class="acc-perks">' + perks.map(function (k) { return '<li><span class="acc-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ic[k[0]] + '</svg></span><div><b>' + k[1] + '</b><p>' + k[2] + '</p></div></li>'; }).join("") + '</ul>' +
        '</section></div></main>' + footer();
      document.getElementById("accountLogin").addEventListener("click", function () { window.BE_auth.open(render); });
      document.getElementById("accountUp").addEventListener("click", function () { window.BE_auth.signup ? window.BE_auth.signup(null, render) : window.BE_auth.open(render, null, "up"); });
      return;
    }
    window.BE_study.account(app, params);
  }
  /* ---------- offline ---------- */
  function savedFile(p, params) {   // the file this view would open is on this device
    var o = window.BE_offline; if (!o) return false;
    var y = ((DATA.years || {})[p.id] || []).filter(function (r) { return String(r[0]) === params.get("y"); })[0];
    return o.hasPath(y ? y[1] : p.qp);
  }
  function viewerSaveItem(p, id, params, title, sub) {
    if (p.kind !== "topical") return { id: "p-" + id, title: title, sub: sub, href: "#/view/" + id, paths: [p.qp, p.ms].filter(Boolean) };
    var y = ((DATA.years || {})[p.id] || []).filter(function (r) { return String(r[0]) === params.get("y"); })[0];
    if (y) return { id: id + "-" + y[0], title: title, sub: sub, href: "#/view/" + id + "?y=" + y[0], paths: [y[1]], data: ["/assets/pages/" + id + ".json", "/assets/jump/" + id + "-" + y[0] + ".json"] };
    if (params.get("y") === "all") {   // a split topic's "All years": every year file of every part
      var paths = [], data = [];
      topicGroup(p).forEach(function (t) { ((DATA.years || {})[t.id] || []).forEach(function (r) { paths.push(r[1]); data.push("/assets/jump/" + t.id + "-" + r[0] + ".json"); }); data.push("/assets/pages/" + t.id + ".json"); });
      return { id: id + "-all", title: title, sub: sub, href: "#/view/" + id + "?y=all", paths: paths, data: data };
    }
    return { id: id, title: title, sub: sub, href: "#/view/" + id, paths: [p.qp], data: ["/assets/jump/" + id + ".json"] };
  }
  function wireSave(btn, item) {
    var o = window.BE_offline; if (!btn || !o || !o.ok || !(item.paths.length || (item.data || []).length)) return;
    function paint() { var on = o.isSaved(item.id); btn.setAttribute("aria-pressed", String(on)); btn.textContent = on ? "✓ Saved for offline" : "Save for offline"; btn.title = on ? "On this device. Click to remove" : "Keep this on this device to open without internet"; }
    btn.hidden = false; paint();
    btn.addEventListener("click", function () {
      if (o.isSaved(item.id)) { o.remove(item.id).then(paint); return; }
      btn.disabled = true; btn.textContent = "Saving…";
      o.save(item, function (d, n) { if (n > 1) btn.textContent = "Saving " + d + " of " + n + "…"; })
        .then(function () { btn.disabled = false; paint(); toast("Saved. It opens without internet now. Tip: you can save a whole subject at once from Library → Save offline."); })
        .catch(function (e) { btn.disabled = false; paint(); if (e && e.message === "login") window.BE_auth.open(function () { btn.click(); }); else toast("That couldn't be saved. Check your connection and try again."); });
    });
  }
  function savedView(params) {
    var o = window.BE_offline;
    document.body.setAttribute("data-glow", "site");
    function draw() {
      var items = o ? o.list() : {}, ids = Object.keys(items).sort(function (a, b) { return items[b].at - items[a].at; });
      var total = ids.reduce(function (t, k) { return t + (items[k].bytes || 0); }, 0);
      app.innerHTML = '<main class="page"><div class="wrap saved-page"><a class="back" href="#/">' + I.back + ' Library</a>' +
        '<h1 class="font-brand">Save for offline</h1><p class="lede">Keep a whole subject, or single papers and topical years, on this device. Everything saved opens with no internet, from here or from the library.</p>' +
        (o && o.ios ? '<p class="panel saved-hint">On iPhone or iPad: tap <b>Share</b>, then <b>Add to Home Screen</b> to keep BeforeExams as an app.</p>' : '') +
        (o && o.canInstall() ? '<p><button class="mini primary" id="savedInstall" type="button">Install BeforeExams as an app</button></p>' : '') +
        (!o || !o.ok ? '<div class="panel empty"><h3>This browser can\'t save for offline</h3><p>Try Chrome, Edge, Safari or Firefox.</p></div>' :
        '<div id="packBox"></div><h2 class="saved-h">On this device</h2><div class="saved-bar"><span>' + (ids.length ? ids.length + (ids.length === 1 ? " item · " : " items · ") + o.mb(total) : "") + '</span>' + (ids.length ? '<button class="mini" id="savedClear" type="button">Remove everything</button>' : '') + '</div>' +
        (ids.length ? '<div class="saved-list">' + ids.map(function (k) { var it = items[k]; return '<div class="panel saved-row"><a href="' + esc(it.href) + '"><b>' + esc(it.title) + '</b><small>' + esc(it.sub) + ' · ' + o.mb(it.bytes || 0) + (it.partial ? ' · partly saved' : '') + '</small></a><button class="mini" type="button" data-rm="' + esc(k) + '">Remove</button></div>'; }).join("") + '</div>'
          : '<div class="panel empty"><h3>Nothing saved yet</h3><p>Save a whole subject above, or open a past paper or a topical year and press <b>Save for offline</b>.</p></div>') +
        '<p class="muted" id="savedQuota"></p>') + '</div></main>' + footer();
      app.querySelectorAll("[data-rm]").forEach(function (b) { b.addEventListener("click", function () { o.remove(b.dataset.rm).then(draw); }); });
      var c = document.getElementById("savedClear"); if (c) c.addEventListener("click", function () { if (confirm("Remove everything saved for offline on this device?")) o.removeAll().then(draw); });
      var ins = document.getElementById("savedInstall"); if (ins) ins.addEventListener("click", function () { o.install().then(draw); });
      if (o && o.ok && window.BE_offpack && !window.BE_offpack.busy()) window.BE_offpack.mount(document.getElementById("packBox"), first ? params : null, draw);
      if (o && o.ok) o.estimate().then(function (e) { var q = document.getElementById("savedQuota"); if (q && e.quota) q.textContent = "This browser lets BeforeExams use up to about " + o.mb(e.quota) + " on this device."; });
    }
    var first = true; draw(); first = false; window.scrollTo(0, 0);
  }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("#installBtn"); if (b && window.BE_offline) window.BE_offline.install(); });
  /* "Help keep it free": ways to help that cost nothing, and a Donate card once config.js has a donation page */
  function supportView() {
    document.body.setAttribute("data-glow", "site");
    var ic = function (p) { return '<span class="sup-ic" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg></span>'; };
    var cards = [
      [ic('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>'), "Share it with your class", "The biggest help of all. Send BeforeExams to a friend, your class group or your school's Telegram chat.", '<button class="mini primary" type="button" data-share="BeforeExams">Share BeforeExams</button>'],
      [ic('<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>'), "Report a mistake", "Seen a wrong answer, a cut-off question or a question in the wrong topic? Open the paper and press <b>Report a mistake</b>. Every report gets checked.", '<a class="mini" href="#/">Open the library</a>'],
      [ic('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'), "Tell your teacher", "Teachers can make class worksheets from any topics and years in one PDF, free, with mark schemes.", '<a class="mini" href="#/worksheet">Worksheet maker</a>'],
      [ic('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'), "Ideas, notes and help", "Have an idea, or want to help write revision notes for a subject? Message us.", '<span class="sup-links">' + contactLinks() + '</span>']
    ];
    var donate = window.BE_DONATE ? '<section class="panel sup-donate"><div><h2>Donate</h2><p>BeforeExams stays free for everyone. If it helped you and you would like to, you can buy the makers a coffee. Every bit pays for hosting.</p></div><a class="mini primary" href="' + esc(window.BE_DONATE) + '" target="_blank" rel="noopener">Donate</a></section>' : '';
    app.innerHTML = '<main class="page"><div class="wrap sup-page"><a class="back" href="#/">' + I.back + ' Library</a>' +
      '<h1 class="font-brand">Help keep BeforeExams free</h1><p class="lede">BeforeExams is free for every student, with no adverts and no paywall. Two students make it in their own time. These help the most, and they cost nothing.</p>' +
      '<div class="sup-grid">' + cards.map(function (c) { return '<section class="panel sup-card">' + c[0] + '<h2>' + c[1] + '</h2><p>' + c[2] + '</p><div class="sup-act">' + c[3] + '</div></section>'; }).join("") + '</div>' + donate +
      '</div></main>' + footer();
    window.scrollTo(0, 0);
  }
  function aboutView() {
    var t = totals();
    var rows = DATA.subjects.map(function (x) {
      var np = PAPERS.filter(function (p) { return p.subject === x.key; }).length;
      var nt = TOPICALS.filter(function (p) { return p.subject === x.key; }).length;
      return '<tr><td><b>' + (levelOf(x) === "ig" ? "IGCSE " : "A Level ") + esc(x.name) + '</b></td><td class="font-code">' + esc([].concat(x.legacy, [x.code]).join(" / ")) + '</td><td>' + nt + '</td><td>' + np + '</td></tr>';
    }).join("");
    var faq = [
      ["Getting started", [
        ["Is it really free?", "Yes, completely. Every past paper, topical, revision note, worksheet, practice question, mock test and the grade calculator. No subscription, no trial and no paywall." + (locked() ? " Past papers, mark schemes, notes and the grade calculator open without an account. Topicals, practice and worksheets need a free account, which takes under a minute." : "")],
        ["Do I need an account?", "Not for past papers, mark schemes, revision notes, mock tests or the grade calculator. Topicals, multiple choice practice, worksheets and the question of the day need a free account, which takes under a minute. It also saves your scores, the years you tick done and your starred questions on every device."],
        ["What is a topical?", "Every past-paper question on one syllabus topic in one file, with the official mark scheme after each question. Open one year, or tick several years and download them as one PDF."],
        ["Why is a question in a topic it doesn&rsquo;t seem to match?", "Many Cambridge questions test more than one topic. Instead of putting each question in only one place, we put it in <b>every</b> topic it covers, so you never miss a question when you revise a topic. If a question looks out of place, read all of its parts: at least one part is about that topic. For example, a Physics question about a car on a hill can sit in both Kinematics and Work, energy and power."],
        ["Which years are included?", "Cambridge series from 2015 to 2026: Feb/March, May/June and Oct/Nov, wherever Cambridge published the paper. Oct/Nov 2026 is added once those papers are released."],
        ["Reading on a phone?", "Papers open right on the page, one page under the other, and you can pinch to zoom. Tap <b>Open</b> to read it in your phone&rsquo;s PDF app, or <b>Download</b> to keep it offline."]
      ]],
      ["Practice and progress", [
        ["How do mock tests work?", "Press <b>Mock</b> on any past paper, or pick an unseen one from your account. The paper opens with a timer. When you finish, the mark scheme opens beside it and you mark your work."],
        ["What is marking question by question?", "After a mock, or on any past paper, you can type your mark for each question. It takes about a minute. Each question is already matched to its topic, so your account shows which topics cost you marks, and the paper shows your marks from last time when you open it again."],
        ["Can I keep track of what I&rsquo;ve done?", "Yes. Each topic page has a <b>Done</b> button for every year, with a progress bar. Your account lists every topic you&rsquo;ve started, and the Activity squares show the days you revised."],
        ["Can I save questions for later?", "Tap the star on a multiple choice question in practice, or next to any question in a topical. Your starred questions are listed in your account and open at the right page."],
        ["What happens to questions I get wrong?", "In multiple choice practice you can retry the ones you got wrong straight away. They are also kept, so the practice page offers them again later until you get them right."],
        ["What are examiner tips?", "Every year Cambridge publishes reports on what students got wrong in each paper. We read them and turned them into short tips for each topic, in our own words. Open the <b>Examiner tips</b> tab on a subject, or look under the years on any topic page."],
        ["How does the grade calculator work?", "Pick your subject, exam series and papers, then turn a dial for each paper. It uses Cambridge&rsquo;s own grade thresholds for that series and shows how many more marks the next grade needs."]
      ]],
      ["About the papers", [
        ["How are topicals split by year?", "Every topic has its own file for each year. Open one year, or tick several years on the topic page and download them as one PDF; with every year ticked you get the full topical straight away. A few very large topics are also kept as two year ranges (for example 2022–2026 and 2015–2021). Newest years always come first."],
        ["What does &ldquo;UNOFFICIAL BeforeExams mark scheme&rdquo; mean?", "For the very few papers where Cambridge has not released a mark scheme, BeforeExams wrote one based on how earlier mark schemes award marks. It is clearly labelled so you know it is not from Cambridge."],
        ["Why is a paper missing?", "A handful of papers were never published by Cambridge (for example 9709 Oct/Nov 2019 Paper 71, 9700 Feb/March 2016 Paper 5 and 9608 May/June 2020 Paper 32), so they cannot be included. A few IGCSE papers from 2020 to 2025 are also missing because no copy could be found."],
        ["Is BeforeExams part of Cambridge?", "No. BeforeExams is an independent study site. Past papers and mark schemes are &copy; Cambridge University Press &amp; Assessment."]
      ]]
    ];
    app.innerHTML = '<main class="page"><div class="wrap about">' +
      ''+
      '<h1 class="hero">Cambridge IGCSE and A Level past papers, sorted the way you revise.</h1>' +
      '<p class="free-note">Completely free: every paper, topical, worksheet and practice question. No subscription, no trial, no paywall.</p><p class="lede">BeforeExams is a free library of Cambridge IGCSE and AS &amp; A Level <b>topical questions</b> and <b>full past papers</b>, from 2015 to 2026, with their mark schemes and revision notes. It is built for students who want to practise one topic at a time, check their answers straight away, take timed mock tests and track their scores up to exam day.</p>' +
      '<p class="lib-facts"><b>' + t.papers.toLocaleString() + '</b> past papers, <b>' + t.topicals + '</b> topical sets and five subjects at each level, from <b>2015 to 2026</b>.</p>' +
      '<h2 class="explain-title">What&rsquo;s inside</h2>' +
      '<div class="panel table-wrap"><table class="tbl"><thead><tr><th>Subject</th><th>Syllabus</th><th>Topicals</th><th>Past papers</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      features() + stepsList() +
      '<section class="wip" id="progress" aria-labelledby="wipTitle"><h2 class="explain-title" id="wipTitle">Still being written</h2><p class="lede">Two parts of multiple choice practice grow with every update. Here is how far they are.</p><div id="wipBox" class="wip-grid"></div></section>' +
      '<h2 class="explain-title">Questions</h2><div class="faq-groups">' + faq.map(function (g) { return '<section class="faq-group"><h3 class="faq-head">' + g[0] + '</h3><div class="faq">' + g[1].map(function (f, i) { return '<details class="faq-item"' + (i === 0 ? ' open' : '') + '><summary>' + f[0] + '</summary><p>' + f[1] + '</p></details>'; }).join("") + '</div></section>'; }).join("") + '</div>' +
      '<section class="tm-section" id="team" aria-labelledby="tmTitle"><p class="label-caps tm-eyebrow">The creators</p><h2 class="tm-head" id="tmTitle">Made by two students, for students</h2>' +
        '<p class="tm-lede">We built BeforeExams to make Cambridge revision faster: the right questions grouped by topic, the mark scheme one click away, and your progress in one place.</p>' +
        '<div id="teamBox">' + BE_skel("cards", "Loading…", true) + '</div></section>' +
      '<h2 class="explain-title">Contact</h2><p class="contact-links"><b>Chingizxon</b>' + contactLinks() + '</p><p class="contact-links">' + ramziddinLinks() + '</p>' +
      '<p style="margin-top:28px"><a class="mini primary" href="#/">Open the library</a></p>' +
      '</div></main>' + footer();
    window.scrollTo(0, 0);
    teamCards(document.getElementById("teamBox"));
    wipBox(document.getElementById("wipBox"));
    var go = parse().params.get("s"), el = go && document.getElementById(go);   // #/about?s=progress opens at that part
    if (el) setTimeout(function () { el.scrollIntoView({ block: "start" }); }, 0);
  }
  /* how many multiple choice questions have a written explanation and a difficulty level, from /assets/progress.json (made by build_explain.py) */
  function wipBox(box) {
    if (!box) return;
    fetch("/assets/progress.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (p) {
      if (!p || !p.mcq) { box.innerHTML = ""; return; }
      var n = function (x) { return (+x || 0).toLocaleString(); }, pc = function (x) { return Math.round(100 * x / p.mcq); };
      var card = function (title, have, text) {
        return '<div class="panel wip-card"><h3>' + title + '</h3><p class="wip-num"><b>' + n(have) + '</b> of ' + n(p.mcq) + ' questions</p>' +
          '<div class="wip-row"><div class="pc-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pc(have) + '" aria-label="' + title + '"><i style="width:' + Math.max(pc(have), 1) + '%"></i></div><span>' + pc(have) + '%</span></div><p>' + text + '</p></div>';
      };
      box.innerHTML = card("Answer explanations", p.explained, "These questions explain why the right answer is right. We write them newest years first, and more arrive with every update.") +
        card("Difficulty levels", p.rated, "<b>" + n(p.easy) + "</b> easy, <b>" + n(p.medium) + "</b> medium and <b>" + n(p.hard) + "</b> hard. A level comes only from what Cambridge examiners wrote about that question in their reports. Examiners comment on some questions only, and we never guess the rest. That is why choosing Easy, Medium or Hard in practice gives fewer questions than All levels.") +
        '<p class="wip-date">Updated ' + esc(p.updated || "") + '</p>';
    }).catch(function () { box.innerHTML = ""; });
  }
  /* the team, from /assets/team.json: a 4:5 photo with the name over it, the role, and only the links that are filled in */
  function teamCards(box) {
    if (!box) return;
    var LINK = {
      telegram: ["Telegram", "https://t.me/", '<path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/><path d="m9 13 8-6"/>'],
      instagram: ["Instagram", "https://instagram.com/", '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/>'],
      linkedin: ["LinkedIn", "https://www.linkedin.com/in/", '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>'],
      github: ["GitHub", "https://github.com/", '<path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-.9-2.4c3-.3 6-1.4 6-6.6a5 5 0 0 0-1.4-3.6 4.7 4.7 0 0 0-.1-3.5s-1.1-.3-3.6 1.4a12.5 12.5 0 0 0-6.5 0C6 1.1 4.9 1.4 4.9 1.4a4.7 4.7 0 0 0-.1 3.5A5 5 0 0 0 3.4 8.5c0 5.2 3 6.3 6 6.6a3 3 0 0 0-.9 2.4V21"/>'],
      email: ["Email", "mailto:", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>']
    };
    fetch("/assets/team.json").then(function (r) { return r.json(); }).then(function (j) {
      box.innerHTML = (j.groups || []).map(function (g) {
        return '<section class="tm-group">' + (j.groups.length > 1 && g.title ? '<h3 class="tm-group-title"><span>' + esc(g.title) + '</span></h3>' : '') + '<ul class="tm-grid">' + (g.members || []).map(function (m) {
          var ini = String(m.name || "?").split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase();
          var links = Object.keys(LINK).filter(function (k) { return m[k]; }).map(function (k) {
            var v = String(m[k]).replace(/^@/, ""), href = /^https?:/.test(v) ? v : LINK[k][1] + (k === "email" ? v : encodeURIComponent(v));
            return '<a href="' + esc(href) + '"' + (k === "email" ? '' : ' target="_blank" rel="noopener"') + ' aria-label="' + LINK[k][0] + ': ' + esc(m.name) + '" title="' + LINK[k][0] + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + LINK[k][2] + '</svg></a>';
          }).join("");
          // a round picture (or the person's initials when there is none), the name under it, then the links
          return '<li><article class="tm-card tm-round">' + (m.photo ? '<img class="tm-avatar tm-avatar-img" src="' + esc(m.photo) + '" alt="" loading="lazy" decoding="async">' : '<span class="tm-avatar" aria-hidden="true">' + esc(ini) + '</span>') +
            '<h4 class="tm-name-plain">' + esc(m.name) + '</h4>' + (m.role ? '<p class="tm-role">' + esc(m.role) + '</p>' : '') + (links ? '<div class="tm-foot"><div class="tm-links">' + links + '</div></div>' : '') + '</article></li>';
        }).join("") + '</ul></section>';
      }).join("");
    }).catch(function () { box.innerHTML = '<p class="st-note">The team could not load. Check your connection and refresh.</p>'; });
  }

  function chipRow(key, current, items, allLabel) {
    return '<div class="chips"><button class="chip" data-set="' + key + '=" aria-pressed="' + !current + '">' + allLabel + '</button>' +
      items.map(function (it) { return '<button class="chip" data-set="' + key + '=' + it.value + '" aria-pressed="' + (String(current) === String(it.value)) + '"' + (it.title ? ' title="' + esc(it.title) + '"' : "") + '>' + esc(it.label) + '</button>'; }).join("") + '</div>';
  }

  function yearSpan(t) {
    var m = String(t.years || t.name).match(/(\d{4})(?:\s*[–-]\s*(\d{4}))?/);
    if (!m) return [0, 0];
    return [Number(m[1]), Number(m[2] || m[1])];
  }
  function topicalsList(s, params) {
    var paper = params.get("paper");
    var needle = (params.get("q") || "").trim().toLowerCase();
    var topicIndex = {};
    s.topics.forEach(function (t, i) { topicIndex[t.code] = i; });
    return TOPICALS.filter(function (t) { return t.subject === s.key; })
      .filter(function (t) { return !paper || String(t.component) === paper; })
      .filter(function (t) { return !needle || t.name.toLowerCase().indexOf(needle) >= 0; })
      .sort(function (a, b) {
        var ya = yearSpan(a), yb = yearSpan(b);
        return (a.component - b.component) || String(a.topic).localeCompare(String(b.topic), undefined, { numeric: true }) ||
          (yb[1] - ya[1]) || (yb[0] - ya[0]) || a.name.localeCompare(b.name, undefined, { numeric: true });
      });
  }
  function coverGrid(s, params) {
    var list = topicalsList(s, params);
    if (!list.length) return '<div id="coverGrid" class="panel empty"><span class="subject-icon" style="margin:0 auto">' + I.file + '</span><h3>No topicals match</h3><p>Try another paper or clear the search.</p></div>';
    var groups = [];
    list.forEach(function (t) {
      var g = groups[groups.length - 1];
      if (!g || g.component !== t.component) groups.push(g = { component: t.component, items: [] });
      g.items.push(t);
    });
    return '<div id="coverGrid" class="topic-groups">' + groups.map(function (g) {
      var c = comp(s, g.component), name = groupName(s, g.component), title = c && c.title && c.title !== name ? c.title : "";
      var topics = [];   // a topic split into year ranges shows as one row
      g.items.forEach(function (t) {
        var last = topics[topics.length - 1];
        if (last && baseName(last[0]) === baseName(t)) last.push(t); else topics.push([t]);
      });
      return '<section><h3 class="topic-head">' + esc(name) + (title ? '<small>' + esc(title) + '</small>' : '') + '</h3><div class="topic-list">' + topics.map(function (all) {
        var t = all[0], ys = [].concat.apply([], all.map(function (x) { return String(x.years || "").match(/\d{4}/g) || []; })).map(Number);
        var span = ys.length ? Math.min.apply(null, ys) + (Math.max.apply(null, ys) > Math.min.apply(null, ys) ? "–" + Math.max.apply(null, ys) : "") : "";
        var count = all.reduce(function (a, x) { return a + (x.questions || 0); }, 0);
        var meta = [span, count ? count + " questions" : ""].filter(Boolean).join(" · ");
        var tg = topicGroup(t), dn = doneOf(tg[0].id), tot = dn ? topicRows(tg).length : 0;
        return '<a class="topic-row" href="#/topic/' + tg[0].id + '"><span class="pnum">' + esc(t.topic) + '</span><span class="row-main"><span class="row-title">' + esc(baseName(t)) + '</span><span class="row-sub">' + esc(meta) + (dn ? ' <em class="row-done' + (dn >= tot ? ' all' : '') + '">' + Math.min(dn, tot) + ' of ' + tot + ' done</em>' : '') + '</span></span>' + I.arrow + '</a>';
      }).join("") + '</div></section>';
    }).join("") + '</div>';
  }
  function topicalsView(s, params) {
    var comps = Array.from(new Set(TOPICALS.filter(function (t) { return t.subject === s.key; }).map(function (t) { return t.component; }))).sort();
    return '<div class="filters"><label class="search">' + I.search + '<input id="q" class="field" placeholder="Search topics…" aria-label="Search topics" value="' + esc(params.get("q") || "") + '"></label>' +
      chipRow("paper", params.get("paper"), comps.map(function (n) { var c = comp(s, n); return { value: n, label: groupName(s, n), title: c && c.title }; }), "All papers") + '</div>' +
      coverGrid(s, params);
  }

  function papersView(s, params) {
    var paper = params.get("paper"), year = params.get("year");
    var all = PAPERS.filter(function (p) { return p.subject === s.key; });
    var comps = Array.from(new Set(all.map(function (p) { return p.component; }))).sort();
    var years = Array.from(new Set(all.map(function (p) { return p.year; }))).sort(function (a, b) { return b - a; });
    var list = all.filter(function (p) { return (!paper || String(p.component) === paper) && (!year || String(p.year) === year); });
    var html = '<div class="filters">' +
      chipRow("paper", paper, comps.map(function (n) { var c = comp(s, n); return { value: n, label: "Paper " + n, title: c && c.title }; }), "All papers") +
      chipRow("year", year, years.map(function (y) { return { value: y, label: y }; }), "All years") + '</div>';
    if (!list.length) return html + '<div class="panel empty"><h3>No papers match</h3><p>Try another paper number or year.</p></div>';
    var byYear = {};
    list.forEach(function (p) { (byYear[p.year] = byYear[p.year] || {}); (byYear[p.year][p.session] = byYear[p.year][p.session] || []).push(p); });
    html += '<div class="years">' + Object.keys(byYear).sort(function (a, b) { return b - a; }).map(function (y) {
      return '<section class="panel" style="overflow:hidden"><h3 class="year-head">' + y + '</h3>' +
        Object.keys(byYear[y]).sort(function (a, b) { return SESSION_ORDER[a] - SESSION_ORDER[b]; }).map(function (ses) {
          var rows = byYear[y][ses].sort(function (a, b) { return paperNo(a).localeCompare(paperNo(b), undefined, { numeric: true }); });
          return '<div class="series"><p class="label-caps series-head">' + SESSION[ses] + '</p><ul class="rows">' + rows.map(function (p) {
            var c = comp(s, p.component);
            return '<li class="row"><span class="pnum">' + paperNo(p) + '</span><a class="row-main" href="#/view/' + p.id + '"><span class="row-title">Paper ' + paperNo(p) + (c ? " · " + esc(c.title) : "") + '</span><span class="row-sub">' + esc((c && c.stage ? c.stage + " · " : "") + p.code + " · " + SESSION[p.session] + " " + p.year) + '</span></a>' +
              '<span class="row-links"><a class="mini primary" href="#/view/' + p.id + '" title="Question paper">QP</a>' +
              (p.ms ? '<a class="mini" href="#/view/' + p.id + '?show=ms" title="Mark scheme">MS</a>' +
                '<a class="mini" href="#/view/' + p.id + '?split=1" title="Question paper and mark scheme side by side">' + I.split + '<span class="lbl"> Both</span></a>' : "") +
              '<a class="mini" href="#/mock/' + p.id + '" title="Take this paper as a timed mock test">Mock</a></span></li>';
          }).join("") + '</ul></div>';
        }).join("") + '</section>';
    }).join("") + '</div>';
    return html;
  }

  /* viewer */
  function pane(label, url, name) {
    var u = fileUrl(url);
    var signed = window.BE_auth && window.BE_auth.enabled && window.PDF_SIGNER;
    return '<div class="pane is-loading" data-path="' + esc(url) + '"><div class="pane-label"><span class="label-caps">' + label + '</span><span class="row-links"><button class="mini pane-full" type="button" data-full aria-label="Full screen" title="Full screen (F)" aria-keyshortcuts="F"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span class="lbl"> Full screen</span></button><a class="mini" href="' + (signed ? "#" : u) + '" target="_blank" rel="noopener" data-open>' + I.ext + '<span class="lbl"> Open</span></a><a class="mini" href="' + (signed ? "#" : u) + '" download="' + esc(name) + '" data-dl>' + I.dl + '<span class="lbl"> Download</span></a></span></div>' +
      '<div class="pane-body"><div class="pane-sk" aria-hidden="true"><div class="sk-page"><span class="sk" style="width:46%;height:16px"></span><span class="sk" style="width:92%;height:11px;margin-top:26px"></span><span class="sk" style="width:88%;height:11px"></span><span class="sk" style="width:95%;height:11px"></span><span class="sk" style="width:60%;height:11px"></span><span class="sk" style="width:100%;height:150px;margin-top:26px;border-radius:6px"></span><span class="sk" style="width:90%;height:11px;margin-top:26px"></span><span class="sk" style="width:72%;height:11px"></span></div></div>' +
      '<iframe ' + (signed ? 'data-src' : 'src') + '="' + u + '#toolbar=1&navpanes=0" title="' + esc(label) + '" loading="lazy"></iframe></div></div>';
  }
  /* what a free account gives, shown wherever a guest meets a topical */
  function accountPitch(h) {
    return '<div class="acct-pitch"><span class="subject-icon" style="margin:0 auto"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></span>' +
      '<h3>' + h + '</h3><p>Topicals are free with an account. It takes under a minute.</p>' +
      '<ul class="acct-perks"><li>Every topic, split year by year</li><li>Join years into one PDF: questions, mark schemes or both</li><li>Practice questions marked instantly, worksheets</li><li>Your ticks, scores and stars on every device</li></ul>' +
      '<div class="acct-actions"><button class="mini primary" type="button" data-acct="up">Create free account</button><button class="mini" type="button" data-acct="in">Log in</button></div>' +
      '<p class="st-note">Past papers, mark schemes, notes and the grade calculator stay open without an account.</p></div>';
  }
  function wirePitch(root, after) {
    root.querySelectorAll("[data-acct]").forEach(function (b) { b.addEventListener("click", function () { window.BE_auth.open(after, null, b.dataset.acct); }); });
  }
  function lockedView(p, title, sub, backHref) {
    app.innerHTML = '<div class="viewer"><div class="viewer-bar"><div class="wrap"><div class="viewer-title"><a class="back" href="' + backHref + '">' + I.back + ' Library</a><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div></div></div>' +
      '<main class="page"><div class="wrap"><div class="panel empty locked">' + accountPitch("Make a free account to open this topical") + '</div></div></main></div>';
    wirePitch(app, render);
    window.scrollTo(0, 0);
  }
  function hydratePanes() {
    /* "All years" of a topic split into year ranges: join every year of every part here, then show it like any PDF */
    app.querySelectorAll(".pane[data-join]").forEach(function (el) {
      var t = BY_ID[el.getAttribute("data-join")]; if (!t) return;
      var list = topicRows(topicGroup(t)).filter(function (r) { return r.tid; });
      var sk = el.querySelector(".pane-sk"), note = document.createElement("p");
      note.className = "pane-join-note"; note.setAttribute("role", "status"); note.textContent = "Joining all " + list.length + " years into one PDF…";
      if (sk) sk.appendChild(note);
      joinTopic(t, list, "both", function (i, n) { note.textContent = "Joining all years into one PDF: " + i + " of " + n + "…"; }).then(function (bytes) {
        var u = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), f = el.querySelector("iframe");
        el.querySelectorAll("[data-open],[data-dl]").forEach(function (a) { a.href = u; });
        if (phoneReader()) { phonePages(el, u, 1); return; }
        if (f) { f.removeAttribute("data-src"); f.src = u + "#toolbar=1&navpanes=0"; }
      }).catch(function (e) {
        if (e && e.message === "login") { window.BE_auth.open(render); return; }
        window.BE_net.why().then(function (why) { paneError(el, why); });
      });
    });
    splitPanes();
    if (!(window.BE_auth && window.BE_auth.enabled && window.PDF_SIGNER)) return;
    app.querySelectorAll("[data-extra]").forEach(function (a) {
      var path = a.getAttribute("data-extra");
      window.BE_auth.signedUrl(path, fileUrl(path)).then(function (u) { a.href = u; }).catch(function () {});
    });
    app.querySelectorAll(".pane[data-path]:not([data-only])").forEach(function (el) {
      var path = el.getAttribute("data-path");
      var show = function (u) {
        var f = el.querySelector("iframe"), page = el.dataset.page;
        el.querySelectorAll("[data-open],[data-dl]").forEach(function (a) { a.href = u; });
        if (phoneReader()) { phonePages(el, u, +page || 1); return; }
        if (f) f.src = u + "#" + (page ? "page=" + page + "&" : "") + "toolbar=1&navpanes=0";
      };
      (window.BE_offline ? window.BE_offline.blobUrl(path) : Promise.resolve(null)).then(function (b) {   // saved on this device: open it from here
        return b || window.BE_auth.signedUrl(path, fileUrl(path));
      }).then(show).catch(function (e) {
        if (e.message === "login") { window.BE_auth.open(render); return; }
        window.BE_net.why().then(function (why) { paneError(el, why); });
      });
    });
  }
  /* side by side for a topical: one file holds each question followed by its mark scheme. It is fetched once and cut
     into two PDFs, question pages on the left and mark scheme pages on the right. Each pane keeps a map from the file's
     page numbers to its own, so the question bar still lands both panes on the right page. */
  function splitPanes() {
    var panes = [].slice.call(app.querySelectorAll(".pane[data-only]")); if (!panes.length) return;
    var el0 = panes[0], path = el0.getAttribute("data-path"), tid = el0.getAttribute("data-tid"), year = el0.getAttribute("data-year");
    function whole() {   // if cutting fails, both panes show the whole file, as before
      panes.forEach(function (el) { delete el._map; });
      return (window.BE_offline ? window.BE_offline.blobUrl(path) : Promise.resolve(null)).then(function (b) {
        return b || (window.BE_auth && window.BE_auth.enabled && window.PDF_SIGNER ? window.BE_auth.signedUrl(path, fileUrl(path)) : fileUrl(path));
      });
    }
    function put(el, u, page) {
      var f = el.querySelector("iframe");
      el.querySelectorAll("[data-open],[data-dl]").forEach(function (a) { a.href = u; });
      if (phoneReader()) { phonePages(el, u, page || 1); return; }
      if (f) { f.removeAttribute("data-src"); f.src = u + "#" + (page > 1 ? "page=" + page + "&" : "") + "toolbar=1&navpanes=0"; }
    }
    var kinds = fetch("/assets/pages/" + tid + ".json").then(function (r) { return r.ok ? r.json() : {}; }).then(function (pm) { return String(((pm || {})[year] || {}).p || ""); });
    Promise.all([kinds, whole(), loadPdfLib()]).then(function (got) {
      var kind = got[0], url = got[1], L = got[2];
      if (!/q/.test(kind) || !/m/.test(kind)) throw new Error("kinds");
      return fetch(url).then(function (r) { if (!r.ok) throw new Error("file"); return r.arrayBuffer(); }).then(function (buf) {
        return L.PDFDocument.load(buf, { ignoreEncryption: true }).then(function (src) {
          return Promise.all(panes.map(function (el) {
            var k = el.getAttribute("data-only"), keep = [], map = {};
            for (var i = 0; i < kind.length && i < src.getPageCount(); i++) if (kind.charAt(i) === k) keep.push(i);
            if (!keep.length) throw new Error("empty");
            // any page of the file maps to this pane's page for it: the same page if it is ours, else the next of ours (or the last)
            for (var j = 0, n = 0; j < kind.length; j++) { while (n < keep.length - 1 && keep[n] < j) n++; map[j + 1] = keep[n] < j ? keep.length : n + 1; }
            el._map = function (pg) { return map[+pg] || 1; };
            return L.PDFDocument.create().then(function (out) {
              return out.copyPages(src, keep).then(function (ps) { ps.forEach(function (x) { out.addPage(x); }); return out.save(); });
            }).then(function (bytes) { put(el, URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), el._map(el.dataset.page || 1)); });
          }));
        });
      });
    }).catch(function (e) {
      if (e && e.message === "login") { window.BE_auth.open(render); return; }
      whole().then(function (u) { panes.forEach(function (el) { put(el, u, +el.dataset.page || 1); }); })
        .catch(function () { window.BE_net.why().then(function (why) { panes.forEach(function (el) { paneError(el, why); }); }); });
    });
  }
  /* phones: most phone browsers show a PDF inside a frame as a blank box (Android) or one page (iPhone),
     so there the pages are drawn with PDF.js, stacked at full width, each one only when it scrolls near */
  function phoneReader() { return matchMedia("(max-width: 760px) and (pointer: coarse)").matches || /Android|iPhone|iPod/.test(navigator.userAgent); }
  function phonePages(el, url, startPage) {
    var body = el.querySelector(".pane-body"); if (!body || !window.BE_practice) return;
    el.classList.add("is-phone-pdf");
    window.BE_practice.loadPdfjs().then(function (lib) { return lib.getDocument(url).promise; }).then(function (doc) {
      el.classList.remove("is-loading");
      var list = document.createElement("div"); list.className = "phone-pages";
      body.innerHTML = ""; body.appendChild(list);
      var w = list.clientWidth || body.clientWidth || innerWidth, dpr = Math.min(2.5, window.devicePixelRatio || 1), slots = [];
      for (var i = 1; i <= doc.numPages; i++) {
        var s = document.createElement("div"); s.className = "phone-page"; s.dataset.n = i; s.style.aspectRatio = "595 / 842";
        s.innerHTML = '<span class="phone-page-no">' + i + ' / ' + doc.numPages + '</span>'; list.appendChild(s); slots.push(s);
      }
      function draw(s) {
        if (s.dataset.done) return; s.dataset.done = "1";
        doc.getPage(+s.dataset.n).then(function (pg) {
          var vp0 = pg.getViewport({ scale: 1 }); s.style.aspectRatio = vp0.width + " / " + vp0.height;
          var vp = pg.getViewport({ scale: (w * dpr) / vp0.width }), c = document.createElement("canvas");
          c.width = vp.width; c.height = vp.height; c.setAttribute("aria-label", "Page " + s.dataset.n);
          return pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise.then(function () { s.insertBefore(c, s.firstChild); });
        }).catch(function () { delete s.dataset.done; });
      }
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) draw(e.target); }); }, { rootMargin: "800px 0px" });
        slots.forEach(function (s) { io.observe(s); });
      } else slots.forEach(draw);
      if (startPage > 1 && slots[startPage - 1]) setTimeout(function () { slots[startPage - 1].scrollIntoView({ block: "start" }); }, 60);
    }).catch(function () { window.BE_net.why().then(function (why) { paneError(el, why); }); });
  }
  /* a paper that could not be fetched says why, instead of leaving a blank frame */
  function paneError(el, why) {
    var body = el.querySelector(".pane-body"); if (!body) return;
    el.classList.remove("is-loading");
    var msg = why === "offline" ? ["You're offline", "Your internet connection dropped. Check Wi-Fi or mobile data, then try again."]
      : why === "blocked" ? ["Your network can't reach our papers server", "The site loaded, but the server that holds the PDFs (pages.dev) didn't answer. Some school, office and home networks block it. Try mobile data or another Wi-Fi, or turn off a VPN or ad blocker for this site."]
      : ["This paper didn't open", "Something went wrong on our side. Try again in a minute."];
    body.innerHTML = '<div class="pane-error" role="alert"><h3>' + msg[0] + '</h3><p>' + msg[1] + '</p><button class="mini primary" type="button" data-retry>Try again</button></div>';
    body.querySelector("[data-retry]").addEventListener("click", function () { render(); });
  }
  function shake(el) { if (!el) return; el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
  /* a short note at the bottom of the screen, so a save never goes unconfirmed */
  /* gentle sign-up nudges for guests: each kind shows once per device, and never to signed-in students */
  function guest() { return window.BE_auth && window.BE_auth.enabled && !window.BE_auth.user(); }
  window.BE_nudge = function (kind, text) {
    if (!guest() || store("be-nudge-" + kind)) return;
    store("be-nudge-" + kind, "1");
    var old = document.getElementById("nudge"); if (old) old.remove();
    var n = document.createElement("div"); n.id = "nudge"; n.className = "nudge"; n.setAttribute("role", "status");
    n.innerHTML = '<p>' + esc(text) + '</p><div class="nudge-actions"><button class="mini primary" type="button" data-n="up">Create free account</button><button class="mini" type="button" data-n="x">Not now</button></div>';
    document.body.appendChild(n); requestAnimationFrame(function () { n.classList.add("on"); });
    n.addEventListener("click", function (e) { var b = e.target.closest("[data-n]"); if (!b) return; n.remove(); if (b.dataset.n === "up") window.BE_auth.signup(); });
    setTimeout(function () { if (document.body.contains(n)) { n.classList.remove("on"); setTimeout(function () { n.remove(); }, 300); } }, 12000);
  };
  var PRAC_IC = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>';
  var MCQ_KEYS = ["ig-biology", "ig-chemistry", "ig-physics", "biology", "chemistry", "physics"];
  /* multiple choice practice, on the home page: answer online with instant marking */
  /* feature cards on the home page: a newcomer sees each one on up to PROMO_MAX visits, never again once the feature was used,
     and at most two at a time so the page stays light. Counts live on this device and, when signed in, in the account. */
  var PROMO_MAX = 10, PROMO_USED = 99;
  function promoState() {
    var st = {}; try { st = JSON.parse(store("be-promo") || "{}") || {}; } catch (e) { st = {}; }
    var u = window.BE_auth && window.BE_auth.user && window.BE_auth.user(), m = u && u.user_metadata && u.user_metadata.be_promo;
    if (m) Object.keys(m).forEach(function (k) { st[k] = Math.max(st[k] || 0, +m[k] || 0); });
    return st;
  }
  var promoSync = 0;
  function promoSave(st) {
    store("be-promo", JSON.stringify(st));
    clearTimeout(promoSync);
    promoSync = setTimeout(function () { if (window.BE_auth && window.BE_auth.setMeta && window.BE_auth.user && window.BE_auth.user()) window.BE_auth.setMeta({ be_promo: st }).catch(function () {}); }, 4000);
  }
  function promoUsed(key) { var st = promoState(); if ((st[key] || 0) >= PROMO_USED) return; st[key] = PROMO_USED; promoSave(st); }
  function promoNew(key) { return (promoState()[key] || 0) < PROMO_MAX; }
  /* the subject's tools: pages of their own, so links with icons under the tabs rather than more tabs */
  function secTools(s) {
    var ic = function (d) { return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
    var t = [];
    if (MCQ_KEYS.indexOf(s.key) >= 0) t.push(['#/practice?subject=' + s.key, ic('<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>'), "Practice", "Multiple choice"]);
    t.push(['#/worksheet?subject=' + s.key, ic('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'), ["Worksheet maker", "Worksheets"], "Mix topics into a PDF"]);
    t.push(['#/grades?subject=' + s.key, ic('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h4"/>'), ["Grade calculator", "Grades"], "Real thresholds"]);
    if (window.BE_offline && window.BE_offline.ok && !s.comingSoon) t.push(['#/saved?s=' + s.key, ic('<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/>'), "Save offline", '<span data-offsize="' + s.key + '">…</span>']);
    return '<nav class="sec-tools" aria-label="' + esc(s.name) + ' tools">' + t.map(function (x) {
      return '<a class="sec-tool" href="' + x[0] + '"><span class="sec-tool-ic">' + x[1] + '</span><span class="sec-tool-txt"><b>' + (typeof x[2] === "string" ? x[2] : '<span class="tool-long">' + x[2][0] + '</span><span class="tool-short">' + x[2][1] + '</span>') + '</b><small>' + x[3] + '</small></span></a>';
    }).join("") + '</nav>';
  }
  function promoCards(lv) {
    var st = promoState(), seen = {}; try { seen = JSON.parse(sessionStorage.getItem("be-promo-s") || "{}") || {}; } catch (e) {}
    var off = window.BE_offline && window.BE_offline.ok && window.BE_offline.list ? Object.keys(window.BE_offline.list()).length : 0;
    if (off) st.offline = PROMO_USED;   // already saved something: they know
    var list = [["offline", function () { return offlineCard(lv); }], ["practice", function () { return practiceCard(lv); }], ["mock", mockCard]];   // 3.4: "Download it your way" left the rotation and always shows (see the home page)
    var out = [], changed = false;
    for (var i = 0; i < list.length && out.length < 2; i++) {
      var k = list[i][0]; if ((st[k] || 0) >= PROMO_MAX) continue;
      var h = list[i][1](); if (!h) continue;
      out.push(h);
      if (!seen[k]) { seen[k] = 1; st[k] = (st[k] || 0) + 1; changed = true; }   // one count per visit, however often the home page redraws
    }
    try { sessionStorage.setItem("be-promo-s", JSON.stringify(seen)); } catch (e) {}
    if (changed || off) promoSave(st);
    return out.join("");
  }
  function practiceCard(lv) {
    var subs = DATA.subjects.filter(function (x) { return levelOf(x) === lv && MCQ_KEYS.indexOf(x.key) >= 0; });
    if (!subs.length) return "";
    var demo = '<div class="pc-demo" aria-hidden="true"><p class="pc-q">Which particle has no charge?</p>' +
      [["A", "electron"], ["B", "neutron", 1], ["C", "proton"], ["D", "ion"]].map(function (o) { return '<span class="pc-opt' + (o[2] ? ' is-right' : '') + '"><b>' + o[0] + '</b>' + o[1] + (o[2] ? '<i>Correct</i>' : '') + '</span>'; }).join("") + '</div>';
    return '<section class="pcard" aria-labelledby="pcTitle">' + demo +
      '<div class="pc-body"><p class="offc-eyebrow">Free, marked as you go</p><h2 id="pcTitle" class="offc-title">Practise multiple choice online</h2>' +
      '<p class="offc-sub">Every real ' + (lv === "ig" ? "Paper 1 and 2" : "Paper 1") + ' question, one at a time. Tap A, B, C or D and see straight away if you are right. Pick topics and years, or practise a whole topic. Wrong answers are kept, so you can come back and beat them.</p>' +
      '<div class="offc-subs">' + subs.map(function (x) { return '<a class="offc-sub-link" href="#/practice?subject=' + x.key + '"><b>' + esc(x.name) + '</b><span>Practise</span></a>'; }).join("") + '</div>' +
      '<div class="offc-actions"><a class="mini primary offc-go" href="#/practice?subject=' + subs[0].key + '">Start practising</a><a class="offc-mine" href="#/practice?review=wrong">Try your wrong answers again</a></div></div></section>';
  }
  /* timed mock tests, on the home page: a real paper against the clock, marked, with scores kept */
  function mockCard() {
    var demo = '<div class="mk-demo" aria-hidden="true"><div class="mk-clock"><svg viewBox="0 0 120 120" width="112" height="112"><circle cx="60" cy="60" r="50" class="mk-ring"/><circle cx="60" cy="60" r="50" class="mk-arc"/></svg><b>1:14:59</b><small>left</small></div>' +
      '<div class="mk-score"><span>Last mock</span><b>62 / 75</b><i style="--w:83%"></i></div></div>';
    return '<section class="pcard mcard" aria-labelledby="mcTitle">' + demo +
      '<div class="pc-body"><p class="offc-eyebrow">Free with an account</p><h2 id="mcTitle" class="offc-title">Sit a timed mock exam</h2>' +
      '<p class="offc-sub">Pick a real past paper and sit it against the official time, like the exam hall. When the clock stops, mark it question by question with the mark scheme, see which topics cost you marks, and watch your scores climb on a chart as exam day gets closer.</p>' +
      '<ul class="mk-list"><li>The real time limit, with a clock that survives a reload</li><li>Marks per question, matched to topics</li><li>Every score kept, with progress charts and exam countdowns</li></ul>' +
      '<div class="offc-actions"><a class="mini primary offc-go" href="#/account">Start a mock</a><a class="offc-mine" href="#/grades">Or check a grade</a></div></div></section>';
  }
  /* "Revise with no internet": the subject download, on the home page with the sizes of the student's own level */
  function offlineCard(lv) {
    if (!window.BE_offline || !window.BE_offline.ok) return "";
    var mine = shelfSubject(lv), subs = DATA.subjects.filter(function (x) { return levelOf(x) === lv && !x.comingSoon; });
    if (mine) subs.sort(function (a, b) { return (b.key === mine.key) - (a.key === mine.key); });
    return '<section class="offc" aria-labelledby="offcTitle">' +
      '<div class="offc-art" aria-hidden="true"><svg viewBox="0 0 120 120" width="120" height="120" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect class="offc-dev" x="30" y="14" width="60" height="92" rx="10"/><path class="offc-dev" d="M52 98h16"/>' +
        '<g class="offc-sheets"><rect x="42" y="30" width="36" height="12" rx="3"/><rect x="42" y="47" width="36" height="12" rx="3"/><rect x="42" y="64" width="36" height="12" rx="3"/></g>' +
        '<g class="offc-down"><circle cx="92" cy="26" r="15"/><path d="M92 18v14M86 27l6 6 6-6"/></g>' +
        '<g class="offc-nowifi"><path d="M10 92a20 20 0 0 1 26 0M15 98a12 12 0 0 1 16 0"/><circle cx="23" cy="104" r="1.6"/><path d="M8 84l30 26"/></g></svg></div>' +
      '<div class="offc-body"><p class="offc-eyebrow"><span class="offc-new">New</span> Works with no internet</p>' +
        '<h2 id="offcTitle" class="offc-title">Take a whole subject offline</h2>' +
        '<p class="offc-sub">Save past papers, mark schemes and topicals on your phone or laptop in one go, for the bus, a flight or a school with bad Wi-Fi. Pick only Paper 1, only topicals or just the last few years. You see the size before anything downloads.</p>' +
        '<div class="offc-subs">' + subs.map(function (x) { return '<a class="offc-sub-link" href="#/saved?s=' + x.key + '"><b>' + esc(x.name) + '</b><span data-offsize="' + x.key + '">…</span></a>'; }).join("") + '</div>' +
        '<div class="offc-actions"><a class="mini primary offc-go" href="#/saved' + (mine ? '?s=' + mine.key : '') + '">Choose what to save</a>' + (window.BE_offline.isSaved && Object.keys(window.BE_offline.list()).length ? '<a class="offc-mine" href="#/saved">On this device: ' + Object.keys(window.BE_offline.list()).length + ' saved</a>' : '') + '</div></div></section>';
  }
  /* New Year season (season.js decides the dates) */
  function newYearCard() {
    if (!window.BE_season || !window.BE_season.active) return "";
    var now = new Date(), m = now.getMonth(), day = now.getDate(), e = nextExam(), mine = window.BE_study && window.BE_study.nextExam();
    var cheers = m === 0 || (m === 11 && day >= 15);   // greetings only from 15 December; before that it is simply winter revision
    var title = m === 0 ? "Happy " + now.getFullYear() + " from BeforeExams" : cheers ? "Happy New Year from BeforeExams" : "Winter revision starts now";
    var days = mine ? mine.days : e.days, what = mine ? "to your " + esc(mine.name) + " exam" : "to " + e.name + " exams";
    var line = cheers ? "Good luck in your " + e.year + " exams. A few questions a day keeps every topic fresh." : "Snow is falling and " + e.name + " " + e.year + " is getting close. Ten questions today show which topics need you most.";
    var arm = '<path d="M0 0V-21M0-7.5l-5-5M0-7.5l5-5M0-14l-4-4M0-14l4-4M0-19l-2.2-2.2M0-19l2.2-2.2"/>';
    var flake = '<svg viewBox="-24 -24 48 48" width="40" height="40" fill="none" stroke="url(#nyIce)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<defs><linearGradient id="nyIce" x1="0" y1="-24" x2="0" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9fd3ff"/></linearGradient></defs>' +
      [0, 60, 120, 180, 240, 300].map(function (r) { return '<g transform="rotate(' + r + ')">' + arm + '</g>'; }).join("") +
      '<path d="M0-4.2L3.6-2.1V2.1L0 4.2L-3.6 2.1V-2.1Z" fill="rgba(200,230,255,.25)"/></svg>';
    return '<section class="ny-card' + (cheers ? ' is-cheers' : '') + '">' +
      '<span class="ny-emblem" aria-hidden="true"><span class="ny-spin">' + flake + '</span></span>' +
      '<div class="ny-text"><h2>' + title + '</h2><p>' + line + '</p></div>' +
      '<div class="ny-side"><p class="ny-count"><strong>' + days + '</strong><span>days ' + what + '</span></p>' +
      '<a class="ny-go" href="#/practice">Practise questions</a></div></section>';
  }
  /* signed in but no subjects chosen yet: ask, because choosing them puts them first everywhere */
  function subjectsBanner(lv) {
    var st = window.BE_study, u = window.BE_auth && window.BE_auth.user && window.BE_auth.user();
    if (!u || !st || !st.loaded || !st.loaded()) return "";
    var p = st.profile && st.profile();
    if (p && p.subjects && p.subjects.length) return "";
    var later = +(store("be-subj-later") || 0); if (later && Date.now() - later < 3 * 864e5) return "";
    var subs = DATA.subjects.filter(function (x) { return levelOf(x) === lv && !x.comingSoon; });
    return '<section class="subj-ask glass" id="subjAsk"><div class="subj-ask-txt"><p class="offc-eyebrow">One step left</p><h2>Choose your subjects</h2>' +
      '<p>Tell BeforeExams what you take, and your subjects come first in the library, in practice and in the question of the day. Your exam dates and progress targets go with them.</p>' +
      '<div class="subj-ask-chips" aria-hidden="true">' + subs.map(function (x) { return '<span>' + esc(x.name) + '</span>'; }).join("") + '</div></div>' +
      '<div class="subj-ask-act"><a class="mini primary offc-go" href="#/account">Choose my subjects</a><button class="join-x" type="button" id="subjLater" aria-label="Remind me later">Later</button></div></section>';
  }
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#subjLater")) { store("be-subj-later", String(Date.now())); var b = document.getElementById("subjAsk"); if (b) b.remove(); } });
  function joinBanner() {
    if (!guest() || store("be-join-hide")) return "";
    return '<section class="join glass" id="joinBanner"><div><b>Make a free account</b><p>Open every topical, choose your subjects so they come first, join years into one PDF, practise with instant marking, and keep your scores, ticks and stars on every device.</p></div>' +
      '<div class="join-actions"><button class="mini primary" type="button" id="joinUp">Sign up free</button><button class="join-x" type="button" id="joinX" aria-label="Hide">×</button></div></section>';
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("#joinUp")) window.BE_auth.signup();
    if (e.target.closest && e.target.closest("#joinX")) { store("be-join-hide", "1"); var j = document.getElementById("joinBanner"); if (j) j.remove(); }
  });
  /* share a page with a friend: the phone's own share sheet if there is one, else Telegram or copy the link */
  window.BE_share = function (title) {
    var url = location.origin + "/" + location.hash, text = title + " · BeforeExams (free Cambridge past papers)";
    if (navigator.share) { navigator.share({ title: title, text: text, url: url }).catch(function () {}); return; }
    var old = document.getElementById("shareMenu"); if (old) { old.remove(); return; }
    var m = document.createElement("div"); m.id = "shareMenu"; m.className = "nudge on share-menu"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Share");
    m.innerHTML = '<p><b>Send this to a friend</b></p><div class="nudge-actions"><a class="mini primary" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text) + '">Telegram</a><button class="mini" type="button" data-s="copy">Copy link</button><button class="mini" type="button" data-s="x">Close</button></div>';
    document.body.appendChild(m);
    m.addEventListener("click", function (e) {
      var b = e.target.closest("[data-s], a"); if (!b) return;
      if (b.dataset.s === "copy") { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast("Link copied."); }, function () { prompt("Copy this link:", url); }); }
      m.remove();
    });
  };
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-share]"); if (b) window.BE_share(b.getAttribute("data-share")); });
  /* full screen PDF: fills the site's window (the taskbar and browser stay), not the whole screen. In side by side,
     both panes fill the window together. Esc, F or the button again closes it */
  function maxTarget(pane) { return pane.closest(".viewer-body.split") || pane; }
  var FULL_ON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg><span class="lbl"> Exit full screen</span><kbd class="pane-kbd">Esc</kbd>';
  var FULL_OFF = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span class="lbl"> Full screen</span>';
  function paintFull(root, on) {   // the button says what it does now: an inward icon, "Exit full screen" and the Esc key while full screen
    (root || document).querySelectorAll("[data-full]").forEach(function (b) {
      b.innerHTML = on ? FULL_ON : FULL_OFF; b.classList.toggle("pane-exit", on);
      b.title = on ? "Exit full screen (Esc or F)" : "Full screen (F)"; b.setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
    });
  }
  function closeMax() {
    document.querySelectorAll(".pane-max").forEach(function (p) { p.classList.remove("pane-max"); paintFull(p, false); });
    document.body.classList.remove("has-pane-max");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-full]"); if (!b) return;
    var pane = b.closest(".pane"); if (!pane) return;
    var t = maxTarget(pane);
    if (t.classList.contains("pane-max")) { closeMax(); return; }
    closeMax(); t.classList.add("pane-max"); document.body.classList.add("has-pane-max"); paintFull(t, true);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.querySelector(".pane-max")) closeMax(); });
  /* F: full screen for the open paper (the one under the mouse when two are side by side), and F again to leave */
  var paneHover = null;
  document.addEventListener("pointerover", function (e) { var p = e.target.closest && e.target.closest(".pane"); if (p) paneHover = p; }, { passive: true });
  /* a click inside a PDF hands the keyboard to the browser's PDF viewer, and Esc and F never reach the page.
     As soon as the mouse is back on the page (toolbar, edges), the page takes the keyboard back, so they work again */
  document.addEventListener("pointermove", function () {
    var a = document.activeElement; if (!a || a.tagName !== "IFRAME" || !a.closest(".pane")) return;
    var b = a.closest(".pane").querySelector("[data-full]");
    if (b) b.focus({ preventScroll: true }); else a.blur();
  }, { passive: true });
  document.addEventListener("keydown", function (e) {
    if ((e.key !== "f" && e.key !== "F") || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    var t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.body.classList.contains("auth-open") || [].some.call(document.querySelectorAll("dialog[open], [role=dialog]"), function (d) { return d.getBoundingClientRect().width > 0; })) return;   // a box is open on top
    var mx = document.querySelector(".pane-max"), on = mx && (mx.classList.contains("pane") ? mx : mx.querySelector(".pane"));
    var visible = function (p) { var r = p && p.getBoundingClientRect(); return r && r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
    var pane = on || (visible(paneHover) && document.contains(paneHover) ? paneHover : [].filter.call(document.querySelectorAll(".pane"), visible)[0]);
    var b = pane && pane.querySelector("[data-full]"); if (!b) return;
    e.preventDefault(); b.click();
  });
  function toast(text) {
    var t = document.getElementById("toast") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "toast", className: "toast" }));
    t.setAttribute("role", "status"); t.textContent = text; t.classList.add("on");
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("on"); }, 2400);
  }
  /* the account ask in place, for practice, worksheets and joined downloads; onOk runs once the student is signed in */
  function gateBox(el, onOk) {
    el.innerHTML = '<div class="gate-inline">' + accountPitch("Make a free account to continue") + '</div>';
    wirePitch(el, onOk);
    var first = el.querySelector("[data-acct]"); if (first) first.focus();
  }

  /* one topic: every year as its own PDF, and any years joined into one download */
  function baseName(t) { return t.name.replace(/\s*\(\d{4}(?:[–-]\d{4})?\)$/, ""); }
  function topicGroup(t) { return TOPICALS.filter(function (x) { return x.subject === t.subject && x.component === t.component && baseName(x) === baseName(t); }); }
  function topicRows(group) {
    var rows = [];
    group.forEach(function (t) {
      var yrs = (DATA.years || {})[t.id];
      if (yrs && yrs.length) yrs.forEach(function (y) { rows.push({ label: String(y[0]), year: y[0], href: "#/view/" + t.id + "?y=" + y[0], path: y[1], count: y[2], marks: y[3], tid: t.id }); });
      else rows.push({ label: t.years || "All years", year: +(String(t.years).match(/\d{4}$/) || [0])[0], href: "#/view/" + t.id, path: t.qp, count: t.questions });
    });
    return rows.sort(function (a, b) { return b.year - a.year; });
  }
  var pdfLib = null;
  function loadPdfLib() {
    return pdfLib = pdfLib || new Promise(function (ok, fail) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
      s.onload = function () { ok(window.PDFLib); }; s.onerror = function () { pdfLib = null; fail(new Error("lib")); };
      document.head.appendChild(s);
    });
  }
  /* a joined download gets one cover saying exactly what is inside; each year's own cover is left out.
     "both" keeps question and mark scheme pages, "q" drops mark scheme pages and covers each multiple choice answer line,
     "m" keeps mark scheme pages and turns multiple choice answers into an answer key */
  var MODE_NAME = { both: "Questions and mark schemes", q: "Questions only", m: "Mark schemes only" };
  /* the topical cover, drawn exactly like pipeline/cover.py (same font, positions, sizes and colours) with this download's details */
  var coverAssets = null;
  function loadCover() {
    return coverAssets = coverAssets || new Promise(function (ok, fail) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js";
      s.onload = ok; s.onerror = function () { coverAssets = null; fail(new Error("lib")); };
      document.head.appendChild(s);
    }).then(function () {
      return Promise.all(["/assets/cover/Chococooky.ttf", "/assets/cover/logo.png"].map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("fetch"); return r.arrayBuffer(); }); }));
    });
  }
  var SUBJECT_LINE = { "ig-physics": "IGCSE Physics", "ig-chemistry": "IGCSE Chemistry", "ig-biology": "IGCSE Biology", "ig-maths": "IGCSE Mathematics", "ig-cs": "IGCSE Computer Science",
    biology: "A-Level Biology", chemistry: "A-Level Chemistry", physics: "A-Level Physics", maths: "A-Level Mathematics", cs: "A-Level Computer Science" };
  function makeCover(L, out, o) {
    return loadCover().then(function (a) {
      out.registerFontkit(window.fontkit);
      return Promise.all([out.embedFont(a[0], { subset: true }), out.embedPng(a[1])]);
    }).then(function (r) {
      var font = r[0], logo = r[1], W = 595.2756, H = 841.8898, page = out.addPage([W, H]);
      var c = function (rr, g, b) { return L.rgb(rr / 255, g / 255, b / 255); };
      var GREEN = c(74, 158, 124), DGREEN = c(46, 110, 84), ORANGE = c(233, 162, 59), GREY = c(118, 118, 118), LGREY = L.rgb(0.86, 0.86, 0.86), RING = L.rgb(0.92, 0.92, 0.92), BLACK = L.rgb(0.08, 0.08, 0.08);
      var width = function (t, size) { return font.widthOfTextAtSize(t, size); };
      var spaced = function (x, y, text, size, color, sp, right) {
        var ws = text.split("").map(function (ch) { return width(ch, size); }), total = ws.reduce(function (a, b) { return a + b; }, 0) + sp * (text.length - 1);
        if (right) x -= total;
        text.split("").forEach(function (ch, i) { page.drawText(ch, { x: x, y: y, size: size, font: font, color: color }); x += ws[i] + sp; });
      };
      var cx = 555, cy = H - 397;
      page.drawCircle({ x: cx, y: cy, size: 207, borderColor: RING, borderWidth: 1.6 });
      page.drawCircle({ x: cx, y: cy, size: 147, borderColor: RING, borderWidth: 1.6 });
      page.drawCircle({ x: cx, y: cy, size: 87, color: GREEN });
      page.drawImage(logo, { x: 48, y: H - 78, width: 34, height: 32 });
      page.drawText("Before", { x: 96, y: H - 70, size: 21, font: font, color: BLACK });
      page.drawText("Exams", { x: 96 + width("Before", 21), y: H - 70, size: 21, font: font, color: DGREEN });
      spaced(550, H - 66, o.series || "TOPICAL SERIES", 8.5, GREY, 1.6, true);
      spaced(44, H - 300, o.kicker, 8.5, DGREEN, 1.9);
      var wrap = function (size) {
        var lines = [], cur = "";
        o.title.split(/\s+/).forEach(function (w) { var t = (cur + " " + w).trim(); if (width(t, size) <= 400 || !cur) cur = t; else { lines.push(cur); cur = w; } });
        if (cur) lines.push(cur);
        return lines;
      };
      var size = 50, lines;
      for (;;) {
        lines = wrap(size);
        if (((lines.length <= 2 && lines.every(function (l) { return width(l, size) <= 410; })) || size <= 30) && lines.length <= 3) break;
        size -= 2;
      }
      var y = H - 360, lh = size * 1.25;
      lines.forEach(function (l) { page.drawText(l, { x: 44, y: y, size: size, font: font, color: BLACK }); y -= lh; });
      y += lh;
      page.drawText(o.subject, { x: 44, y: y - 48, size: 19, font: font, color: L.rgb(0.2, 0.2, 0.2) });
      page.drawLine({ start: { x: 45, y: y - 72 }, end: { x: 96, y: y - 72 }, thickness: 3, color: ORANGE });
      page.drawLine({ start: { x: 45, y: H - 659 }, end: { x: 550, y: H - 659 }, thickness: 0.8, color: LGREY });
      var cols = [45, 219, 394];
      o.fields.forEach(function (f, i) {
        var x = cols[i % 3], ylab = i < 3 ? 688 : 739;
        spaced(x, H - ylab, f[0], 8.3, GREY, 1.5);
        page.drawText(String(f[1]), { x: x, y: H - ylab - 19, size: 14, font: font, color: BLACK });
      });
      page.drawText(o.footer || "Practice with purpose. Track what you learn.", { x: 45, y: H - 798, size: 9, font: font, color: GREY });
    });
  }
  function yearsText(ys) {
    var n = ys.map(Number).sort(function (a, b) { return b - a; });
    var run = n.every(function (y, i) { return !i || y === n[i - 1] - 1; });
    return n.length > 2 && run ? n[n.length - 1] + " – " + n[0] : n.join(", ");   // a run reads oldest to newest: 2024 – 2026
  }
  /* question labels written out clearly: "Question 3" and "Paper 22 · Oct/Nov 2015 · Q1", in place of the tiny grey "Q3 QUESTION 9702/22/O/N/15 Q1" */
  var SESSION_LONG = { "F/M": "Feb/March", "M/J": "May/June", "O/N": "Oct/Nov" };
  function sourceText(src) {
    var m = String(src || "").match(/\d{4}\/(\d\d)\/([FMO]\/[MJN])\/(\d\d)\s+Q(\d+)/);
    return m ? "Paper " + m[1] + " · " + (SESSION_LONG[m[2]] || m[2]) + " 20" + m[3] + " · Q" + m[4] : "";
  }
  /* take the question labels (old small ones or the clear ones the PDFs now carry, and a multiple choice answer next
     to them) out of a page's content, so a relabelled page has no hidden text left under the new label */
  var LABEL_OPS = /q 0\.18 0\.49 0\.36 rg 14 [\d.]+ [\d.]+ 12 re f Q\s*BT \/F1 [78] Tf 1 1 1 rg [\d.]+ [\d.]+ Td \((?:[^()\\]|\\.|\([^()]*\))*\) Tj ET(?:\s*BT \/F[12] [789] Tf [\d. ]+ rg [\d.]+ [\d.]+ Td \((?:[^()\\]|\\.)*\) Tj ET)?/g;
  function stripLabels(L, doc, page) {
    var node = page.node, c = node.Contents();
    if (!c) return 0;
    var parts = c instanceof L.PDFArray ? c.asArray().map(function (r) { return doc.context.lookup(r); }) : [c];
    var text = "";
    for (var i = 0; i < parts.length; i++) {
      var s = parts[i], bytes;
      if (s instanceof L.PDFRawStream) bytes = L.decodePDFRawStream(s).decode();
      else if (s && s.getContents) bytes = s.getContents();
      else return 0;
      for (var k = 0; k < bytes.length; k += 8192) text += String.fromCharCode.apply(null, bytes.subarray(k, k + 8192));
      text += "\n";
    }
    var n = 0, out = text.replace(LABEL_OPS, function () { n++; return ""; });
    if (!n) return 0;
    var raw = new Uint8Array(out.length);
    for (var j = 0; j < out.length; j++) raw[j] = out.charCodeAt(j) & 255;
    node.set(L.PDFName.of("Contents"), doc.context.register(doc.context.flateStream(raw)));
    return n;
  }
  /* y is the bottom of the old 12 point label row. Everything stays inside that row (x 14 to 330), which is empty
     on every page apart from the old label, so nothing of the question itself is painted over. */
  function drawLabel(L, pg, reg, bold, y, n, kind, src, answer) {   // kind: "q" or "m", "+" when continued; answer: the letter, for multiple choice
    var text = (kind.charAt(0) === "m" ? "Mark scheme · Question " : "Question ") + n + (kind.charAt(1) === "+" ? " (continued)" : "");
    pg.drawRectangle({ x: 14, y: y, width: 316, height: 12, color: L.rgb(1, 1, 1) });   // the old small label and its paper code
    var w = bold.widthOfTextAtSize(text, 8) + 10;
    pg.drawRectangle({ x: 14, y: y, width: w, height: 12, color: L.rgb(0.18, 0.49, 0.36) });
    pg.drawText(text, { x: 19, y: y + 3.4, size: 8, font: bold, color: L.rgb(1, 1, 1) });
    var st = answer ? "" : sourceText(src);
    if (st) pg.drawText(st, { x: 14 + w + 7, y: y + 3.4, size: 8, font: reg, color: L.rgb(0.2, 0.2, 0.2) });
    if (answer) pg.drawText("Answer: " + answer, { x: 14 + w + 7, y: y + 3, size: 9, font: bold, color: L.rgb(0.1, 0.1, 0.1) });
  }
  /* multiple choice mark schemes are only letters, so they become an answer key: number, letter, where it came from */
  function keyPages(L, out, font, bold, title, answers) {
    var y = 0, page = null;
    answers.forEach(function (a, i) {
      if (!page || y < 50) { page = out.addPage([595.28, 841.89]); page.drawText(title + (i ? " (cont.)" : ""), { x: 40, y: 790, size: 13, font: bold }); y = 760; }
      page.drawText("Q" + a[0], { x: 40, y: y, size: 10, font: bold }); page.drawText(a[2] || "-", { x: 90, y: y, size: 10, font: bold });
      page.drawText(a[1], { x: 120, y: y, size: 9, font: font, color: L.rgb(0.4, 0.4, 0.4) });
      y -= 17;
    });
  }
  function joinPdfs(items, mode, step, info) {
    return loadPdfLib().then(function (L) {
      return L.PDFDocument.create().then(function (out) {
        return Promise.all([out.embedFont(L.StandardFonts.Helvetica), out.embedFont(L.StandardFonts.HelveticaBold)]).then(function (fonts) {
          var offset = 0;   // questions run Q1, Q2, ... straight through all the years
          return makeCover(L, out, info.cover).then(function () { return items.reduce(function (chain, it, i) {
            return chain.then(function () {
              step(i + 1);   // one cover only, at the front: every question's own label already says its year
            }).then(function () {
              return fetch(it.url).then(function (r) { if (!r.ok) throw new Error("fetch"); return r.arrayBuffer(); })
                .then(function (b) { return L.PDFDocument.load(b); })
                .then(function (src) {
                  var meta = it.meta, all = src.getPageIndices(), shift = offset;
                  var keep = !meta ? all.slice(1) : all.filter(function (n) { var k = meta.p.charAt(n); return k !== "c" && (mode === "both" || (mode === "q" ? k !== "m" : k === "m")); });
                  return out.copyPages(src, keep).then(function (pages) {
                    pages.forEach(function (pg, j) {
                      out.addPage(pg);
                      if (meta) stripLabels(L, out, pg);
                      if (meta) (meta.l[keep[j]] || []).forEach(function (l) {
                        var ms = /MARK SCHEME/.test(l[1]), n = +(l[1].match(/^Q(\d+)/) || [0, 0])[1];
                        if (mode === "q" && ms) return;   // that strip is covered below
                        var ans = ms && meta.p.charAt(keep[j]) === "x" ? (meta.a.filter(function (a) { return a[0] === n; })[0] || [])[2] || "-" : "";
                        drawLabel(L, pg, fonts[0], fonts[1], l[0], n + shift, (ms ? "m" : "q") + (/cont/.test(l[1]) ? "+" : ""), (it.srcs || {})[n], ans);
                      });
                      var strips = meta && mode === "q" && meta.s[keep[j]];
                      if (strips) strips.forEach(function (y) { pg.drawRectangle({ x: 0, y: y - 3, width: pg.getWidth(), height: 17, color: L.rgb(1, 1, 1) }); });
                    });
                    if (meta && mode === "m" && meta.a.length) keyPages(L, out, fonts[0], fonts[1], "Answer key, " + it.year, meta.a.map(function (a) { return [a[0] + shift, a[1], a[2]]; }));
                    offset += it.count || 0;
                  });
                });
            });
          }, Promise.resolve()).then(function () { try { out.setTitle(info.cover.title + (info.cover.kicker ? ' · ' + info.cover.kicker.toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }) : ''), { showInWindowTitleBar: true }); } catch (e) {} return out.save(); }); });   // the viewer shows the title, not a random file name
        });
      });
    });
  }
  /* join the chosen year PDFs of a topic (its parts too) into one PDF in the browser: questions numbered straight through,
     one cover; used by the topic page download and by the viewer's "All years" for topics split into year ranges */
  function joinTopic(p, list, mode, step) {
    var s = subj(p.subject), name = baseName(p), maps = {};
    return Promise.all([].concat(
        list.map(function (r) { return window.BE_auth ? window.BE_auth.signedUrl(r.path, fileUrl(r.path)) : fileUrl(r.path); }),
        list.filter(function (r) { return r.tid; }).map(function (r) {
          return fetch("/assets/pages/" + r.tid + ".json").then(function (x) { return x.ok ? x.json() : {}; }).then(function (m) { maps[r.tid] = m; });
        }),
        list.filter(function (r) { return r.tid; }).map(function (r) {   // which paper each question came from, for its label
          return fetch("/assets/jump/" + r.tid + "-" + r.year + ".json").then(function (x) { return x.ok ? x.json() : []; }).then(function (rows) { var o = {}; rows.forEach(function (q) { o[q[0]] = q[1]; }); r.srcs = o; });
        })))
        .then(function (urls) {
          var items = list.slice().sort(function (a, b) { return b.year - a.year; }).map(function (r) { return { url: urls[list.indexOf(r)], year: r.label, count: r.count, srcs: r.srcs, meta: r.tid && maps[r.tid] ? maps[r.tid][r.year] : null }; });
          var questions = list.reduce(function (a, r) { return a + (r.count || 0); }, 0), marks = list.reduce(function (a, r) { return a + (r.marks || 0); }, 0);
          var info = { cover: { title: name, subject: SUBJECT_LINE[p.subject] || s.name, kicker: { both: "TOPICAL PAST PAPERS", q: "TOPICAL QUESTIONS ONLY", m: "TOPICAL MARK SCHEMES ONLY" }[mode],
            fields: [["EXAM BOARD", "Cambridge"], ["SYLLABUS CODE", p.subject === "cs" ? "9608 and 9618" : s.code], ["PAPERS COVERED", groupName(s, p.component).replace(/\s*\(.*\)$/, "")],
              ["YEARS", yearsText(list.map(function (r) { return r.year; }))], ["QUESTIONS", questions + (marks && mode !== "m" ? " (" + marks + " marks)" : "")], ["CONTENTS", { both: "With mark schemes", q: "Questions only", m: "Mark schemes only" }[mode]]] } };
          return joinPdfs(items, mode, function (i) { step(i, items.length); }, info);
        });
  }
  function topicView(id) {
    var p = BY_ID[id];
    if (!p || p.kind !== "topical") { location.hash = "#/"; return; }
    var s = subj(p.subject), rows = topicRows(topicGroup(p)), name = baseName(p);
    var total = rows.reduce(function (a, r) { return a + (r.count || 0); }, 0), marks = rows.reduce(function (a, r) { return a + (r.marks || 0); }, 0);
    document.body.setAttribute("data-glow", p.subject.replace(/^ig-/, ""));
    var unit = rows[0] && rows[0].tid ? (rows.length === 1 ? "year" : "years") : (rows.length === 1 ? "PDF" : "PDFs");
    app.innerHTML = '<main class="page"><div class="wrap topic-page"><a class="back" href="' + backTo(p) + '">' + I.back + ' Library</a>' +
      '<header class="topic-hero" data-glow="' + esc(p.subject.replace(/^ig-/, "")) + '"><p class="label-caps eyebrow">' + esc(LEVEL_NAME[levelOf(s)] + " · " + s.name + " · " + groupName(s, p.component)) + '</p>' +
      '<h1 class="font-brand topic-title">' + esc(name) + '</h1>' +
      '<p class="topic-facts"><span><b>' + rows.length + '</b> ' + unit + '</span>' + (total ? '<span><b>' + total + '</b> questions</span>' : '') + (marks ? '<span><b>' + marks + '</b> marks</span>' : '') + '</p>' +
      '<p class="lede">Open one year, or tick several and download them as one PDF.</p>' +
      '<p class="share-row"><button class="mini share-btn" type="button" data-share="' + esc(name) + '"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg> Share this topic</button></p></header>' +
      '<p class="multi-note"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><span><b>Why is this question here?</b> A question that tests several topics is placed in <b>every</b> topic it covers, not just one. If a question looks like it belongs elsewhere, look through its parts: at least one of them is about ' + esc(name) + '.</span></p>' +
      '<div class="ty-progress" id="tyProgress"></div>' +
      '<div class="prac-banner" id="tyPracBanner" hidden><span class="prac-ic" aria-hidden="true">' + PRAC_IC + '</span><span class="prac-txt"><b>Practise this topic online</b><span>Answer A, B, C or D and see if you are right straight away. Wrong answers are saved so you can try them again.</span></span><button class="mini primary" type="button" id="tyPracGo">Start practice</button></div>' +
      '<section class="panel topic-years"><div class="ty-bar"><label class="ty-check"><input type="checkbox" id="tyAll"> <span id="tyAllText">Select all</span></label>' +
        '<span class="ty-get"><select class="field" id="tyMode" aria-label="What to include"><option value="both">Questions and mark schemes</option><option value="q">Questions only</option><option value="m">Mark schemes only</option></select>' +
        '<button class="mini" id="tySave" type="button" disabled>Save for offline</button><button class="mini primary" id="tyGet" type="button" disabled>Download selected</button><button class="mini" id="tyPractise" type="button" hidden>Practise online</button></span></div>' +
      '<p class="st-error" id="tyErr" role="alert"></p><div id="tyGate"></div>' +
      rows.map(function (r, i) {
        return '<div class="ty-row"><label class="ty-check"><input type="checkbox" data-i="' + i + '"><b>' + esc(r.label) + '</b><span>' + [r.count ? r.count + (r.count === 1 ? " question" : " questions") : "", r.marks ? r.marks + " marks" : ""].filter(Boolean).join(" · ") + '</span></label><button class="ty-done" type="button" data-done="' + i + '" aria-pressed="false" title="Mark as done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg><span class="lbl">Done</span></button><a class="mini" href="' + r.href + '">Open</a></div>';
      }).join("") + '</section><div id="topicTips"></div></div></main>' + footer();
    window.scrollTo(0, 0);
    window.BE_tips.topicBox(document.getElementById("topicTips"), p);
    var boxes = [].slice.call(app.querySelectorAll(".ty-row input")), all = document.getElementById("tyAll"), get = document.getElementById("tyGet"), err = document.getElementById("tyErr");
    function picked() { return boxes.filter(function (b) { return b.checked; }).map(function (b) { return rows[+b.dataset.i]; }); }
    function sync() {
      var n = picked().length;
      get.disabled = !n; get.textContent = !n ? "Download selected" : n === 1 ? "Download " + picked()[0].label : "Download " + n + " years as one PDF";
      all.checked = n === boxes.length; all.indeterminate = n > 0 && n < boxes.length;
      document.getElementById("tyAllText").textContent = all.checked ? "Deselect all" : "Select all";
    }
    boxes.forEach(function (b) { b.addEventListener("change", sync); });
    var saveBtn = document.getElementById("tySave");
    if (!window.BE_offline || !window.BE_offline.ok) saveBtn.hidden = true;
    function syncSave() { var n = picked().filter(function (r) { return r.tid; }).length; saveBtn.disabled = !n; saveBtn.textContent = n > 1 ? "Save " + n + " years for offline" : "Save for offline"; }
    boxes.forEach(function (b) { b.addEventListener("change", syncSave); });
    all.addEventListener("change", function () { setTimeout(syncSave, 0); });
    saveBtn.addEventListener("click", function () {
      var todo = picked().filter(function (r) { return r.tid; }), n = 0, label = saveBtn.textContent; saveBtn.disabled = true;
      todo.reduce(function (pr, r) { return pr.then(function () {
        saveBtn.textContent = "Saving " + (++n) + " of " + todo.length + "…";
        return window.BE_offline.save({ id: r.tid + "-" + r.year, title: name + " · " + r.label, sub: s.name + " " + p.code + " · Topical", href: "#/view/" + r.tid + "?y=" + r.year,
          paths: [r.path], data: ["/assets/pages/" + r.tid + ".json", "/assets/jump/" + r.tid + "-" + r.year + ".json"] });
      }); }, Promise.resolve()).then(function () { saveBtn.textContent = "Saved " + todo.length + " for offline ✓"; setTimeout(syncSave, 2500); })
        .catch(function (e) {
          if (e && e.message === "login") { var g = document.getElementById("tyGate"); gateBox(g, function () { g.innerHTML = ""; saveBtn.click(); }); saveBtn.textContent = label; }
          else saveBtn.textContent = "Couldn't save. Try again";
          saveBtn.disabled = false;
        });
    });
    /* years ticked as done: saved on this device and in the account */
    var doneKey = function (r) { return id + ":" + (r.year || r.label); }, doneBtns = [].slice.call(app.querySelectorAll(".ty-done"));
    function paintDone() {
      var n = 0;
      doneBtns.forEach(function (b) { var on = window.BE_marks.has("done", doneKey(rows[+b.dataset.done])); if (on) n++; b.setAttribute("aria-pressed", on); b.closest(".ty-row").classList.toggle("is-done", on); b.title = on ? "Done. Press to undo" : "Mark as done"; });
      var box = document.getElementById("tyProgress"); if (!box) return;
      box.innerHTML = '<div class="ty-ptext"><b>' + n + ' of ' + rows.length + '</b> ' + (rows[0] && rows[0].tid ? "years" : "PDFs") + ' done' + (n === rows.length && n ? ". Topic finished." : "") + '</div><div class="ty-pbar" role="progressbar" aria-valuemin="0" aria-valuemax="' + rows.length + '" aria-valuenow="' + n + '" aria-label="Years done"><i style="width:' + (rows.length ? n / rows.length * 100 : 0) + '%"></i></div>';
    }
    doneBtns.forEach(function (b) { b.addEventListener("click", function () { var r = rows[+b.dataset.done]; window.BE_marks.toggle("done", doneKey(r), { topic: id, year: r.year || null, label: r.label }); paintDone(); }); });
    paintDone();
    tyPaint = paintDone;
    window.BE_marks.visit({ group: id, href: "#/topic/" + id, title: name, sub: LEVEL_NAME[levelOf(s)] + " " + s.name + " · " + groupName(s, p.component), subject: p.subject });
    var first = rows.filter(function (r) { return r.tid; })[0], prac = document.getElementById("tyPractise");
    if (first) fetch("/assets/pages/" + first.tid + ".json").then(function (x) { return x.json(); }).then(function (m) {
      if (Object.keys(m).some(function (y) { return m[y].p.indexOf("x") >= 0; })) {   // multiple choice topics only
        prac.hidden = false;
        var ban = document.getElementById("tyPracBanner"), qn = rows.reduce(function (a, r) { return a + (r.count || 0); }, 0);
        if (ban) { ban.hidden = false; if (qn) ban.querySelector("b").textContent = "Practise all " + qn + " questions online"; document.getElementById("tyPracGo").addEventListener("click", function () { prac.click(); }); }
      }
    }).catch(function () {});
    prac.addEventListener("click", function () {
      var ys = picked().map(function (r) { return r.year; });
      location.hash = "#/practice/" + id + (ys.length ? "?y=" + ys.join(",") : "");
    });
    all.addEventListener("change", function () { boxes.forEach(function (b) { b.checked = all.checked; }); sync(); });
    /* every year with mark schemes: the finished topical PDF already exists, so it is downloaded as it is
       (a topic kept in two year ranges gets its two files put together, which is quick) instead of rebuilt year by year */
    function wholeFiles() {
      var group = topicGroup(p), files = group.map(function (t) { return t.qp; });
      return Promise.all(files.map(function (f) { return window.BE_auth ? window.BE_auth.signedUrl(f, fileUrl(f)) : fileUrl(f); }))
        .then(function (urls) { return Promise.all(urls.map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("fetch"); return r.arrayBuffer(); }); })); })
        .then(function (bufs) {
          if (bufs.length === 1) return bufs[0];
          get.textContent = "Joining " + bufs.length + " files…";
          return loadPdfLib().then(function (lib) {
            return lib.PDFDocument.create().then(function (out) {
              return bufs.reduce(function (chain, b) {
                return chain.then(function () { return lib.PDFDocument.load(b); }).then(function (src) { return out.copyPages(src, src.getPageIndices()); }).then(function (pages) { pages.forEach(function (pg) { out.addPage(pg); }); });
              }, Promise.resolve()).then(function () { return out.save(); });
            });
          });
        })
        .then(function (bytes) {
          var a = document.createElement("a"), url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
          window.BE_admin && window.BE_admin.track("pdf_downloaded");
          a.href = url; a.download = name + " - all years.pdf"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        })
        .catch(function (e) {
          if (e && e.message === "login") { var g = document.getElementById("tyGate"); gateBox(g, function () { g.innerHTML = ""; get.click(); }); }
          else window.BE_net.tell(err, "That PDF could not be downloaded just now. Try again in a minute.");
        });
    }
    get.addEventListener("click", function () {
      var list = picked(), label = get.textContent, mode = document.getElementById("tyMode").value;
      BE_busy(get, true); err.textContent = "";
      if (mode === "both" && list.length === rows.length && rows.length > 1 && topicGroup(p).length === 1) { wholeFiles().then(function () { BE_busy(get, false); get.textContent = label; get.disabled = !picked().length; }); return; }
      joinTopic(p, list, mode, function (i, n) { get.textContent = "Preparing " + i + " of " + n + "…"; })
        .then(function (bytes) {
          var a = document.createElement("a"), url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
          window.BE_admin && window.BE_admin.track("pdf_downloaded");
          a.href = url; a.download = name + " - " + (list.length > 3 ? yearsText(list.map(function (r) { return r.year; })) : list.map(function (r) { return r.label; }).join(", ")) + { both: "", q: " (questions only)", m: " (mark schemes only)" }[mode] + ".pdf";
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        })
        .catch(function (e) {
          if (e && e.message === "login") { var g = document.getElementById("tyGate"); gateBox(g, function () { g.innerHTML = ""; get.click(); }); }
          else { console.error("join failed", e); window.BE_net.tell(err, "Those PDFs could not be joined just now. Try again in a minute."); }
        })
        .then(function () { BE_busy(get, false); get.textContent = label; get.disabled = !picked().length; });
    });
  }

  function viewer(id, params) {
    var p = BY_ID[id];
    if (!p) { app.innerHTML = '<main class="page"><div class="wrap"><div class="panel empty"><h3>Paper not found</h3><p>This link does not match anything in the library.</p><p><a class="mini primary" href="#/">Back to the library</a></p></div></div></main>'; return; }
    var s = subj(p.subject);
    if (window.BE_auth && !window.BE_auth.canOpen(p) && !savedFile(p, params)) {
      lockedView(p, p.kind === "topical" ? p.name : "Paper " + paperNo(p), s.name + " " + p.code, backTo(p));
      return;
    }
    window.BE_admin && window.BE_admin.track("paper_opened");
    if (window.BE_marks) window.BE_marks.visit(p.kind === "topical"
      ? { group: topicGroup(p)[0].id, href: "#/view/" + id + (params.get("y") ? "?y=" + params.get("y") : ""), title: p.name + (params.get("y") ? " · " + params.get("y") : ""), sub: subj(p.subject).name + " " + p.code + " · Topical", subject: p.subject }
      : { group: id, href: "#/view/" + id, title: "Paper " + paperNo(p) + ", " + SESSION[p.session] + " " + p.year, sub: subj(p.subject).name + " " + p.code, subject: p.subject });
    var backHref = p.kind === "topical" ? "#/topic/" + topicGroup(p)[0].id : backTo(p);
    var title, sub, body;
    var yrs = p.kind === "topical" ? (DATA.years || {})[p.id] || [] : [];
    var pick = yrs.filter(function (r) { return String(r[0]) === params.get("y"); })[0];
    if (p.kind === "topical") {
      var file = pick ? pick[1] : p.qp;
      // a big topic is split into year ranges (e.g. 2022–2026 and 2015–2021). The year row lists every year of the topic,
      // each linking to the part that holds it, and "All years" opens every year: the whole file for a topic in one piece,
      // or, for a split topic, all its parts joined into one PDF in the browser (no single file is small enough to host)
      var parts = topicGroup(p).filter(function (t) { return ((DATA.years || {})[t.id] || []).length; });
      var splitTopic = parts.length > 1, allJoin = splitTopic && params.get("y") === "all";
      // multiple choice topicals (answers sit under each question): A Level and IGCSE sciences, Paper 1 group
      var mcqTopic = /^(ig-)?(physics|chemistry|biology)$/.test(p.subject) && String(p.component) === "1", sbs = params.get("split") === "1" && !!pick && !mcqTopic;
      title = allJoin ? baseName(p) : p.name;
      sub = s.name + " " + p.code + " · Topical · " + groupName(s, p.component) + (allJoin ? " · All years" : pick ? " · " + pick[0] : p.years ? " · " + p.years : "");
      var allYrs = [];
      parts.forEach(function (t) { ((DATA.years || {})[t.id] || []).forEach(function (r) { allYrs.push({ y: r[0], id: t.id }); }); });
      allYrs.sort(function (a, b) { return b.y - a.y; });
      var yearBar = allYrs.length > 1 ? '<div class="wrap year-bar"><span class="label-caps">Year</span><div class="seg year-seg" role="tablist" aria-label="Year">' +
        '<a role="tab" class="seg-a" href="#/view/' + p.id + (splitTopic ? '?y=all' : '') + '" aria-selected="' + (splitTopic ? allJoin : !pick) + '">All years</a>' +
        allYrs.map(function (r) { return '<a role="tab" class="seg-a" href="#/view/' + r.id + '?y=' + r.y + (sbs ? '&split=1' : '') + '" aria-selected="' + (r.id === p.id && !!pick && String(pick[0]) === String(r.y)) + '">' + r.y + '</a>'; }).join("") + '</div></div>' : '';
      // side by side: the question on the left, its mark scheme on the right, moving together (written papers, one year
      // at a time: each year's page map says where every mark scheme starts). From "All years" it opens the newest year
      if (!mcqTopic && allYrs.length) {
        var oneHref = '#/view/' + p.id + (allJoin ? '?y=all' : pick ? '?y=' + pick[0] : '');
        var sbsHref = pick ? '#/view/' + p.id + '?y=' + pick[0] + '&split=1' : '#/view/' + allYrs[0].id + '?y=' + allYrs[0].y + '&split=1';
        yearBar += '<div class="wrap view-mode"><span class="label-caps">View</span><div class="seg" role="tablist" aria-label="View">' +
          '<a role="tab" class="seg-a" href="' + oneHref + '" aria-selected="' + !sbs + '">One view</a>' +
          '<a role="tab" class="seg-a" href="' + sbsHref + '" aria-selected="' + sbs + '" title="Question and its mark scheme next to each other">Side by side</a></div></div>';
      }
      if (sbs) {   // side by side: the left pane keeps only the question pages, the right only the mark scheme pages (cut in the browser)
        var only = function (h, k) { return h.replace('class="pane is-loading" data-path=', 'class="pane is-loading" data-only="' + k + '" data-tid="' + esc(p.id) + '" data-year="' + esc(pick[0]) + '" data-path=').replace('<iframe src=', '<iframe data-src='); };
        body = '<div class="viewer-body split">' + only(pane("Question", file, file.split("/").pop()), "q") +
          only(pane("Mark scheme", file, file.split("/").pop()), "m").replace('class="pane is-loading"', 'class="pane is-loading" data-ms="1"') + '</div>';
      }
      else body = '<div class="viewer-body">' + (allJoin
        ? pane("Questions with mark schemes · all years", file, baseName(p) + " - all years.pdf").replace('class="pane is-loading" data-path="' + esc(file) + '"', 'class="pane is-loading" data-join="' + esc(p.id) + '"')
        : pane("Questions with mark schemes", file, file.split("/").pop())) + '</div>';
    } else {
      var c = comp(s, p.component);
      title = "Paper " + paperNo(p) + (c ? " · " + c.title : "");
      sub = s.name + " " + p.code + " · " + SESSION[p.session] + " " + p.year;
      var show = params.get("show");
      var split = params.get("split") === "1" && p.ms;
      if (split) body = '<div class="viewer-body split">' + pane("Question paper", p.qp, p.qp.split("/").pop()) + pane(/UNOFFICIAL/.test(p.ms) ? "Mark scheme · UNOFFICIAL BeforeExams" : "Mark scheme", p.ms, p.ms.split("/").pop()) + '</div>';
      else if (show === "ms" && p.ms) body = '<div class="viewer-body">' + pane(/UNOFFICIAL/.test(p.ms) ? "Mark scheme · UNOFFICIAL BeforeExams" : "Mark scheme", p.ms, p.ms.split("/").pop()) + '</div>';
      else body = '<div class="viewer-body">' + pane("Question paper", p.qp, p.qp.split("/").pop()) + '</div>';
      var base = "#/view/" + p.id;
      var tabs = '<div class="seg" role="tablist" aria-label="Document">' +
        '<a role="tab" href="' + base + '" aria-selected="' + (!split && show !== "ms") + '" class="seg-a">Question paper</a>' +
        (p.ms ? '<a role="tab" href="' + base + '?show=ms" aria-selected="' + (!split && show === "ms") + '" class="seg-a">Mark scheme</a>' +
          '<a role="tab" href="' + base + '?split=1" aria-selected="' + Boolean(split) + '" class="seg-a">Side by side</a>' : "") + '</div>';
      var extras = (p.extra || []).map(function (u) { return '<a class="mini" href="' + fileUrl(u) + '" data-extra="' + esc(u) + '" target="_blank" rel="noopener">' + I.file.replace('width="22" height="22"', 'width="14" height="14"') + ' ' + esc(/UNOFFICIAL/.test(u) ? "Extra unofficial mark scheme" : u.split("/").pop()) + '</a>'; }).join("");
      body = '<div class="wrap" style="max-width:1600px;padding-top:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">' + tabs + extras + '</div>' + (show !== "ms" ? '<div class="jump wrap" id="jumpBar"></div>' : '') + '<div class="wrap qm-viewer" id="qmViewer"><span class="sk" style="width:300px;height:36px;border-radius:999px"></span></div>' + body;
    }
    var logLink = (window.BE_auth && window.BE_auth.enabled ? '<a class="mini" href="#/account?log=' + p.id + '">Log my score</a>' : '') + '<button class="mini share-btn" type="button" data-share="' + esc(title + ", " + sub) + '"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg> Share</button>';
    app.innerHTML = '<div class="viewer"><div class="viewer-bar"><div class="wrap"><div class="viewer-title"><a class="back" href="' + backHref + '">' + I.back + ' Library</a><b>' + esc(title) + '</b><small>' + esc(sub) + '</small>' + logLink + '<button class="mini save-off" id="saveOff" type="button" hidden>Save for offline</button><button class="mini report-btn" id="reportBtn" type="button">Report a mistake</button></div></div></div>' +
      (p.kind === "topical" ? yearBar + '<div class="jump wrap" id="jumpBar"><span class="sk" style="width:88px;height:34px;border-radius:999px"></span><span class="sk" style="flex:1;height:38px;border-radius:12px"></span><span class="sk" style="width:70px;height:34px;border-radius:999px"></span></div>' : '') + '<p class="mobile-tip" style="margin-top:12px">Pinch to zoom. Tap <b>Open</b> to read it in your phone&rsquo;s PDF app.</p>' + body + '</div>';
    window.scrollTo(0, 0);
    document.getElementById("reportBtn").addEventListener("click", function () { window.BE_admin.report(id, title + ", " + sub); });
    wireSave(document.getElementById("saveOff"), viewerSaveItem(p, id, params, title, sub));
    var startPane = document.querySelector(".pane[data-path]"), fileKey = allJoin ? id + "-all" : pick ? id + "-" + pick[0] : id;
    var startPage = +params.get("page") || (p.kind === "topical" ? window.BE_find.lastPage(fileKey) : 0);   // no page asked for: open where the student left off
    if (startPane && startPage) { startPane.dataset.page = startPage; var fr = startPane.querySelector("iframe"); if (fr && fr.getAttribute("src")) fr.setAttribute("src", fr.getAttribute("src").replace(/#.*$/, "") + "#page=" + startPage + "&toolbar=1&navpanes=0"); }
    hydratePanes();
    if (p.kind === "paper") paperMarks(p);
    if (p.kind === "paper" && window.BE_qmarks && document.getElementById("jumpBar")) {   // question bar for full papers, from the question map
      var SES = { m: "F/M", s: "M/J", w: "O/N" }, stem = p.code + "/" + paperNo(p) + "/" + SES[p.session] + "/" + String(p.year).slice(2) + " Q";
      window.BE_find.jump(fileKey, startPage || window.BE_find.lastPage(fileKey), { topic: id, year: null, subject: p.subject, title: "Paper " + paperNo(p) + ", " + SESSION[p.session] + " " + p.year, mcq: false },
        window.BE_qmarks.questions(p).then(function (qs) {
          var last = 1;
          return qs.map(function (x) {
            if (x.page) last = x.page;   // a question whose start wasn't found shares the previous one's page
            var names = x.topics.map(function (tid) { var t = BY_ID[tid]; return t ? baseName(t) : ""; }).filter(Boolean);
            return [x.q, stem + x.q, x.page || last, (names.join(", ") || "Question " + x.q) + " · " + x.max + (x.max === 1 ? " mark" : " marks")];
          });
        }));
    }
    if (allJoin) { var jb = document.getElementById("jumpBar"); if (jb) jb.remove(); }   // one joined file: no per-file question list
    else if (p.kind === "topical") {
      var jumpInfo = { topic: id, year: pick ? pick[0] : null, subject: p.subject, title: p.name, mcq: /multiple choice/i.test(groupName(s, p.component)) };
      if (sbs) fetch("/assets/pages/" + id + ".json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (pm) {
        var ms = {}, l = ((pm || {})[pick[0]] || {}).l || {};   // question number -> first page of its mark scheme
        Object.keys(l).sort(function (a, b) { return a - b; }).forEach(function (i) { l[i].forEach(function (row) { var m = /^Q(\d+) MARK SCHEME/.exec(row[1]); if (m && !ms[m[1]]) ms[m[1]] = +i + 1; }); });
        jumpInfo.ms = ms;
        window.BE_find.jump(fileKey, startPage, jumpInfo);
      });
      else window.BE_find.jump(fileKey, startPage, jumpInfo);
    }
  }

  /* a past paper in the viewer: last time's marks per question, and marking it question by question */
  function paperMarks(p) {
    var box = document.getElementById("qmViewer"); if (!box || !window.BE_qmarks) return;
    window.BE_qmarks.questions(p).then(function (qs) {
      if (!document.body.contains(box)) return;
      if (!qs.length) { box.innerHTML = ""; return; }
      var prev = window.BE_qmarks.last(p.id);
      function closed() {
        prev = window.BE_qmarks.last(p.id);
        var got = 0, max = 0; if (prev) Object.keys(prev.q).forEach(function (k) { got += +prev.q[k]; max += +((prev.max || {})[k] || 0); });
        box.innerHTML = prev ? '<details class="panel qm-last"><summary><b>Your marks last time</b> <span class="st-note">' + (prev.on ? new Date(prev.on + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) + " · " : "") + got + (max ? " / " + max : "") + ' on ' + Object.keys(prev.q).length + ' of ' + qs.length + ' questions</span></summary>' + window.BE_qmarks.summary(prev, qs) +
            '<p class="qm-links"><button class="mini" type="button" id="qmAgain">Mark it again</button></p></details>'
          : '<button class="mini qm-start" type="button" id="qmAgain">Mark this paper question by question</button>';
        document.getElementById("qmAgain").addEventListener("click", open);
      }
      function open() {
        box.innerHTML = '<section class="panel qm-box"><div class="qm-head"><b>Mark question by question</b><span class="qm-sum" id="qmSum"></span></div><div id="qmForm"></div>' +
          '<div class="qm-actions"><button class="mini primary" type="button" id="qmSave">Save marks</button><button class="mini" type="button" id="qmCancel">Cancel</button></div><p class="st-error" id="qmErr" role="alert"></p></section>';
        var h = null, sum = document.getElementById("qmSum");
        window.BE_qmarks.form(document.getElementById("qmForm"), p, null, function (got, max, n, all) { sum.textContent = n ? got + " / " + max + (n < all ? " (" + n + " of " + all + " marked)" : "") : ""; }).then(function (x) { h = x; });
        document.getElementById("qmCancel").addEventListener("click", closed);
        document.getElementById("qmSave").addEventListener("click", function () {
          var d = h && h.detail(), err = document.getElementById("qmErr"), btn = this;
          if (!d) { err.textContent = "Enter the marks for at least one question."; return; }
          d.on = new Date().toISOString().slice(0, 10);
          var got = 0; Object.keys(d.q).forEach(function (k) { got += d.q[k]; });
          window.BE_qmarks.remember(p.id, d);
          var u = window.BE_auth && window.BE_auth.user();
          if (!u || !window.BE_study.insertScore) { closed(); toast("Saved on this device. A free account keeps it on every device."); return; }
          BE_busy(btn, true);
          window.BE_study.insertScore({ subject: p.subject, kind: "paper", item_id: p.id, label: "Paper " + paperNo(p) + ", " + SESSION[p.session] + " " + p.year, marks: got, total: h.totalMax, taken_on: d.on, detail: d }).then(function (r) {
            BE_busy(btn, false);
            if (r.error) { err.textContent = "Saved on this device, but not to your account. Try again later."; return; }
            window.BE_study.scores().unshift(r.data); closed(); toast("Saved to your account.");
          });
        });
      }
      closed();
    });
  }
  window.BE_openSubject = function (key) {
    var p = new URLSearchParams(); p.set("subject", key); store("be-last", p.toString());
    var sx = DATA && subj(key); if (sx) store("be-level", levelOf(sx));
    if (DATA) {   // show the subject's skeleton at once, let it paint, then build the real page (building the topic list can take a moment)
      app.innerHTML = BE_skel("topic", "Loading " + (sx ? sx.name : "the subject") + "…");
      window.scrollTo({ top: app.getBoundingClientRect().top + scrollY - 78, behavior: "smooth" });
      requestAnimationFrame(function () { requestAnimationFrame(function () { var h = "#/?" + p.toString(); if (location.hash === h) render(); else location.hash = h; setTimeout(toSection, 60); }); });
      return;
    }
    location.hash = "#/?" + p.toString();
    if (!DATA) {   // tapped before the library has downloaded: show the subject's skeleton right away, then jump to it when ready
      pendingSubject = true;
      app.innerHTML = BE_skel("topic", "Loading the subject…");
      window.scrollTo({ top: app.getBoundingClientRect().top + scrollY - 78, behavior: "smooth" });
      return;
    }
    setTimeout(toSection, 60);
  };
  var pendingSubject = false;
  function toSection() { var el = document.querySelector(".section-head"); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 78, behavior: "smooth" }); }
  var wasLib = false, libHash = "", libScroll = 0;   // where the student was in the library, for coming back to the same spot
  function backTo(p) { return libHash || "#/?" + new URLSearchParams(store("be-last") || ("subject=" + p.subject)).toString(); }
  function render(e) {
    var rt = document.querySelector(".resume-top"); if (rt) rt.remove();   // the continue card lives above the home intro, so it goes on any new view
    if (!DATA) return;
    DONE = null;
    var r = parse();
    var isLib = !/^\/(view|mock|notes|topic|practice)\/|^\/(about|account|admin|grades|worksheet|practice|saved|support)$/.test(r.path), cameBack = isLib && !wasLib && location.hash === libHash;
    if (wasLib && !isLib) { libScroll = window.scrollY; if (e && e.oldURL) libHash = new URL(e.oldURL).hash; }
    wasLib = isLib;
    var itemId = (r.path.match(/^\/(?:view|topic|mock|practice)\/([0-9a-f]{8})/) || [])[1], item = itemId && BY_ID[itemId];   // papers, topics and their password page take the subject's colours too
    document.body.setAttribute("data-glow", (r.params.get("subject") || (item && item.subject) || (r.path.match(/^\/notes\/([a-z-]+)/) || [])[1] || "site").replace(/^ig-/, ""));
    window.BE_study.stop();
    document.body.setAttribute("data-view", /^\/(view|mock)\//.test(r.path) ? "viewer" : (r.path === "/about" ? "about" : r.path === "/account" || r.path === "/admin" || r.path === "/saved" || r.path === "/support" ? "account" : /^\/notes\//.test(r.path) ? "notes" : /^\/(topic|practice)\//.test(r.path) ? "topic" : r.path === "/grades" || r.path === "/worksheet" || r.path === "/practice" ? "grades" : "library"));
    if (/^\/practice/.test(r.path)) promoUsed("practice");
    if (/^\/mock\//.test(r.path)) promoUsed("mock");
    var mk = r.path.match(/^\/mock\/([0-9a-f]{8})$/);
    if (mk) { window.BE_study.mock(app, mk[1]); return; }
    var m = r.path.match(/^\/view\/([0-9a-f]{8})$/);
    if (m) { viewer(m[1], r.params); return; }
    var tp = r.path.match(/^\/topic\/([0-9a-f]{8})$/);
    if (tp) { topicView(tp[1]); return; }
    var pr = r.path.match(/^\/practice(?:\/([0-9a-f]{8}))?$/);
    if (pr) { window.BE_practice.view(app, pr[1] || null, r.params); return; }
    if (r.path === "/worksheet") { window.BE_worksheet.view(app, r.params); return; }
    var nm =r.path.match(/^\/notes\/([a-z-]+)\/([a-z0-9-]+)$/);
    if (nm) { notesView(nm[1], nm[2]); return; }
    if (r.path === "/about") { aboutView(); return; }
    if (r.path === "/saved") { savedView(r.params); return; }
    if (r.path === "/support") { supportView(); return; }
    if (r.path === "/account") { accountView(r.params); return; }
    if (r.path === "/admin") { window.BE_admin.view(app); return; }
    if (r.path === "/grades") { window.BE_grades.view(app, r.params); return; }
    if (r.path === "/" && !r.params.toString()) {
      var last = store("be-last");
      if (last) { history.replaceState(null, "", "#/?" + last); r = parse(); }
    }
    if (r.path.length > 1 && r.path.charAt(0) === "/") { notFound(r.path); return; }   // "#library" and other in-page anchors still land on the library
    libraryView(r.params);
    if (cameBack) window.scrollTo({ top: libScroll, behavior: "instant" });
  }

  window.addEventListener("hashchange", render);
  window.BE_lib = {
    baseName: baseName, topicGroup: topicGroup, topicRows: topicRows, fileUrl: fileUrl, icon: function (n) { return I[n]; },
    topicals: function () { return TOPICALS; }, groupName: groupName, loadPdfLib: loadPdfLib, gateBox: gateBox, shake: shake, toast: toast, makeCover: makeCover, yearsText: yearsText, drawLabel: drawLabel, sourceText: sourceText, stripLabels: stripLabels,
    heroWall: heroWall, esc: esc, subj: subj, levelOf: levelOf, paperNo: paperNo, SESSION: SESSION, footer: footer, render: render, store: store, pane: pane, hydratePanes: hydratePanes,
    data: function () { return DATA; }, papers: function () { return PAPERS; }, byId: function (id) { return BY_ID[id] || null; },
    itemLabel: function (p) { return p.kind === "topical" ? p.name : "Paper " + paperNo(p) + ", " + SESSION[p.session] + " " + p.year; }
  };
  if (window.BE_auth) window.BE_auth.onChange(function () {
    window.BE_study.load();
    window.BE_admin.check();
    if (/^#\/(view\/|account|mock\/|admin)/.test(location.hash)) render();
  });
  app.innerHTML = (function (h) { return /^#\/topic\//.test(h) ? BE_skel("topic") : /^#\/notes\//.test(h) ? BE_skel("doc") : /^#\/(grades|admin)/.test(h) ? BE_skel("chart") : /^#\/practice/.test(h) ? BE_skel("question") : /^#\/(view|mock|account|worksheet|about)/.test(h) ? BE_skel("list") : BE_skel("library", "Loading the library…"); })(location.hash);
  /* safety net: the browser's PDF viewer doesn't always report that it has loaded, so the skeleton goes after a few seconds anyway */
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      var f = m.target; if (!f || f.tagName !== "IFRAME" || !f.getAttribute("src")) return;
      var p = f.closest && f.closest(".pane.is-loading"); if (p) setTimeout(function () { p.classList.remove("is-loading"); }, 4000);
    });
  }).observe(app, { attributes: true, attributeFilter: ["src"], subtree: true });
  setInterval(function () { document.querySelectorAll(".pane.is-loading iframe[src]").forEach(function (f) { if (!f.dataset.seen) { f.dataset.seen = 1; var p = f.closest(".pane"); setTimeout(function () { p.classList.remove("is-loading"); }, 4000); } }); }, 1000);
  /* a PDF pane keeps its page-shaped skeleton until the PDF itself has loaded */
  document.addEventListener("load", function (e) {
    var f = e.target; if (!f || f.tagName !== "IFRAME" || !f.closest) return;
    var p = f.closest(".pane"), src = f.getAttribute("src"); if (p && src && src !== "about:blank") BE_hold().then(function () { p.classList.remove("is-loading"); });
  }, true);
  /* as the page scrolls, the top bar narrows, rounds and lifts into a floating capsule, a little at a time (over the first 150px) */
  (function () {
    var root = document.documentElement, last = -1, on = false;
    function check() {
      var p = Math.max(0, Math.min(1, window.scrollY / 150)), r = Math.round(p * 100) / 100;
      if (r !== last) { last = r; root.style.setProperty("--bar-p", r); }
      if ((r > 0) !== on) { on = r > 0; document.body.classList.toggle("bar-float", on); }
    }
    window.addEventListener("scroll", check, { passive: true });
    check();
  })();
  fetch("/assets/library.json").then(function (r) { return r.json(); }).then(BE_hold).then(function (d) { DATA = d; index(); render(); try { document.dispatchEvent(new CustomEvent("be-library", { detail: d })); } catch (x) {} if (pendingSubject) { pendingSubject = false; setTimeout(toSection, 60); } })
    .catch(function () { app.innerHTML = '<main class="page"><div class="wrap"><div class="panel empty"><h3>The library could not load</h3><p>Check your connection and refresh the page.</p></div></div></main>'; });
})();
