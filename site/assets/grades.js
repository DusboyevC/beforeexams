/* grade calculator: Cambridge's published thresholds for each exam series, weighted the way Cambridge weights them */
(function () {
  var data = null;
  function L() { return window.BE_lib; }
  function esc(s) { return L().esc(s); }
  function load() { return data ? Promise.resolve(data) : fetch("/assets/grades.json").then(function (r) { return r.json(); }).then(function (d) { return (data = d); }); }

  function label(key, series, o) {
    var full = Math.max.apply(null, series.options.map(function (x) { return x.max; }));
    var papers = o.comps.map(function (c) { return c.charAt(0); }).join(", ");
    var kind = /^ig-/.test(key) ? (o.th.A != null ? "Extended" : "Core") : (o.lv ? (o.lv === "AS" ? "AS Level" : "A Level") : o.max === full ? "A Level" : "AS Level");
    if (key === "ig-cs") kind = "";   // IGCSE Computer Science has one tier: no Core / Extended
    return (kind ? kind + " · " : "") + "Papers " + papers + " (" + o.comps.join(", ") + ")";
  }
  function gradeFor(th, mark) {
    var best = "U";
    Object.keys(th).forEach(function (g) { if (mark >= th[g] && (best === "U" || th[g] > th[best])) best = g; });
    return best;
  }

  function view(app, params) {
    app.innerHTML = BE_skel("chart", "Loading the grade thresholds…");
    load().then(function (d) {
      var keys = Object.keys(d), key = d[params.get("subject")] ? params.get("subject") : keys[0];
      app.innerHTML = '<main class="page"><div class="wrap grades">' +
        '<h1 class="hero">What grade would these marks get?</h1>' +
        '<p class="lede">Pick your subject, the exam series and the papers you sat, then type your marks. We use Cambridge&rsquo;s official grade thresholds for that series.</p>' +
        '<section class="panel st-box"><div class="gc-pick">' +
          '<label><span>Subject</span><select class="field" id="gcSubject">' + keys.map(function (k) { var s = L().subj(k); return '<option value="' + k + '"' + (k === key ? " selected" : "") + '>' + esc((s ? (/^ig-/.test(k) ? "IGCSE " : "A Level ") + s.name : k) + " " + d[k].code) + '</option>'; }).join("") + '</select></label>' +
          '<label><span>Exam series</span><select class="field" id="gcSeries"></select></label>' +
          '<label class="gc-wide"><span>Papers you sat</span><select class="field" id="gcOption"></select></label>' +
        '</div><div id="gcMarks" class="gc-marks"></div></section>' +
        '<section class="panel st-box gc-result" id="gcResult" aria-live="polite"></section>' +
        '<p class="st-note">This is an estimate. Thresholds change every series, and your final grade comes from Cambridge. Thresholds are from Cambridge International&rsquo;s published grade threshold tables.</p>' +
        '</div></main>' + L().footer();
      window.scrollTo(0, 0);
      var subj = document.getElementById("gcSubject"), ser = document.getElementById("gcSeries"), opt = document.getElementById("gcOption"), marks = document.getElementById("gcMarks"), out = document.getElementById("gcResult");
      function series() { return d[subj.value].series[+ser.value]; }
      function option() { return series().options[+opt.value]; }
      function fillSeries() {
        ser.innerHTML = d[subj.value].series.map(function (s, i) { return '<option value="' + i + '">' + esc(s.name) + '</option>'; }).join("");
        document.body.setAttribute("data-glow", subj.value.replace(/^ig-/, ""));
        fillOptions();
      }
      function fillOptions() {
        var s = series(), list = s.options.map(function (o, i) { return { i: i, text: label(subj.value, s, o) }; }).sort(function (a, b) { return (/^(Core|AS)/.test(a.text) - /^(Core|AS)/.test(b.text)) || a.text.localeCompare(b.text, undefined, { numeric: true }); });   // full routes first
        opt.innerHTML = list.map(function (x) { return '<option value="' + x.i + '">' + esc(x.text) + '</option>'; }).join("");
        fillMarks();
      }
      function fillMarks() {
        var s = series(), o = option();
        /* each paper is a dial: drag round the ring (or use the buttons, arrow keys or type in the middle); the ring's ticks are that paper's grade boundaries */
        marks.innerHTML = o.comps.map(function (c, i) {
          var cm = s.comps[c], ticks = Object.keys(cm.th).map(function (g) {
            var a = (135 + cm.th[g] / cm.max * 270) * Math.PI / 180, x1 = 60 + 41 * Math.cos(a), y1 = 60 + 41 * Math.sin(a), x2 = 60 + 46 * Math.cos(a), y2 = 60 + 46 * Math.sin(a), lx = 60 + 56 * Math.cos(a), ly = 60 + 56 * Math.sin(a);
            return '<line class="gd-tick" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/><text class="gd-tl" data-g="' + g + '" x="' + lx.toFixed(1) + '" y="' + (ly + 2.5).toFixed(1) + '">' + g + '</text>';
          }).join("");
          return '<div class="gd" data-i="' + i + '" data-max="' + cm.max + '"><div class="gd-name">Paper ' + c.charAt(0) + ' <small>(' + c + ')</small></div>' +
            '<div class="gd-ring"><svg viewBox="-6 -6 132 132" role="slider" tabindex="0" aria-label="Marks on paper ' + c.charAt(0) + '" aria-valuemin="0" aria-valuemax="' + cm.max + '" aria-valuenow="0">' +
              '<circle class="gd-track" cx="60" cy="60" r="44" pathLength="100" stroke-dasharray="75 100" transform="rotate(135 60 60)"/>' +
              '<circle class="gd-val" cx="60" cy="60" r="44" pathLength="100" stroke-dasharray="0 100" transform="rotate(135 60 60)"/>' + ticks +
              '<circle class="gd-knob" cx="60" cy="60" r="7"/></svg>' +
              '<div class="gd-mid"><input class="gd-num" type="number" inputmode="numeric" min="0" max="' + cm.max + '" step="1" data-i="' + i + '" placeholder="0" aria-label="Type marks for paper ' + c.charAt(0) + '"><span class="gd-of">of ' + cm.max + '</span><span class="gd-g"></span></div></div>' +
            '<div class="gd-btns"><button type="button" class="gd-b" data-d="-1" aria-label="One mark less">−</button><button type="button" class="gd-b" data-d="1" aria-label="One mark more">+</button></div></div>';
        }).join("");
        marks.querySelectorAll(".gd").forEach(function (box) {
          var max = +box.dataset.max, inp = box.querySelector("input"), svg = box.querySelector("svg"), val = box.querySelector(".gd-val"), knob = box.querySelector(".gd-knob"), gEl = box.querySelector(".gd-g");
          var cm = s.comps[o.comps[+box.dataset.i]];
          function paint() {
            var v = inp.value === "" ? 0 : Math.max(0, Math.min(max, +inp.value || 0)), f = v / max, a = (135 + f * 270) * Math.PI / 180;
            val.setAttribute("stroke-dasharray", (f * 75).toFixed(2) + " 100");
            knob.setAttribute("cx", (60 + 44 * Math.cos(a)).toFixed(2)); knob.setAttribute("cy", (60 + 44 * Math.sin(a)).toFixed(2));
            svg.setAttribute("aria-valuenow", v); svg.setAttribute("aria-valuetext", v + " of " + max);
            var g = inp.value === "" ? "" : gradeFor(cm.th, v);
            gEl.textContent = g ? (g === "U" ? "U" : "Grade " + g) : ""; box.classList.toggle("set", inp.value !== "");
            box.querySelectorAll(".gd-tl").forEach(function (t) { t.classList.toggle("hit", t.getAttribute("data-g") === g); });
          }
          function set(v) { v = Math.max(0, Math.min(max, Math.round(v))); if (String(v) !== inp.value) { inp.value = v; paint(); calc(); } }
          var last = null;
          function fromPointer(e) {
            var r = svg.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
            var deg = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360, a = (deg - 135 + 360) % 360;
            if (a > 270) a = a > 315 ? 0 : 270;   // the gap at the bottom snaps to the nearer end
            var v = Math.round(a / 270 * max);
            if (last !== null && Math.abs(v - last) > max * 0.8) v = last > max / 2 ? max : 0;   // no jumping from full to empty across the gap
            last = v; set(v);
          }
          svg.addEventListener("pointerdown", function (e) { e.preventDefault(); svg.setPointerCapture(e.pointerId); box.classList.add("drag"); last = inp.value === "" ? null : +inp.value; fromPointer(e); svg.focus({ preventScroll: true }); });
          svg.addEventListener("pointermove", function (e) { if (svg.hasPointerCapture(e.pointerId)) fromPointer(e); });
          ["pointerup", "pointercancel"].forEach(function (ev) { svg.addEventListener(ev, function () { box.classList.remove("drag"); last = null; }); });
          svg.addEventListener("keydown", function (e) {
            var v = +inp.value || 0, k = e.key, d = k === "ArrowRight" || k === "ArrowUp" ? 1 : k === "ArrowLeft" || k === "ArrowDown" ? -1 : k === "PageUp" ? 5 : k === "PageDown" ? -5 : 0;
            if (k === "Home") { e.preventDefault(); set(0); } else if (k === "End") { e.preventDefault(); set(max); } else if (d) { e.preventDefault(); set(v + d); }
          });
          box.querySelectorAll(".gd-b").forEach(function (b) {   // press and hold repeats
            var t1, t2;
            function stop() { clearTimeout(t1); clearInterval(t2); }
            b.addEventListener("pointerdown", function (e) { e.preventDefault(); var d = +b.dataset.d; set((+inp.value || 0) + d); t1 = setTimeout(function () { t2 = setInterval(function () { set((+inp.value || 0) + d); }, 70); }, 380); });
            ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { b.addEventListener(ev, stop); });
            b.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set((+inp.value || 0) + +b.dataset.d); } });
          });
          inp.addEventListener("input", function () { paint(); calc(); });
          inp.addEventListener("change", function () { if (inp.value === "") return; inp.value = Math.max(0, Math.min(max, Math.round(+inp.value))); paint(); calc(); });   // keep marks between 0 and the paper's total
          inp.addEventListener("focus", function () { inp.select(); });
          paint();
        });
        calc();
      }
      function calc() {
        var s = series(), o = option(), raw = [].map.call(marks.querySelectorAll("input"), function (inp, i) { return Math.max(0, Math.min(s.comps[o.comps[i]].max, +inp.value || 0)); });
        var filled = [].some.call(marks.querySelectorAll("input"), function (inp) { return inp.value !== ""; });
        var total = raw.reduce(function (a, r, i) { return a + r * o.w[i]; }, 0), g = gradeFor(o.th, Math.round(total));
        var order = Object.keys(o.th).sort(function (a, b) { return o.th[a] - o.th[b]; }), next = order.filter(function (x) { return o.th[x] > Math.round(total); })[0];
        var at = Math.round(total), pct = function (v) { return Math.min(100, v / o.max * 100); };
        out.innerHTML = '<div class="gc-head"><div class="gc-badge' + (filled ? '' : ' empty') + '"><b>' + (filled ? g : "?") + '</b><span>grade</span></div><div class="gc-sum">' +
            '<span class="label-caps">Estimated grade · ' + esc(s.name) + '</span>' +
            '<p class="gc-line">' + (filled ? 'Weighted mark <b>' + at + '</b> out of ' + o.max + (next ? '. <b>' + (o.th[next] - at) + '</b> more weighted marks for <b>' + next + '</b>.' : '. Top grade reached.') : 'Turn a dial or type in its middle to see your grade.') + '</p></div></div>' +
          '<div class="gc-scale" aria-hidden="true"><div class="gc-track"><i style="width:' + (filled ? pct(at) : 0) + '%"></i></div>' +
            order.map(function (x) { return '<span class="gc-tick' + (x === g && filled ? ' hit' : '') + '" style="left:' + pct(o.th[x]) + '%"><b>' + x + '</b><small>' + o.th[x] + '</small></span>'; }).join("") +
            (filled ? '<span class="gc-you" style="left:' + pct(at) + '%">You</span>' : '') + '</div>' +
          '<div class="gc-papers">' + o.comps.map(function (c, i) {
            var cm = s.comps[c], pg = gradeFor(cm.th, raw[i]);
            return '<div class="gc-paper"><div class="gc-pt"><b>Paper ' + c.charAt(0) + '</b><span>' + (filled ? raw[i] + ' / ' + cm.max : '– / ' + cm.max) + '</span><em>' + (filled ? (pg === "U" ? "U" : pg) : "") + '</em></div><div class="gc-pbar"><i style="width:' + (raw[i] / cm.max * 100) + '%"></i></div></div>';
          }).join("") + '</div>';
      }
      subj.addEventListener("change", fillSeries); ser.addEventListener("change", fillOptions); opt.addEventListener("change", fillMarks);
      fillSeries();
    }).catch(function () { app.innerHTML = '<main class="page"><div class="wrap"><div class="panel empty"><h3>The grade thresholds could not load</h3><p>Check your connection and refresh the page.</p></div></div></main>'; });
  }
  window.BE_grades = { view: view };
})();
