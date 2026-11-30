/* Marking a past paper question by question. qmap/<subject>.json lists each paper's questions, their marks and
   topics. A student's marks per question are saved with the score (scores.detail) and on this device, so the
   paper shows "last time" marks when opened again and the account can show weak topics. */
(function () {
  var maps = {}, LKEY = "be-qmarks";
  function L() { return window.BE_lib; }
  function esc(s) { return L().esc(s); }
  function load(subject) {
    return maps[subject] = maps[subject] || fetch("/assets/qmap/" + subject + ".json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { delete maps[subject]; return {}; });
  }
  function questions(p) {
    return load(p.subject).then(function (m) {
      return (m[p.id] || []).map(function (r) { return { q: r[0], max: r[1] || 0, topics: r[2] || [], page: r[3] || 0 }; }).filter(function (x) { return x.max > 0; });
    });
  }
  function topicName(tid) { var t = L().byId(tid); return t ? L().baseName(t) : ""; }
  function localAll() { try { return JSON.parse(localStorage.getItem(LKEY) || "{}") || {}; } catch (e) { return {}; } }
  function remember(pid, detail) { try { var a = localAll(); a[pid] = detail; localStorage.setItem(LKEY, JSON.stringify(a)); } catch (e) {} }
  /* the newest per-question result for a paper: from the account's scores, else from this device */
  function last(pid) {
    var rows = (window.BE_study && window.BE_study.scores ? window.BE_study.scores() : []).filter(function (r) { return r.item_id === pid && r.detail && r.detail.q; });
    if (rows.length) { var r = rows[0]; var d = r.detail; d.on = d.on || r.taken_on; return d; }
    return localAll()[pid] || null;
  }
  function tone(got, max) { var f = max ? got / max : 0; return f >= 0.8 ? "good" : f >= 0.5 ? "mid" : "low"; }

  /* read-only: chips for every question plus the weakest topics */
  function summary(detail, qs) {
    if (!detail || !detail.q) return "";
    var max = detail.max || {}, cells = (qs && qs.length ? qs.map(function (x) { return x.q; }) : Object.keys(detail.q).map(Number)).filter(function (n) { return detail.q[n] != null; });
    if (!cells.length) return "";
    var byTopic = {};
    var chips = cells.map(function (n) {
      var got = +detail.q[n], mx = +(max[n] || (qs && (qs.filter(function (x) { return x.q === n; })[0] || {}).max) || 0);
      var topics = (detail.t && detail.t[n]) || (qs && (qs.filter(function (x) { return x.q === n; })[0] || {}).topics) || [];
      topics.forEach(function (tid) { var b = byTopic[tid] = byTopic[tid] || [0, 0]; b[0] += got; b[1] += mx; });
      var names = topics.map(topicName).filter(Boolean).join(", ");
      return '<span class="qm-chip ' + tone(got, mx) + '" title="' + esc("Question " + n + (names ? ": " + names : "")) + '"><b>Q' + n + '</b>' + got + (mx ? "/" + mx : "") + '</span>';
    }).join("");
    var weak = Object.keys(byTopic).map(function (tid) { var b = byTopic[tid]; return { tid: tid, f: b[1] ? b[0] / b[1] : 1, got: b[0], max: b[1] }; })
      .filter(function (x) { return x.max && x.f < 0.6 && L().byId(x.tid); }).sort(function (a, b) { return a.f - b.f; }).slice(0, 3);
    return '<div class="qm-chips">' + chips + '</div>' + (weak.length ? '<p class="qm-weak">Work on: ' + weak.map(function (w) {
      return '<a href="#/topic/' + L().topicGroup(L().byId(w.tid))[0].id + '">' + esc(topicName(w.tid)) + ' <small>' + w.got + '/' + w.max + '</small></a>';
    }).join("") + '</p>' : '');
  }

  /* editable: one row per question (multiple choice papers get a tap-to-mark grid). onChange(totalGot, totalMax, filledCount) */
  function form(box, p, prev, onChange) {
    box.innerHTML = '<div class="qm-load">' + (window.BE_skel ? BE_skel("list", "Loading the questions…", true) : "Loading…") + '</div>';
    return questions(p).then(function (qs) {
      if (!qs.length) { box.innerHTML = '<p class="st-note">Question by question marking isn\'t available for this paper yet. Enter your total above.</p>'; return null; }
      var vals = {}, mcq = qs.every(function (x) { return x.max === 1; });
      if (prev && prev.q) Object.keys(prev.q).forEach(function (k) { vals[k] = +prev.q[k]; });
      var totalMax = qs.reduce(function (a, x) { return a + x.max; }, 0);
      if (mcq) {
        box.innerHTML = '<p class="st-note">Tap each question you got right. Tap again for wrong, once more to clear.</p><div class="qm-grid">' + qs.map(function (x) {
          return '<button type="button" class="qm-tap" data-q="' + x.q + '" title="' + esc(x.topics.map(topicName).filter(Boolean).join(", ")) + '">' + x.q + '</button>';
        }).join("") + '</div><div class="qm-actions"><button type="button" class="mini" data-all="1">All right</button><button type="button" class="mini" data-all="0">Clear</button></div>';
      } else {
        box.innerHTML = '<div class="qm-rows">' + qs.map(function (x) {
          var names = x.topics.map(topicName).filter(Boolean);
          return '<label class="qm-row"><span class="qm-q">Q' + x.q + '</span><span class="qm-topic">' + esc(names.join(", ") || "Other") + '</span>' +
            '<span class="qm-in"><input class="field" type="number" inputmode="numeric" min="0" max="' + x.max + '" step="1" data-q="' + x.q + '" aria-label="Marks for question ' + x.q + ' out of ' + x.max + '"' + (vals[x.q] != null ? ' value="' + vals[x.q] + '"' : '') + '><small>/ ' + x.max + '</small></span></label>';
        }).join("") + '</div>';
      }
      function emit() {
        var got = 0, n = 0;
        qs.forEach(function (x) { if (vals[x.q] != null) { got += vals[x.q]; n++; } });
        box.querySelectorAll(".qm-tap").forEach(function (b) { var v = vals[b.dataset.q]; b.className = "qm-tap" + (v === 1 ? " right" : v === 0 ? " wrong" : ""); b.setAttribute("aria-label", "Question " + b.dataset.q + (v === 1 ? ", right" : v === 0 ? ", wrong" : ", not marked")); });
        if (onChange) onChange(got, totalMax, n, qs.length);
      }
      box.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest(".qm-tap"), all = e.target.closest && e.target.closest("[data-all]");
        if (b) { var v = vals[b.dataset.q]; if (v === undefined) vals[b.dataset.q] = 1; else if (v === 1) vals[b.dataset.q] = 0; else delete vals[b.dataset.q]; emit(); }
        if (all) { qs.forEach(function (x) { if (all.dataset.all === "1") vals[x.q] = 1; else delete vals[x.q]; }); emit(); }
      });
      box.addEventListener("input", function (e) {
        var i = e.target; if (!i.dataset || !i.dataset.q) return;
        if (i.value === "") delete vals[i.dataset.q]; else vals[i.dataset.q] = Math.max(0, Math.min(+i.max, Math.round(+i.value) || 0));
        emit();
      });
      box.addEventListener("change", function (e) { var i = e.target; if (i.dataset && i.dataset.q && i.value !== "") i.value = vals[i.dataset.q]; });
      box.addEventListener("keydown", function (e) {   // Enter moves to the next question instead of submitting
        if (e.key !== "Enter" || !e.target.dataset || !e.target.dataset.q) return;
        e.preventDefault(); var all = [].slice.call(box.querySelectorAll("input[data-q]")), k = all.indexOf(e.target); if (all[k + 1]) all[k + 1].focus();
      });
      emit();
      return {
        detail: function () {
          var q = {}, max = {}, t = {}, any = false;
          qs.forEach(function (x) { max[x.q] = x.max; t[x.q] = x.topics; if (vals[x.q] != null) { q[x.q] = vals[x.q]; any = true; } });
          return any ? { v: 1, q: q, max: max, t: t } : null;
        },
        totalMax: totalMax, count: qs.length
      };
    });
  }

  window.BE_qmarks = { load: load, questions: questions, form: form, summary: summary, last: last, remember: remember };
})();
