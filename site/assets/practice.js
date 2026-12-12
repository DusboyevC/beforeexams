/* online multiple choice practice: each question is cut from the year PDFs with its answer line hidden */
(function () {
  var pdfjs = null, docs = {};
  function L() { return window.BE_lib; }
  function esc(s) { return L().esc(s); }
  function loadPdfjs() {
    return pdfjs = pdfjs || new Promise(function (ok, fail) {
      var s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      s.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; ok(window.pdfjsLib); };
      s.onerror = function () { pdfjs = null; fail(new Error("lib")); };
      document.head.appendChild(s);
    });
  }
  var STAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';
  var diffs = {};   // site/assets/diff/<subject>.json: question label -> e | m | h (from examiner reports, pipeline/difficulty.py)
  var whys = {};   // site/assets/explain/<subject>.json: question label -> the examiner's comment (pipeline/build_explain.py)
  function whyOf(subject) { return whys[subject] = whys[subject] || fetch("/assets/explain/" + subject + ".json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { delete whys[subject]; return {}; }); }
  function diffOf(subject) { return diffs[subject] = diffs[subject] || fetch("/assets/diff/" + subject + ".json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { delete diffs[subject]; return {}; }); }
  var LEVEL = { e: "Easy", m: "Medium", h: "Hard" };
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* every multiple choice question on the "x" pages of a year PDF: the page, the area above its answer line, the answer */
  function questionsOf(meta, url) {
    var out = [], k = 0;
    for (var i = 0; i < meta.p.length; i++) {
      if (meta.p.charAt(i) !== "x") continue;
      var top = 830;
      (meta.s[i] || []).forEach(function (y) {
        var a = meta.a[k++], b = y + 15;
        var old = ((meta.l || {})[i] || []).filter(function (l) { return /QUESTION/.test(l[1]) && l[0] > b && l[0] < top; })[0];   // the small printed label, hidden in the picture
        if (a && /^[A-D]$/.test(a[2])) out.push({ url: url, page: i + 1, top: top, bottom: b, ly: old ? old[0] : null, answer: a[2], src: a[1] });
        top = y - 3;
      });
    }
    return out;
  }
  function draw(q, box) {
    return loadPdfjs().then(function (lib) {
      docs[q.url] = docs[q.url] || lib.getDocument(q.url).promise;
      return docs[q.url];
    }).then(function (doc) { return doc.getPage(q.page); }).then(function (page) {
      var scale = Math.min(2.4, Math.max(1.2, (box.clientWidth * (window.devicePixelRatio || 1)) / 595));
      var vp = page.getViewport({ scale: scale }), full = document.createElement("canvas");
      full.width = vp.width; full.height = vp.height;
      return page.render({ canvasContext: full.getContext("2d"), viewport: vp }).promise.then(function () {
        var y0 = (842 - q.top) * scale, h = Math.max(40, (q.top - q.bottom) * scale), c = document.createElement("canvas");
        c.width = vp.width; c.height = h;
        var ctx = c.getContext("2d");
        ctx.drawImage(full, 0, y0, vp.width, h, 0, 0, vp.width, h);
        if (q.ly != null) { ctx.fillStyle = "#fff"; ctx.fillRect(14 * scale, (q.top - q.ly - 12) * scale, 316 * scale, 12 * scale); }
        c.className = "pr-img"; box.innerHTML = ""; box.appendChild(c);
      });
    });
  }

  function view(app, id, params) {
    var lib = L(), review = !id && /^(wrong|star)$/.test(params.get("review") || "") ? params.get("review") : null;
    var saved = review ? window.BE_marks.list(review).filter(function (m) { return m.d && m.d.mcq && lib.byId(m.d.topic); }) : [];
    var ids = review ? saved.map(function (m) { return m.d.topic; }).filter(function (x, i, a) { return a.indexOf(x) === i; }) : id ? [id] : (params.get("t") || "").split(",").filter(function (x) { return lib.byId(x); });
    var p = lib.byId(ids[0]);
    if (review && !p) {
      app.innerHTML = '<main class="page"><div class="wrap practice"><a class="back" href="#/practice">' + lib.icon("back") + ' Practice</a><div class="panel empty"><h3>' + (review === "wrong" ? "Nothing to review" : "No starred questions yet") + '</h3><p>' + (review === "wrong" ? "Questions you answer wrong in practice show up here, so you can try them again later." : "Tap the star on any practice question to keep it here.") + '</p></div></div></main>' + lib.footer();
      return;
    }
    if (!p) { window.BE_worksheet.view(app, params, true); return; }
    var name = review ? (review === "wrong" ? "Questions to try again" : "Starred questions") : ids.length > 1 ? "Mixed practice, " + ids.length + " topics" : lib.baseName(p);
    var rows = [].concat.apply([], ids.map(function (x) { return lib.topicRows(lib.topicGroup(lib.byId(x))).map(function (r) { var c = {}; for (var k in r) c[k] = r[k]; c.topic = x; return c; }); }));
    var back = review ? "#/practice" : id ? "#/topic/" + id : "#/practice?subject=" + p.subject;
    var want = (params.get("y") || "").split(",").filter(Boolean);
    var wantSrc = {}; saved.forEach(function (m) { wantSrc[m.d.topic + "|" + m.d.year + "|" + m.d.src] = 1; });
    var picked = rows.filter(function (r) { return r.tid && (review ? saved.some(function (m) { return m.d.topic === r.topic && String(m.d.year) === String(r.year); }) : !want.length || want.indexOf(String(r.year)) >= 0); });
    var yearsLabel = lib.yearsText(picked.map(function (r) { return r.year; }).filter(function (y, i, a) { return a.indexOf(y) === i; })).replace(/^\[|\]$/g, "");   // saved with the score
    document.body.setAttribute("data-glow", p.subject.replace(/^ig-/, ""));
    app.innerHTML = '<main class="page"><div class="wrap practice"><a class="back" href="' + back + '">' + lib.icon("back") + ' ' + esc(id ? name : "Back to picking topics") + '</a>' +
      '<div id="prBox">' + BE_skel("question", "Getting the questions ready…", true) + '</div></div></main>' + lib.footer();
    window.scrollTo(0, 0);
    var box = document.getElementById("prBox");
    var maps = {};
    Promise.all(picked.map(function (r) {
      return Promise.all([
        window.BE_auth ? window.BE_auth.signedUrl(r.path, lib.fileUrl(r.path)) : lib.fileUrl(r.path),
        maps[r.tid] || (maps[r.tid] = fetch("/assets/pages/" + r.tid + ".json").then(function (x) { return x.json(); }))
      ]).then(function (v) {
        return questionsOf(v[1][r.year] || { p: "", s: {}, a: [] }, v[0]).map(function (q) { q.topic = r.topic; q.year = r.year; q.subject = lib.byId(r.topic).subject; return q; })
          .filter(function (q) { return !review || wantSrc[q.topic + "|" + q.year + "|" + q.src]; });
      });
    })).then(function (lists) {
      var all = [].concat.apply([], lists), subs = all.map(function (q) { return q.subject; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
      return Promise.all(subs.map(diffOf)).then(function (maps) {
        var m = {}; maps.forEach(function (x) { for (var k in x) m[k] = x[k]; });
        all.forEach(function (q) { q.level = m[q.src] || ""; });
        var want = params.get("d");
        return want ? all.filter(function (q) { return q.level === want; }) : all;
      });
    }).then(function (all) {
      var rid = params.get("r"), sess = rid && window.BE_marks.get("session", rid);   // continuing a saved round: the same questions in the same order
      if (sess && sess.srcs) {
        var by = {}; all.forEach(function (q) { if (!by[q.src]) by[q.src] = q; });
        var again = sess.srcs.map(function (s) { return by[s]; }).filter(Boolean);
        if (again.length) { start(again, sess.pool || again.length, sess, rid); return; }
      }
      if (params.get("o") === "new") {   // newest year first; inside a year, topics and questions keep their paper order
        all.forEach(function (q, i) { q._i = i; });
        all.sort(function (a, b) { return (+b.year || 0) - (+a.year || 0) || a._i - b._i; });
      } else all = shuffle(all);
      if (!all.length && params.get("d")) { box.innerHTML = '<div class="panel empty"><h3>No ' + LEVEL[params.get("d")].toLowerCase() + ' questions here</h3><p>Examiners only comment on some questions. Pick more topics or years, or choose All levels.</p></div>'; return; }
      if (!all.length) { box.innerHTML = '<div class="panel empty"><h3>No multiple choice questions here</h3><p>Practice works on multiple choice topics. Pick another topic or year.</p></div>'; return; }
      start(all.slice(0, Math.min(all.length, review ? 40 : +params.get("n") || all.length)), all.length);   // every question of the chosen topics and years, unless a number was asked for
    }).catch(function (e) {
      if (e && e.message === "login") { box.innerHTML = '<section class="panel st-box"></section>'; lib.gateBox(box.firstChild, function () { lib.render(); }); return; }
      box.innerHTML = '<div class="panel empty"><h3>The questions could not load</h3><p></p><button class="mini primary" type="button">Try again</button></div>';
      box.querySelector("button").addEventListener("click", function () { lib.render(); });
      window.BE_net.tell(box.querySelector("p"));
    });

    function start(qs, pool, sess, sid) {
      var at = 0, right = 0, wrong = [], answered = 0, began = Date.now(), picks = {}, replaying = false, sdone = false, scored = false, token = {}, spent = 0, lastT = Date.now();   // spent: time on questions only, so a round continued days later still shows real minutes
      box._tok = token;
      if (sess) {
        picks = sess.picks || {}; began = sess.began || began; sdone = !!sess.done; scored = !!sess.scored; spent = +sess.spent || 0;
        at = 0; while (at < qs.length && picks[qs[at].src]) at++;   // carry on at the first question not answered yet
        if (at >= qs.length) at = Math.max(0, qs.map(function (q) { return q.src; }).indexOf(sess.cur));
      }
      sid = sid || "p" + Date.now().toString(36);
      var base = location.hash.replace(/([?&])r=[^&]*&?/, "$1").replace(/[?&]$/, ""), link = base + (base.indexOf("?") < 0 ? "?" : "&") + "r=" + sid;
      try { history.replaceState(null, "", link); } catch (e) {}   // a reload continues this round
      /* the score so far, from the answers picked (by question label) */
      function tally() {
        right = 0; answered = 0; wrong = [];
        qs.forEach(function (q) { var c = picks[q.src]; if (!c) return; answered++; if (c === q.answer) right++; else { q._pick = c; wrong.push(q); } });
      }
      /* saved after every answer and every move: on this device, and in the account when signed in */
      function keep() {
        tally();
        window.BE_marks.set("session", sid, { name: name, subject: p.subject, href: link, srcs: qs.map(function (q) { return q.src; }), pool: pool, picks: picks, spent: spent, cur: qs[Math.min(at, qs.length - 1)].src, began: began,
          total: qs.length, answered: answered, right: right, done: sdone, scored: scored, miss: wrong.slice(0, 80).map(function (q) { return [q.src, q._pick, q.answer]; }) }, true);
      }
      tally();
      function show() {
        var q = qs[at]; lastT = Date.now();
        box.innerHTML = '<div class="pr-top"><span class="label-caps">Question ' + (at + 1) + ' of ' + qs.length + '</span><span class="pr-score">' + right + ' correct</span><a class="pr-miss" id="prMiss" href="#/account?s=ps-' + sid + '" title="This round\u2019s mistakes, saved in your account"' + (wrong.length ? '' : ' hidden') + '>Mistakes: <b>' + wrong.length + '</b></a><button class="pr-star" id="prStar" type="button" aria-pressed="false">' + STAR + '<span>Star</span></button><button class="mini pr-stop" id="prStop" type="button">Finish and save</button></div>' +
          '<div class="pr-bar"><i style="width:' + (at / qs.length * 100) + '%"></i></div>' +
          '<section class="panel pr-card">' + (L().sourceText(q.src) || q.level ? '<p class="pr-src">' + (q.level ? '<span class="lvl lvl-' + q.level + '" title="From the Cambridge examiner report">' + LEVEL[q.level] + '</span> ' : '') + esc(L().sourceText(q.src)) + '</p>' : '') + '<div class="pr-q" id="prQ">' + BE_skel("question", "Loading the question…", true) + '</div>' +
          '<div class="pr-opts">' + "ABCD".split("").map(function (o) { return '<button type="button" class="pr-opt dot-btn" data-o="' + o + '" aria-label="' + o + '">' + (window.BE_dotGlyph ? window.BE_dotGlyph(o, 22) : o) + '</button>'; }).join("") + '</div>' +
          '<p class="pr-msg" id="prMsg" role="status"></p><div class="pr-why" id="prWhy" hidden></div><p class="pr-keys">Tip: press A, B, C or D, then Enter. Your answers save as you go, so you can stop and continue later.</p><div class="pr-next"><span class="pr-src">' + esc(q.src) + '</span><span class="pr-nav">' + (at ? '<button class="mini" id="prPrev" type="button">Previous question</button>' : '') + '<button class="mini primary" id="prNext" type="button" hidden>' + (at + 1 < qs.length ? "Next question" : "See my score") + '</button></span></div></section>';
        var star = document.getElementById("prStar"), mk = function () { return { topic: q.topic, year: q.year, src: q.src, page: q.page, subject: q.subject, mcq: 1 }; };
        var paintStar = function () { var on = window.BE_marks.has("star", q.src); star.setAttribute("aria-pressed", on); star.lastChild.textContent = on ? "Starred" : "Star"; star.title = on ? "Remove from starred questions" : "Keep this question in your starred list"; };
        paintStar(); star.addEventListener("click", function () { window.BE_marks.toggle("star", q.src, mk()); paintStar(); });
        draw(q, document.getElementById("prQ")).catch(function () { document.getElementById("prQ").innerHTML = '<p class="st-error">This question could not be shown.</p>'; });
        box.querySelectorAll(".pr-opt").forEach(function (b) {
          b.addEventListener("click", function () {
            if (box.querySelector(".pr-opt[disabled]")) return;
            var replay = replaying;   // showing an answer given earlier: nothing new to count or save
            var ok = b.dataset.o === q.answer;
            if (!replay) { picks[q.src] = b.dataset.o; spent += Math.min(Date.now() - lastT, 3e5); window.BE_admin && window.BE_admin.track("question_answered"); }
            if (!replay && q.subject && q.topic) window.BE_admin && window.BE_admin.track("ans:" + (ok ? "right" : "wrong") + ":" + q.subject + ":" + q.topic);   // accuracy by subject and topic, counts only
            tally();
            if (replay) {} else if (ok) window.BE_marks.remove("wrong", q.src); else window.BE_marks.set("wrong", q.src, { topic: q.topic, year: q.year, src: q.src, subject: q.subject, mcq: 1 });   // kept to try again later
            box.querySelectorAll(".pr-opt").forEach(function (x) { x.disabled = true; if (x.dataset.o === q.answer) x.classList.add("good"); });
            if (!ok) { b.classList.add("bad"); if (!replay) lib.shake(b); }
            document.getElementById("prMsg").textContent = ok ? "Correct." : (replay ? "You chose " + b.dataset.o + ". The answer is " : "Not quite. The answer is ") + q.answer + ".";
            document.getElementById("prMsg").className = "pr-msg " + (ok ? "ok" : "no");
            var whyBox = document.getElementById("prWhy"), here = q;
            if (whyBox && q.subject) whyOf(q.subject).then(function (m) {   // why: the Cambridge examiner's own explanation, when the report discusses this question
              if (here !== qs[at] || !document.body.contains(whyBox)) return;
              var e = m[q.src]; if (!e) return;   // [written explanation, examiner comment]
              if (typeof e === "string") e = ["", e];
              var html = e[0] ? '<p class="pr-why-h">Why ' + esc(q.answer) + '?</p><p>' + esc(e[0]) + '</p>' : '';
              if (e[1]) html += '<p class="pr-why-h' + (e[0] ? ' pr-why-h2' : '') + '">' + (e[0] ? 'What the examiner said' : 'Why ' + esc(q.answer) + '?') + '</p><p>' + esc(e[1]) + '</p><p class="pr-why-src">From the Cambridge examiner report for this paper</p>';
              if (!html) return;
              whyBox.innerHTML = html; whyBox.hidden = false;
            });
            box.querySelector(".pr-score").textContent = right + " correct";
            var mi = document.getElementById("prMiss"); if (mi) { mi.hidden = !wrong.length; mi.lastChild.textContent = wrong.length; }
            var n = document.getElementById("prNext"); n.hidden = false;
            if (!replay) { keep(); n.focus(); }
          });
        });
        document.getElementById("prNext").addEventListener("click", function () { at++; if (at < qs.length) { keep(); show(); window.scrollTo(0, 0); } else done(); });
        var pv = document.getElementById("prPrev"); if (pv) pv.addEventListener("click", function () { at--; keep(); show(); window.scrollTo(0, 0); });
        if (picks[q.src]) { var pb = box.querySelector('.pr-opt[data-o="' + picks[q.src] + '"]'); if (pb) { replaying = true; pb.click(); replaying = false; } }   // answered before: show it as it was
        document.getElementById("prStop").addEventListener("click", function () {
          if (!answered) { location.hash = back; return; }
          if (window.confirm("Finish now and save your score for the " + answered + (answered === 1 ? " question" : " questions") + " you answered?")) done();
        });
      }
      /* keyboard: A to D answers, Enter goes on */
      document.addEventListener("keydown", function key(e) {
        if (!document.body.contains(box) || box._tok !== token) { document.removeEventListener("keydown", key); return; }
        if (!box.querySelector(".pr-opt")) return;
        if (e.ctrlKey || e.metaKey || e.altKey || /input|select|textarea/i.test(e.target.tagName)) return;
        var k = e.key.toUpperCase(), b = box.querySelector('.pr-opt[data-o="' + k + '"]:not([disabled])'), n = document.getElementById("prNext");
        if (b) { e.preventDefault(); b.click(); }
        else if (e.key === "Enter" && n && !n.hidden && document.activeElement !== n) { e.preventDefault(); n.click(); }
        else if (e.key === "ArrowRight" && n && !n.hidden) { e.preventDefault(); n.click(); }
        else if (e.key === "ArrowLeft" && document.getElementById("prPrev")) { e.preventDefault(); document.getElementById("prPrev").click(); }
      });
      function done() {
        if (!answered) { lib.render(); return; }   // stopped before answering anything: nothing to score
        sdone = true; var firstTime = !scored; scored = true; keep();
        window.BE_admin && window.BE_admin.track("practice_finished");
        var total = answered, pct = Math.round(right / total * 100), mins = Math.max(1, Math.round(spent / 6e4));
        box.innerHTML = '<section class="panel pr-done"><div class="pr-ring" style="--p:' + pct + '"><b>' + pct + '%</b></div><div><h2>' + right + ' out of ' + total + ' correct</h2>' +
          '<p class="st-note">' + mins + ' min · ' + esc(name) + (total < qs.length ? ' · finished early, ' + total + ' of ' + qs.length + ' answered' : pool > qs.length ? ' · ' + qs.length + ' of ' + pool + (params.get("o") === "new" ? ' questions, newest year first' : ' questions, picked at random') : '') + '</p>' +
          '<p class="pr-saved" id="prSaved"></p><div class="pr-actions">' + (wrong.length ? '<button class="mini primary" id="prRetry" type="button">Retry the ' + wrong.length + ' you got wrong</button>' : '') + '<button class="mini' + (wrong.length ? '' : ' primary') + '" id="prAgain" type="button">Practise again</button><a class="mini" href="#/account?s=ps-' + sid + '">See it in your account</a><a class="mini" href="' + back + '">' + (id ? "Back to the topic" : "Pick other topics") + '</a></div></div></section>' + shareCard(pct, total) +
          (wrong.length ? '<h3 class="pr-h">Questions to look at again</h3>' + wrong.map(function (q, i) { return '<section class="panel pr-card"><div class="pr-q" data-w="' + i + '"></div><p class="pr-msg no">' + (q._pick ? 'You chose ' + q._pick + ' · ' : '') + 'Answer: ' + q.answer + ' · ' + esc(q.src) + '</p></section>'; }).join("") : '');
        document.getElementById("prAgain").addEventListener("click", function () { if (location.hash !== base) location.hash = base; else lib.render(); });
        var retry = document.getElementById("prRetry"); if (retry) retry.addEventListener("click", function () { start(shuffle(wrong.slice()), wrong.length); window.scrollTo(0, 0); });
        box.querySelectorAll("[data-w]").forEach(function (el) { draw(wrong[+el.dataset.w], el); });
        hookShare(box);
        var u = window.BE_auth && window.BE_auth.user();
        if (!u && window.BE_nudge) setTimeout(function () { window.BE_nudge("practice", "Nice round! Make a free account to save scores like this and see your weakest topics over time."); }, 900);
        if (u && !firstTime) document.getElementById("prSaved").textContent = "Saved to your account.";
        if (u && !review && firstTime) window.BE_auth.db("scores").insert({ subject: p.subject, kind: "topical", item_id: ids[0], label: name + " · " + yearsLabel + " (online practice)", marks: right, total: total, minutes: mins, taken_on: new Date().toISOString().slice(0, 10) })
          .then(function (r) { document.getElementById("prSaved").textContent = r.error ? "" : "Saved to your account."; window.BE_study.reset(); });
        window.scrollTo(0, 0);
      }
      if (sdone && answered) done(); else show();
    }
  }
  /* "Send it to a friend": shown after a good round (70%+ on 5 or more questions), the moment a student is happiest with the site.
     Students share in class group chats, so WhatsApp comes first; Share opens the phone's own share sheet where there is one.
     Closing it hides it for 30 days (localStorage "be-share-hide"). Each share is counted as 'site_shared' (supabase_v15.sql). */
  var SHARE_URL = "https://beforexams.com/", SHARE_TEXT = "Free Cambridge past papers by topic, with mark schemes and instant-marked practice:";
  function shareCard(pct, total) {
    if (pct < 70 || total < 5) return "";
    try { if (+localStorage.getItem("be-share-hide") > Date.now()) return ""; } catch (e) {}
    var wa = "https://wa.me/?text=" + encodeURIComponent(SHARE_TEXT + " " + SHARE_URL);
    return '<section class="panel pr-share" id="prShare" aria-labelledby="prShareH"><button class="pr-share-x" id="prShareX" type="button" aria-label="Hide this for 30 days">×</button>' +
      '<h3 id="prShareH">Know someone sitting this exam?</h3><p>Send them BeforeExams. It’s free for them too, with no account needed.</p>' +
      '<div class="pr-actions">' + (navigator.share ? '<button class="mini primary" id="prShareGo" type="button">Share</button>' : '') +
      '<a class="mini' + (navigator.share ? '' : ' primary') + '" id="prShareWa" href="' + wa + '" target="_blank" rel="noopener">Send on WhatsApp</a>' +
      '<button class="mini" id="prShareCopy" type="button">Copy link</button></div><p class="pr-share-msg" id="prShareMsg" role="status"></p></section>';
  }
  function hookShare(root) {
    var card = root.querySelector("#prShare"); if (!card) return;
    var msg = card.querySelector("#prShareMsg");
    function counted() { window.BE_admin && window.BE_admin.track("site_shared"); }
    card.querySelector("#prShareX").addEventListener("click", function () { try { localStorage.setItem("be-share-hide", String(Date.now() + 30 * 864e5)); } catch (e) {} card.remove(); });
    var go = card.querySelector("#prShareGo");
    if (go) go.addEventListener("click", function () { navigator.share({ title: "BeforeExams", text: SHARE_TEXT, url: SHARE_URL }).then(function () { counted(); msg.textContent = "Thanks for sharing!"; }).catch(function () {}); });
    card.querySelector("#prShareWa").addEventListener("click", counted);
    card.querySelector("#prShareCopy").addEventListener("click", function () {
      var done = function () { counted(); msg.textContent = "Link copied. Paste it in your class group."; };
      if (navigator.clipboard) navigator.clipboard.writeText(SHARE_URL).then(done, function () { msg.textContent = SHARE_URL; });
      else msg.textContent = SHARE_URL;
    });
  }
  window.BE_practice = { view: view, STAR: STAR, questionsOf: questionsOf, draw: draw, loadPdfjs: loadPdfjs };   // questionsOf and draw are shared with the Question of the Day (qotd.js)
})();
