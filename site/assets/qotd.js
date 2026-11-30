/* Question of the Day: a snowman drawn in glowing characters (like the owner's Christmas-tree video) holds out a present.
   Opening it shows one quick multiple choice question for the student's subject, the same one for everybody that day.
   Biology / Chemistry / Physics students get their own subject; Maths and CS students pick one of the three (no MCQ papers there).
   Questions come from the topical year PDFs through practice.js (questionsOf + draw), so a free account is needed to open it. */
(function () {
  var L = function () { return window.BE_lib; };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  var NAMES = { physics: "Physics", chemistry: "Chemistry", biology: "Biology" };

  function choices(lv) { return ["biology", "chemistry", "physics"].map(function (k) { return lv === "ig" ? "ig-" + k : k; }); }
  function pickSubject(lv) {
    var list = choices(lv), mine = store("be-qotd-subj");
    if (mine && list.indexOf(mine) >= 0) return mine;
    var prof = window.BE_study && window.BE_study.profile && window.BE_study.profile(), subs = (prof && prof.subjects) || [];
    var shelf = store("be-shelf"); if (shelf) subs = subs.concat([shelf]);
    for (var i = 0; i < subs.length; i++) if (list.indexOf(subs[i]) >= 0) return subs[i];
    return list[2];   // physics for Maths / CS students until they pick
  }

  /* ---------------- the card ---------------- */
  function html(lv) {
    var subj = pickSubject(lv), done = JSON.parse(store("be-qotd") || "null"), opened = done && done.date === today() && done.subject === subj;
    return '<section class="qotd panel" data-lv="' + lv + '" data-subj="' + subj + '">' +
      '<div class="qotd-art"><p class="qotd-bubble is-pop" aria-hidden="true">' + (opened ? "Back for another look?" : "Psst… a question for you!") + '</p><canvas class="qotd-canvas" aria-hidden="true"></canvas><button class="qotd-gift" type="button" aria-label="Open today\'s present: the question of the day"></button></div>' +
      '<div class="qotd-side">' +
        '<p class="label-caps qotd-eyebrow">Question of the day</p>' +
        '<h2 class="qotd-title">' + (opened ? "You opened today&rsquo;s present" : "The snowman has a present for you") + '</h2>' +
        '<p class="qotd-text">One quick multiple choice question, new every day. Everyone gets the same one, so you can compare with friends.</p>' +
        '<div class="qotd-subjs" role="group" aria-label="Subject">' + choices(lv).map(function (k) {
          return '<button type="button" class="shelf-subj" data-qsubj="' + k + '" aria-pressed="' + (k === subj) + '" style="--sc:var(--' + k.replace(/^ig-/, "") + '-c, var(--forest))">' + NAMES[k.replace(/^ig-/, "")] + '</button>'; }).join("") + '</div>' +
        '<div class="qotd-actions"><button class="mini primary qotd-open" type="button">' + (opened ? "See today&rsquo;s question again" : "Open the present") + '</button>' + streakText() + '</div>' +
        '<div class="qotd-q" hidden></div>' +
      '</div></section>';
  }
  function streakText() { var s = JSON.parse(store("be-qotd-streak") || "null"); return s && s.n > 1 ? '<span class="qotd-streak">' + s.n + ' days in a row</span>' : ''; }

  /* ---------------- character art ---------------- */
  var CELL = 10, COLS = 40, ROWS = 34;
  var C = { snow: ["#ffffff", "#e9f4ff", "#cfe6ff"], hat: "#56657a", hatRim: "#8a9bb3", band: "#e0453a", coal: "#0b0f14", nose: "#ff8a2a", scarf: ["#e0453a", "#ff6b5e"], arm: "#c08a5c",
    box: ["#d8343b", "#ef4b4b"], ribbon: "#ffd166", star: "#ffe38a", ground: ["#dceeff", "#b9d8f5"] };
  var DENSE = "@#%&8$", MID = "*+=x", EDGE = ".:'";
  function shape(open, st) {   // a list of [col, row, char, colour, dx, dy] for one frame; open = 0..1 lid lift; st = { t, mood, jump }
    st = st || { t: 0, mood: "", jump: 0 };
    var out = [], lift = 0;
    var bob = st.t % 26 < 13 ? 0 : -1, hop = st.jump > 0 ? -Math.round(Math.sin(st.jump / 10 * Math.PI) * 3) : 0;   // a little bounce; a jump of joy
    function put(x, y, ch, col, dx, dy) { if (x >= 0 && y >= 0 && x < COLS && y < ROWS) out.push([x, y, ch, col, dx || 0, dy || 0]); }
    var shiver = st.shiver > 0 ? (st.shiver % 2 ? 1 : -1) : 0, tilt = st.hover && !open ? 1 : 0;   // a cold shiver now and then; he leans toward the present when you point at it
    function him(x, y, ch, col, dx, dy) { put(x + (y < 12 ? tilt : 0) + (y < 21 ? shiver : 0), y + (y < 21 ? bob : 0) + hop, ch, col, dx, dy); }   // the snowman's own cells move with him (the bottom ball stays put unless he jumps)
    // his own little night: a glowing moon and dot pines behind him
    [[34, 2], [35, 2], [36, 2], [33, 3], [34, 3], [35, 3], [36, 3], [37, 3], [33, 4], [34, 4], [35, 4], [36, 4], [37, 4], [34, 5], [35, 5], [36, 5]].forEach(function (m) { put(m[0], m[1], "•", "#fff3c4"); });
    put(35, 4, "·", "#e8d9a0"); put(34, 3, "·", "#e8d9a0");
    function pine(cx, top, rows, col) { for (var r = 0; r < rows; r++) { var half = Math.floor(r / 1.6); for (var k = -half; k <= half; k++) put(cx + k, top + r, r === 0 || (Math.abs(k) === half && r % 3 === 0) ? "·" : "~", r === 0 || (Math.abs(k) === half && r % 3 === 0) ? "#e9f5ff" : col); } put(cx, top + rows, "|", "#5d4030"); }
    pine(37, 15, 16, "#1f6b4c"); pine(2, 22, 9, "#1f6b4c");   // kept clear of the present so it stands out
    var face = {};   // cells kept clear on the head so the features read
    [[11, 8], [15, 8], [13, 9], [14, 9], [15, 9], [10, 10], [16, 10], [11, 11], [12, 11], [13, 11], [14, 11], [15, 11], [12, 10], [14, 10], [13, 10]].forEach(function (c) { face[c[0] + "," + c[1]] = 1; });
    [[13, 16], [13, 18], [13, 23]].forEach(function (c) { face[c[0] + "," + c[1]] = 1; });
    function ball(cx, cy, r) {   // chubby: a little wider than tall
      for (var y = Math.floor(cy - r); y <= cy + r; y++) for (var x = Math.floor(cx - r * 1.25); x <= cx + r * 1.25; x++) {
        var d = Math.hypot((x - cx) / 1.25, y - cy); if (d > r || face[x + "," + y]) continue;
        var edge = r - d < 1, set = edge ? EDGE : d < r * .55 ? DENSE : MID;
        him(x, y, set.charAt((x * 7 + y * 13) % set.length), C.snow[edge ? 2 : d < r * .5 ? 0 : 1]);
      }
    }
    for (var x = 0; x < COLS; x++) { put(x, 32, "~", C.ground[x % 2]); put(x, 33, x % 3 ? "=" : "~", C.ground[1]); }   // snowy ground
    ball(13, 25, 6.4); ball(13, 16.4, 4.8); ball(13, 9.4, 3.8);
    var tipHat = st.jump > 0 ? -1 : 0;   // the hat pops up when he jumps
    for (x = 8; x <= 18; x++) him(x, 5 + tipHat, "=", C.hatRim);
    for (var y = 0; y <= 4; y++) for (x = 10; x <= 16; x++) him(x, y + tipHat, y === 4 ? "=" : x === 10 || x === 16 || y === 0 ? "#" : "@", y === 4 ? C.band : x === 10 || y === 0 ? C.hatRim : C.hat);
    [10, 11, 12, 14, 15, 16].forEach(function (x) { him(x, tipHat, "•", "#ffffff"); }); him(13, tipHat, "·", "#ffffff");   // snow resting on his hat
    // eyes: blink every few seconds; ^ ^ when happy, small and low when sad; a white sparkle in each eye
    var blink = st.t % 46 === 0 || st.t % 46 === 1;
    [11, 15].forEach(function (ex) {
      if (st.mood === "happy" || st.jump > 0) him(ex, 8, "^", C.coal);
      else if (blink) him(ex, 8, "–", C.coal);
      else { him(ex, 8, "●", C.coal); him(ex, 8, "•", "#ffffff", -2.2, -2.4); }
    });
    him(10, 10, "•", "#ff8fa3"); him(16, 10, "•", "#ff8fa3");   // rosy cheeks
    him(13, 9, "▶", C.nose); him(14, 9, "▬", C.nose); him(15, 9, "▸", C.nose);   // carrot
    if (st.mood === "sad") { him(12, 11, "•", C.coal, 0, 2); him(13, 11, "•", C.coal); him(14, 11, "•", C.coal, 0, 2); }   // a little frown
    else { him(11, 10, "·", C.coal, 0, 3); him(12, 11, "•", C.coal); him(13, 11, "•", C.coal, 0, 1); him(14, 11, "•", C.coal); him(15, 10, "·", C.coal, 0, 3); }   // smile
    for (x = 9; x <= 17; x++) him(x, 13, x % 2 ? "=" : "#", C.scarf[x % 2]);    // scarf, its tail swinging
    var sway = st.t % 20 < 10 ? 0 : 1;
    him(16, 14, "#", C.scarf[0]); him(16 + sway, 15, "=", C.scarf[1]); him(17 + sway, 16, "#", C.scarf[0]);
    him(13, 16, "●", C.coal); him(13, 18, "●", C.coal); put(13, 23 + hop, "●", C.coal);   // coal buttons
    var up = st.t % 12 < 6 || st.jump > 0;   // the left arm waves
    (up ? [[8, 15], [7, 14], [6, 13], [5, 12], [4, 11], [3, 10], [3, 9], [2, 8], [4, 9]] : [[8, 15], [7, 14], [6, 14], [5, 13], [4, 13], [3, 12], [2, 12], [2, 11], [3, 11]])
      .forEach(function (p, i, a) { him(p[0], p[1], i === a.length - 1 ? "\\" : up ? "/" : i > 6 ? "|" : "/", C.arm); });
    (open > 0 ? [[18, 16], [19, 16], [20, 15], [21, 14]] : [[18, 16], [19, 17], [20, 18], [21, 18]]).forEach(function (p) { him(p[0], p[1], open > 0 ? "/" : "\\", C.arm); });   // right arm: holds the present, then cheers
    // the present: box with a ribbon; the lid lifts and tips as it opens
    var wob = !open && st.wobble > 0 ? (st.wobble % 4 < 2 ? 1 : -1) : 0, jig = !open && st.wobble > 0 && st.wobble % 3 === 0 ? -1 : 0;   // it wobbles to tease you
    for (y = 19; y <= 27; y++) for (x = 22; x <= 31; x++) {
      var rib = x === 26 || x === 27 || y === 23;
      put(x + wob, y, rib ? (x === 26 || x === 27 ? "|" : "-") : DENSE.charAt((x + y) % DENSE.length), rib ? C.ribbon : C.box[(x + y) % 2]);
    }
    // the lid pops in steps: up first, then it tips over and falls away
    var pop = open < .35 ? open / .35 : 1, fall = open < .35 ? 0 : (open - .35) / .65;
    var lift = Math.round(pop * 4 + fall * 6), tip = fall * 5, slide = Math.round(fall * 5);
    for (x = 21; x <= 32; x++) put(x + wob + slide, Math.round(18 - lift + jig - (x - 21) * tip / 11) + Math.round(fall * fall * 8), x === 26 || x === 27 ? "#" : "=", x === 26 || x === 27 ? C.ribbon : C.box[1]);
    if (open < .2) { put(25 + wob, 17 + jig, "@", C.ribbon); put(28 + wob, 17 + jig, "@", C.ribbon); put(26 + wob, 17 + jig, "o", C.ribbon); put(27 + wob, 17 + jig, "o", C.ribbon); }   // bow
    return out;
  }

  function art(sec) {
    var cv = sec.querySelector(".qotd-canvas"), ctx = cv.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = COLS * CELL * dpr; cv.height = ROWS * CELL * dpr; cv.style.width = COLS * CELL + "px"; cv.style.height = ROWS * CELL + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = "700 " + (CELL + 1) + "px 'JetBrains Mono', 'IBM Plex Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var calm = matchMedia("(prefers-reduced-motion: reduce)").matches, flakes = [], sparks = [], open = 0, opening = false, seen = true, timer = 0, t = 0, mood = "", jump = 0, wobble = 0, shiver = 0, hover = false;
    var bubble = sec.querySelector(".qotd-bubble"), sayT = 0;
    function say(text) {   // the speech bubble pops in with each new line
      if (!bubble) return; bubble.textContent = text; bubble.classList.remove("is-pop"); void bubble.offsetWidth; bubble.classList.add("is-pop");
    }
    var artBox = sec.querySelector(".qotd-art");
    artBox.addEventListener("pointerenter", function () { hover = true; if (!opening) say("Go on, open it!"); });
    artBox.addEventListener("pointerleave", function () { hover = false; if (!opening) { clearTimeout(sayT); sayT = setTimeout(function () { if (!opening) say("Psst… a question for you!"); }, 900); } });
    for (var i = 0; i < 26; i++) flakes.push({ x: Math.random() * COLS, y: Math.random() * ROWS, v: .12 + Math.random() * .2 });
    function frame() {
      t++;
      ctx.clearRect(0, 0, COLS * CELL, ROWS * CELL);
      if (opening && open < 1) { open = Math.min(1, open + .09); if (open > .35 && !sparks.length) for (var k = 0; k < 34; k++) sparks.push({ x: 26.5, y: 19, vx: (Math.random() - .5) * 1.6, vy: -Math.random() * 1.5 - .3, life: 18 + Math.random() * 14 }); }
      if (jump > 0) jump--;
      if (!calm) {
        if (open === 0 && !opening && t % 70 === 30) wobble = 9;   // the present wiggles every few seconds
        if (t % 230 === 200) shiver = 8;                            // brrr
      }
      if (wobble > 0) wobble--; if (shiver > 0) shiver--;
      var cells = shape(open, { t: calm ? 3 : t, mood: mood, jump: jump, hover: hover, shiver: shiver, wobble: wobble });
      for (var j = 0; j < cells.length; j++) {   // every cell is a round dot (dot matrix), sized by what it is
        var c = cells[j], ch = c[2], px = c[0] * CELL + CELL / 2 + c[4], py = c[1] * CELL + CELL / 2 + c[5];
        ctx.fillStyle = c[3]; ctx.strokeStyle = c[3];
        ctx.shadowColor = c[3]; ctx.shadowBlur = c[3] === C.ribbon || c[3] === C.star ? 6 : c[3] === "#ff8fa3" ? 5 : 0;
        if (ch === "^") { ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(px - 3.2, py + 1.5); ctx.lineTo(px, py - 1.8); ctx.lineTo(px + 3.2, py + 1.5); ctx.stroke(); continue; }
        if (ch === "–") { ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(px - 3, py); ctx.lineTo(px + 3, py); ctx.stroke(); continue; }
        var big = CELL / 8;   // dot sizes were tuned at 8px cells
        var r = (ch === "●" ? (c[3] === C.coal && c[1] < 12 ? 5.2 : 3.9) : ch === "•" ? (c[3] === "#ffffff" ? 1.7 : c[3] === "#ff8fa3" ? 3.4 : 2.7) : ch === "·" ? 2 : /[\/\\|]/.test(ch) ? 2.4 : EDGE.indexOf(ch) >= 0 ? 2.2 : MID.indexOf(ch) >= 0 ? 2.9 : /[=~\-]/.test(ch) ? 2.6 : 3.3) * big;
        if (!calm && r >= 2.9 && Math.random() < .02) r *= .82;   // a gentle twinkle across the dots
        ctx.beginPath(); ctx.arc(px, py, r, 0, 6.283); ctx.fill();
      }
      ctx.shadowBlur = 0;
      if (open > .3) {   // a star floats out of the box: five dots and a bright middle
        var sx = 26.5 * CELL, sy = (12.5 - Math.sin(t / 6)) * CELL; ctx.fillStyle = C.star; ctx.shadowColor = C.star; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(sx, sy, 3.6, 0, 6.283); ctx.fill();
        for (var a5 = 0; a5 < 5; a5++) { var an = a5 * 1.2566 - 1.5708; ctx.beginPath(); ctx.arc(sx + Math.cos(an) * 7, sy + Math.sin(an) * 7, 2, 0, 6.283); ctx.fill(); }
        ctx.shadowBlur = 0;
      }
      sparks = sparks.filter(function (s) { s.x += s.vx; s.y += s.vy; s.vy += .06; s.life--; if (s.life > 0) { ctx.fillStyle = s.life % 4 < 2 ? C.star : "#fff"; ctx.beginPath(); ctx.arc(s.x * CELL, s.y * CELL, s.life % 3 ? 2 : 1.3, 0, 6.283); ctx.fill(); } return s.life > 0; });
      ctx.fillStyle = "rgba(255,255,255,.8)";
      flakes.forEach(function (f) { if (!calm) { f.y += f.v; f.x += Math.sin((t + f.y * 9) / 30) * .05; } if (f.y > 31) { f.y = -1; f.x = Math.random() * COLS; } ctx.beginPath(); ctx.arc(f.x * CELL, f.y * CELL, f.v > .24 ? 1.8 : 1.1, 0, 6.283); ctx.fill(); });
    }
    function loop() { clearTimeout(timer); if (!document.body.contains(cv)) return; if (seen && !document.hidden) frame(); if (!calm || opening && open < 1 || sparks.length) timer = setTimeout(loop, 85); }   // about 12 frames a second: light on old PCs
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen) loop(); }).observe(cv);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) loop(); });
    frame(); loop();
    return {
      open: function () { opening = true; jump = 10; say("Ooh, let’s see…"); loop(); },
      isOpen: function () { return open >= 1; },
      say: say,
      mood: function (m) { mood = m; if (m === "happy") jump = 10; say(m === "happy" ? "You got it!" : "So close! Tomorrow, then."); frame(); loop(); }   // happy jumps; sad frowns
    };
  }

  /* ---------------- the question ---------------- */
  function findQuestion(subject) {
    var lib = L(), day = today();
    var pool = lib.topicals().filter(function (t) { return t.subject === subject && +t.component === 1; });
    if (!pool.length) return Promise.reject(new Error("none"));
    var h = hash(day + "|" + subject), tries = 0;
    function attempt() {
      if (tries >= 8) return Promise.reject(new Error("none"));
      var t = pool[(h + tries * 7919) % pool.length], rows = lib.topicRows(lib.topicGroup(t)).filter(function (r) { return r.tid; });
      if (!rows.length) { tries++; return attempt(); }
      var r = rows[(h >>> 5) % rows.length];
      return Promise.all([
        window.BE_auth ? window.BE_auth.signedUrl(r.path, lib.fileUrl(r.path)) : lib.fileUrl(r.path),
        fetch("/assets/pages/" + r.tid + ".json").then(function (x) { return x.json(); })
      ]).then(function (v) {
        var qs = window.BE_practice.questionsOf(v[1][r.year] || { p: "", s: {}, a: [] }, v[0]);
        if (!qs.length) { tries++; return attempt(); }
        var q = qs[(h >>> 9) % qs.length]; q.topic = r.topic || t.id; q.year = r.year; q.subject = subject; q.topicName = lib.baseName(t);
        return q;
      });
    }
    return attempt();
  }
  function showQuestion(sec, box) {
    var subject = sec.dataset.subj, lib = L();
    box.hidden = false;
    box.innerHTML = BE_skel ? BE_skel("question", "Unwrapping…", true) : "<p>Unwrapping…</p>";
    findQuestion(subject).then(function (q) {
      var prev = JSON.parse(store("be-qotd") || "null"), answered = prev && prev.date === today() && prev.subject === subject ? prev : null;
      box.innerHTML = '<p class="qotd-src">' + lib.esc(q.topicName) + ' · ' + lib.esc(lib.sourceText(q.src) || q.src) + '</p><div class="pr-q qotd-img"></div>' +
        '<div class="pr-opts qotd-opts">' + "ABCD".split("").map(function (o) { return '<button type="button" class="pr-opt dot-btn" data-o="' + o + '" aria-label="' + o + '">' + (window.BE_dotGlyph ? BE_dotGlyph(o, 20) : o) + '</button>'; }).join("") + '</div>' +
        '<p class="pr-msg qotd-msg" role="status"></p>';
      window.BE_practice.draw(q, box.querySelector(".qotd-img")).catch(function () { box.querySelector(".qotd-img").innerHTML = '<p class="st-error">This question could not be shown.</p>'; });
      function mark(choice, fresh) {
        var ok = choice === q.answer, msg = box.querySelector(".qotd-msg");
        if (sec._art) sec._art.mood(ok ? "happy" : "sad");
        box.querySelectorAll(".pr-opt").forEach(function (x) { x.disabled = true; if (x.dataset.o === q.answer) x.classList.add("good"); if (x.dataset.o === choice && !ok) x.classList.add("bad"); });
        msg.className = "pr-msg qotd-msg " + (ok ? "ok" : "no");
        msg.innerHTML = (ok ? "Correct. The snowman is impressed." : "Not quite: the answer is " + q.answer + ".") + ' New present tomorrow. <a href="#/practice">Practise more questions</a>';
        if (fresh) {
          store("be-qotd", JSON.stringify({ date: today(), subject: subject, choice: choice }));
          var s = JSON.parse(store("be-qotd-streak") || "null") || { n: 0, last: "" }, y = new Date(Date.now() - 864e5);
          var yd = y.getFullYear() + "-" + ("0" + (y.getMonth() + 1)).slice(-2) + "-" + ("0" + y.getDate()).slice(-2);
          if (s.last !== today()) { s.n = s.last === yd ? s.n + 1 : 1; s.last = today(); store("be-qotd-streak", JSON.stringify(s)); }
          window.BE_admin && window.BE_admin.track("qotd_" + (ok ? "right" : "wrong"));
          if (!ok && window.BE_marks) window.BE_marks.set("wrong", q.src, { topic: q.topic, year: q.year, src: q.src, subject: q.subject, mcq: 1 });
        }
      }
      if (answered) mark(answered.choice, false);
      else box.querySelectorAll(".pr-opt").forEach(function (b) { b.addEventListener("click", function () { if (!b.disabled) mark(b.dataset.o, true); }); });
    }).catch(function (e) {
      if (e && e.message === "login") {
        box.innerHTML = '<div class="qotd-gate"></div>';
        lib.gateBox(box.firstChild, function () { showQuestion(sec, box); });
        var h = box.querySelector("h3"); if (h) h.textContent = "Make a free account to unwrap it";
        if (sec._art) sec._art.say("Make an account and it’s yours!");
        return;
      }
      box.innerHTML = '<p class="st-error"></p>';
      if (e && e.message === "none") box.firstChild.textContent = "No question for this subject today. Try another subject.";
      else window.BE_net.tell(box.firstChild, "The present is stuck. Try again in a minute.");
    });
  }

  /* ---------------- wiring ---------------- */
  function bind(sec) {
    if (sec.dataset.bound) return; sec.dataset.bound = "1";
    var a = art(sec), box = sec.querySelector(".qotd-q"); sec._art = a;
    function go() {
      sec.classList.add("is-open"); a.open();
      sec.querySelector(".qotd-title").innerHTML = "Here&rsquo;s today&rsquo;s question";
      sec.querySelector(".qotd-actions").style.display = "none"; sec.querySelector(".qotd-text").style.display = "none";
      setTimeout(function () { showQuestion(sec, box); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650);
    }
    sec.querySelector(".qotd-gift").addEventListener("click", go);
    sec.querySelector(".qotd-open").addEventListener("click", go);
    sec.querySelectorAll("[data-qsubj]").forEach(function (b) {
      b.addEventListener("click", function () {
        store("be-qotd-subj", b.dataset.qsubj);
        var tmp = document.createElement("div"); tmp.innerHTML = html(sec.dataset.lv); var next = tmp.firstElementChild;
        var wasOpen = sec.classList.contains("is-open"); sec.replaceWith(next); bind(next);
        if (wasOpen) next.querySelector(".qotd-open").click();
      });
    });
  }
  function scan() { document.querySelectorAll(".qotd:not([data-bound])").forEach(bind); }
  function start() { var app = document.getElementById("app"); if (app && "MutationObserver" in window) new MutationObserver(scan).observe(app, { childList: true, subtree: true }); scan(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.BE_qotd = { html: html };
})();
