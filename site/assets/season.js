/* New Year season, 13 November to 10 January. Dark theme only, snow falling over the whole site in three depths
   (soft far flakes, bigger near crystals, gentle wind), and snow resting on the logo, headings and cards.
   Switches itself on and off by date; on localhost, ?season=ny previews it any day. */
(function () {
  var d = new Date(), m = d.getMonth(), day = d.getDate();
  var on = (m === 10 && day >= 13) || m === 11 || (m === 0 && day <= 10);
  try { if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]season=ny\b/.test(location.search)) on = true; } catch (e) {}
  window.BE_season = { active: on };
  if (!on) return;
  var root = document.documentElement;
  root.classList.add("ny");   // since 2.9 the season works in both themes; in light the flakes are a soft winter blue
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- snow resting on things ---------- */
  var DRIFT_SEL = ".subject-card, .section-head, .ny-card, .topic-years, .feat:first-child";   // only the big cards: snow on everything looks cluttered
  function cover(scope) {
    (scope || document).querySelectorAll(DRIFT_SEL).forEach(function (el) {
      if (el.querySelector(":scope > .ny-drift")) return;
      var s = document.createElement("span"); s.className = "ny-drift"; s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--seed", ((el.className.length * 13) % 9) * 41 + "px");
      el.classList.add("ny-drifted"); el.insertBefore(s, el.firstChild);
    });
    document.querySelectorAll(".brand svg").forEach(function (svg) {
      if (svg.querySelector(".ny-cap")) return;
      var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("class", "ny-cap"); p.setAttribute("fill", "#fff");
      p.setAttribute("d", "M4.6 6.2 C4.6 3.6 6 2.6 8 2.6 H25.6 C27.8 2.6 29 3.8 29 5.6 C28 6.6 26.8 5.2 25.6 6.4 C24.2 7.6 22.6 5.6 21 6.6 C19.2 7.8 17.4 5.6 15.4 6.8 C13.6 7.8 11.6 5.8 9.8 6.8 C8 7.8 6.2 5.6 4.6 6.2 Z");
      svg.appendChild(p);
    });
  }

  /* ---------- falling snow ---------- */
  var canvas, ctx, flakes = [], sprites = [], running = false, W = 0, H = 0, dpr = 1, wind = 0, windTo = 0, t0 = 0;
  function off() { return store("be-snow-off") === "1"; }
  function sprite(r, crystal) {   // drawn once per theme, then stamped every frame
    var c = document.createElement("canvas"), s = Math.ceil(r * 4); c.width = c.height = s;
    var g = c.getContext("2d"), m = s / 2, lite = !root.classList.contains("dark");
    var rgb = lite ? "120,160,205" : "255,255,255";   // white snow can't be seen on a light page
    if (!crystal) {
      var gr = g.createRadialGradient(m, m, 0, m, m, r * 1.6); gr.addColorStop(0, "rgba(" + rgb + ",1)"); gr.addColorStop(.45, "rgba(" + rgb + ",.8)"); gr.addColorStop(1, "rgba(" + rgb + ",0)");
      g.fillStyle = gr; g.beginPath(); g.arc(m, m, r * 1.6, 0, 6.283); g.fill();
    } else {
      g.strokeStyle = "rgba(" + rgb + ",.95)"; g.lineWidth = Math.max(1, r / 5); g.lineCap = "round"; g.translate(m, m);
      for (var i = 0; i < 6; i++) {
        g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 1.7);
        g.moveTo(0, -r * .9); g.lineTo(r * .45, -r * 1.25); g.moveTo(0, -r * .9); g.lineTo(-r * .45, -r * 1.25); g.stroke();
      }
      g.fillStyle = "rgb(" + rgb + ")"; g.beginPath(); g.arc(0, 0, r / 4, 0, 6.283); g.fill();
    }
    return c;
  }
  function makeSprites() { sprites = [sprite(6, false), sprite(8, false), sprite(10, true), sprite(12, true)]; sprites[2].crystal = sprites[3].crystal = true; }
  document.addEventListener("be-theme", function () {   // re-colour the flakes in place when the theme flips
    if (!canvas) return; var old = sprites; makeSprites();
    flakes.forEach(function (f) { var k = old.indexOf(f.s); if (k >= 0) f.s = sprites[k]; });
    if (!running && reduce) { running = true; tick(performance.now()); running = false; }
  });
  function size() { dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + "px"; canvas.style.height = H + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function seed() {
    flakes = [];
    var phone = W < 700, n = phone ? 45 : 130;   // fewer on phones: the screen is small and text stays readable
    for (var i = 0; i < n; i++) {
      var z = Math.random();   // 0 far ... 1 near
      var layer = z < .55 ? 0 : z < .88 ? 1 : 2;
      flakes.push({ x: Math.random() * W, y: Math.random() * H, z: z, s: layer === 0 ? sprites[0] : layer === 1 ? sprites[1] : sprites[2 + (i % 2)],
        size: [5, 9, 18][layer] * (.7 + Math.random() * .6), v: [.35, .7, 1.15][layer] * (.75 + Math.random() * .5), sway: Math.random() * 6.283, sw: .4 + Math.random() * .8,
        rot: Math.random() * 6.283, vr: (Math.random() - .5) * .02, a: [.45, .75, .9][layer] });
    }
  }
  /* the snow belongs to the page: scrolling down slides the flakes up past you, near ones faster than far ones */
  var lastY = window.scrollY || 0, scrollDy = 0;
  addEventListener("scroll", function () { var y = window.scrollY || 0; scrollDy += y - lastY; lastY = y; }, { passive: true });
  function tick(now) {
    if (!running) return;
    var dt = Math.min(50, now - (t0 || now)); t0 = now;
    var dy = Math.max(-H, Math.min(H, scrollDy)); scrollDy = 0;
    if (dy) for (var j = 0; j < flakes.length; j++) {
      var g = flakes[j]; g.y -= dy * (.55 + g.z * .6);
      if (g.y < -20) { g.y += H + 40; g.x = Math.random() * W; } else if (g.y > H + 20) { g.y -= H + 40; g.x = Math.random() * W; }
    }
    if (Math.random() < .004) windTo = (Math.random() - .5) * 1.4;   // gusts come and go
    wind += (windTo - wind) * .01;
    ctx.clearRect(0, 0, W, H);
    var lite = !root.classList.contains("dark");
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i], k = dt / 16.7;
      f.y += f.v * k; f.sway += .012 * f.sw * k; f.x += (Math.sin(f.sway) * .5 + wind * (.4 + f.z)) * k; f.rot += f.vr * k;
      if (f.y > H + 20) { f.y = -20; f.x = Math.random() * W; }
      if (f.x > W + 20) f.x = -20; else if (f.x < -20) f.x = W + 20;
      ctx.globalAlpha = lite ? f.a * .62 : f.a;   // softer on a light page, so text stays easy to read
      if (f.s.crystal) { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.drawImage(f.s, -f.size / 2, -f.size / 2, f.size, f.size); ctx.restore(); }
      else ctx.drawImage(f.s, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  }
  function play() { if (running || off() || !canvas || document.hidden) return; running = true; t0 = 0; requestAnimationFrame(tick); }
  function stop() { running = false; if (ctx) ctx.clearRect(0, 0, W, H); }
  function mountSnow() {
    if (canvas) return;
    makeSprites();
    canvas = document.createElement("canvas"); canvas.className = "ny-snowfall"; canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas); ctx = canvas.getContext("2d"); size(); seed();
    addEventListener("resize", function () { var w = W; size(); if (Math.abs(w - W) > 80) seed(); });
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : play(); });
    if (reduce) { off() || (function () { seed(); flakes = flakes.slice(0, 40); running = true; tick(performance.now()); running = false; })(); return; }   // still picture for reduced motion
    play();
  }

  /* ---------- top bar: snow on/off instead of the theme button ---------- */
  function button() {
    var bar = document.querySelector(".topbar-actions");
    if (!bar || document.getElementById("snowBtn") || !window.BE_dotSwitch) return;
    var b = window.BE_dotSwitch({ id: "snowBtn", scene: true, label: ["Turn snow off", "Turn snow on"], pics: { on: "flake", off: "drift" },
      get: function () { return !off(); },
      set: function (on) { if (on) { store("be-snow-off", null); root.classList.remove("ny-calm"); play(); } else { store("be-snow-off", "1"); stop(); root.classList.add("ny-calm"); } },
      tone: { on: "#9ad0ff", off: "#8a949c" } });
    b.classList.add("snow-dots");
    bar.appendChild(b);
    if (off()) root.classList.add("ny-calm");
  }

  function bank() {   // a snow bank resting along the bottom of the home animation
    var host = document.querySelector(".cine-sticky"); if (!host || host.querySelector(".ny-bank")) return;
    var b = document.createElement("div"); b.className = "ny-bank"; b.setAttribute("aria-hidden", "true"); host.appendChild(b);
  }
  function start() {
    button(); cover(); bank(); mountSnow();
    var app = document.getElementById("app");
    if (app && "MutationObserver" in window) new MutationObserver(function () { cover(app); }).observe(app, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
