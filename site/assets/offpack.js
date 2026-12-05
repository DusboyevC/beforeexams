/* BeforeExams: save a whole subject for offline, or just part of it. Pick a subject (each shows its full size), then
   choose past papers and/or topicals, which papers and which years. The size updates as you choose; Save keeps it all
   on this device through BE_offline (several files at a time, can be stopped, keeps what already arrived).
   Sizes come from /assets/sizes.json (pipeline/build_sizes.py). Mounted on the Saved for offline page. */
(function () {
  var SIZES = null;
  function lib() { return window.BE_lib; }
  function esc(s) { return lib().esc(s); }
  function sizes() { return SIZES ? Promise.resolve(SIZES) : fetch("/assets/sizes.json").then(function (r) { return r.json(); }).then(function (d) { return SIZES = d; }); }
  function size(b) { return b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? Math.round(b / 1e6) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB"; }
  function sum(o, keep) { var t = 0; Object.keys(o || {}).forEach(function (k) { Object.keys(o[k]).forEach(function (y) { if (!keep || keep(k, +y)) t += o[k][y]; }); }); return t; }
  function nf(n) { return n.toLocaleString("en-GB"); }

  function years(key) {
    var ys = {};
    [SIZES.p[key] || {}, SIZES.t[key] || {}].forEach(function (o) { Object.keys(o).forEach(function (k) { Object.keys(o[k]).forEach(function (y) { ys[y] = 1; }); }); });
    return Object.keys(ys).map(Number).sort(function (a, b) { return b - a; });
  }
  function groups(key) { return (SIZES.g || {})[key] || {}; }
  function groupOn(key, g, st) { var c = (groups(key)[g] || ["", [+g]])[1]; return c.some(function (n) { return st.comps[n]; }); }
  function inRange(st, y) { return y >= st.from && y <= st.to; }
  function estimate(st) {
    var b = 0;
    if (st.kinds.p) b += sum(SIZES.p[st.key], function (c, y) { return st.comps[c] && inRange(st, y); });
    if (st.kinds.t) b += sum(SIZES.t[st.key], function (g, y) { return groupOn(st.key, g, st) && inRange(st, y); });
    if (st.kinds.n) b += (SIZES.n || {})[st.key] || 0;
    return b;
  }
  function files(st) {
    var paths = [], data = [], ys = lib().data().years || {};
    if (st.kinds.p) lib().papers().forEach(function (p) {
      if (p.subject === st.key && st.comps[p.component] && inRange(st, p.year)) { paths.push(p.qp); if (p.ms) paths.push(p.ms); }
    });
    if (st.kinds.t) lib().topicals().forEach(function (t) {
      if (t.subject !== st.key || !groupOn(st.key, String(t.component), st)) return;
      var any = false;
      (ys[t.id] || []).forEach(function (r) { if (inRange(st, r[0])) { paths.push(r[1]); data.push("/assets/jump/" + t.id + "-" + r[0] + ".json"); any = true; } });
      if (any) data.push("/assets/pages/" + t.id + ".json");
    });
    var notes = st.kinds.n ? noteUrls(st.key) : [];
    return { paths: paths, data: data.concat(notes), notes: notes.length };
  }
  function noteUrls(key) { return (lib().data().notes || []).filter(function (n) { return n[0] === key; }).map(function (n) { return n[3]; }); }
  function compsOf(s) { return (s.components || []).filter(function (c) { return (SIZES.p[s.key] || {})[c.number] || Object.keys(groups(s.key)).some(function (g) { return groups(s.key)[g][1].indexOf(c.number) >= 0; }); }); }
  function describe(s, st) {
    var cs = compsOf(s).filter(function (c) { return st.comps[c.number]; }).map(function (c) { return c.number; });
    var what = [st.kinds.p && "past papers", st.kinds.t && "topicals", st.kinds.n && "revision notes"].filter(Boolean).join(" + ");
    if (!st.kinds.p && !st.kinds.t) return "Revision notes";
    return (cs.length === compsOf(s).length ? "All papers" : (cs.length === 1 ? "Paper " : "Papers ") + cs.join(", ")) + " · " + what + " · " + (st.from === st.to ? st.from : st.from + "–" + st.to);
  }

  var state = null, busy = null;
  function mount(root, params, onSaved) {
    var o = window.BE_offline;
    if (!root || !o || !o.ok) return;
    root.innerHTML = '<div class="panel pack">' + window.BE_skel("list", "Loading subjects…", true) + '</div>';
    sizes().then(function () {
      var want = lib().subj(params && params.get("s"));   // the subject the link asked for (first draw only)
      if (!want && state) want = lib().subj(state.key);   // redrawn after a save: stay on the subject being saved
      var lv = want ? lib().levelOf(want) : (lib().store("be-level") === "al" ? "al" : "ig");
      draw(root, lv, want ? want.key : null, onSaved);
    }).catch(function () { root.innerHTML = ""; });
  }
  function freshState(s) {
    var ys = years(s.key), comps = {};
    compsOf(s).forEach(function (c) { comps[c.number] = true; });
    return { key: s.key, kinds: { p: true, t: true, n: noteUrls(s.key).length > 0 }, comps: comps, from: ys[ys.length - 1], to: ys[0] };
  }

  function draw(root, lv, key, onSaved) {
    var subs = lib().data().subjects.filter(function (x) { return lib().levelOf(x) === lv && !x.comingSoon; });
    if (key && (!state || state.key !== key)) state = freshState(lib().subj(key));
    if (state && subs.every(function (x) { return x.key !== state.key; })) state = null;
    var s = state ? lib().subj(state.key) : null;
    root.innerHTML = '<section class="panel pack" aria-labelledby="packTitle">' +
      '<div class="pack-head"><div><h2 id="packTitle" class="pack-title">Save a whole subject</h2>' +
      '<p class="muted">Pick a subject, then choose past papers, topicals, papers and years. Everything you pick opens without internet.</p></div>' +
      '<div class="seg" role="tablist" aria-label="Level"><button role="tab" data-plv="ig" aria-selected="' + (lv === "ig") + '">IGCSE</button><button role="tab" data-plv="al" aria-selected="' + (lv === "al") + '">AS &amp; A Level</button></div></div>' +
      '<div class="pack-grid">' + subs.map(function (x) {
        var all = sum(SIZES.p[x.key]) + sum(SIZES.t[x.key]) + ((SIZES.n || {})[x.key] || 0);
        return '<button class="pack-sub" type="button" data-pkey="' + x.key + '" aria-pressed="' + (!!s && s.key === x.key) + '"><b>' + esc(x.name) + '</b><span class="font-code">' + esc([].concat(x.legacy, [x.code]).join(" / ")) + '</span><span class="pack-size">' + size(all) + '</span></button>';
      }).join("") + '</div>' + (s ? chooser(s) : '<p class="pack-hint muted">Choose a subject to see what you can save.</p>') + '</section>';

    root.querySelectorAll("[data-plv]").forEach(function (b) { b.addEventListener("click", function () { if (busy) return; state = null; draw(root, b.dataset.plv, null, onSaved); }); });
    root.querySelectorAll("[data-pkey]").forEach(function (b) { b.addEventListener("click", function () {
      if (busy) return;
      state = state && state.key === b.dataset.pkey ? null : freshState(lib().subj(b.dataset.pkey));
      draw(root, lv, state && state.key, onSaved);
      var c = root.querySelector(".pack-choose"); if (c) c.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }); });
    if (!s) return;
    var box = root.querySelector(".pack-choose");
    function redraw() { draw(root, lv, state.key, onSaved); }
    box.querySelectorAll("[data-kind]").forEach(function (b) { b.addEventListener("click", function () {
      var k = b.dataset.kind; state.kinds[k] = !state.kinds[k];
      if (!state.kinds.p && !state.kinds.t && !state.kinds.n) state.kinds[k === "p" ? "t" : "p"] = true;   // always something
      redraw();
    }); });
    box.querySelectorAll("[data-comp]").forEach(function (b) { b.addEventListener("click", function () {
      var n = +b.dataset.comp; state.comps[n] = !state.comps[n];
      if (!Object.keys(state.comps).some(function (k) { return state.comps[k]; })) state.comps[n] = true;
      redraw();
    }); });
    var all = box.querySelector("#packAll"); if (all) all.addEventListener("click", function () { compsOf(s).forEach(function (c) { state.comps[c.number] = true; }); redraw(); });
    ["packFrom", "packTo"].forEach(function (id) { var el = box.querySelector("#" + id); el.addEventListener("change", function () {
      var v = +el.value; if (id === "packFrom") { state.from = v; if (state.to < v) state.to = v; } else { state.to = v; if (state.from > v) state.from = v; } redraw();
    }); });
    var go = box.querySelector("#packGo");
    var est = estimate(state);
    window.BE_offline.estimate().then(function (e) {
      var note = box.querySelector("#packRoom"); if (!note || !e.quota) return;
      var free = e.quota - (e.usage || 0);
      if (est > free * 0.95) { note.textContent = "Not enough room on this device for " + size(est) + " (about " + size(free) + " free). Pick fewer papers or years."; note.classList.add("pack-warn"); go.disabled = true; }
      else note.textContent = "About " + size(free) + " free for BeforeExams on this device.";
    });
    var ins = box.querySelector("#packInstall");
    if (ins) ins.addEventListener("click", function () { window.BE_offline.install().then(function () { setTimeout(redraw, 300); }); });
    go.addEventListener("click", function () { if (busy) { busy.stop = true; go.disabled = true; go.textContent = "Stopping…"; return; } start(root, s, onSaved, go); });
  }

  function chooser(s) {
    var st = state, ys = years(s.key), f = files(st), est = estimate(st);
    var tg = Object.keys(groups(s.key)).filter(function (g) { return groupOn(s.key, g, st); }).map(function (g) { return groups(s.key)[g][0]; });
    var saved = window.BE_offline.isSaved(packId(st));
    var opt = function (sel) { return ys.map(function (y) { return '<option value="' + y + '"' + (y === sel ? " selected" : "") + '>' + y + '</option>'; }).join(""); };
    return '<div class="pack-choose">' + installStep() +
      '<div class="pack-row"><span class="label-caps">What</span><div class="chips">' +
        '<button class="chip" type="button" data-kind="p" aria-pressed="' + st.kinds.p + '">Past papers <small>+ mark schemes</small></button>' +
        '<button class="chip" type="button" data-kind="t" aria-pressed="' + st.kinds.t + '">Topicals <small>year by year</small></button>' +
        (noteUrls(s.key).length ? '<button class="chip" type="button" data-kind="n" aria-pressed="' + !!st.kinds.n + '">Revision notes <small>' + noteUrls(s.key).length + ' topics</small></button>' : '') + '</div></div>' +
      '<div class="pack-row' + (st.kinds.p || st.kinds.t ? '' : ' pack-dim') + '"><span class="label-caps">Papers</span><div class="chips">' + compsOf(s).map(function (c) {
        return '<button class="chip" type="button" data-comp="' + c.number + '" aria-pressed="' + !!st.comps[c.number] + '" title="' + esc(c.title) + '">Paper ' + c.number + ' <small>' + esc(c.title) + '</small></button>';
      }).join("") + '<button class="mini" type="button" id="packAll">All papers</button></div></div>' +
      (st.kinds.t && tg.length && s.level === "ig" ? '<p class="pack-note muted">IGCSE topicals come in groups, so this includes: ' + esc(tg.join(", ")) + '.</p>' : '') +
      '<div class="pack-row' + (st.kinds.p || st.kinds.t ? '' : ' pack-dim') + '"><span class="label-caps">Years</span><div class="pack-years"><label>From <select id="packFrom">' + opt(st.from) + '</select></label><label>to <select id="packTo">' + opt(st.to) + '</select></label></div></div>' +
      '<div class="pack-foot"><div class="pack-sum"><b>' + size(est) + '</b><span>' + nf(f.paths.length + f.notes) + ' files · ' + esc(describe(s, st)) + '</span><small id="packRoom" class="muted"></small></div>' +
      '<button class="mini primary pack-go" type="button" id="packGo"' + (f.paths.length + f.notes && !mustInstall() ? "" : " disabled") + (mustInstall() ? ' title="Install BeforeExams first (step 1)"' : '') + '>' + (mustInstall() ? "Install first, then save" : saved ? "Saved ✓ Save again" : "Save for offline") + '</button></div>' +
      '<div class="pack-prog" id="packProg" hidden><div class="pack-bar"><i></i></div><span></span></div></div>';
  }
  /* step 1: the app itself is installed, so BeforeExams opens with no internet, not only the files */
  function installed() { try { return matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: window-controls-overlay)").matches || navigator.standalone === true; } catch (e) { return false; } }
  function mustInstall() { return !installed() && window.BE_offline.canInstall(); }
  function installStep() {
    if (installed()) return '<div class="pack-step done"><span class="pack-step-n">1</span><span><b>BeforeExams is installed</b><small>It opens without internet, and so will everything you save.</small></span></div>';
    if (window.BE_offline.canInstall()) return '<div class="pack-step"><span class="pack-step-n">1</span><span><b>First, install BeforeExams</b><small>So the site itself opens with no internet, not only the files. It takes a second and adds an icon like an app.</small></span><button class="mini primary" type="button" id="packInstall">Install app</button></div>';
    if (window.BE_offline.ios) return '<div class="pack-step"><span class="pack-step-n">1</span><span><b>First, add BeforeExams to your Home Screen</b><small>Tap Share, then Add to Home Screen, and open it from there. Then come back here to save.</small></span></div>';
    return '<div class="pack-step"><span class="pack-step-n">1</span><span><b>This browser cannot install apps</b><small>Saving still works: open beforexams.netlify.app in this browser when you are offline. For the app, use Chrome or Edge.</small></span></div>';
  }
  function txt0(root, t) { var p = root.querySelector("#packProg"); if (p) { p.hidden = false; p.querySelector("span").textContent = t; } }
  function packId(st) {
    return "sub-" + st.key + "-" + (st.kinds.p ? "p" : "") + (st.kinds.t ? "t" : "") + (st.kinds.n ? "n" : "") + "-" + Object.keys(st.comps).filter(function (k) { return st.comps[k]; }).join("") + "-" + st.from + "-" + st.to;
  }

  function start(root, s, onSaved, go) {
    var st = state, f = files(st), est = estimate(st);
    if (!f.paths.length) txt0(root, "Saving the revision notes…");
    if (st.kinds.t && window.BE_auth && window.BE_auth.enabled && !window.BE_auth.user()) {   // topicals need an account
      window.BE_auth.open(function () { start(root, s, onSaved, go); }, "Topicals need a free account. Sign in, then the download starts.");
      return;
    }
    var prog = root.querySelector("#packProg"), bar = prog.querySelector("i"), txt = prog.querySelector("span");
    busy = { stop: false };
    var me = busy;
    prog.hidden = false; go.textContent = "Stop"; go.classList.remove("primary");
    root.querySelectorAll(".pack-choose .chip, .pack-choose select, #packAll, .pack-sub, [data-plv]").forEach(function (el) { el.disabled = true; });
    txt.textContent = "Starting…";
    var item = { id: packId(st), title: lib().subj(s.key).name + " (" + (s.level === "ig" ? "IGCSE" : "A Level") + ")", sub: describe(s, st), href: "#/?subject=" + s.key + (!st.kinds.p && !st.kinds.t ? "&mode=notes" : ""), paths: f.paths, data: f.data };
    window.BE_offline.save(item, function (n, total, bytes) {
      if (!total) return;
      bar.style.width = (100 * n / total).toFixed(1) + "%";
      txt.textContent = "Saving " + nf(n) + " of " + nf(total) + " files · " + size(bytes) + " of about " + size(est);
    }, { workers: 4, stop: function () { return me.stop; } }).then(function (bytes) {
      var stopped = me.stop; busy = null;
      lib().toast(stopped ? "Stopped. What already arrived (" + size(bytes) + ") stays on this device." : "Saved " + size(bytes) + ". It all opens without internet now.");
      if (onSaved) onSaved();
    }).catch(function (e) {
      busy = null;
      if (e && e.message === "login") { window.BE_auth.open(function () { start(root, s, onSaved, go); }, "Sign in to save topicals."); return; }
      lib().toast("The download stopped (" + (navigator.onLine ? "a file couldn't be fetched" : "you're offline") + "). What arrived is kept; press Save again to carry on.");
      if (onSaved) onSaved();
    });
  }

  /* fill every [data-offsize="key"] with that subject's full size (papers + topicals, all years) */
  function fill(root) {
    var els = (root || document).querySelectorAll("[data-offsize]"); if (!els.length) return;
    sizes().then(function () { els.forEach(function (el) { var k = el.getAttribute("data-offsize"); el.textContent = size(sum(SIZES.p[k]) + sum(SIZES.t[k]) + ((SIZES.n || {})[k] || 0)); }); }).catch(function () {});
  }
  /* the browser offers installing a moment after load, and says when it is installed: redraw the steps then */
  ["beforeinstallprompt", "appinstalled"].forEach(function (ev) { window.addEventListener(ev, function () { setTimeout(function () { var r = document.getElementById("packBox"); if (r && state && !busy && window.BE_lib) { var s = window.BE_lib.subj(state.key); if (s) draw(r, window.BE_lib.levelOf(s), state.key, null); } }, 50); }); });
  window.BE_offpack = { mount: mount, fill: fill, busy: function () { return !!busy; } };
})();
