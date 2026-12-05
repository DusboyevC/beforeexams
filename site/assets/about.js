/* "About you": a few optional questions that help BeforeExams grow (which universities students aim for, their school year,
   how they found the site, their school or city). Never forced:
   - only signed-in students, and only once the account is at least 3 days old;
   - one question at a time, as a small card on the home page (never a pop-up), at most one question every 3 days;
   - every card has Skip (that question is never asked again) and "Don't ask again" (no more questions at all);
   - answers are kept on the student's own account (user_metadata.be_about); the account page lets them change or clear them.
   The admin page only sees totals (be_admin_about, supabase_v9.sql). */
(function () {
  var auth = window.BE_auth;
  var Q = [
    { key: "uni", ask: "Where would you like to study after school?", why: "So we know which universities to add tips for.",
      opts: ["UK", "USA", "Europe", "Turkey", "Asia", "Uzbekistan", "Not sure yet"] },
    { key: "year", ask: "Which year are you in?", why: "So the right papers come first.",
      opts: ["IGCSE year 1", "IGCSE year 2", "AS Level", "A2 Level"] },
    { key: "found", ask: "How did you find BeforeExams?", why: "So we know where to tell other students about it.",
      opts: ["A friend", "Telegram", "Instagram", "Google", "A teacher", "Other"] },
    { key: "school", ask: "Which school or city are you from?", why: "Optional. It helps us see where BeforeExams is used.", text: true }
  ];
  var DAY = 24 * 3600 * 1000, ROUND = 3 * DAY, SAME_ROUND = 12 * 3600 * 1000;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function user() { return auth && auth.enabled && auth.user ? auth.user() : null; }
  function research() { var u = user(); return Boolean(u && u.user_metadata && u.user_metadata.be_research === true); }
  /* research opt-in: off by default, stored as user_metadata.be_research; the admin page only sees totals, and only once 5 students said yes (supabase_v10.sql) */
  document.addEventListener("change", function (e) {
    var c = e.target.closest && e.target.closest("[data-research]"); if (!c || !auth || !auth.setMeta) return;
    c.disabled = true;
    auth.setMeta({ be_research: c.checked ? true : null }).then(function () { paintPanel(c.checked ? "Thanks, you're helping the research." : "Done, your scores are no longer used."); }, function () { c.checked = !c.checked; c.disabled = false; });
  });
  function about() { var u = user(); return (u && u.user_metadata && u.user_metadata.be_about) || {}; }
  function save(patch) {
    var next = Object.assign({}, about(), patch);
    Object.keys(next).forEach(function (k) { if (next[k] === null || next[k] === "") delete next[k]; });
    return auth.setMeta({ be_about: next });
  }
  /* which question to ask now, or null */
  function due() {
    var u = user(); if (!u) return null;
    var a = about(); if (a.stop || store("be-about-stop") === u.id) return null;
    if (!u.created_at || Date.now() - new Date(u.created_at).getTime() < ROUND) return null;   // never in the first days
    var skip = a.skip || [];
    var q = Q.filter(function (x) { return !a[x.key] && skip.indexOf(x.key) < 0; })[0];
    if (!q) return null;
    var at = +store("be-about-at") || 0;
    if (at && Date.now() - at > SAME_ROUND && Date.now() - at < ROUND) return null;   // asked recently: wait until 3 days have passed
    return q;
  }
  function html() { return '<section class="about-ask" hidden></section>'; }
  function fill(box) {
    if (box.dataset.bound) return; box.dataset.bound = "1";
    var go = function () {
      var q = due(); if (!q) { box.remove(); return; }
      var at = +store("be-about-at") || 0; if (!at || Date.now() - at >= ROUND) store("be-about-at", String(Date.now()));   // a new round starts when the card is first seen
      box.innerHTML = '<div class="about-head"><p class="about-tag">Quick question · optional</p><button class="about-x" type="button" data-about-stop aria-label="Don’t ask me questions again">Don’t ask again</button></div>' +
        '<h2>' + esc(q.ask) + '</h2><p class="about-why">' + esc(q.why) + '</p>' +
        (q.text
          ? '<form class="about-form" data-about-text="' + q.key + '"><input class="field" name="v" maxlength="60" autocomplete="off" placeholder="For example: Tashkent, or your school"><button class="mini primary" type="submit">Save</button></form>'
          : '<div class="about-opts">' + q.opts.map(function (o) { return '<button class="chip" type="button" data-about-key="' + q.key + '" data-about-val="' + esc(o) + '">' + esc(o) + '</button>'; }).join("") + '</div>') +
        '<button class="about-skip" type="button" data-about-skip="' + q.key + '">Skip</button>';
      box.hidden = false;
    };
    if (auth && auth.ready) auth.ready.then(go, function () { box.remove(); }); else box.remove();
  }
  function done(box, text) {
    store("be-about-at", String(Date.now() - SAME_ROUND - 1000));   // the next question waits 3 days
    if (!box) return;
    box.innerHTML = '<p class="about-thanks">' + esc(text) + '</p>';
    setTimeout(function () { box.classList.add("is-going"); setTimeout(function () { box.remove(); }, 250); }, 1600);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-about-key],[data-about-skip],[data-about-stop],[data-about-clear]");
    if (!t) return;
    var box = t.closest(".about-ask");
    if (t.hasAttribute("data-about-key")) {
      var p = {}; p[t.dataset.aboutKey] = t.dataset.aboutVal;
      if (box) { save(p); done(box, "Thanks! That helps."); }
      else { if (about()[t.dataset.aboutKey] === t.dataset.aboutVal) p[t.dataset.aboutKey] = null; save(p).then(function () { paintPanel(); }); }   // account page: tap the chosen one again to clear it
    } else if (t.hasAttribute("data-about-skip")) {
      save({ skip: (about().skip || []).concat(t.dataset.aboutSkip) }); done(box, "No problem.");
    } else if (t.hasAttribute("data-about-stop")) {
      var u = user(); if (u) store("be-about-stop", u.id);
      save({ stop: true }); done(box, "Got it, no more questions.");
    } else if (t.hasAttribute("data-about-clear")) {
      auth.setMeta({ be_about: { stop: true } }).then(function () { paintPanel("Cleared. We won’t ask you again."); });
    }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest && e.target.closest("[data-about-text]"); if (!f) return;
    e.preventDefault();
    var v = f.v.value.replace(/\s+/g, " ").trim().slice(0, 60);
    var p = {}; p[f.dataset.aboutText] = v || null;
    var box = f.closest(".about-ask");
    if (box) { if (!v) return; save(p); done(box, "Thanks! That helps."); }
    else save(p).then(function () { paintPanel("Saved."); });
  });
  /* the account page: every answer can be changed or cleared, and questions turned back on */
  function panelInner(note) {
    var a = about();
    return '<h2>About you <small class="about-opt">optional</small></h2><p class="st-note">Helps BeforeExams grow. Only totals are ever looked at, never who said what.</p>' +
      Q.map(function (q) {
        return '<div class="about-row"><p class="about-q">' + esc(q.ask) + '</p>' + (q.text
          ? '<form class="about-form" data-about-text="' + q.key + '"><input class="field" name="v" maxlength="60" autocomplete="off" value="' + esc(a[q.key] || "") + '" placeholder="Not answered"><button class="mini" type="submit">Save</button></form>'
          : '<div class="about-opts">' + q.opts.map(function (o) { return '<button class="chip" type="button" aria-pressed="' + (a[q.key] === o) + '" data-about-key="' + q.key + '" data-about-val="' + esc(o) + '">' + esc(o) + '</button>'; }).join("") + '</div>') + '</div>';
      }).join("") +
      '<p class="about-foot"><button class="mini" type="button" data-about-clear>Clear my answers</button>' + (note ? ' <span class="about-note" role="status">' + esc(note) + '</span>' : '') + '</p>' +
      '<label class="about-research"><input type="checkbox" data-research' + (research() ? ' checked' : '') + '><span><b>Help us study whether practice works</b>' +
      'Let BeforeExams use your practice scores, without your name or email, to see if students improve over time. Off unless you tick it; untick any time.</span></label>';
  }
  function panel() { return user() ? '<section class="panel st-box about-panel" id="aboutPanel">' + panelInner() + '</section>' : ''; }
  function paintPanel(note) { var p = document.getElementById("aboutPanel"); if (p) p.innerHTML = panelInner(note); }
  function scan() { document.querySelectorAll(".about-ask:not([data-bound])").forEach(fill); }
  function start() { var app = document.getElementById("app"); if (app && "MutationObserver" in window) new MutationObserver(scan).observe(app, { childList: true, subtree: true }); scan(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.BE_about = { html: html, panel: panel };
})();
