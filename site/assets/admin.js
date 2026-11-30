/* owner-only admin page and the visit counter. The server decides who can read the numbers. */
(function () {
  var auth = window.BE_auth;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function n(x) { return Number(x || 0).toLocaleString(); }
  function dayLabel(d) { return new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }); }

  /* one visit per browser session, one visitor per browser per day. Local testing is not counted */
  /* activity counts (no personal data): batched, sent a few seconds after the last action or when the tab is hidden */
  var queue = {}, flushT = null;
  function live() { return auth && auth.enabled && /netlify\.app$/.test(location.hostname); }
  function flush() {
    clearTimeout(flushT); flushT = null;
    var q = queue; queue = {};
    Object.keys(q).forEach(function (k) {
      for (var n = q[k]; n > 0; n -= 100) (function (amount) { auth.ready.then(function () { return auth.rpc("be_log_action", { action: k, amount: amount }); }).catch(function () {}); })(Math.min(n, 100));
    });
  }
  function track(kind, n) {
    if (!live()) return;
    queue[kind] = (queue[kind] || 0) + (n || 1);
    clearTimeout(flushT); flushT = setTimeout(flush, 4000);
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && Object.keys(queue).length) flush(); });
  function logVisit() {
    if (!auth || !auth.enabled || !/netlify\.app$/.test(location.hostname)) return;
    try {
      if (sessionStorage.getItem("be-visit")) return;
      sessionStorage.setItem("be-visit", "1");
    } catch (e) {}
    var today = new Date().toISOString().slice(0, 10), fresh = store("be-seen-day") !== today;
    store("be-seen-day", today);
    auth.ready.then(function () { return auth.rpc("be_log_visit", { new_visitor: fresh }); }).catch(function () {});
    /* rough location for the admin page: the browser's time zone plus the country in its language setting. No IP address is stored */
    var place = "";
    try { place = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; var c = (navigator.language || "").split("-")[1]; if (c && /^[A-Za-z]{2}$/.test(c)) place += " " + c.toUpperCase(); } catch (e) {}
    if (place) auth.ready.then(function () { return auth.rpc("be_log_place", { place: place }); }).catch(function () {});
  }

  function check() {
    var link = document.getElementById("adminLink");
    if (!link || !auth || !auth.enabled) return;
    if (!auth.user()) { link.hidden = true; return; }
    auth.rpc("be_is_admin").then(function (r) { link.hidden = r.data !== true; });
  }

  function chart(days) {
    var max = Math.max.apply(null, days.map(function (d) { return Math.max(d.visits, d.visitors); }).concat(1));
    function bar(v, cls) { return '<i class="' + cls + '" style="height:' + (v ? Math.max(2, v / max * 100) : 0) + '%"></i>'; }
    var last = days.length - 1, step = Math.ceil(days.length / 6);
    var bars = days.map(function (d) {
      var tip = dayLabel(d.day) + ": " + n(d.visits) + " visits, " + n(d.visitors) + " visitors";
      return '<div class="sn-col" tabindex="0" aria-label="' + tip + '" data-tip="' + tip + '">' + bar(d.visits, "v") + bar(d.visitors, "u") + '</div>';
    }).join("");
    var axis = days.map(function (d, i) {
      return '<span>' + (i === last ? "Today" : i % step === 0 && last - i >= step ? dayLabel(d.day) : "") + '</span>';
    }).join("");
    return '<div class="sn-legend"><span class="v">Visits</span><span class="u">Visitors</span></div>' +
      '<div class="sn-chart"><span class="sn-max">' + n(max) + '</span><div class="sn-bars">' + bars + '</div><div class="sn-tip" id="snTip" hidden></div></div>' +
      '<div class="sn-axis">' + axis + '</div>';
  }

  function tile(v, label) { return '<div class="panel stat"><b>' + v + '</b><span>' + label + '</span></div>'; }

  function actionsBox(a) {
    if (!a) return '<h2 class="explain-title">What students did</h2><p class="st-note">Activity counts start once supabase_admin_v2.sql has been run in Supabase.</p>';
    var t = a.total || {}, w = a.week || {}, v = function (k) { return n(t[k] || 0); }, wk = function (k) { return w[k] ? ' <small>+' + n(w[k]) + ' this week</small>' : ''; };
    return '<h2 class="explain-title">What students did</h2><div class="stats">' +
      tile(v('question_answered') + wk('question_answered'), 'questions practised') + tile(v('mock_started') + wk('mock_started'), 'mock tests started') +
      tile(v('worksheet_made') + wk('worksheet_made'), 'worksheets made') + tile(v('pdf_downloaded') + wk('pdf_downloaded'), 'topic PDFs downloaded') + '</div>' +
      '<p class="st-note">' + v('paper_opened') + ' papers and topicals opened, ' + v('practice_finished') + ' practice rounds finished and ' + v('mock_marked') + ' mocks marked' + (a.first_day ? ', counting since ' + dayLabel(a.first_day) : '') + '. Counts only: no names or emails.</p>';
  }
  /* growth since launch, returning students, subjects with accuracy, places: from supabase_v4.sql */
  function insights(x) {
    if (!x || (!x.daily && !x.ret && !x.br)) return '<h2 class="explain-title">Growth and students</h2><p class="st-note">Run supabase_v4.sql in Supabase once to see growth since launch, returning students, subjects and places.</p>';
    var h = '';
    if (x.ret) h += '<h2 class="explain-title">Students who come back</h2><div class="stats">' + tile(n(x.ret.active7), "active this week") + tile(n(x.ret.returning), "used it on 2+ days") + tile(n(x.ret.loyal), "used it on 5+ days") + tile(n(x.ret.active30), "active this month") + '</div>' +
      '<p class="st-note">Counted from signed-in students&rsquo; active days and logged scores (' + n(x.ret.tracked) + ' students so far). Active days are recorded from 7 November 2026.</p>';
    if (x.daily && x.daily.length) {
      var d = x.daily, cum = 0, total = { visits: 0, questions: 0 };
      d.forEach(function (r) { total.visits += r.visits; total.questions += r.questions; });
      var maxS = 0, pts = d.map(function (r) { cum += r.signups; maxS = Math.max(maxS, cum); return cum; });
      var w = 600, hgt = 120, line = pts.map(function (v, i) { return (d.length < 2 ? 0 : i / (d.length - 1) * w).toFixed(1) + "," + (hgt - (maxS ? v / maxS * (hgt - 8) : 0) - 4).toFixed(1); }).join(" ");
      h += '<h2 class="explain-title">Growth since launch</h2><section class="panel st-box"><h2>' + n(cum) + ' students signed up since ' + dayLabel(d[0].day) + '</h2>' +
        '<svg class="gr-line" viewBox="0 0 ' + w + ' ' + hgt + '" preserveAspectRatio="none" role="img" aria-label="Sign-ups over time"><polyline points="' + line + '"/></svg>' +
        '<p class="st-note">' + n(total.visits) + ' visits and ' + n(total.questions) + ' questions practised in ' + d.length + ' days. Every day is kept, so this grows until exam day.</p>' +
        '<p class="qm-links"><button class="mini" type="button" id="csvBtn">Download every day as CSV (backup)</button></p></section>';
    }
    if (x.br && x.br.answers) {
      var subs = {}, topics = {};
      Object.keys(x.br.answers).forEach(function (k) {
        var p = k.split(":"), ok = p[1] === "right", sj = p[2], tid = p[3], v = +x.br.answers[k];
        var a = subs[sj] = subs[sj] || [0, 0]; a[0] += ok ? v : 0; a[1] += v;
        if (tid) { var b = topics[sj + ":" + tid] = topics[sj + ":" + tid] || [0, 0, sj, tid]; b[0] += ok ? v : 0; b[1] += v; }
      });
      var rows = Object.keys(subs).sort(function (a, b) { return subs[b][1] - subs[a][1]; }).map(function (sj) {
        var weak = Object.keys(topics).map(function (k) { return topics[k]; }).filter(function (t) { return t[2] === sj && t[1] >= 5; }).sort(function (a, b) { return a[0] / a[1] - b[0] / b[1]; })[0];
        var su = window.BE_lib.subj(sj), wt = weak && window.BE_lib.byId(weak[3]);
        return '<tr><td>' + esc(su ? (window.BE_lib.levelOf(su) === "ig" ? "IGCSE " : "A Level ") + su.name : sj) + '</td><td>' + n(subs[sj][1]) + '</td><td>' + Math.round(subs[sj][0] / subs[sj][1] * 100) + '%</td><td>' + (wt ? esc(window.BE_lib.baseName(wt)) + ' (' + Math.round(weak[0] / weak[1] * 100) + '%)' : '–') + '</td></tr>';
      }).join("");
      h += '<h2 class="explain-title">Subjects</h2>' + (rows ? '<div class="panel table-wrap"><table class="tbl"><thead><tr><th>Subject</th><th>Questions answered</th><th>Correct</th><th>Weakest topic</th></tr></thead><tbody>' + rows + '</tbody></table></div><p class="st-note">From multiple choice practice. A weakest topic needs at least 5 answers.</p>' : '<p class="st-note">No practice answers counted yet.</p>');
    }
    if (x.br && x.br.places) {
      /* one row per country: the country comes from the browser's language setting, or failing that its time zone */
      var pl = x.br.places, byC = {}, zones = {}, names = null;
      try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}
      var TZ = { "Asia/Tashkent": "UZ", "Asia/Samarkand": "UZ", "Asia/Almaty": "KZ", "Asia/Bishkek": "KG", "Asia/Dushanbe": "TJ", "Asia/Ashgabat": "TM", "Europe/Moscow": "RU", "Asia/Dubai": "AE", "Asia/Kolkata": "IN", "Asia/Karachi": "PK", "Europe/London": "GB", "Asia/Seoul": "KR", "Asia/Tokyo": "JP", "Asia/Shanghai": "CN", "Asia/Singapore": "SG", "Europe/Istanbul": "TR", "Asia/Riyadh": "SA", "Asia/Qatar": "QA", "Asia/Kuwait": "KW", "Africa/Cairo": "EG", "America/New_York": "US", "America/Chicago": "US", "America/Los_Angeles": "US", "Europe/Berlin": "DE", "Europe/Paris": "FR" };
      Object.keys(pl).forEach(function (k) { var p = k.split(" "), c = p[1] || TZ[p[0]] || "?"; byC[c] = (byC[c] || 0) + (+pl[k]); zones[c] = zones[c] || {}; zones[c][p[0]] = 1; });
      var list = Object.keys(byC).sort(function (a, b) { return byC[b] - byC[a]; });
      var total = list.reduce(function (a, c) { return a + byC[c]; }, 0);
      h += '<h2 class="explain-title">Where visitors are</h2>' + (list.length ? '<p class="st-note">Visitors from <b>' + list.filter(function (c) { return c !== "?"; }).length + ' countries</b> so far. Worked out from each browser&rsquo;s language and time zone, no IP addresses.</p>' +
        '<p class="qm-links"><button class="mini" type="button" id="placesBtn" aria-expanded="false">Show countries</button></p><div id="placesList" hidden><div class="panel table-wrap"><table class="tbl"><thead><tr><th>Country</th><th>Visits</th><th>Share</th><th>Time zones</th></tr></thead><tbody>' +
        list.map(function (c) { var nm = c === "?" ? "Unknown" : (names ? names.of(c) : c) || c; return '<tr><td>' + esc(nm) + (c !== "?" ? ' <small class="muted">' + c + '</small>' : '') + '</td><td>' + n(byC[c]) + '</td><td>' + Math.round(byC[c] / total * 100) + '%</td><td><small>' + esc(Object.keys(zones[c]).map(function (z) { return z.replace(/_/g, " "); }).join(", ")) + '</small></td></tr>'; }).join("") +
        '</tbody></table></div></div>' : '<p class="st-note">No places counted yet.</p>');
    }
    return h;
  }
  function csv(daily) {
    var cols = ["day", "visits", "visitors", "signups", "questions", "mocks", "worksheets", "downloads", "papers"];
    var text = cols.join(",") + "\n" + daily.map(function (r) { return cols.map(function (c) { return r[c]; }).join(","); }).join("\n");
    var a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.href = url; a.download = "BeforeExams daily numbers " + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  function page(app, s, reports, acts, more) {
    var days = (s.days || []).filter(function (d) { return !s.first_day || d.day >= s.first_day; });
    var since = s.first_day ? "Counting since " + dayLabel(s.first_day) + "." : "No visits counted yet.";
    app.innerHTML = '<main class="page"><div class="wrap about admin">' +
      '<h1 class="hero">Site numbers</h1>' + actionsBox(acts) + insights(more) +
      '<h2 class="explain-title">Accounts</h2><div class="stats">' +
        tile(n(s.accounts), "registered") + tile(n(s.new7), "new in 7 days") + tile(n(s.new30), "new in 30 days") + tile(n(s.active7), "signed in, 7 days") + '</div>' +
      '<p class="st-note">' + n(s.igcse) + ' IGCSE and ' + n(s.alevel) + ' A Level students have set their level. ' + n(s.unconfirmed) + ' sign-ups never confirmed their code.</p>' +
      '<h2 class="explain-title">Visits</h2><div class="stats">' +
        tile(n(s.today), "visits today") + tile(n(s.visitors_today), "visitors today") + tile(n(s.visits7), "visits, 7 days") + tile(n(s.visits), "visits in total") + '</div>' +
      (days.length ? '<section class="panel st-box"><h2>Visits and visitors per day</h2>' + chart(days) +
        '<details class="sn-table"><summary>Show as a table</summary><div class="table-wrap"><table class="tbl"><thead><tr><th>Day</th><th>Visits</th><th>Visitors</th></tr></thead><tbody>' +
        days.slice().reverse().map(function (d) { return '<tr><td>' + dayLabel(d.day) + '</td><td>' + n(d.visits) + '</td><td>' + n(d.visitors) + '</td></tr>'; }).join("") +
        '</tbody></table></div></details></section>' : '') +
      '<p class="st-note">' + since + ' A visit is one browser session. A visitor is one browser per day, in Tashkent time.</p>' +
      reportsBox(reports) + usersBox() + versionsBox() + '</div></main>' + window.BE_lib.footer();
    hookUsers(app); hookVersions();
    var pbtn = document.getElementById("placesBtn"); if (pbtn) pbtn.addEventListener("click", function () { var l = document.getElementById("placesList"); l.hidden = !l.hidden; pbtn.setAttribute("aria-expanded", !l.hidden); pbtn.textContent = l.hidden ? "Show countries" : "Hide countries"; });
    var cb = document.getElementById("csvBtn"); if (cb && more && more.daily) cb.addEventListener("click", function () { csv(more.daily); });
    window.scrollTo(0, 0);
    var tip = document.getElementById("snTip");
    if (!tip) return;
    var box = tip.parentNode;
    function show(e) {
      var c = e.target.closest && e.target.closest(".sn-col");
      if (!c) { tip.hidden = true; return; }
      tip.textContent = c.getAttribute("data-tip");
      tip.hidden = false;
      var r = c.getBoundingClientRect(), b = box.getBoundingClientRect();
      tip.style.left = Math.min(Math.max(0, r.left - b.left + r.width / 2 - tip.offsetWidth / 2), b.width - tip.offsetWidth) + "px";
    }
    box.addEventListener("mouseover", show);
    box.addEventListener("focusin", show);
    box.addEventListener("mouseleave", function () { tip.hidden = true; });
  }

  function esc(s) { return window.BE_lib.esc(s || ""); }
  /* registered students: loaded only when the admin presses the button */
  function usersBox() {
    return '<h2 class="explain-title">Registered students</h2><section class="panel st-box" id="usersBox"><p class="st-note">Emails, chosen subjects and sign-up dates. Loaded only when you ask.</p>' +
      '<button class="mini primary" type="button" id="usersShow">Show registered students</button><p class="st-error" id="usersErr" role="alert"></p><div id="usersList"></div></section>';
  }
  function subjName(k) { var s = window.BE_lib.subj(k); return s ? (window.BE_lib.levelOf(s) === "ig" ? "IGCSE " : "A Level ") + s.name : k; }
  /* version history: what each deploy added, fixed and removed (assets/versions.json, newest first) */
  function versionsBox() {
    return '<h2 class="explain-title">Version history</h2><section class="panel st-box vh"><p class="st-note">What each update added, fixed and removed. A big update adds 0.1 (2.7, 2.8), a small one 0.01 (2.71).</p>' +
      '<p class="qm-links"><button class="mini" type="button" id="vhBtn" aria-expanded="false">Show version history</button></p><div id="vhList" hidden></div></section>';
  }
  function hookVersions() {
    var btn = document.getElementById("vhBtn"), box = document.getElementById("vhList"); if (!btn) return;
    btn.addEventListener("click", function () {
      if (!box.hidden) { box.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.textContent = "Show version history"; return; }
      box.hidden = false; btn.setAttribute("aria-expanded", "true"); btn.textContent = "Hide version history";
      if (box.dataset.ok) return;
      box.innerHTML = BE_skel("list", "Loading versions…", true);
      fetch("/assets/versions.json?t=" + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
        box.dataset.ok = "1";
        var part = function (label, cls, list) { return list && list.length ? '<h4 class="vh-kind ' + cls + '">' + label + '</h4><ul>' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>' : ''; };
        box.innerHTML = '<ol class="vh-list">' + d.versions.map(function (v, i) {
          var when = v.date ? new Date(v.date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "Not live yet";
          return '<li class="vh-item' + (v.date ? '' : ' is-next') + '"><div class="vh-head"><span class="vh-v">' + esc(v.v) + '</span><b>' + esc(v.name || "") + '</b><span class="vh-date">' + when + (i === 0 && v.date ? ' · live now' : '') + '</span></div>' +
            part("Added", "add", v.added) + part("Fixed", "fix", v.fixed) + part("Removed", "rem", v.removed) + '</li>';
        }).join("") + '</ol>';
      }).catch(function () { box.innerHTML = '<p class="st-error">The version list could not be loaded. Try again in a minute.</p>'; });
    });
  }
  function hookUsers(app) {
    var btn = document.getElementById("usersShow"); if (!btn) return;
    btn.addEventListener("click", function () {
      var list = document.getElementById("usersList"), err = document.getElementById("usersErr");
      if (btn.dataset.open === "1") { list.innerHTML = ""; btn.dataset.open = ""; btn.textContent = "Show registered students"; return; }
      BE_busy(btn, true); err.textContent = "";
      list.innerHTML = BE_skel("list", "Loading students…", true);
      auth.rpc("be_admin_users").then(function (r) {
        BE_busy(btn, false);
        if (r.error) throw r.error;
        var rows = r.data || [];
        btn.dataset.open = "1"; btn.textContent = "Hide list";
        list.innerHTML = '<label class="search users-search"><input class="field" id="usersFind" type="search" placeholder="Search email, name or subject" aria-label="Search students"></label>' +
          '<p class="st-note" id="usersCount"></p><div class="table-wrap"><table class="tbl"><thead><tr><th>Email</th><th>Name</th><th>Level</th><th>Subjects</th><th>Joined</th><th>Last sign-in</th></tr></thead><tbody id="usersBody"></tbody></table></div>';
        var body = document.getElementById("usersBody"), find = document.getElementById("usersFind"), count = document.getElementById("usersCount");
        var date = function (v) { return v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–"; };
        var data = rows.map(function (u) {
          var subs = (u.subjects || []).map(subjName);
          return { u: u, subs: subs, hay: [u.email, u.name].concat(subs).join(" ").toLowerCase() };
        });
        function draw() {
          var q = find.value.trim().toLowerCase(), shown = data.filter(function (d) { return !q || d.hay.indexOf(q) >= 0; });
          count.textContent = shown.length === data.length ? data.length + " accounts" : shown.length + " of " + data.length + " accounts";
          body.innerHTML = shown.length ? shown.map(function (d) {
            var u = d.u;
            return '<tr><td>' + esc(u.email) + (u.confirmed ? '' : ' <small class="muted">(not confirmed)</small>') + '</td><td>' + esc(u.name || "–") + '</td><td>' + (u.level === "ig" ? "IGCSE" : u.level === "al" ? "A Level" : "–") + '</td><td>' + (d.subs.length ? esc(d.subs.join(", ")) : "–") + '</td><td>' + date(u.joined) + '</td><td>' + date(u.last_seen) + '</td></tr>';
          }).join("") : '<tr><td colspan="6">No accounts match that search.</td></tr>';
        }
        find.addEventListener("input", draw); draw();
      }).catch(function (e) {
        BE_busy(btn, false); btn.textContent = "Show registered students"; list.innerHTML = "";
        err.textContent = /function|schema cache|does not exist/i.test((e && e.message) || "") ? "The student list isn't set up yet: run supabase_admin_v2.sql in Supabase once." : "That didn't load. Check your connection and try again.";
      });
    });
  }
  function reportsBox(list) {
    return '<h2 class="explain-title">Mistake reports</h2><section class="panel st-box"><h2>' + (list.length ? n(list.length) + ' waiting' : 'Nothing waiting') + '</h2>' +
      list.map(function (r) {
        return '<div class="sn-report"><div><a href="#/view/' + esc(r.item_id) + '">' + esc(r.title) + '</a><p>' + esc(r.kind) + (r.question ? ', question ' + esc(r.question) : '') + ' · ' + dayLabel(r.created_at.slice(0, 10)) + '</p>' + (r.note ? '<p>' + esc(r.note) + '</p>' : '') + '</div>' +
          '<button class="mini" type="button" data-done="' + r.id + '">Mark done</button></div>';
      }).join("") + '</section>';
  }

  /* the report form opened from any paper or topical */
  function report(id, title) {
    if (document.getElementById("reportWrap")) return;
    var back = document.activeElement, wrap = document.createElement("div");
    wrap.id = "reportWrap"; wrap.className = "auth-overlay";
    wrap.innerHTML = '<form class="panel report-box" role="dialog" aria-modal="true" aria-labelledby="reportTitle"><h2 id="reportTitle">Report a mistake</h2><p class="st-note">' + esc(title) + '</p>' +
      '<label for="repKind">What is wrong?</label><select class="field" id="repKind"><option>Wrong topic</option><option>Wrong or missing answer</option><option>Question cut off or unreadable</option><option>Something else</option></select>' +
      '<label for="repQ">Question number, if you know it</label><input class="field" id="repQ" maxlength="20" inputmode="numeric" autocomplete="off">' +
      '<label for="repNote">Anything else? (optional)</label><textarea class="field" id="repNote" maxlength="500"></textarea>' +
      '<p class="st-error" id="repErr" role="alert"></p><div class="report-actions"><button class="mini" type="button" id="repCancel">Cancel</button><button class="mini primary" type="submit" id="repSend">Send report</button></div></form>';
    document.body.appendChild(wrap);
    function close() { wrap.remove(); document.removeEventListener("keydown", key); if (back && back.focus) back.focus(); }
    function key(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key);
    wrap.addEventListener("mousedown", function (e) { if (e.target === wrap) close(); });
    document.getElementById("repCancel").addEventListener("click", close);
    document.getElementById("repKind").focus();
    wrap.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var send = document.getElementById("repSend"), err = document.getElementById("repErr");
      BE_busy(send, true); err.textContent = "";
      auth.rpc("be_report", { item: id, item_title: title, report_kind: document.getElementById("repKind").value, q: document.getElementById("repQ").value.trim(), msg: document.getElementById("repNote").value.trim() }).then(function (r) {
        if (r.error) throw r.error;
        wrap.querySelector("form").innerHTML = '<h2>Thank you</h2><p class="st-note">Your report was sent. We check every one.</p><div class="report-actions"><button class="mini primary" type="button" id="repClose">Close</button></div>';
        document.getElementById("repClose").addEventListener("click", close);
        document.getElementById("repClose").focus();
      }).catch(function () { BE_busy(send, false); err.textContent = "That didn't send. Check your connection and try again."; });
    });
  }

  function view(app) {
    function deny() { app.innerHTML = '<main class="page"><div class="wrap account-page"><div class="panel empty"><h3>This page isn&rsquo;t available</h3><p><a class="mini" href="#/">Back to the library</a></p></div></div></main>' + window.BE_lib.footer(); }
    if (!auth || !auth.user()) { deny(); return; }
    app.innerHTML = BE_skel("list");
    var opt = function (name) { return auth.rpc(name).then(function (x) { return x && !x.error ? x.data : null; }, function () { return null; }); };
    Promise.all([auth.rpc("be_admin_stats"), auth.rpc("be_admin_reports"), opt("be_admin_actions"), opt("be_admin_daily"), opt("be_admin_retention"), opt("be_admin_breakdown")]).then(function (r) {
      if (r[0].error || !r[0].data) { deny(); return; }
      page(app, r[0].data, r[1].data || [], r[2], { daily: r[3], ret: r[4], br: r[5] });
      app.querySelectorAll("[data-done]").forEach(function (b) {
        b.addEventListener("click", function () {
          b.disabled = true;
          auth.rpc("be_report_done", { report: +b.dataset.done }).then(function (x) { if (x.error) b.disabled = false; else view(app); });
        });
      });
    }, deny);
  }

  window.BE_admin = { view: view, check: check, report: report, track: track };
  logVisit();
  check();
  if (auth && auth.enabled) { auth.onChange(check); if (auth.ready) auth.ready.then(check, function () {}); }   // sign-in may finish before the rest of the page listens, so check again once it has
})();
