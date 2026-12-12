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
  /* 3.41: with no internet, counts wait on the device and go out once it is back online */
  function waitJSON(k) { try { return JSON.parse(store(k) || "null"); } catch (e) { return null; } }
  function holdActs(q) {
    var w = waitJSON("be-act-wait") || {};
    Object.keys(q).forEach(function (k) { w[k] = Math.min((w[k] || 0) + q[k], 5000); });
    store("be-act-wait", JSON.stringify(w));
  }
  function flush() {
    clearTimeout(flushT); flushT = null;
    var q = queue; queue = {};
    if (navigator.onLine === false) { holdActs(q); return; }
    Object.keys(q).forEach(function (k) {
      for (var n = q[k]; n > 0; n -= 100) (function (amount) {
        auth.ready.then(function () { return auth.rpc("be_log_action", { action: k, amount: amount }); })
          .then(function (r) { if (r && r.error && !r.error.code) { var b = {}; b[k] = amount; holdActs(b); } })   // a network failure (no error code): keep it for later
          .catch(function () { var b = {}; b[k] = amount; holdActs(b); });
      })(Math.min(n, 100));
    });
  }
  function sendWaiting() {
    if (!live() || navigator.onLine === false) return;
    var v = waitJSON("be-visit-wait"); store("be-visit-wait", "");
    if (v && v.n > 0) for (var i = 0; i < Math.min(v.n, 20); i++) (function (fresh) { auth.ready.then(function () { return auth.rpc("be_log_visit", { new_visitor: fresh }); }).catch(function () {}); })(i < (v.fresh || 0));
    var a = waitJSON("be-act-wait"); store("be-act-wait", "");
    if (a) { Object.keys(a).forEach(function (k) { queue[k] = (queue[k] || 0) + (+a[k] || 0); }); if (Object.keys(queue).length) flush(); }
  }
  addEventListener("online", function () { setTimeout(sendWaiting, 1500); });
  function track(kind, n) {
    if (!live()) return;
    queue[kind] = (queue[kind] || 0) + (n || 1);
    clearTimeout(flushT); flushT = setTimeout(flush, 4000);
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && Object.keys(queue).length) flush(); });
  function showCounts() {
    /* milestones on the home page: "100+ students" and "2,000+ visits" appear by themselves once reached (supabase_v8.sql).
       The server only ever gives rounded-down milestones; kept on the device for an hour */
      var facts = document.querySelector(".cine-facts"); if (!facts) return;
      function show(c) {
        if (!c || (!c.students && !c.visits) || document.querySelector(".cine-live")) return;
        var f = function (n) { return "<b>" + Number(n).toLocaleString("en-US") + "+</b>"; };
        var bits = [];
        if (c.students) bits.push("Used by " + f(c.students) + " students");
        if (c.visits) bits.push(f(c.visits) + " visits");
        var p = document.createElement("p"); p.className = "cine-facts cine-live";
        p.innerHTML = bits.join(' <span aria-hidden="true">·</span> ');
        facts.parentNode.insertBefore(p, facts.nextSibling);
      }
      var held = null; try { held = JSON.parse(localStorage.getItem("be-counts") || "null"); } catch (e) {}
      if (held && Date.now() - held.t < 3600 * 1000) { show(held.c); return; }
      auth.ready.then(function () { return auth.rpc("be_public_counts"); }).then(function (r) {
        if (!r || r.error) return;
        try { localStorage.setItem("be-counts", JSON.stringify({ t: Date.now(), c: r.data })); } catch (e) {}
        show(r.data);
      }).catch(function () {});
  }
  function logVisit() {
    if (!auth || !auth.enabled || !/netlify\.app$/.test(location.hostname)) return;
    try {
      if (sessionStorage.getItem("be-visit")) return;
      sessionStorage.setItem("be-visit", "1");
    } catch (e) {}
    var today = new Date().toISOString().slice(0, 10), fresh = store("be-seen-day") !== today;
    store("be-seen-day", today);
    if (navigator.onLine === false) {   // opened with no internet (the installed app, or a saved page): counted when it is back online
      var w = waitJSON("be-visit-wait") || { n: 0, fresh: 0 }; w.n++; if (fresh) w.fresh++; store("be-visit-wait", JSON.stringify(w)); return;
    }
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
      tile(v('worksheet_made') + wk('worksheet_made'), 'worksheets made') + tile(v('pdf_downloaded') + wk('pdf_downloaded'), 'topic PDFs downloaded') + tile(v('offline_saved') + wk('offline_saved'), 'saved for offline <small>(' + v('offline_files') + ' files)</small>') + '</div>' +
      '<p class="st-note">' + v('paper_opened') + ' papers and topicals opened, ' + v('practice_finished') + ' practice rounds finished, ' + v('mock_marked') + ' mocks marked and ' + v('site_shared') + ' shares with a friend' + (a.first_day ? ', counting since ' + dayLabel(a.first_day) : '') + '. Counts only: no names or emails.</p>';
  }
  /* growth since launch, returning students, subjects with accuracy, places: from supabase_v4.sql */
  /* "Are we growing?": the sums worked out, so the owner doesn't have to. Each pair compares the same number of days
     (this week so far against the same days last week), so a half-finished week never looks like a drop. */
  function trend(daily) {
    var by = {}; daily.forEach(function (r) { by[r.day] = r; });
    function key(dt) { return dt.getFullYear() + "-" + ("0" + (dt.getMonth() + 1)).slice(-2) + "-" + ("0" + dt.getDate()).slice(-2); }
    function add(dt, k) { var c = new Date(dt); c.setDate(c.getDate() + k); return c; }
    function sum(from, to) { var s = { visits: 0, visitors: 0 }; for (var d = new Date(from); d <= to; d = add(d, 1)) { var r = by[key(d)]; if (r) { s.visits += +r.visits || 0; s.visitors += +r.visitors || 0; } } return s; }
    var first = new Date(daily[0].day + "T12:00:00"), last = new Date(daily[daily.length - 1].day + "T12:00:00");
    var today = new Date(); today.setHours(12, 0, 0, 0); if (last > today) today = last;
    function perDay(x, days) { return { visits: Math.round(x.visits / days), visitors: Math.round(x.visitors / days) }; }   // months differ in length
    function pct(a, b) {
      if (!b) return a ? '<span class="tr-up">new</span>' : '<span class="tr-flat">no change</span>';
      var p = Math.round((a - b) / b * 100);
      return p > 0 ? '<span class="tr-up">▲ ' + p + '% more</span>' : p < 0 ? '<span class="tr-down">▼ ' + (-p) + '% fewer</span>' : '<span class="tr-flat">same</span>';
    }
    function row(label, a, b, la, lb, from) {
      var partial = from && from < first;   // the earlier period starts before the counting began, so it is not a fair comparison
      return '<tr><th scope="row">' + label + '</th><td><b>' + n(a.visitors) + '</b> visitors<small>' + n(a.visits) + ' visits · ' + la + '</small></td><td><b>' + n(b.visitors) + '</b> visitors<small>' + n(b.visits) + ' visits · ' + lb + '</small></td><td>' + (partial ? '<span class="tr-flat">counting started ' + dayLabel(daily[0].day) + '</span>' : pct(a.visitors, b.visitors)) + '</td></tr>';
    }
    var dow = (today.getDay() + 6) % 7, wk = add(today, -dow);   // Monday of this week
    var mStart = new Date(today.getFullYear(), today.getMonth(), 1, 12), dom = today.getDate();
    var pmStart = new Date(today.getFullYear(), today.getMonth() - 1, 1, 12), pmLen = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    var pmSame = add(pmStart, Math.min(dom, pmLen) - 1), ppmStart = new Date(today.getFullYear(), today.getMonth() - 2, 1, 12);
    var mName = function (dt) { return dt.toLocaleDateString("en-GB", { month: "long" }); };
    var rows =
      row("Last 7 days vs the 7 before", sum(add(today, -6), today), sum(add(today, -13), add(today, -7)), "last 7 days", "7 days before", add(today, -13)) +
      row("This week so far vs last week, same days", sum(wk, today), sum(add(wk, -7), add(today, -7)), "Mon to " + today.toLocaleDateString("en-GB", { weekday: "short" }), "same days last week", add(wk, -7)) +
      row("Last full week vs the week before", sum(add(wk, -7), add(wk, -1)), sum(add(wk, -14), add(wk, -8)), "last week", "week before", add(wk, -14)) +
      row(mName(today) + " so far vs " + mName(pmStart) + ", same days", sum(mStart, today), sum(pmStart, pmSame), "1–" + dom + " " + mName(today).slice(0, 3), "1–" + Math.min(dom, pmLen) + " " + mName(pmStart).slice(0, 3), pmStart) +
      row(mName(pmStart) + " vs " + mName(ppmStart) + ", per day", perDay(sum(pmStart, add(mStart, -1)), pmLen), perDay(sum(ppmStart, add(pmStart, -1)), new Date(today.getFullYear(), today.getMonth() - 1, 0).getDate()), "a day in " + mName(pmStart), "a day in " + mName(ppmStart), ppmStart);
    // weekdays: the average visitors on each weekday over the last 8 weeks (or since counting began)
    var names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], tot = [0, 0, 0, 0, 0, 0, 0], cnt = [0, 0, 0, 0, 0, 0, 0];
    for (var d = add(today, -1), i = 0; i < 56 && d >= first; i++, d = add(d, -1)) {   // full days only, so today's half day doesn't pull its weekday down
      var r = by[key(d)], wd = (d.getDay() + 6) % 7; tot[wd] += r ? +r.visitors || 0 : 0; cnt[wd]++;
    }
    var avg = tot.map(function (t, i) { return cnt[i] ? t / cnt[i] : 0; }), top = Math.max.apply(null, avg.concat(1)), best = avg.indexOf(Math.max.apply(null, avg)), worst = avg.indexOf(Math.min.apply(null, avg));
    var bars = names.map(function (nm, i) {
      return '<div class="tr-day' + (i === best ? ' is-best' : '') + '"><span>' + nm.slice(0, 3) + '</span><i style="--w:' + (avg[i] / top * 100).toFixed(1) + '%"></i><b>' + (avg[i] < 10 ? avg[i].toFixed(1) : Math.round(avg[i])) + '</b></div>';
    }).join("");
    var weeks = Math.max.apply(null, cnt);
    return '<h2 class="explain-title">Are we growing?</h2><section class="panel st-box"><h2>More or fewer visitors than before</h2>' +
      '<div class="table-wrap"><table class="tbl tr-tbl"><thead><tr><th>Compared</th><th>Now</th><th>Before</th><th>Change</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="st-note">Visitors are different people per day; visits count every opening. Each pair compares the same number of days.</p></section>' +
      (weeks ? '<section class="panel st-box"><h2>Busiest days of the week</h2><div class="tr-days">' + bars + '</div>' +
        '<p class="st-note">Average visitors on each weekday over the last ' + (weeks >= 8 ? "8 weeks" : weeks + (weeks === 1 ? " week" : " weeks")) + '. Busiest: <b>' + names[best] + '</b>, quietest: <b>' + names[worst] + '</b>.</p></section>' : '');
  }
  /* what to work on next: the hardest topics (all students' practice answers), searches that found nothing,
     and the optional "about you" answers (supabase_v9.sql). Totals only */
  function learn(x) {
    var h = '<h2 class="explain-title">What to work on next</h2>';
    // hardest topics: at least 20 answers, lowest share correct first
    var rows = [];
    if (x.br && x.br.answers) {
      var t = {};
      Object.keys(x.br.answers).forEach(function (k) {
        var p = k.split(":"); if (!p[3]) return;
        var v = +x.br.answers[k], b = t[p[2] + ":" + p[3]] = t[p[2] + ":" + p[3]] || [0, 0, p[2], p[3]];
        b[0] += p[1] === "right" ? v : 0; b[1] += v;
      });
      rows = Object.keys(t).map(function (k) { return t[k]; }).filter(function (b) { return b[1] >= 20; })
        .sort(function (a, b) { return a[0] / a[1] - b[0] / b[1]; }).slice(0, 15);
    }
    h += '<section class="panel st-box"><h2>Hardest topics</h2>' + (rows.length
      ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Topic</th><th>Subject</th><th>Answers</th><th>Correct</th></tr></thead><tbody>' + rows.map(function (b) {
          var tp = window.BE_lib.byId(b[3]), su = window.BE_lib.subj(b[2]);
          return '<tr><td>' + esc(tp ? tp.name + ' · Paper ' + tp.component : b[3]) + '</td><td>' + esc(su ? (window.BE_lib.levelOf(su) === "ig" ? "IGCSE " : "A Level ") + su.name : b[2]) + '</td><td>' + n(b[1]) + '</td><td><b>' + Math.round(b[0] / b[1] * 100) + '%</b></td></tr>';
        }).join("") + '</tbody></table></div><p class="st-note">Multiple choice topics with at least 20 answers, lowest share correct first. Good places for better notes and explanations.</p>'
      : '<p class="st-note">Shows once a topic has 20 or more practice answers.</p>') + '</section>';
    // searches that found nothing
    h += '<section class="panel st-box"><h2>Searches that found nothing</h2>' + (x.miss === null
      ? '<p class="st-note">Run supabase_v9.sql in Supabase once to see this.</p>'
      : x.miss && x.miss.length
        ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Searched for</th><th>Times</th><th>Last</th></tr></thead><tbody>' + x.miss.map(function (m) {
            return '<tr><td>' + esc(m.q) + '</td><td>' + n(m.n) + '</td><td>' + dayLabel(m.last) + '</td></tr>';
          }).join("") + '</tbody></table></div><p class="st-note">Last 30 days. What students looked for and the site didn&rsquo;t have: ideas for what to add.</p>'
        : '<p class="st-note">No empty searches in the last 30 days.</p>') + '</section>';
    // about your students
    var ab = x.about, NAMES = { uni: "Where they want to study", year: "School year", found: "How they found BeforeExams", school: "Schools and cities (named by 5 or more)" };
    h += '<section class="panel st-box"><h2>About your students</h2>' + (ab === null
      ? '<p class="st-note">Run supabase_v9.sql in Supabase once to see this.</p>'
      : ab && Object.keys(NAMES).some(function (k) { return ab[k] && Object.keys(ab[k]).length; })
        ? '<div class="ab-grid">' + Object.keys(NAMES).map(function (k) {
            var o = (ab[k]) || {}, keys = Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }), top = keys.length ? +o[keys[0]] : 1;
            if (!keys.length) return '';
            return '<div class="ab-box"><h3>' + NAMES[k] + '</h3>' + keys.map(function (v) {
              return '<div class="tr-day ab-bar"><span>' + esc(v) + '</span><i style="--w:' + (o[v] / top * 100).toFixed(1) + '%"></i><b>' + n(o[v]) + '</b></div>';
            }).join("") + '</div>';
          }).join("") + '</div><p class="st-note">Optional answers from ' + n(ab.asked) + ' signed-in students. Totals only; nobody is ever named.</p>'
        : '<p class="st-note">No answers yet. Signed-in students are asked one optional question every few days, from their fourth day on.</p>') + '</section>';
    // does practice help? only students who opted in on their account, totals only (supabase_v10.sql)
    var rs = x.research;
    h += '<section class="panel st-box"><h2>Does practice help?</h2>' + (rs === null || rs === undefined
      ? '<p class="st-note">Run supabase_v10.sql in Supabase once to see this.</p>'
      : !rs.enough
        ? '<p class="st-note">' + n(rs.opted || 0) + (rs.opted === 1 ? ' student has' : ' students have') + ' agreed to share their practice for research' +
          (rs.students != null ? ' (' + n(rs.students) + ' with 4 or more scores)' : '') + '. Results appear once at least 5 students who agreed have 4 or more scores each, so nobody can be picked out.</p>'
        : '<div class="stats"><div class="stat"><b>' + rs.first + '%</b><span>average of first 3 scores</span></div><div class="stat"><b>' + rs.last + '%</b><span>average of latest 3 scores</span></div>' +
          '<div class="stat"><b>' + (rs.change > 0 ? '+' : '') + rs.change + '</b><span>points change on average (middle student ' + (rs.median_change > 0 ? '+' : '') + rs.median_change + ')</span></div>' +
          '<div class="stat"><b>' + n(rs.improved) + ' / ' + n(rs.students) + '</b><span>improved by more than 2 points</span></div></div>' +
          '<p class="st-note">' + n(rs.students) + ' students who agreed and have 4 or more scores (' + rs.scores + ' each on average): ' + n(rs.improved) + ' improved, ' + n(rs.same) + ' stayed about the same, ' + n(rs.worse) + ' went down. ' +
          'Their own choice of what to practise changes over time, so treat this as a sign, not proof.</p>') + '</section>';
    return h;
  }
  function insights(x) {
    if (!x || (!x.daily && !x.ret && !x.br)) return '<h2 class="explain-title">Growth and students</h2><p class="st-note">Run supabase_v4.sql in Supabase once to see growth since launch, returning students, subjects and places.</p>';
    var h = '';
    if (x.ret) h += '<h2 class="explain-title">Students who come back</h2><div class="stats">' + tile(n(x.ret.active7), "active this week") + tile(n(x.ret.returning), "used it on 2+ days") + tile(n(x.ret.loyal), "used it on 5+ days") + tile(n(x.ret.active30), "active this month") + '</div>' +
      '<p class="st-note">' + (x.ret.tracked ? '<b>' + Math.round(x.ret.returning / x.ret.tracked * 100) + '%</b> of tracked students came back on another day. ' : '') + 'Counted from signed-in students&rsquo; active days and logged scores (' + n(x.ret.tracked) + ' students so far). Active days are recorded from 7 November 2026.</p>';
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
    if (x.daily && x.daily.length) h += trend(x.daily);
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
      /* one row per country: from the device's time zone (where it really is); the language setting only when the zone is unknown or UTC */
      var pl = x.br.places, byC = {}, zones = {}, names = null;
      try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}
      var TZ = {"Asia/Tashkent":"UZ","Asia/Samarkand":"UZ","Asia/Almaty":"KZ","Asia/Qyzylorda":"KZ","Asia/Aqtobe":"KZ","Asia/Aqtau":"KZ","Asia/Atyrau":"KZ","Asia/Oral":"KZ","Asia/Qostanay":"KZ","Asia/Bishkek":"KG","Asia/Dushanbe":"TJ","Asia/Ashgabat":"TM","Asia/Kabul":"AF","Europe/Moscow":"RU","Europe/Kaliningrad":"RU","Europe/Samara":"RU","Europe/Volgograd":"RU","Europe/Saratov":"RU","Europe/Ulyanovsk":"RU","Europe/Astrakhan":"RU","Europe/Kirov":"RU","Asia/Yekaterinburg":"RU","Asia/Omsk":"RU","Asia/Novosibirsk":"RU","Asia/Barnaul":"RU","Asia/Tomsk":"RU","Asia/Novokuznetsk":"RU","Asia/Krasnoyarsk":"RU","Asia/Irkutsk":"RU","Asia/Chita":"RU","Asia/Yakutsk":"RU","Asia/Vladivostok":"RU","Asia/Magadan":"RU","Asia/Sakhalin":"RU","Asia/Kamchatka":"RU","Asia/Baku":"AZ","Asia/Tbilisi":"GE","Asia/Yerevan":"AM","Europe/Istanbul":"TR","Europe/Kyiv":"UA","Europe/Kiev":"UA","Europe/Minsk":"BY","Europe/Chisinau":"MD","Asia/Dubai":"AE","Asia/Muscat":"OM","Asia/Riyadh":"SA","Asia/Qatar":"QA","Asia/Kuwait":"KW","Asia/Bahrain":"BH","Asia/Baghdad":"IQ","Asia/Tehran":"IR","Asia/Amman":"JO","Asia/Beirut":"LB","Asia/Damascus":"SY","Asia/Jerusalem":"IL","Asia/Gaza":"PS","Asia/Hebron":"PS","Asia/Aden":"YE","Africa/Cairo":"EG","Asia/Kolkata":"IN","Asia/Calcutta":"IN","Asia/Karachi":"PK","Asia/Dhaka":"BD","Asia/Colombo":"LK","Asia/Kathmandu":"NP","Indian/Maldives":"MV","Asia/Yangon":"MM","Asia/Bangkok":"TH","Asia/Ho_Chi_Minh":"VN","Asia/Saigon":"VN","Asia/Phnom_Penh":"KH","Asia/Vientiane":"LA","Asia/Kuala_Lumpur":"MY","Asia/Kuching":"MY","Asia/Singapore":"SG","Asia/Jakarta":"ID","Asia/Makassar":"ID","Asia/Jayapura":"ID","Asia/Pontianak":"ID","Asia/Manila":"PH","Asia/Brunei":"BN","Asia/Shanghai":"CN","Asia/Urumqi":"CN","Asia/Chongqing":"CN","Asia/Hong_Kong":"HK","Asia/Macau":"MO","Asia/Taipei":"TW","Asia/Seoul":"KR","Asia/Tokyo":"JP","Asia/Ulaanbaatar":"MN","Europe/London":"GB","Europe/Dublin":"IE","Europe/Paris":"FR","Europe/Berlin":"DE","Europe/Amsterdam":"NL","Europe/Brussels":"BE","Europe/Luxembourg":"LU","Europe/Zurich":"CH","Europe/Vienna":"AT","Europe/Rome":"IT","Europe/Madrid":"ES","Atlantic/Canary":"ES","Europe/Lisbon":"PT","Europe/Warsaw":"PL","Europe/Prague":"CZ","Europe/Bratislava":"SK","Europe/Budapest":"HU","Europe/Bucharest":"RO","Europe/Sofia":"BG","Europe/Athens":"GR","Europe/Belgrade":"RS","Europe/Zagreb":"HR","Europe/Ljubljana":"SI","Europe/Stockholm":"SE","Europe/Oslo":"NO","Europe/Copenhagen":"DK","Europe/Helsinki":"FI","Europe/Tallinn":"EE","Europe/Riga":"LV","Europe/Vilnius":"LT","Asia/Nicosia":"CY","Europe/Nicosia":"CY","Europe/Malta":"MT","Africa/Lagos":"NG","Africa/Accra":"GH","Africa/Nairobi":"KE","Africa/Johannesburg":"ZA","Africa/Casablanca":"MA","Africa/Algiers":"DZ","Africa/Tunis":"TN","Africa/Addis_Ababa":"ET","Africa/Dar_es_Salaam":"TZ","Africa/Kampala":"UG","Africa/Harare":"ZW","Africa/Lusaka":"ZM","Indian/Mauritius":"MU","Africa/Gaborone":"BW","Africa/Kigali":"RW","Africa/Douala":"CM","Africa/Dakar":"SN","Africa/Abidjan":"CI","Africa/Khartoum":"SD","Africa/Tripoli":"LY","Africa/Windhoek":"NA","Africa/Blantyre":"MW","Africa/Maputo":"MZ","America/New_York":"US","America/Chicago":"US","America/Denver":"US","America/Los_Angeles":"US","America/Phoenix":"US","America/Anchorage":"US","America/Detroit":"US","America/Indiana/Indianapolis":"US","Pacific/Honolulu":"US","America/Toronto":"CA","America/Vancouver":"CA","America/Edmonton":"CA","America/Winnipeg":"CA","America/Halifax":"CA","America/Regina":"CA","America/St_Johns":"CA","America/Mexico_City":"MX","America/Monterrey":"MX","America/Tijuana":"MX","America/Cancun":"MX","America/Sao_Paulo":"BR","America/Manaus":"BR","America/Fortaleza":"BR","America/Recife":"BR","America/Argentina/Buenos_Aires":"AR","America/Buenos_Aires":"AR","America/Santiago":"CL","America/Bogota":"CO","America/Lima":"PE","America/Caracas":"VE","America/Guayaquil":"EC","America/Port_of_Spain":"TT","America/Jamaica":"JM","Australia/Sydney":"AU","Australia/Melbourne":"AU","Australia/Brisbane":"AU","Australia/Perth":"AU","Australia/Adelaide":"AU","Australia/Hobart":"AU","Australia/Darwin":"AU","Pacific/Auckland":"NZ","Pacific/Fiji":"FJ"};   // time zone -> country: the zone says where the device is; the language often just says "en-US"
      Object.keys(pl).forEach(function (k) { var p = k.split(" "), c = TZ[p[0]] || (/^(UTC|Etc\/)/.test(p[0]) ? p[1] : null) || p[1] || "?"; byC[c] = (byC[c] || 0) + (+pl[k]); zones[c] = zones[c] || {}; zones[c][p[0]] = 1; });
      // countries with fewer than 5 visits are grouped, so a lone visitor's country is never shown on its own
      var few = Object.keys(byC).filter(function (c) { return c !== "?" && byC[c] < 5; });
      if (few.length) { byC["~"] = few.reduce(function (a, c) { return a + byC[c]; }, 0); zones["~"] = {}; few.forEach(function (c) { delete byC[c]; }); }
      var list = Object.keys(byC).sort(function (a, b) { return a === "~" ? 1 : b === "~" ? -1 : byC[b] - byC[a]; });
      var total = list.reduce(function (a, c) { return a + byC[c]; }, 0);
      h += '<h2 class="explain-title">Where visitors are</h2>' + (list.length ? '<p class="st-note">Visitors from <b>' + (list.filter(function (c) { return c !== "?" && c !== "~"; }).length + few.length) + ' countries</b> so far. Worked out from each device&rsquo;s time zone (the language only when the zone says nothing), no IP addresses.</p>' +
        '<p class="qm-links"><button class="mini" type="button" id="placesBtn" aria-expanded="false">Show countries</button></p><div id="placesList" hidden><div class="panel table-wrap"><table class="tbl"><thead><tr><th>Country</th><th>Visits</th><th>Share</th><th>Time zones</th></tr></thead><tbody>' +
        list.map(function (c) { var nm = c === "?" ? "Unknown" : c === "~" ? few.length + " other countries (under 5 visits each)" : (names ? names.of(c) : c) || c; return '<tr><td>' + esc(nm) + (c !== "?" && c !== "~" ? ' <small class="muted">' + c + '</small>' : '') + '</td><td>' + n(byC[c]) + '</td><td>' + Math.round(byC[c] / total * 100) + '%</td><td><small>' + esc(Object.keys(zones[c]).map(function (z) { return z.replace(/_/g, " "); }).join(", ")) + '</small></td></tr>'; }).join("") +
        '</tbody></table></div></div>' : '<p class="st-note">No places counted yet.</p>');
    }
    return h;
  }
  function csv(daily) {
    var cols = ["day", "visits", "visitors", "signups", "questions", "mocks", "worksheets", "downloads", "papers", "saves"];
    var text = cols.join(",") + "\n" + daily.map(function (r) { return cols.map(function (c) { return r[c]; }).join(","); }).join("\n");
    var a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.href = url; a.download = "BeforeExams daily numbers " + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  function page(app, s, reports, acts, more) {
    var days = (s.days || []).filter(function (d) { return !s.first_day || d.day >= s.first_day; });
    var since = s.first_day ? "Counting since " + dayLabel(s.first_day) + "." : "No visits counted yet.";
    app.innerHTML = '<main class="page"><div class="wrap about admin">' +
      '<h1 class="hero">Site numbers</h1>' + actionsBox(acts) + insights(more) + learn(more) +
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
      reportsBox(reports) + peaksBox(more.peaks) + activityBox() + usersBox() + versionsBox() + '</div></main>' + window.BE_lib.footer();
    hookUsers(app); hookVersions(); hookActivity();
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
  /* busiest times: record day, week and month, and visits by hour of day and by weekday (be_admin_peaks, supabase_v7.sql) */
  function peaksBox(p) {
    var head = '<h2 class="explain-title">Busiest times</h2><section class="panel st-box pk">';
    if (!p) return head + '<p class="st-note">Run <b>supabase_v7.sql</b> in Supabase to see the busiest day, week, month and hours.</p></section>';
    var fmt = function (d, kind) {
      if (!d) return "–";
      var x = new Date(d + "T12:00:00");
      if (kind === "month") return x.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      if (kind === "week") { var e = new Date(x.getTime() + 6 * 864e5); return x.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " – " + e.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); }
      return x.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    };
    var tile = function (label, r, kind) { return '<div class="pk-tile"><span class="label-caps">' + label + '</span><b>' + n(r && r.visits) + '</b><small>visits · ' + fmt(r && r.when, kind) + '</small></div>'; };
    var bars = function (rows, keyName, labels) {
      var max = Math.max.apply(null, rows.map(function (r) { return +r.visits; }).concat([1]));
      var top = rows.reduce(function (a, r) { return +r.visits > +a.visits ? r : a; }, rows[0] || { visits: 0 });
      return '<div class="pk-bars">' + rows.map(function (r) {
        return '<div class="pk-bar' + (r === top ? ' top' : '') + '" title="' + esc(labels(r[keyName])) + ': ' + n(r.visits) + ' visits"><i style="height:' + Math.max(3, Math.round(+r.visits / max * 100)) + '%"></i><span>' + esc(labels(r[keyName], true)) + '</span></div>';
      }).join("") + '</div>';
    };
    var hours = []; for (var h = 0; h < 24; h++) hours.push((p.hours || []).filter(function (r) { return +r.hour === h; })[0] || { hour: h, visits: 0 });
    var DOW = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    var days = [1, 2, 3, 4, 5, 6, 7].map(function (d) { return (p.weekdays || []).filter(function (r) { return +r.dow === d; })[0] || { dow: d, visits: 0 }; });
    var topHour = hours.reduce(function (a, r) { return +r.visits > +a.visits ? r : a; }, hours[0]);
    return head + '<div class="pk-tiles">' + tile("Busiest day", p.day, "day") + tile("Busiest week", p.week, "week") + tile("Busiest month", p.month, "month") + '</div>' +
      '<h3 class="pk-h">Visits by hour <small>Tashkent time' + (p.hours_since ? ', counted since ' + dayLabel(p.hours_since) : '') + (+topHour.visits ? ' · busiest ' + ("0" + topHour.hour).slice(-2) + ':00' : '') + '</small></h3>' +
      (p.hours_since ? bars(hours, "hour", function (h, short) { return short ? (h % 3 ? "" : ("0" + h).slice(-2)) : ("0" + h).slice(-2) + ":00–" + ("0" + ((h + 1) % 24)).slice(-2) + ":00"; }) : '<p class="st-note">Hours are counted from now on.</p>') +
      '<h3 class="pk-h">Visits by weekday</h3>' + bars(days, "dow", function (d, short) { return short ? DOW[d].slice(0, 3) : DOW[d]; }) + '</section>';
  }
  /* students by activity: who visits, practises and downloads the most (be_admin_user_stats, supabase_v7.sql) */
  function activityBox() {
    return '<h2 class="explain-title">Students by activity</h2><section class="panel st-box" id="actBox"><p class="st-note">What each signed-in student has done since activity was first counted per student. Loaded only when you ask.</p>' +
      '<button class="mini primary" type="button" id="actShow">Show student activity</button><p class="st-error" id="actErr" role="alert"></p><div id="actList"></div></section>';
  }
  function hookActivity() {
    var btn = document.getElementById("actShow"); if (!btn) return;
    var COLS = [["score", "Most active"], ["visits", "Most visits"], ["days", "Most days"], ["questions", "Most multiple choice"], ["mocks", "Most mocks"], ["papers", "Most papers opened"], ["downloads", "Most downloads"], ["saves", "Most saved offline"], ["worksheets", "Most worksheets"]];
    btn.addEventListener("click", function () {
      var list = document.getElementById("actList"), err = document.getElementById("actErr");
      if (btn.dataset.open === "1") { list.innerHTML = ""; btn.dataset.open = ""; btn.textContent = "Show student activity"; return; }
      BE_busy(btn, true); err.textContent = ""; list.innerHTML = BE_skel("list", "Loading activity…", true);
      auth.rpc("be_admin_user_stats").then(function (r) {
        BE_busy(btn, false);
        if (r.error) { list.innerHTML = ""; err.textContent = /function|does not exist/i.test(r.error.message || "") ? "Run supabase_v7.sql in Supabase first." : "Activity could not be loaded."; return; }
        btn.dataset.open = "1"; btn.textContent = "Hide activity";
        var rows = r.data || [], by = "score";
        list.innerHTML = '<div class="chips act-sort">' + COLS.map(function (c) { return '<button class="chip" type="button" data-by="' + c[0] + '">' + c[1] + '</button>'; }).join("") + '</div>' +
          '<div class="act-podium" id="actPodium"></div><div class="table-wrap"><table class="tbl act-tbl"><thead><tr><th>#</th><th>Student</th><th>Visits</th><th>Days</th><th>This week</th><th>Multiple choice</th><th>Mocks</th><th>Papers</th><th>Downloads</th><th>Saved offline</th><th>Worksheets</th><th>Last active</th></tr></thead><tbody id="actBody"></tbody></table></div>';
        function draw() {
          var sorted = rows.slice().sort(function (a, b) { return (+b[by] || 0) - (+a[by] || 0); });
          var label = COLS.filter(function (c) { return c[0] === by; })[0][1];
          document.getElementById("actPodium").innerHTML = sorted.slice(0, 3).filter(function (u) { return +u[by] > 0; }).map(function (u, i) {
            return '<div class="act-pod p' + (i + 1) + '"><span class="act-rank">' + ["1st", "2nd", "3rd"][i] + '</span><b>' + esc(u.name || u.email.split("@")[0]) + '</b><small>' + esc(u.email) + '</small><em>' + n(u[by]) + ' ' + (by === "score" ? "activity points" : label.replace(/^Most /, "").toLowerCase()) + '</em></div>';
          }).join("") || '<p class="st-note">Nothing counted yet. Activity is counted from when supabase_v7.sql was run.</p>';
          document.getElementById("actBody").innerHTML = sorted.map(function (u, i) {
            return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(u.name || "–") + '</b><br><small>' + esc(u.email) + '</small></td><td>' + n(u.visits) + '</td><td>' + n(u.days) + '</td><td>' + n(u.week) + '</td><td>' + n(u.questions) + '</td><td>' + n(u.mocks) + '</td><td>' + n(u.papers) + '</td><td>' + n(u.downloads) + '</td><td>' + n(u.saves || 0) + '</td><td>' + n(u.worksheets) + '</td><td>' + (u.last ? dayLabel(u.last) : "–") + '</td></tr>';
          }).join("");
          list.querySelectorAll("[data-by]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.by === by)); });
        }
        list.querySelectorAll("[data-by]").forEach(function (b) { b.addEventListener("click", function () { by = b.dataset.by; draw(); }); });
        draw();
      }, function () { BE_busy(btn, false); list.innerHTML = ""; err.textContent = "Activity could not be loaded."; });
    });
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
        return '<div class="sn-report"><div><a href="#/view/' + esc(r.item_id) + '">' + esc(r.title) + '</a><p>' + esc(r.kind) + (r.question ? (/\bq(uestion)?\b|^q\d/i.test(r.question) ? ', ' : ', question ') + esc(r.question) : '') + ' · ' + dayLabel(r.created_at.slice(0, 10)) + '</p>' + (r.note ? '<p>' + esc(r.note) + '</p>' : '') + '</div>' +
          '<div class="sn-done"><input class="field" type="text" maxlength="300" placeholder="Note to the student (optional)" aria-label="Note to the student, optional" data-reply="' + r.id + '">' +
          '<button class="mini primary" type="button" data-done="' + r.id + '" data-how="fixed">Fixed</button><button class="mini" type="button" data-done="' + r.id + '" data-how="fine">Not a mistake</button></div></div>';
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
      var args = { item: id, item_title: title, report_kind: document.getElementById("repKind").value, q: document.getElementById("repQ").value.trim(), msg: document.getElementById("repNote").value.trim() };
      var t = ticket(), kept = true;
      auth.rpc("be_report", Object.assign({ ticket: t }, args)).then(function (r) {
        if (r.error && r.error.code === "PGRST202") { kept = false; return auth.rpc("be_report", args); }   // database not updated yet (supabase_v11.sql): send it the old way
        return r;
      }).then(function (r) {
        if (r.error) throw r.error;
        if (kept) mine.add(t, id, title);
        wrap.querySelector("form").innerHTML = '<h2>Thank you</h2><p class="st-note">Your report was sent. We check every one' + (kept ? ', and we&rsquo;ll tell you here on BeforeExams once it&rsquo;s sorted.' : '.') + '</p><div class="report-actions"><button class="mini primary" type="button" id="repClose">Close</button></div>';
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
    Promise.all([auth.rpc("be_admin_stats"), auth.rpc("be_admin_reports"), opt("be_admin_actions"), opt("be_admin_daily"), opt("be_admin_retention"), opt("be_admin_breakdown"), opt("be_admin_peaks"), opt("be_admin_search_misses"), opt("be_admin_about"), opt("be_admin_research")]).then(function (r) {
      if (r[0].error || !r[0].data) { deny(); return; }
      page(app, r[0].data, r[1].data || [], r[2], { daily: r[3], ret: r[4], br: r[5], peaks: r[6], miss: r[7], about: r[8], research: r[9] });
      app.querySelectorAll("[data-done]").forEach(function (b) {
        b.addEventListener("click", function () {
          var row = b.closest(".sn-report"), btns = row.querySelectorAll("[data-done]"), note = row.querySelector("[data-reply]");
          [].forEach.call(btns, function (x) { x.disabled = true; });
          var off = function () { [].forEach.call(btns, function (x) { x.disabled = false; }); };
          auth.rpc("be_report_done", { report: +b.dataset.done, how: b.dataset.how, reply_text: note ? note.value.trim() : "" }).then(function (x) {
            return x.error && x.error.code === "PGRST202" ? auth.rpc("be_report_done", { report: +b.dataset.done }) : x;   // database not updated yet (supabase_v11.sql)
          }).then(function (x) { if (x.error) off(); else view(app); }, off);
        });
      });
    }, deny);
  }

  /* searches that found nothing: once per words per session, so the owner sees what students look for and can't find
     (supabase_v9.sql keeps plain letters and numbers only). Not counted on local testing */
  function searchMiss(q) {
    q = String(q || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
    if (q.length < 3 || q.length > 60 || !live()) return;
    var seen = []; try { seen = JSON.parse(sessionStorage.getItem("be-miss") || "[]"); } catch (e) {}
    if (seen.indexOf(q) >= 0 || seen.length >= 20) return;
    seen.push(q); try { sessionStorage.setItem("be-miss", JSON.stringify(seen)); } catch (e) {}
    auth.ready.then(function () { return auth.rpc("be_log_search_miss", { q: q }); }).catch(function () {});
  }
  /* your own reports: the browser keeps a random code (ticket) for each report it sent, so it can ask later how it went.
     Reports stay anonymous: nothing links a ticket to an account (supabase_v11.sql). Stored as localStorage "be-reports". */
  function ticket() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = [].map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  var mine = {
    list: function () { try { var l = JSON.parse(store("be-reports") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } },
    save: function (l) {
      var old = Date.now() - 60 * 864e5;
      l = l.filter(function (r) { return !(r.done && r.seen && (r.doneAt || r.at) < old); }).slice(-30);
      store("be-reports", JSON.stringify(l));
    },
    add: function (t, id, title) { var l = mine.list(); l.push({ t: t, id: id, title: title, at: Date.now(), done: false, seen: false }); mine.save(l); store("be-reports-at", String(Date.now())); }
  };
  /* ask how open reports went: on load and when the tab comes back, at most every 30 minutes */
  function reportCheck(force) {
    var l = mine.list(), open = l.filter(function (r) { return !r.done; });
    if (open.length && auth && auth.enabled && live()) {
      var at = +store("be-reports-at") || 0;
      if (force || Date.now() - at > 30 * 60 * 1000) {
        store("be-reports-at", String(Date.now()));
        auth.ready.then(function () { return auth.rpc("be_report_status", { tickets: open.map(function (r) { return r.t; }).slice(0, 50) }); }).then(function (x) {
          if (!x || x.error || !Array.isArray(x.data)) return;
          var by = {}; x.data.forEach(function (r) { by[r.t] = r; });
          var all = mine.list(), changed = false;
          all.forEach(function (r) { var s = by[r.t]; if (s && s.done && !r.done) { r.done = true; r.outcome = s.outcome || "fixed"; r.reply = s.reply || ""; r.doneAt = Date.parse(s.at) || Date.now(); changed = true; } });
          if (changed) mine.save(all);
          reportNotice();
        }, function () {});
      }
    }
    reportNotice();
  }
  /* the notice: stays on every visit until the student presses OK */
  function reportNotice() {
    var l = mine.list().filter(function (r) { return r.done && !r.seen; }), box = document.getElementById("repNotice");
    if (!l.length) { if (box) box.remove(); return; }
    var r = l[0], fixed = r.outcome !== "fine";
    if (box && box.dataset.t === r.t) return;
    if (!box) { box = document.createElement("aside"); box.id = "repNotice"; box.className = "rep-notice"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
    var esc = function (x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };   // runs before the shared helpers load
    box.innerHTML = '<p class="rep-notice-tag">' + (fixed ? 'Your report was fixed' : 'We checked your report') + (l.length > 1 ? ' <span>· ' + l.length + ' updates</span>' : '') + '</p>' +
      '<p class="rep-notice-title">' + esc(r.title || "A paper you reported") + '</p>' +
      '<p class="rep-notice-text">' + (fixed ? 'Thanks for telling us. It&rsquo;s corrected now.' : 'It&rsquo;s correct as it is, but thank you for checking.') + '</p>' +
      (r.reply ? '<p class="rep-notice-reply"><b>From BeforeExams:</b> ' + esc(r.reply) + '</p>' : '') +
      '<div class="rep-notice-actions">' + (r.id ? '<a class="mini" href="#/view/' + esc(r.id) + '" data-rep-seen="' + esc(r.t) + '">Open it</a>' : '') +
      '<button class="mini primary" type="button" data-rep-seen="' + esc(r.t) + '">OK</button></div>';
    box.dataset.t = r.t;
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-rep-seen]"); if (!b) return;
    var l = mine.list(); l.forEach(function (r) { if (r.t === b.dataset.repSeen) r.seen = true; }); mine.save(l);
    var box = document.getElementById("repNotice"); if (box) box.remove();
    reportNotice();
  });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") reportCheck(); });
  window.BE_admin = { view: view, check: check, report: report, track: track, searchMiss: searchMiss, reportCheck: reportCheck };
  logVisit(); sendWaiting(); if (auth && auth.enabled) showCounts();
  reportCheck();
  check();
  if (auth && auth.enabled) { auth.onChange(check); if (auth.ready) auth.ready.then(check, function () {}); }   // sign-in may finish before the rest of the page listens, so check again once it has
})();
