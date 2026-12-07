/* The 404 page: the numbers 4 0 4, an exam paper and a pencil floating in a tank of water.
   Grab anything and throw it; it splashes, sinks a little and bobs back up. "Make a wave" sloshes the water.
   Drawn on one canvas with a small hand-written physics loop (no libraries). Always the classic look.
   window.BE_sink(el, path) fills el; returns a stop() function. */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  window.BE_sink = function (el, path) {
    el.innerHTML =
      '<section class="sink" aria-labelledby="skTitle">' +
      '<p class="sink-code">Error 404</p>' +
      '<h1 class="sink-title" id="skTitle">This page went overboard</h1>' +
      '<p class="sink-lede">' + (path && !/^\/404(\.html)?$/.test(path) ? 'Nothing lives at <code>' + esc(path) + '</code>. ' : '') + 'The link may be old or mistyped. Grab a number and throw it back in, or head to dry land.</p>' +
      '<div class="sink-actions"><a class="mini primary" href="/#/">Back to the library</a><a class="mini" href="/#/?mode=papers">Find a past paper</a></div>' +
      '<div class="sink-tank"><canvas class="sink-canvas" role="img" aria-label="The numbers 4 0 4, an exam paper and a pencil floating in a tank of water. You can drag and throw them."></canvas>' +
      '<div class="sink-tools"><button type="button" class="sink-btn" data-sk="wave">Make a wave</button><button type="button" class="sink-btn" data-sk="drop">Drop it all in</button></div>' +
      '<p class="sink-hint" aria-hidden="true">Drag to grab · flick to throw</p></div>' +
      '</section>';
    var tank = el.querySelector(".sink-tank"), cv = el.querySelector(".sink-canvas"), ctx = cv.getContext("2d");
    var W = 0, H = 0, DPR = 1, LEVEL = 0, cols = [], N = 80, bodies = [], drops = [], bubbles = [], t0 = 0, last = 0, raf = 0, alive = true, grab = null;
    var css = getComputedStyle(document.documentElement);
    function col(name, fb) { var v = css.getPropertyValue(name).trim(); return v || fb; }
    var C = {};
    function colours() {
      var dark = document.documentElement.classList.contains("dark");
      C = dark ? { top: "#0f1613", water1: "rgba(46, 140, 104, .55)", water2: "rgba(9, 52, 40, .92)", line: "rgba(190, 240, 215, .85)", sand: "#3a3427", sand2: "#2b261c",
        weed: "#2f8a5c", weed2: "#1f6b46", digit: "#f4f1e6", edge: "#0b120f", paper: "#f4f1e6", ink: "#25302a", bubble: "rgba(220, 255, 240, .55)", fish: "#e8a33d" }
        : { top: "#f6f5f0", water1: "rgba(79, 178, 140, .45)", water2: "rgba(18, 98, 74, .88)", line: "rgba(255, 255, 255, .9)", sand: "#e3d7b6", sand2: "#cdbf98",
        weed: "#3d9a68", weed2: "#2a7a50", digit: "#ffffff", edge: "#0f3d2e", paper: "#ffffff", ink: "#24342c", bubble: "rgba(255, 255, 255, .7)", fish: "#e48a2a" };
      C.forest = col("--forest", "#1f6b4f");
    }
    colours();

    /* ---- the things in the tank ---- */
    function body(kind, label, x, y, w, h, density) {
      return { kind: kind, label: label, x: x, y: y, vx: 0, vy: 0, a: (Math.random() - .5) * .4, va: 0, w: w, h: h, r: Math.max(w, h) * .46, density: density, wasIn: false };
    }
    function fill() {
      var s = Math.min(Math.max(W / 900, .62), H / 420, 1.25), dW = 120 * s, dH = 150 * s;
      bodies = [
        body("digit", "4", W * .3, LEVEL - dH * .55, dW, dH, .55),
        body("digit", "0", W * .5, LEVEL - dH * .75, dW, dH, .5),
        body("digit", "4", W * .7, LEVEL - dH * .6, dW, dH, .58),
        body("paper", "", W * .13, LEVEL - 70 * s, 92 * s, 118 * s, .35),
        body("pencil", "", W * .87, LEVEL - 40 * s, 150 * s, 18 * s, .3)
      ];
    }
    var fish = [{ x: 0, y: .72, dir: 1, sp: 38, ph: 0 }, { x: 0, y: .86, dir: -1, sp: 26, ph: 2 }];

    function size() {
      var r = tank.getBoundingClientRect(); DPR = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(r.width), h = Math.round(Math.max(280, Math.min(460, w * .5)));
      if (w === W && h === H) return;
      var first = !W; W = w; H = h; LEVEL = H * .42;
      cv.width = W * DPR; cv.height = H * DPR; cv.style.height = H + "px";
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      N = Math.max(40, Math.round(W / 12)); cols = []; for (var i = 0; i < N; i++) cols.push({ h: 0, v: 0 });
      fish[0].x = W * .2; fish[1].x = W * .7;
      if (first) fill(); else bodies.forEach(function (b) { b.x = Math.min(b.x, W - b.r); });
    }
    function surf(x) {   // water surface height at x (y down)
      var f = Math.max(0, Math.min(N - 1.001, x / W * (N - 1))), i = Math.floor(f), k = f - i;
      return LEVEL + cols[i].h * (1 - k) + cols[i + 1].h * k;
    }
    function poke(x, amount, spread) {
      var c = Math.round(x / W * (N - 1)), s = spread || 2;
      for (var i = c - s; i <= c + s; i++) if (i >= 0 && i < N) cols[i].v += amount * (1 - Math.abs(i - c) / (s + 1));
    }
    function splash(x, y, power) {
      var n = Math.min(26, 6 + Math.round(power / 40));
      for (var i = 0; i < n; i++) drops.push({ x: x + (Math.random() - .5) * 30, y: y, vx: (Math.random() - .5) * power * .9, vy: -Math.random() * power * 1.1 - 80, life: 1 });
    }

    /* ---- physics ---- */
    var G = 1500;
    function step(dt) {
      var i, b;
      // waves: springs pulling each column back, spreading to neighbours
      for (i = 0; i < N; i++) { var c = cols[i]; c.v += (-c.h * 60 - c.v * 3.2) * dt; c.h += c.v * dt; }
      for (var pass = 0; pass < 2; pass++) {
        for (i = 0; i < N; i++) {
          if (i > 0) { var d1 = (cols[i].h - cols[i - 1].h) * 18 * dt; cols[i - 1].v += d1; }
          if (i < N - 1) { var d2 = (cols[i].h - cols[i + 1].h) * 18 * dt; cols[i + 1].v += d2; }
        }
      }
      for (i = 0; i < bodies.length; i++) {
        b = bodies[i];
        if (b === (grab && grab.b)) {   // held: follow the pointer with a spring
          var tx = grab.x - grab.ox, ty = grab.y - grab.oy;
          b.vx = (tx - b.x) * 18; b.vy = (ty - b.y) * 18; b.x += b.vx * dt; b.y += b.vy * dt; b.va *= .9; b.a += b.va * dt;
          continue;
        }
        var sy = surf(b.x), sub = Math.max(0, Math.min(1, (b.y + b.r * .8 - sy) / (b.r * 1.6)));
        b.vy += G * dt;
        if (sub > 0) {
          b.vy -= G * sub / b.density * dt;              // buoyancy
          var drag = Math.min(1, 2.6 * sub * dt);
          b.vx -= b.vx * drag; b.vy -= b.vy * drag; b.va -= b.va * drag;
          b.va += (-b.a * (b.kind === "digit" ? 2.2 : 1.2)) * sub * dt * 4;   // floats upright again
          b.vx += (surf(b.x + 10) - surf(b.x - 10)) * -1.4 * sub;          // carried by the waves
        }
        var inNow = b.y > sy;
        if (inNow !== b.wasIn && Math.abs(b.vy) > 140) { poke(b.x, b.vy * .55, 3); if (inNow && b.vy > 260) splash(b.x, sy, Math.min(700, b.vy)); }
        else if (inNow) poke(b.x, b.vy * .015, 1);
        b.wasIn = inNow;
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.va *= .995;
        var floor = H - 26 - b.h * .45;
        if (b.y > floor) { b.y = floor; b.vy *= -.25; b.vx *= .9; }
        if (b.x < b.r * .7) { b.x = b.r * .7; b.vx = Math.abs(b.vx) * .5; poke(4, 30, 3); }
        if (b.x > W - b.r * .7) { b.x = W - b.r * .7; b.vx = -Math.abs(b.vx) * .5; poke(W - 4, 30, 3); }
        if (b.y < -H) { b.y = -H; b.vy = 0; }
      }
      // bump into each other (circles are close enough)
      for (i = 0; i < bodies.length; i++) for (var j = i + 1; j < bodies.length; j++) {
        var p = bodies[i], q = bodies[j], dx = q.x - p.x, dy = q.y - p.y, dd = Math.hypot(dx, dy) || 1, min = (p.r + q.r) * .78;
        if (dd < min) {
          var push = (min - dd) / 2, nx = dx / dd, ny = dy / dd;
          if (!(grab && grab.b === p)) { p.x -= nx * push; p.y -= ny * push; }
          if (!(grab && grab.b === q)) { q.x += nx * push; q.y += ny * push; }
          var rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          if (rel < 0) { var imp = -rel * .8; p.vx -= nx * imp / 2; p.vy -= ny * imp / 2; q.vx += nx * imp / 2; q.vy += ny * imp / 2; p.va -= imp * .004; q.va += imp * .004; }
        }
      }
      for (i = drops.length - 1; i >= 0; i--) { var d = drops[i]; d.vy += G * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt * .9; if (d.life <= 0 || (d.vy > 0 && d.y > surf(d.x))) { if (d.life > 0) poke(d.x, 6, 1); drops.splice(i, 1); } }
      if (Math.random() < dt * 3) bubbles.push({ x: Math.random() * W, y: H - 30, r: 2 + Math.random() * 4, sp: 30 + Math.random() * 40 });
      for (i = bubbles.length - 1; i >= 0; i--) { var u = bubbles[i]; u.y -= u.sp * dt; u.x += Math.sin(u.y / 14) * .3; if (u.y < surf(u.x) + 3) bubbles.splice(i, 1); }
      fish.forEach(function (f) { f.x += f.dir * f.sp * dt; f.ph += dt * 6; if (f.x > W + 40) f.x = -40; if (f.x < -40) f.x = W + 40; });
    }

    /* ---- drawing ---- */
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function drawBody(b) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
      if (b.kind === "digit") {
        ctx.font = "800 " + Math.round(b.h * 1.05) + "px 'Space Grotesk', 'DM Sans', system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineJoin = "round"; ctx.lineWidth = Math.max(4, b.h * .06); ctx.strokeStyle = C.edge; ctx.strokeText(b.label, 0, b.h * .04);
        ctx.fillStyle = C.digit; ctx.fillText(b.label, 0, b.h * .04);
        ctx.globalAlpha = .18; ctx.fillStyle = C.forest; ctx.fillText(b.label, b.h * .04, b.h * .09); ctx.globalAlpha = 1;
      } else if (b.kind === "paper") {
        ctx.fillStyle = C.paper; ctx.strokeStyle = C.edge; ctx.lineWidth = 2.5; rr(-b.w / 2, -b.h / 2, b.w, b.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.forest; ctx.fillRect(-b.w / 2 + 8, -b.h / 2 + 9, b.w * .45, 7);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.globalAlpha = .5;
        for (var k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(-b.w / 2 + 8, -b.h / 2 + 28 + k * 13); ctx.lineTo(b.w / 2 - (k % 3 === 2 ? 30 : 8), -b.h / 2 + 28 + k * 13); ctx.stroke(); }
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = "#f2c14e"; ctx.strokeStyle = C.edge; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-b.w / 2 + 16, -b.h / 2); ctx.lineTo(b.w / 2 - 22, -b.h / 2); ctx.lineTo(b.w / 2, 0); ctx.lineTo(b.w / 2 - 22, b.h / 2); ctx.lineTo(-b.w / 2 + 16, b.h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e7a6a1"; rr(-b.w / 2, -b.h / 2, 18, b.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.edge; ctx.beginPath(); ctx.moveTo(b.w / 2 - 7, -b.h * .16); ctx.lineTo(b.w / 2, 0); ctx.lineTo(b.w / 2 - 7, b.h * .16); ctx.fill();
      }
      ctx.restore();
    }
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      var i;
      // seaweed behind
      for (i = 0; i < 9; i++) {
        var bx = (i + .5) / 9 * W + Math.sin(i * 7) * 30, hh = H * (.22 + (i % 3) * .08);
        ctx.strokeStyle = i % 2 ? C.weed : C.weed2; ctx.lineWidth = 7; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(bx, H - 22);
        for (var s = 1; s <= 6; s++) ctx.lineTo(bx + Math.sin(t * 1.3 + i + s * .7) * s * 2.6, H - 22 - hh * s / 6);
        ctx.stroke();
      }
      // fish
      fish.forEach(function (f) {
        var fy = H * f.y + Math.sin(f.ph * .3) * 6; ctx.save(); ctx.translate(f.x, fy); ctx.scale(f.dir, 1);
        ctx.fillStyle = C.fish; ctx.beginPath(); ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-22, -7 + Math.sin(f.ph) * 2); ctx.lineTo(-22, 7 + Math.sin(f.ph) * 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.edge; ctx.beginPath(); ctx.arc(7, -2, 1.6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
      // bodies behind the water surface are drawn first, then the water over them
      bodies.forEach(drawBody);
      // water body
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, surf(0));
      for (i = 0; i < N; i++) ctx.lineTo(i / (N - 1) * W, LEVEL + cols[i].h);
      ctx.lineTo(W, H); ctx.closePath();
      var g = ctx.createLinearGradient(0, LEVEL - 20, 0, H); g.addColorStop(0, C.water1); g.addColorStop(1, C.water2);
      ctx.fillStyle = g; ctx.fill();
      // light rays
      ctx.save(); ctx.clip(); ctx.globalAlpha = .07; ctx.fillStyle = "#fff";
      for (i = 0; i < 5; i++) { var rx = ((i * 230 + t * 18) % (W + 300)) - 150; ctx.beginPath(); ctx.moveTo(rx, LEVEL); ctx.lineTo(rx + 60, LEVEL); ctx.lineTo(rx + 160, H); ctx.lineTo(rx + 70, H); ctx.fill(); }
      ctx.restore();
      // surface line
      ctx.strokeStyle = C.line; ctx.lineWidth = 2.5; ctx.beginPath();
      for (i = 0; i < N; i++) { var x = i / (N - 1) * W, y = LEVEL + cols[i].h; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      // sand
      ctx.fillStyle = C.sand; ctx.beginPath(); ctx.moveTo(0, H);
      for (i = 0; i <= 20; i++) ctx.lineTo(i / 20 * W, H - 24 + Math.sin(i * 1.9) * 4);
      ctx.lineTo(W, H); ctx.fill();
      ctx.fillStyle = C.sand2; for (i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, H - 14 + (i * 13) % 10, 3, 2);
      // bubbles and spray
      ctx.strokeStyle = C.bubble; ctx.lineWidth = 1.5; bubbles.forEach(function (u) { ctx.beginPath(); ctx.arc(u.x, u.y, u.r, 0, Math.PI * 2); ctx.stroke(); });
      ctx.fillStyle = C.line; drops.forEach(function (d) { ctx.globalAlpha = Math.max(0, d.life); ctx.beginPath(); ctx.arc(d.x, d.y, 2.6, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = 1;
    }
    function frame(ms) {
      if (!alive) return;
      if (!el.isConnected) { stop(); return; }
      var t = ms / 1000, dt = Math.min(.033, last ? t - last : .016); last = t;
      size();
      var sub = 2; for (var k = 0; k < sub; k++) step(dt / sub);
      draw(t);
      raf = requestAnimationFrame(frame);
    }

    /* ---- grabbing and throwing ---- */
    function at(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function pick(p) {
      for (var i = bodies.length - 1; i >= 0; i--) { var b = bodies[i]; if (Math.hypot(p.x - b.x, p.y - b.y) < b.r * 1.05) return b; }
      return null;
    }
    cv.addEventListener("pointerdown", function (e) {
      var p = at(e), b = pick(p); if (!b) { poke(p.x, p.y > surf(p.x) ? 160 : -60, 3); return; }
      grab = { b: b, x: p.x, y: p.y, ox: p.x - b.x, oy: p.y - b.y }; cv.setPointerCapture(e.pointerId); cv.classList.add("is-grab");
      bodies.splice(bodies.indexOf(b), 1); bodies.push(b);   // the held thing draws on top
      e.preventDefault();
    });
    cv.addEventListener("pointermove", function (e) {
      var p = at(e);
      if (grab) { grab.x = p.x; grab.y = p.y; }
      else cv.style.cursor = pick(p) ? "grab" : "";
    });
    function drop() { if (!grab) return; var b = grab.b; b.vx = Math.max(-1600, Math.min(1600, b.vx)); b.vy = Math.max(-1800, Math.min(1800, b.vy)); b.va = b.vx * .004; grab = null; cv.classList.remove("is-grab"); }
    cv.addEventListener("pointerup", drop); cv.addEventListener("pointercancel", drop); cv.addEventListener("lostpointercapture", drop);
    el.querySelector(".sink-tools").addEventListener("click", function (e) {
      var b = e.target.closest("[data-sk]"); if (!b) return;
      if (b.dataset.sk === "wave") { for (var i = 0; i < N * .25; i++) cols[i].v -= 260 * (1 - i / (N * .25)); bodies.forEach(function (o) { o.vx += 120; }); }
      else { bodies.forEach(function (o, k) { o.x = W * (.15 + k * .17); o.y = -o.h - k * 50; o.vx = (Math.random() - .5) * 80; o.vy = 0; o.va = (Math.random() - .5) * 3; }); }
      if (reduce) { for (var s = 0; s < 120; s++) step(1 / 60); draw(0); }
    });
    document.addEventListener("be-theme", colours);

    function stop() { alive = false; cancelAnimationFrame(raf); document.removeEventListener("be-theme", colours); }
    size();
    if (reduce) {   // settle once and draw a still picture; buttons still work
      for (var s = 0; s < 400; s++) step(1 / 60);
      draw(0);
      addEventListener("resize", function () { if (!el.isConnected) return; size(); draw(0); });
    } else raf = requestAnimationFrame(frame);
    stop.state = function () { return { bodies: bodies, level: LEVEL, w: W, h: H }; };   // for checks
    return stop;
  };
  /* the static 404.html (wrong web address) starts itself; the app calls BE_sink for wrong #/ links */
  var auto = document.getElementById("nfSinkStatic");
  if (auto) window.BE_sink(auto, location.pathname + location.search);
})();
