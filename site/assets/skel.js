/* Skeleton loaders: grey shapes in the layout of the page that is coming, shown instead of "Loading…" text.
   BE_skel(kind, label) returns HTML. Kinds: library, topic, list, doc, chart, question, plan. */
(function () {
  function b(w, h, r, extra) { return '<span class="sk" style="width:' + w + ';height:' + h + 'px' + (r ? ';border-radius:' + r : '') + (extra || '') + '"></span>'; }
  function rows(n) {
    var h = '';
    for (var i = 0; i < n; i++) h += '<div class="sk-trow">' + b('42px', 42, '12px') + '<span class="sk-col">' + b((52 + (i * 17) % 34) + '%', 14) + b((28 + (i * 11) % 22) + '%', 11) + '</span></div>';
    return '<div class="sk-tlist">' + h + '</div>';
  }
  function lines(n, from) {
    var h = '';
    for (var i = 0; i < n; i++) h += b((i % 4 === 3 ? 62 : 92 + (i * 7) % 8) + '%', 13, '6px', ';display:block;margin-top:12px');
    return h;
  }
  function head(t, s) { return '<div class="sk-head">' + b(t || '260px', 34, '10px') + b(s || '180px', 14, '6px', ';margin-top:12px') + '</div>'; }
  var K = {
    library: function () {
      var cards = '';
      for (var i = 0; i < 5; i++) cards += '<div class="panel sk-card">' + b('44px', 44, '12px') + '<span style="flex:1"></span>' + b('58%', 18) + b('34%', 12, '6px', ';margin-top:8px') + b('76%', 12, '6px', ';margin-top:14px') + '</div>';
      return b('100%', 56, '14px', ';display:block') +
        '<div class="sk-split" style="margin-top:44px">' + b('210px', 34, '10px') + b('172px', 45, '999px') + '</div>' +
        '<div class="subjects">' + cards + '</div>' +
        '<div style="margin-top:48px">' + head('230px', '150px') + '</div>' + b('100%', 41, '12px', ';display:block;margin-top:28px') + rows(6);
    },
    topic: function () { return head('62%', '40%') + '<div class="sk-split" style="margin-top:28px;justify-content:flex-start;gap:10px">' + b('120px', 38, '999px') + b('140px', 38, '999px') + b('120px', 38, '999px') + '</div>' + rows(8); },
    list: function () { return head() + rows(6); },
    doc: function () { return '<div style="max-width:760px">' + head('70%', '30%') + '<div style="margin-top:28px">' + lines(6) + '</div>' + b('100%', 180, '16px', ';display:block;margin-top:28px') + '<div style="margin-top:16px">' + lines(5) + '</div></div>'; },
    chart: function () {
      var bars = '';
      for (var i = 0; i < 8; i++) bars += b('100%', 40 + (i * 37) % 120, '8px 8px 0 0', ';align-self:end');
      return head() + '<div class="panel sk-panel"><div class="sk-bars">' + bars + '</div></div><div class="panel sk-panel">' + lines(4) + '</div>';
    },
    question: function () { return '<div class="sk-qbox">' + b('100%', 300, '12px', ';display:block') + '</div><div class="sk-opts">' + b('100%', 52, '14px') + b('100%', 52, '14px') + b('100%', 52, '14px') + b('100%', 52, '14px') + '</div>'; },
    plan: function () { return '<div class="sk-split" style="justify-content:flex-start;gap:12px">' + b('31%', 96, '16px') + b('31%', 96, '16px') + b('31%', 96, '16px') + '</div>' + rows(4); }
  };
  /* wrapped: the whole page; bare (inner=true): only the shapes, for a box inside a page that is already drawn */
  /* on localhost only: ?slow=3 holds loaded content back 3 seconds, so the skeletons can be seen (local files load in milliseconds) */
  var hold = 0;
  try { if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) hold = Math.min(10, +(/[?&]slow=(\d+)/.exec(location.search) || [0, 0])[1]) * 1000; } catch (e) {}
  if (hold && window.fetch) {   // localhost ?slow=N: every data file the site fetches arrives N seconds late, so each loading state can be checked
    var realFetch = window.fetch.bind(window);
    window.fetch = function (u, o) { return realFetch(u, o).then(function (r) { return /\/assets\//.test(String(u && u.url || u)) ? new Promise(function (ok) { setTimeout(function () { ok(r); }, hold); }) : r; }); };
  }
  window.BE_hold = function (v) { return hold ? new Promise(function (r) { setTimeout(function () { r(v); }, hold); }) : Promise.resolve(v); };
  /* a button that is working: keeps its words and its width, shows a small spinner, can't be pressed twice */
  window.BE_busy = function (btn, on) {
    if (!btn) return;
    if (on) { btn.style.minWidth = btn.offsetWidth + "px"; btn.classList.add("is-busy"); btn.setAttribute("aria-busy", "true"); btn.disabled = true; }
    else { btn.classList.remove("is-busy"); btn.removeAttribute("aria-busy"); btn.style.minWidth = ""; btn.disabled = false; }
  };
  window.BE_skel = function (kind, label, inner) {
    var body = '<div class="skel" aria-busy="true" aria-live="polite"><span class="sr-only">' + (label || 'Loading…') + '</span>' + (K[kind] || K.list)() + '</div>';
    return inner ? body : '<main class="page"><div class="wrap">' + body + '</div></main>';
  };
})();
