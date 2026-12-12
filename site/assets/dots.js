/* Dot-matrix switches (the "Dot Matrix" toggle from the owner's video): a glowing knob made of a 9 x 9 grid of dots.
   On every flip the dots scatter, then snap into the new picture, while the knob slides across.
   BE_dotSwitch({ id, label: [labelWhenOn, labelWhenOff], pics: { on: name, off: name }, get(), set(on), tone: { on, off } })
   Pictures: sun, moon, flake, drift. Light on the GPU: about 50 small SVG circles, CSS transitions, nothing per frame. */
(function () {
  var N = 9, C = 4;   // grid size and centre
  function inside(f) { var out = []; for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (f(x - C, y - C)) out.push(y * N + x); return out; }
  var PICS = {
    sun: inside(function (x, y) { var r = Math.hypot(x, y); if (r <= 1.6) return true; if (r < 2.9 || r > 4.1) return false; return x === 0 || y === 0 || Math.abs(x) === Math.abs(y); }),
    moon: inside(function (x, y) { return Math.hypot(x, y) <= 3.4 && Math.hypot(x - 1.9, y + 1.3) > 2.7; }),
    flake: inside(function (x, y) { var ax = Math.abs(x), ay = Math.abs(y); if (x === 0 || y === 0) return Math.max(ax, ay) <= 4; if (ax === ay) return ax <= 3; return (ax === 1 && ay === 3) || (ax === 3 && ay === 1); }),
    drift: inside(function (x, y) { return (y === 3 && Math.abs(x) <= 4) || (y === 2 && Math.abs(x) <= 2) || (x === -2 && y === -2) || (x === 2 && y === -3) || (x === 0 && y === -1); }),
    /* the cute versions, shown while the pointer is on the switch: a smiling sun, a sleepy moon, a winking face */
    sunface: inside(function (x, y) {   // round face, two eyes, a curved smile, short rays
      var r = Math.hypot(x, y);
      if (r <= 2.9) { var hole = { "-1,-1": 1, "1,-1": 1, "-2,1": 1, "-1,2": 1, "0,2": 1, "1,2": 1, "2,1": 1 }; return !hole[x + "," + y]; }
      return r > 3.5 && r < 4.3 && (x === 0 || y === 0 || Math.abs(x) === Math.abs(y));
    }),
    moonface: inside(function (x, y) { if (Math.hypot(x, y) > 3.6) return false; if (y === -1 && (x === -2 || x === -1 || x === 1 || x === 2)) return false; if (y === 2 && Math.abs(x) <= 1) return false; return true; }),
    flakeface: inside(function (x, y) { var ax = Math.abs(x), ay = Math.abs(y); if (x === 0 || y === 0) return Math.max(ax, ay) <= 4 && !(y === 0 && ax === 1); if (ax === ay) return ax <= 3 && !(ax === 1); return false; }),
    driftface: inside(function (x, y) { return (y === 3 && Math.abs(x) <= 4) || (y === 2 && Math.abs(x) <= 3) || (y === 1 && Math.abs(x) <= 1); })
  };
  var SP = 2.5;   // px between dots inside the knob's 24px viewBox
  /* the snow-globe track: a little winter night in dots, pine trees, a snow bank and dot snow falling (CSS animates it) */
  /* the snow-globe world, in pixels (rounded squares on a 2-unit grid, 39 x 18 cells): a cottage with a lit window and
     chimney smoke, snowy pines, a moon, stars and falling snow. Drawn once; used in the track and, magnified, in the lens. */
  function village() {
    var g = '', x, y;
    function p(cx, cy, cls) { g += '<rect class="' + cls + '" x="' + (cx * 2 + .15) + '" y="' + (cy * 2 + .15) + '" width="1.7" height="1.7" rx=".45"/>'; }
    for (y = 15; y <= 17; y++) for (x = 0; x < 39; x++) p(x, y, (x * 3 + y) % 7 ? "gv-snow" : "gv-snow2");   // snowy ground
    function pine(cx, top, rows) {
      for (var r = 0; r < rows; r++) { var half = Math.floor(r / 1.5); for (var k = -half; k <= half; k++) p(cx + k, top + r, r === 0 || (Math.abs(k) === half && r % 2 === 0) ? "gv-tcap" : (k + r) % 2 ? "gv-tree" : "gv-tree2"); }
      p(cx, top + rows, "gv-trunk");
    }
    pine(5, 8, 6); pine(11, 10, 4); pine(31, 8, 6); pine(36, 10, 4);
    for (y = 10; y <= 14; y++) for (x = 16; x <= 23; x++) p(x, y, y >= 12 && (x === 18 || x === 19) ? "gv-door" : (y === 11 || y === 12) && (x === 21 || x === 22) ? "gv-win" : "gv-wall");
    [[6, 18, 21], [7, 17, 22], [8, 16, 23], [9, 15, 24]].forEach(function (r) { for (x = r[1]; x <= r[2]; x++) p(x, r[0], r[0] === 6 || x === r[1] || x === r[2] ? "gv-cap" : "gv-roof"); });
    p(22, 5, "gv-chim"); p(22, 4, "gv-cap");
    [[22, 3], [23, 2], [23, 1]].forEach(function (s, i) { g += '<rect class="gv-smoke" x="' + (s[0] * 2 + .3) + '" y="' + (s[1] * 2 + .3) + '" width="1.4" height="1.4" rx=".7" style="--i:' + i + '"/>'; });
    [[33, 1], [34, 1], [32, 2], [33, 2], [34, 2], [35, 2], [33, 3], [34, 3]].forEach(function (m) { p(m[0], m[1], "gv-moon"); });
    [[3, 2], [9, 1], [14, 3], [27, 1], [38, 4], [19, 2], [29, 4]].forEach(function (s, i) { g += '<rect class="gv-star" x="' + (s[0] * 2 + .55) + '" y="' + (s[1] * 2 + .55) + '" width="1" height="1" style="--i:' + i + '"/>'; });
    return g;
  }
  function fallSnow(n, w) { var g = ''; for (var i = 0; i < n; i++) g += '<circle class="gv-fall" cx="' + (2 + (i * 37) % (w - 4)) + '" cy="-2" r="' + (i % 3 ? .7 : .95) + '" style="--t:' + (2.4 + (i % 5) * .5) + 's;--w:' + (-.7 * (i % 6)) + 's;--x:' + (i % 2 ? 2 : -2) + 'px"/>'; return g; }
  function globe() {   // track scene + the lens that sits inside the knob
    var world = village();
    return {
      track: '<svg class="dot-scene gv" viewBox="0 0 78 36" preserveAspectRatio="none">' + world + fallSnow(14, 78) + '</svg>',
      lens: '<span class="globe-lens"><svg class="gv gv-big" viewBox="0 0 78 36" preserveAspectRatio="none">' + world + '</svg><svg class="globe-swirl" viewBox="0 0 30 30">' + fallSnow(10, 30) +
        [[6, 25], [10, 26.5], [15, 27], [20, 26.5], [24, 25], [12, 25], [18, 25]].map(function (s) { return '<circle class="gv-settled" cx="' + s[0] + '" cy="' + s[1] + '" r="1"/>'; }).join("") + '</svg><span class="globe-shine"></span></span>' +
        '<span class="globe-tree">' + treeIcon() + '</span>'   // phones show just this little tree instead of the cropped village
    };
  }
  /* a New Year tree in the same dot grid as the other switch pictures: a gold star, three tiers, a trunk */
  function treeIcon() {
    var g = '', star = '';
    for (var i = 0; i < N * N; i++) {
      var x = i % N - C, y = Math.floor(i / N) - C;
      if (!(y === -4 && x === 0 || y === -3 && x === 0 || y === -2 && x >= -1 && x <= 1 || y === -1 && x >= -1 && x <= 1 ||
            y === 0 && x >= -2 && x <= 2 || y === 1 && x >= -2 && x <= 2 || y === 2 && x >= -3 && x <= 3 ||
            y === 3 && x >= -3 && x <= 3 || y === 4 && x === 0)) continue;
      var c = '<circle cx="' + (12 + x * SP) + '" cy="' + (12 + y * SP) + '" r="1.12"/>';
      if (y === -4) star = c.replace("<circle", '<circle class="gt-star"'); else g += c;
    }
    return '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true">' + star + g + '</svg>';
  }
  function scene() {
    var g = '<svg class="dot-scene" viewBox="0 0 76 36" preserveAspectRatio="xMidYMax slice">', i, x, y;
    function d(cx, cy, cls, r) { g += '<circle class="' + cls + '" cx="' + cx + '" cy="' + cy + '" r="' + (r || .95) + '"/>'; }
    [[10, 5], [22, 6], [56, 5], [68, 6]].forEach(function (t) {   // pine trees: rows of dots, wider toward the bottom
      var tx = t[0], h = t[1];
      for (y = 0; y < h; y++) for (x = -Math.floor(y / 1.4); x <= Math.floor(y / 1.4); x++) d(tx + x * 2.3, 31 - (h - y) * 2.5, "tree", 1.05);
      d(tx, 31.5, "trunk", 1.05);
      d(tx, 31 - h * 2.5 - .6, "star", .9);
    });
    for (x = 2; x < 76; x += 2.6) d(x, 33.6, "bank", 1.05);   // the snow bank along the bottom
    for (i = 0; i < 16; i++) g += '<circle class="flake" cx="' + (3 + (i * 37) % 72) + '" cy="-2" r="' + (i % 3 ? .8 : 1.05) + '" style="--t:' + (2.2 + (i % 5) * .45) + 's;--w:' + (-.8 * (i % 4)) + 's;--x:' + ((i % 2 ? 2 : -2)) + 'px"/>';
    return g + '</svg>';
  }
  function build(opt) {
    var b = document.createElement("button"); b.type = "button"; b.id = opt.id; b.className = "dot-switch";
    var dots = "";
    for (var i = 0; i < N * N; i++) dots += '<circle r="1.12" cx="' + (12 + (i % N - C) * SP) + '" cy="' + (12 + (Math.floor(i / N) - C) * SP) + '"/>';
    if (opt.scene) b.classList.add("is-globe");
    var gl = opt.scene ? globe() : null;
    b.innerHTML = '<span class="dot-track" aria-hidden="true">' + (gl ? gl.track : '') + '<span class="dot-knob">' + (gl ? gl.lens : '') + '<svg viewBox="0 0 24 24" width="100%" height="100%">' + dots + '</svg></span></span><span class="sr-only"></span>';
    var circles = [].slice.call(b.querySelectorAll(".dot-knob > svg circle")), timer = 0, cute = false;   // only the knob's own dots, not the globe scene or the tree
    function paint(animate) {
      var on = opt.get(), name = on ? opt.pics.on : opt.pics.off, pic = PICS[cute && PICS[name + "face"] ? name + "face" : name], set = {};
      pic.forEach(function (k) { set[k] = 1; });
      b.setAttribute("aria-pressed", String(on));
      var label = on ? opt.label[0] : opt.label[1]; b.title = label; b.setAttribute("aria-label", label); b.lastChild.textContent = label;
      b.classList.toggle("is-on", on); b.style.setProperty("--tone", on ? opt.tone.on : opt.tone.off);
      clearTimeout(timer);
      var calm = !animate || matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!calm) circles.forEach(function (c) {   // scatter first
        var a = Math.random() * 6.283, d = 3 + Math.random() * 7;
        c.style.transitionDelay = "0ms"; c.style.transform = "translate(" + (Math.cos(a) * d).toFixed(1) + "px," + (Math.sin(a) * d).toFixed(1) + "px)";
        c.style.opacity = Math.random() < .55 ? ".9" : "0";
      });
      timer = setTimeout(function () {   // then each dot finds its place, the middle ones first
        circles.forEach(function (c, i) {
          var x = i % N - C, y = Math.floor(i / N) - C;
          c.style.transitionDelay = calm ? "0ms" : Math.round(Math.hypot(x, y) * 28 + Math.random() * 60) + "ms";
          c.style.transform = set[i] ? "none" : "scale(.2)"; c.style.opacity = set[i] ? "1" : "0";
        });
      }, calm ? 0 : 170);
    }
    b.addEventListener("click", function () { opt.set(!opt.get()); paint(true); b.classList.remove("is-pop"); void b.offsetWidth; b.classList.add("is-pop"); });
    /* point at it and the picture turns into a little face (no scatter, the dots just hop) */
    var winkT = 0;
    b.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse") return; cute = true; b.classList.add("is-cute"); paint(false);
      clearTimeout(winkT); winkT = setTimeout(function () {   // the sun winks once
        if (!cute || opt.get() !== false || opt.pics.off !== "sun") return;
        var eye = circles[(C - 1) * N + (C - 1)]; eye.style.transitionDelay = "0ms"; eye.style.opacity = "1"; eye.style.transform = "scaleY(.35)";
        setTimeout(function () { if (cute) { eye.style.opacity = "0"; eye.style.transform = "scale(.2)"; } }, 260);
      }, 650);
    });
    b.addEventListener("pointerleave", function () { if (!cute) return; cute = false; b.classList.remove("is-cute"); paint(false); });
    paint(false);
    b.repaint = paint;
    return b;
  }
  window.BE_dotSwitch = build;

  /* dot-matrix glyphs for buttons: a 5 x 7 LED font. BE_dotGlyph("A") returns an SVG string; CSS (.dg) lights the dots,
     and on hover / press the unlit dots fade while the lit ones pulse into place. */
  var FONT = {
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
    ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
    x: ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
    "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"]
  };
  window.BE_dotGlyph = function (ch, size) {
    var rows = FONT[ch]; if (!rows) return "";
    var s = size || 18, out = '<svg class="dg" viewBox="0 0 10 14" width="' + Math.round(s * 10 / 14) + '" height="' + s + '" aria-hidden="true">';
    for (var y = 0; y < 7; y++) for (var x = 0; x < 5; x++) {
      var on = rows[y].charAt(x) === "1";
      out += '<circle class="' + (on ? "on" : "off") + '" cx="' + (1 + x * 2) + '" cy="' + (1 + y * 2) + '" r=".78" style="--i:' + (x + y) + '"/>';
    }
    return out + "</svg>";
  };
})();
