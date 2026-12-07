/* The manga look: the whole site in black-and-white ink, and a short comic on the home page that plays as you scroll.
   Who sees what:
   - first-time visitors and anyone without an account: the classic site, unless they switch;
   - students whose account was made before today's visit and who never chose: manga, once, with a card to keep it or go back;
   - after a choice, that look every time: kept on the device (be-look) and with the account (user_metadata.be_look),
     so it follows them to other devices. The switch is in the menu.
   theme-boot.js sets the class before the page is drawn; manga.css holds every style (all under html.manga). */
(function () {
  "use strict";
  var root = document.documentElement, auth = window.BE_auth;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function on() { return root.classList.contains("manga"); }
  function dark() { return root.classList.contains("dark"); }
  function themeColor() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", on() ? (dark() ? "#0b0b0b" : "#f3f0e8") : (dark() ? "#0f1412" : "#f6f5f0"));
  }

  function apply(manga) {
    if (manga === on()) { paintLink(); return; }
    root.classList.add("theme-swap");
    root.classList.toggle("manga", manga);
    setTimeout(function () { root.classList.remove("theme-swap"); }, 450);
    themeColor(); paintLink();
    if (manga) story(); else if (window.BE_film) window.BE_film();   // the classic hero film only loads when it is shown
    document.dispatchEvent(new CustomEvent("be-look", { detail: { manga: manga } }));
  }
  function choose(manga) {
    var v = manga ? "manga" : "classic";
    store("be-look", v); store("be-look-try", null);
    apply(manga); closeIntro();
    var u = auth && auth.user && auth.user();
    if (u && auth.setMeta && (u.user_metadata || {}).be_look !== v) auth.setMeta({ be_look: v });
  }

  /* the account decides once it is known */
  function check(u) {
    if (!u) {   // signed out: a look chosen on this device stays; a first-time try ends with the session
      if (store("be-look-try") && !store("be-look")) { store("be-look-try", null); apply(false); closeIntro(); }
      return;
    }
    var acct = (u.user_metadata || {}).be_look, local = store("be-look");
    if (acct === "manga" || acct === "classic") {
      if (local !== acct) store("be-look", acct);
      store("be-look-try", null);
      apply(acct === "manga");
    } else if (local === "manga" || local === "classic") {
      if (auth.setMeta) auth.setMeta({ be_look: local });   // chosen before signing in: keep it with the account
    } else if (u.created_at && Date.now() - new Date(u.created_at).getTime() > 3600 * 1000) {
      store("be-look-try", "manga");   // an account from before: show the new look once, and ask
      apply(true); intro();
    }
  }
  if (auth && auth.enabled && auth.ready) {
    auth.ready.then(function () { check(auth.user()); });
    if (auth.onChange) auth.onChange(check);
  }

  /* the card that asks, for accounts seeing manga for the first time */
  function intro() {
    if (document.getElementById("lookIntro")) return;
    var box = document.createElement("div");
    box.id = "lookIntro"; box.className = "look-intro"; box.setAttribute("role", "dialog"); box.setAttribute("aria-labelledby", "lookIntroTitle");
    box.innerHTML = '<span class="look-burst" aria-hidden="true">NEW!</span>' +
      '<h2 id="lookIntroTitle">BeforeExams has a manga look now</h2>' +
      '<p>Same library, drawn in ink. Keep it, or go back to the classic look. You can switch any time from the menu.</p>' +
      '<div class="look-intro-actions"><button class="mini primary" type="button" data-look="manga">Keep manga</button><button class="mini" type="button" data-look="classic">Back to classic</button></div>' +
      '<button class="look-x" type="button" aria-label="Decide later">&times;</button>';
    document.body.appendChild(box);
    box.querySelector(".look-x").addEventListener("click", closeIntro);
    requestAnimationFrame(function () { box.classList.add("on"); });
  }
  function closeIntro() { var b = document.getElementById("lookIntro"); if (b) b.remove(); }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-look]");
    if (b) { e.preventDefault(); choose(b.dataset.look === "manga"); return; }
    var l = e.target.closest && e.target.closest("#lookLink");
    if (l) { e.preventDefault(); choose(!on()); if (window.BE_lib && window.BE_lib.toast) window.BE_lib.toast(on() ? "Manga look on" : "Classic look on"); }
  });

  /* the switch, in the menu's Tools list */
  function paintLink() {
    var t = document.getElementById("lookBtn");
    if (t) {
      t.setAttribute("aria-label", on() ? "Switch to the classic look" : "Switch to the manga look");
      t.title = on() ? "Classic look" : "Manga look";
      t.querySelector(".look-btn-t").textContent = on() ? "Classic" : "Manga";
    }
    var a = document.getElementById("lookLink"); if (!a) return;
    a.innerHTML = on() ? '<b>Classic look</b><small>Switch back to the normal BeforeExams design</small>'
      : '<b>Manga look <span class="nav-new">New</span></b><small>The whole site in black-and-white ink, with a comic</small>';
  }
  function mountLink() {
    var bar = document.querySelector(".topbar-actions");
    if (bar && !document.getElementById("lookBtn")) {
      var t = document.createElement("button");
      t.type = "button"; t.id = "lookBtn"; t.className = "look-btn";
      t.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg><span class="look-btn-t"></span>';
      t.addEventListener("click", function () { choose(!on()); if (window.BE_lib && window.BE_lib.toast) window.BE_lib.toast(on() ? "Manga look on" : "Classic look on"); });
      bar.appendChild(t);
    }
    var col = document.querySelectorAll("#libMenu .nav-col")[1];
    if (!col || document.getElementById("lookLink")) return;
    var a = document.createElement("a"); a.href = "#"; a.id = "lookLink"; a.setAttribute("role", "button");
    var head = col.querySelector(".nav-head");
    col.insertBefore(a, head ? head.nextSibling : col.firstChild);
    paintLink();
  }

  /* ---------- the home page comic ---------- */
  var INK = "currentColor";
  function focusLines(cx, cy, r, w, h, n, seed) {   // manga focus lines: thin wedges from the edge towards the centre
    var s = seed || 7, out = "", R = Math.hypot(w, h);
    function rnd() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2 + rnd() * 0.05, spread = 0.006 + rnd() * 0.012, inner = r * (0.85 + rnd() * 0.5);
      var x1 = cx + Math.cos(a - spread) * R, y1 = cy + Math.sin(a - spread) * R, x2 = cx + Math.cos(a + spread) * R, y2 = cy + Math.sin(a + spread) * R;
      out += "M" + x1.toFixed(1) + " " + y1.toFixed(1) + "L" + (cx + Math.cos(a) * inner).toFixed(1) + " " + (cy + Math.sin(a) * inner).toFixed(1) + "L" + x2.toFixed(1) + " " + y2.toFixed(1) + "Z";
    }
    return '<path class="m-focus" d="' + out + '" fill="' + INK + '"/>';
  }
  function tower() {
    var s = "";
    for (var i = 0; i < 30; i++) {
      var x = 318 + Math.round(Math.sin(i * 1.7) * 7), y = 232 - (i + 1) * 9.4;
      s += '<rect x="' + x + '" y="' + y.toFixed(1) + '" width="128" height="9.4" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="2"/>';
      if (i % 4 === 1) s += '<line x1="' + (x + 8) + '" y1="' + (y + 4.7).toFixed(1) + '" x2="' + (x + 60) + '" y2="' + (y + 4.7).toFixed(1) + '" stroke="' + INK + '" stroke-width="1"/>';
    }
    return '<g class="m-tower">' + s + '</g>';
  }
  /* a seated student seen from behind, solid ink */
  var SEATED = '<g class="m-kid">' +
    '<path d="M126 302 C124 250 148 222 192 218 C236 222 262 250 260 302 Z" fill="' + INK + '"/>' +
    '<path d="M178 206 h28 v18 h-28 Z" fill="' + INK + '"/>' +
    '<ellipse cx="192" cy="176" rx="36" ry="40" fill="' + INK + '"/>' +
    '<path d="M152 172 L146 150 L162 156 L160 132 L176 146 L184 124 L194 144 L208 124 L212 148 L228 134 L226 158 L240 154 L232 176 Z" fill="' + INK + '"/>' +
    '<path d="M150 254 C140 262 136 276 140 290" stroke="var(--m-paper)" stroke-width="2" fill="none" opacity=".5"/></g>';
  /* a student standing, seen from behind, with a bag */
  function standing(x, y, s) {
    return '<g class="m-walker" transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="-150" rx="17" ry="19" fill="' + INK + '"/>' +
      '<path d="M-19 -152 L-22 -166 L-12 -162 L-12 -176 L-2 -166 L4 -178 L8 -164 L18 -172 L16 -158 L22 -156 L18 -146 Z" fill="' + INK + '"/>' +
      '<path d="M-24 -128 C-26 -116 -26 -84 -22 -56 L22 -56 C26 -84 26 -116 24 -128 C14 -134 -14 -134 -24 -128 Z" fill="' + INK + '"/>' +
      '<rect x="-18" y="-126" width="36" height="46" rx="8" fill="' + INK + '" stroke="var(--m-paper)" stroke-width="2.5"/><path d="M-11 -104 h22" stroke="var(--m-paper)" stroke-width="2.5"/>' +
      '<path d="M-24 -124 L-34 -76 M24 -124 L34 -76" stroke="' + INK + '" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M-12 -58 L-15 0 M12 -58 L17 0" stroke="' + INK + '" stroke-width="12" stroke-linecap="round"/></g>';
  }
  function bubble(x, y, w, h, tx, ty, text, cls, size) {   // speech bubble with a tail pointing at (tx, ty), in panel units
    var cx = x + w / 2, cy = y + h / 2, ang = Math.atan2(ty - cy, tx - cx), bw = 10;
    var bx1 = cx + Math.cos(ang + 1.57) * bw, by1 = cy + Math.sin(ang + 1.57) * bw, bx2 = cx + Math.cos(ang - 1.57) * bw, by2 = cy + Math.sin(ang - 1.57) * bw;
    return '<g class="m-bubble ' + (cls || "") + '"><path d="M' + bx1.toFixed(1) + ' ' + by1.toFixed(1) + ' L' + tx + ' ' + ty + ' L' + bx2.toFixed(1) + ' ' + by2.toFixed(1) + ' Z" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + w / 2 + '" ry="' + h / 2 + '" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<path d="M' + bx1.toFixed(1) + ' ' + by1.toFixed(1) + ' L' + bx2.toFixed(1) + ' ' + by2.toFixed(1) + '" stroke="var(--m-paper)" stroke-width="5"/>' +
      text.split("\n").map(function (t, i, all) { var fs = size || 15; return '<text x="' + cx + '" y="' + (cy + (i - (all.length - 1) / 2) * fs * 1.15 + fs / 3) + '" text-anchor="middle" class="m-say" font-size="' + fs + '">' + t + '</text>'; }).join("") + '</g>';
  }
  function sfx(x, y, text, rot, size, cls) {
    return '<g class="m-sfx ' + (cls || "") + '" transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')"><text class="m-sfx-t" font-size="' + size + '" text-anchor="middle">' + text + '</text></g>';
  }
  function sheet(x, y, w, h, rot, inner) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')"><rect x="' + (-w / 2) + '" y="' + (-h / 2) + '" width="' + w + '" height="' + h + '" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="2.5"/>' + (inner || "") + '</g>';
  }
  function lines(x, y, w, n, gap) { var s = ""; for (var i = 0; i < n; i++) s += '<line x1="' + x + '" y1="' + (y + i * gap) + '" x2="' + (x + w * (i % 3 === 2 ? 0.6 : 1)) + '" y2="' + (y + i * gap) + '" stroke="' + INK + '" stroke-width="1.6"/>'; return s; }

  /* The comic plays as you scroll, like a film you drive: each scene holds the screen while its layers move at different
     speeds, captions and close-ups slide in, then the next scene slides up over it. --p (0 to 1) is how far into its scene
     the reader has scrolled; CSS turns it into every movement. */
  function at(a, inner, cls) { return '<g class="m-at ' + (cls || "") + '" style="--at:' + a + '">' + inner + '</g>'; }
  function lay(d, inner) { return '<g class="m-lay" style="--d:' + d + '">' + inner + '</g>'; }
  function scrub(from, speed, style, inner) {   // --t runs 0 to 1 from p = from, at the given speed
    return '<g class="m-sc" style="--t: clamp(0, calc((var(--p) - ' + from + ') * ' + speed + '), 1); ' + style + '">' + inner + '</g>';
  }
  function scenes(n) {
    var S = [];
    /* 1: the pile keeps growing */
    S.push({ vb: [600, 360], pan: [0, .62], caps: [["Three weeks before the exam.", 0, "tl"], ["And the pile only gets taller.", .5, "br"]],
      inset: { at: .32, side: "rb", vb: [200, 200], art:
        '<rect width="200" height="200" fill="url(#mTone)" opacity=".35"/>' +
        '<rect x="44" y="34" width="112" height="136" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="4"/>' +
        '<rect x="44" y="34" width="112" height="30" fill="' + INK + '"/><text x="100" y="56" text-anchor="middle" class="m-tag">DAYS LEFT</text>' +
        '<text x="100" y="140" text-anchor="middle" class="m-big m-days">21</text>' +
        '<circle cx="70" cy="34" r="6" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="3"/><circle cx="130" cy="34" r="6" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="3"/>' },
      art:
        lay(24, '<rect x="-40" y="-20" width="680" height="400" fill="url(#mTone)" opacity=".5"/><path d="M380 -20 L580 300 L240 300 Z" fill="var(--m-paper)" opacity=".92"/>') +
        '<g class="m-grow" style="transform: scaleY(calc(.32 + var(--p) * .95))">' + tower() + '</g>' +
        [[470, -40, 0, 24], [520, -60, .14, -18], [455, -80, .28, 40], [505, -50, .42, 10]].map(function (s) {
          return scrub(s[2], 3.2, 'transform: translate(calc(var(--t) * -20px), calc(var(--t) * 250px)) rotate(calc(var(--t) * 160deg)); opacity: calc(1 - var(--t) * .2)', sheet(s[0], s[1], 44, 28, s[3]));
        }).join("") +
        '<rect x="40" y="232" width="520" height="14" fill="' + INK + '"/><path d="M70 246 v70 M530 246 v70" stroke="' + INK + '" stroke-width="10"/>' +
        '<line x1="-40" y1="318" x2="640" y2="318" stroke="' + INK + '" stroke-width="3"/>' +
        lay(-36, SEATED) +
        at(.18, bubble(90, 50, 230, 84, 176, 150, "Where do I\neven start…?", "", 21)) +
        at(.62, sfx(440, 66, "THUD", -10, 52)) });
    /* 2: the count */
    S.push({ vb: [600, 360], pan: [.2, .8], caps: [["Then I counted.", 0, "tl"], ["Twelve years of sessions. Each one a different PDF.", .55, "br"]],
      inset: { at: .22, side: "l", vb: [220, 180], art:
        '<rect width="220" height="180" fill="var(--m-paper)"/>' + focusLines(110, 90, 70, 220, 180, 60, 5) +
        '<rect x="14" y="52" width="192" height="76" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="3"/>' +
        '<text x="110" y="104" text-anchor="middle" class="m-big m-count" data-to="' + (n ? n.papers.length || n.papers : 4109) + '">0</text>' +
        '<rect x="50" y="128" width="120" height="22" fill="' + INK + '"/><text x="110" y="144" text-anchor="middle" class="m-tag">PAST PAPERS</text>' },
      art:
        '<g class="m-spin" style="transform: rotate(calc(var(--p) * 14deg)) scale(calc(1.05 + var(--p) * .2))">' + focusLines(300, 180, 150, 600, 360, 150, 11) + '</g>' +
        '<rect x="-20" y="112" width="640" height="122" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="3"/>' +
        [210, 390].map(function (x, k) {
          var d = k ? -1 : 1;
          return '<path d="M' + (x - 56) + ' 170 Q' + x + ' 124 ' + (x + 56) + ' 166" stroke="' + INK + '" stroke-width="8" fill="none" stroke-linecap="round"/>' +
            '<path d="M' + (x - 48) + ' 198 Q' + x + ' 218 ' + (x + 48) + ' 196" stroke="' + INK + '" stroke-width="2" fill="none"/>' +
            '<circle cx="' + x + '" cy="178" r="27" fill="url(#mToneFine)" stroke="' + INK + '" stroke-width="3"/>' +
            '<circle class="m-pupil" cx="' + x + '" cy="178" r="7" fill="' + INK + '"/>' +
            '<circle cx="' + (x - 10) + '" cy="168" r="5" fill="var(--m-paper)"/>' +
            '<g class="m-brow" style="transform: translateY(calc(var(--p) * -10px))"><path d="M' + (x - 52) + ' ' + (k ? 128 : 138) + ' L' + (x + 48) + ' ' + (k ? 138 : 128) + '" stroke="' + INK + '" stroke-width="10" stroke-linecap="round" transform="rotate(' + (d * -6) + ' ' + x + ' 134)"/></g>';
        }).join("") +
        scrub(.3, 2, 'transform: translateY(calc(var(--t) * 60px)); opacity: calc(1 - var(--t))', '<path d="M470 126 q9 16 0 23 q-9 -7 0 -23 Z" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="2"/>') +
        at(.5, sfx(300, 318, "BA-DUM", -5, 48, "m-sfx-dark")) });
    /* 3: the sort */
    var targets = [150, 300, 450], fly = "", k;
    for (k = 0; k < 9; k++) {
      var tx = targets[k % 3], lvl = Math.floor(k / 3), dx = tx - 300, dy = (118 - lvl * 10) - 278, from = (.08 + k * .065).toFixed(3);
      fly += scrub(from, 4.5, 'transform: translate(calc(var(--t) * ' + dx + 'px), calc(var(--t) * ' + dy + 'px - var(--t) * (1 - var(--t)) * 260px)) rotate(calc((1 - var(--t)) * ' + (k % 2 ? 30 : -30) + 'deg))',
        '<rect x="254" y="273" width="92" height="9" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="2"/>');
    }
    S.push({ vb: [600, 360], pan: [.2, .8], caps: [["So we cut every question out…", 0, "tl"], ["…and filed it under its topic.", .45, "br"]],
      inset: { at: .6, side: "l", vb: [200, 200], art:
        '<rect width="200" height="200" fill="url(#mTone)" opacity=".35"/>' + sheet(100, 104, 140, 150, -4,
          '<rect x="-70" y="-75" width="140" height="26" fill="' + INK + '"/><text x="0" y="-57" text-anchor="middle" class="m-tag">FORCES · Q3</text>' + lines(-56, -32, 112, 7, 14)) },
      art:
        lay(18, '<rect x="-40" y="-20" width="680" height="400" fill="url(#mToneFine)" opacity=".18"/>') +
        [["Forces", 150], ["Algebra", 300], ["Cells", 450]].map(function (t) {
          return '<rect x="' + (t[1] - 46) + '" y="128" width="92" height="9" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="2"/>' +
            '<rect x="' + (t[1] - 48) + '" y="140" width="96" height="24" fill="' + INK + '"/><text x="' + t[1] + '" y="157" text-anchor="middle" class="m-tag">' + t[0] + '</text>';
        }).join("") + fly +
        '<path d="M228 282 h144 l14 46 h-172 Z" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="238" y="290" width="124" height="34" fill="' + INK + '"/><text x="300" y="313" text-anchor="middle" class="m-logo">BeforeExams</text>' +
        at(.3, sfx(470, 250, "SHFF", 12, 34)) + at(.5, sfx(520, 70, "SHFF", -12, 30)) });
    /* 4: the mark scheme */
    S.push({ vb: [600, 360], pan: [.15, .78], caps: [["Each one with its mark scheme…", 0, "tl"], ["…right beside it.", .35, "br"]],
      art:
        lay(20, '<rect x="-40" y="-20" width="680" height="400" fill="url(#mTone)" opacity=".28"/>') +
        scrub(0, 4, 'transform: translateX(calc((1 - var(--t)) * -420px)) rotate(calc((1 - var(--t)) * -12deg))',
          sheet(205, 190, 170, 220, -4, '<text x="-70" y="-84" class="m-tag-ink">QUESTION 3</text>' + lines(-70, -60, 140, 9, 15) + '<rect x="-70" y="78" width="80" height="18" fill="none" stroke="' + INK + '" stroke-width="1.6"/>')) +
        scrub(.2, 4, 'transform: translateX(calc((1 - var(--t)) * 440px)) rotate(calc((1 - var(--t)) * 12deg))',
          sheet(395, 196, 180, 220, 3, '<text x="-74" y="-84" class="m-tag-ink">MARK SCHEME</text>' +
            '<path d="M-74 -70 h148 M-74 -40 h148 M-74 -10 h148 M-74 20 h148 M-74 50 h148 M34 -70 v150" stroke="' + INK + '" stroke-width="1.6"/>' +
            '<text x="48" y="-48" class="m-tag-ink">B1</text><text x="48" y="-18" class="m-tag-ink">M1</text><text x="48" y="12" class="m-tag-ink">A1</text>' + lines(-70, -56, 94, 6, 15))) +
        '<path class="m-draw" d="M330 226 L370 270 L470 128" stroke="var(--m-red)" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round" pathLength="1" style="stroke-dashoffset: calc(1 - clamp(0, calc((var(--p) - .42) * 3.2), 1))"/>' +
        at(.72, bubble(250, 14, 250, 64, 330, 92, "So THAT'S how\nthey give the marks!", "", 18)) });
    /* 5: practice */
    var opts = "", r, c;
    for (r = 0; r < 5; r++) {
      for (c = 0; c < 4; c++) {
        var pick = (r * 3 + 1) % 4 === c, cx = 250 + c * 42, cy = 112 + r * 40;
        opts += '<circle cx="' + cx + '" cy="' + cy + '" r="12" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="2"/>';
        if (pick) opts += at((.08 + r * .1).toFixed(2), '<circle cx="' + cx + '" cy="' + cy + '" r="12" fill="' + INK + '"/>');
        if (!r) opts += '<text x="' + cx + '" y="86" text-anchor="middle" class="m-tag-ink">' + "ABCD"[c] + '</text>';
      }
      opts += '<text x="206" y="' + (117 + r * 40) + '" class="m-tag-ink">' + (r + 1) + '</text>' +
        at((.13 + r * .1).toFixed(2), '<path d="M418 ' + (110 + r * 40) + ' l9 10 l18 -20" stroke="var(--m-red)" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
    }
    S.push({ vb: [600, 360], pan: [.5, .8], caps: [["Practise.", 0, "tl"], ["Marked as you go.", .4, "br"]],
      art:
        lay(20, '<rect x="-40" y="-20" width="680" height="400" fill="url(#mToneFine)" opacity=".2"/>') +
        '<g style="transform: scale(calc(1.06 - var(--p) * .06)); transform-origin: 300px 190px">' + sheet(330, 196, 300, 270, -2, '') + '<g transform="rotate(-2 330 196)">' + opts + '</g></g>' +
        at(.15, sfx(110, 90, "TAP", -14, 36)) + at(.35, sfx(120, 300, "TAP", 10, 30)) +
        scrub(.66, 4, 'opacity: var(--t); transform: rotate(calc((1 - var(--t)) * -120deg)) scale(calc(.3 + var(--t) * .7))',
          '<path d="M470 34 l15 24 l28 -9 l-6 28 l26 13 l-26 13 l6 28 l-28 -9 l-15 24 l-15 -24 l-28 9 l6 -28 l-26 -13 l26 -13 l-6 -28 l28 9 Z" fill="' + INK + '"/><text x="470" y="102" text-anchor="middle" class="m-score-t">18/20</text>') });
    /* 6: exam day */
    var floor = ""; for (var f = -8; f <= 8; f++) floor += '<line x1="' + (450 + f * 16) + '" y1="250" x2="' + (450 + f * 120) + '" y2="360" stroke="' + INK + '" stroke-width="1.4"/>';
    S.push({ vb: [900, 360], pan: [.5, .6], caps: [["Exam day.", 0, "tl"], ["You've seen this question before.", .5, "br"]],
      art:
        '<g style="opacity: calc(.25 + var(--p) * .75)">' + focusLines(450, 150, 230, 900, 360, 90, 23) + '</g>' +
        '<g style="transform: scale(calc(1 + var(--p) * .12)); transform-origin: 450px 250px">' +
        '<rect x="380" y="70" width="140" height="180" fill="var(--m-paper)" stroke="' + INK + '" stroke-width="4"/>' +
        '<rect x="396" y="86" width="108" height="164" fill="url(#mToneFine)" opacity=".35"/>' +
        '<rect x="404" y="40" width="92" height="24" fill="' + INK + '"/><text x="450" y="57" text-anchor="middle" class="m-tag">EXAM HALL</text></g>' +
        floor + '<line x1="0" y1="250" x2="900" y2="250" stroke="' + INK + '" stroke-width="3"/>' +
        '<g style="transform: translate(0, calc((1 - var(--p)) * 40px)) scale(calc(1.35 - var(--p) * .45)); transform-origin: 450px 352px">' + standing(450, 352, 1.05).replace(' class="m-walker"', '') + '</g>' +
        at(.7, bubble(470, 36, 170, 80, 468, 180, "Ready.", "", 34)) });
    return S;
  }
  /* how each scene arrives: a sideways push, a drop from above, an opening circle, a diagonal cut, a zoom; the overlay moves to match */
  var TRANS = [["", ""], ["left", "WHOOSH"], ["down", "THUMP"], ["iris", "TA-DA"], ["wipe", "SNIP"], ["zoom", "GO!"]];
  var MODE = { left: "h", right: "h", down: "v", iris: "burst", wipe: "diag", zoom: "zoom" };
  function sceneHtml(s, i, all) {
    var r = (s.vb[0] / s.vb[1]).toFixed(4), svg = function (v, art, label) { return '<svg viewBox="0 0 ' + v[0] + ' ' + v[1] + '" preserveAspectRatio="xMidYMid slice"' + (label ? ' role="img" aria-label="' + label.replace(/"/g, "&quot;") + '"' : ' aria-hidden="true"') + '><g class="m-cam">' + art + '</g></svg>'; };
    var pan = s.pan || [.08, .92];
    var tin = (TRANS[i] || TRANS[1])[0], tout = i + 1 < all.length ? (TRANS[i + 1] || TRANS[1])[0] : "";
    return '<div class="ms-scene" data-in="' + tin + '" data-out="' + tout + '" data-word="' + (TRANS[i] || TRANS[1])[1] + '" style="--i:' + i + '; --r:' + r + '; --pa:' + pan[0] + '; --pb:' + pan[1] + '"><div class="ms-frame"><div class="ms-view">' + svg(s.vb, s.art, s.caps.map(function (c) { return c[0]; }).join(" ")) + '</div>' +
      s.caps.map(function (c) { return '<p class="ms-cap ms-cap-' + c[2] + '" style="--at:' + c[1] + '">' + c[0] + '</p>'; }).join("") +
      (s.inset ? '<div class="ms-inset ms-inset-' + s.inset.side + '" style="--at:' + s.inset.at + '; --ir:' + (s.inset.vb[0] / s.inset.vb[1]).toFixed(3) + '">' + svg(s.inset.vb, s.inset.art) + '</div>' : '') +
      '</div><p class="ms-page-no">' + (i + 1) + ' / ' + all.length + '</p></div>';
  }
  function reel(n) {
    var S = scenes(n);
    return '<div class="ms-reel" id="msPanels" style="--n:' + S.length + '"><div class="ms-stage">' + S.map(sceneHtml).join("") +
      '<div class="ms-fly" aria-hidden="true"><svg viewBox="0 0 1000 440" preserveAspectRatio="none" class="ms-fly-lines"><g stroke="currentColor" stroke-width="5" stroke-linecap="round"><line x1="0" y1="40" x2="520" y2="40"/><line x1="120" y1="92" x2="820" y2="92"/><line x1="40" y1="150" x2="420" y2="150"/><line x1="300" y1="196" x2="920" y2="196"/><line x1="0" y1="250" x2="460" y2="250"/><line x1="180" y1="300" x2="940" y2="300"/><line x1="60" y1="352" x2="460" y2="352"/><line x1="260" y1="404" x2="820" y2="404"/></g></svg>' +
      '<span class="ms-fly-sheet" style="--y:18%; --s:1; --ax:-1; --ay:-.7"></span><span class="ms-fly-sheet" style="--y:58%; --s:.8; --ax:1.1; --ay:-.4"></span><span class="ms-fly-sheet" style="--y:76%; --s:1.15; --ax:-.3; --ay:1"></span>' +
      '<b class="ms-fly-word"></b></div>' +
      '<a href="#library" class="ms-skip">Skip to the library ↓</a></div></div>';
  }
  var built = false;
  function story() {
    if (built || !on()) return;
    var hero = document.getElementById("hero"); if (!hero) return;
    built = true;
    var data = window.BE_lib && window.BE_lib.data && window.BE_lib.data();
    var sec = document.createElement("section");
    sec.className = "mstory"; sec.id = "mstory"; sec.setAttribute("aria-label", "BeforeExams, as a short comic");
    var splash = '<svg class="ms-splash" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120 L0 70 C60 64 80 30 120 52 C150 70 170 40 210 58 C260 82 300 20 360 50 C400 70 430 60 470 74 C520 92 540 38 600 48 C650 56 670 88 720 76 C780 62 800 24 860 44 C910 60 940 90 990 70 C1040 50 1070 30 1110 54 C1150 76 1170 64 1200 60 L1200 120 Z" fill="currentColor"/>' +
      '<circle cx="250" cy="30" r="7" fill="currentColor"/><circle cx="640" cy="22" r="5" fill="currentColor"/><circle cx="1000" cy="34" r="8" fill="currentColor"/><circle cx="930" cy="16" r="4" fill="currentColor"/></svg>';
    var counts = data ? '<b>' + data.papers.length.toLocaleString("en-US") + '</b> past papers · <b>' + data.topicals.length.toLocaleString("en-US") + '</b> topic sets · <b>' + data.subjects.length + '</b> subjects · <b>100% free</b>'
      : '<b>4,109</b> past papers · <b>605</b> topic sets · <b>10</b> subjects · <b>100% free</b>';
    sec.innerHTML = '<svg width="0" height="0" class="ms-defs" aria-hidden="true"><defs>' +
      '<pattern id="mTone" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.5" fill="currentColor"/></pattern>' +
      '<pattern id="mToneFine" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.5" cy="2.5" r="1.1" fill="currentColor"/></pattern></defs></svg>' +
      '<div class="ms-cover"><div class="wrap"><p class="ms-kicker">Chapter 1 · Before the exam</p>' +
      '<h1 class="ms-title">Before the exam, open <em>the right page.</em></h1>' +
      '<p class="ms-sub">Every Cambridge IGCSE and A Level past paper question since 2015, sorted by topic and year, with its mark scheme.</p>' +
      '<p class="ms-facts">' + counts + '</p>' +
      '<div class="ms-actions"><a href="#library" class="mini primary ms-go">Open the library</a><a href="#msPanels" class="mini ms-read">Read the comic ↓</a></div></div>' + splash + '</div>' +
      reel(data) +
      '<div class="ms-end wrap"><p class="ms-turn">Your turn.</p><p class="ms-pick-q">Pick your level:</p>' +
      '<div class="ms-picks"><a href="#/?level=ig" class="ms-pick" data-lv="ig"><b>IGCSE</b><small>0478 · 0580 · 0610 · 0620 · 0625</small></a><a href="#/?level=al" class="ms-pick" data-lv="al"><b>AS &amp; A Level</b><small>9618 · 9700 · 9701 · 9702 · 9709</small></a></div></div>';
    hero.parentNode.insertBefore(sec, hero);
    sec.addEventListener("click", function (e) {
      var pk = e.target.closest(".ms-pick"), go = e.target.closest(".ms-go"), rd = e.target.closest(".ms-read");
      if (pk) { e.preventDefault(); if (window.BE_setLevel) window.BE_setLevel(pk.dataset.lv); setTimeout(toSubjects, 80); }
      else if (go) { e.preventDefault(); jump("library"); }
      else if (rd) { e.preventDefault(); jump("msPanels"); }
      else if (e.target.closest(".ms-skip")) { e.preventDefault(); jump("library"); }
    });
    if (!data) document.addEventListener("be-library", function (ev) {
      var d = ev.detail, f = sec.querySelector(".ms-facts"); if (!f || !d) return;
      f.innerHTML = '<b>' + d.papers.length.toLocaleString("en-US") + '</b> past papers · <b>' + d.topicals.length.toLocaleString("en-US") + '</b> topic sets · <b>' + d.subjects.length + '</b> subjects · <b>100% free</b>';
      var c2 = sec.querySelector(".m-count"); if (c2) c2.dataset.to = d.papers.length;
    }, { once: true });
    play(sec);
  }
  function toSubjects() {   // the level's subject cards, just under the top bar
    var h = document.querySelector("#app .lib-head") || document.getElementById("library");
    if (h) h.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  function jump(id) { var el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); }
  /* drive the reel from the scroll: s runs 0 to n across it; each scene gets its own --p, how far it has slid in (--e)
     and how far the next one has covered it (--x) */
  function play(sec) {
    var reelEl = sec.querySelector(".ms-reel"); if (!reelEl) return;
    var sc = [].slice.call(reelEl.querySelectorAll(".ms-scene")), n = sc.length, E = .22;
    var count = reelEl.querySelector(".m-count"), days = reelEl.querySelector(".m-days"), stage = reelEl.querySelector(".ms-stage"), word = reelEl.querySelector(".ms-fly-word");
    if (reduce || !window.CSS || !CSS.supports("position", "sticky")) {
      reelEl.classList.add("ms-static"); sc.forEach(function (s) { s.style.setProperty("--p", 1); s.style.setProperty("--e", 1); s.style.setProperty("--x", 0); });
      if (count) count.textContent = Number(count.dataset.to).toLocaleString("en-US");
      return;
    }
    var ticking = false, last = -1;
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function frame() {
      ticking = false;
      var r = reelEl.getBoundingClientRect(), total = r.height - innerHeight;
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      var s = clamp(-r.top / total) * n;
      if (Math.abs(s - last) < .0005) return; last = s;
      var es = sc.map(function (el, i) { return i ? clamp((s - i + E) / E) : 1; });
      sc.forEach(function (el, i) {
        var p = clamp((s - i) / (1 - E));
        el.style.setProperty("--p", p.toFixed(4));
        el.style.setProperty("--e", es[i].toFixed(4));
        el.style.setProperty("--x", (i + 1 < n ? es[i + 1] : 0).toFixed(4));
        el.classList.toggle("on", s >= i - E && s < i + 1);
      });
      var tr = 0, k = -1;
      for (var j = 1; j < n; j++) if (es[j] > 0 && es[j] < 1) { tr = es[j]; k = j; }
      stage.classList.toggle("fly", k > 0);
      if (k > 0) {
        stage.style.setProperty("--tr", tr.toFixed(4));
        if (stage.dataset.k !== String(k)) { stage.dataset.k = k; var how = sc[k].dataset.in; stage.dataset.dir = how === "left" ? "l" : "r"; stage.dataset.mode = MODE[how] || "h"; word.textContent = sc[k].dataset.word || ""; }
      }
      if (count) { var t = clamp((clamp(s - 1) - .2) / .45); count.textContent = Math.round(Number(count.dataset.to) * (1 - Math.pow(1 - t, 3))).toLocaleString("en-US"); }
      if (days) days.textContent = String(21 - Math.round(clamp(s / .7) * 3));
    }
    function ask() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", function () { last = -1; ask(); });
    frame();
  }

  document.addEventListener("be-theme", themeColor);
  function start() { mountLink(); if (on()) story(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.BE_look = { set: choose, on: on, check: check };
})();
