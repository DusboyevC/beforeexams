/* What a student marks while studying: years ticked as done ("done"), starred questions ("star") and multiple choice
   answers to retry ("wrong"), plus recently opened items. Kept on this device, and in the student's account
   (Supabase table user_marks) when signed in, so it follows them to other devices. */
(function () {
  var KINDS = ["done", "star", "wrong", "day", "session"], KEY = "be-marks", RKEY = "be-recent", MAX = { done: 3000, star: 1000, wrong: 600, day: 800, session: 40 };   // session: a practice round, saved as it goes so it can be continued
  var local = read(), uid = null, listeners = [];
  function read() {
    var v = {};
    try { v = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
    KINDS.forEach(function (k) { if (!v[k] || typeof v[k] !== "object") v[k] = {}; });
    return v;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(local)); } catch (e) {} }
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
  function auth() { return window.BE_auth && window.BE_auth.enabled && window.BE_auth.user() ? window.BE_auth : null; }
  function remote(fn) { var a = auth(); if (!a) return; try { var q = fn(a.db("user_marks")); if (q && q.then) q.then(function () {}, function () {}); } catch (e) {} }
  function trim(kind) {
    var keys = Object.keys(local[kind]);
    if (keys.length <= MAX[kind]) return;
    keys.sort(function (a, b) { return local[kind][a].t - local[kind][b].t; }).slice(0, keys.length - MAX[kind]).forEach(function (k) { delete local[kind][k]; });
  }

  /* signed in: fetch the account's marks, add any made on this device before signing in */
  function sync() {
    var a = auth(), u = a && a.user();
    if (!u) { if (uid) { uid = null; local = read(); KINDS.forEach(function (k) { local[k] = {}; }); save(); emit(); } return; }   // signed out: this device forgets the account's marks
    if (uid === u.id) return;
    uid = u.id;
    a.db("user_marks").select("kind,key,data,created_at").limit(5000).then(function (r) {
      if (r.error || uid !== u.id) return;   // table not set up yet: keep using this device only
      var have = {}, up = [];
      (r.data || []).forEach(function (m) {
        if (KINDS.indexOf(m.kind) < 0) return;
        have[m.kind + "|" + m.key] = 1;
        local[m.kind][m.key] = { d: m.data || {}, t: Date.parse(m.created_at) || Date.now() };
      });
      KINDS.forEach(function (k) { Object.keys(local[k]).forEach(function (key) { if (!have[k + "|" + key]) up.push({ kind: k, key: key, data: local[k][key].d || {} }); }); });
      var days = up.filter(function (m) { return m.kind === "day"; }), sess = up.filter(function (m) { return m.kind === "session"; }), rest = up.filter(function (m) { return m.kind !== "day" && m.kind !== "session"; });   // days go on their own, so an account without the day kind yet still saves the rest
      if (rest.length) remote(function (t) { return t.upsert(rest); });
      if (days.length) remote(function (t) { return t.upsert(days); });
      if (sess.length) remote(function (t) { return t.upsert(sess); });   // on their own too, for accounts without the session kind yet
      save(); emit();
    }, function () {});
  }

  var M = {
    has: function (kind, key) { return Boolean(local[kind] && local[kind][key]); },
    get: function (kind, key) { var v = local[kind] && local[kind][key]; return v ? v.d : null; },
    list: function (kind) { return Object.keys(local[kind] || {}).map(function (k) { return { key: k, d: local[kind][k].d || {}, t: local[kind][k].t }; }).sort(function (a, b) { return b.t - a.t; }); },
    count: function (kind) { return Object.keys(local[kind] || {}).length; },
    set: function (kind, key, data, quiet) {
      local[kind][key] = { d: data || {}, t: Date.now() }; trim(kind); save(); if (!quiet) emit();
      remote(function (t) { return t.upsert({ kind: kind, key: key, data: data || {} }); });
    },
    remove: function (kind, key) {
      if (!local[kind][key]) return;
      delete local[kind][key]; save(); emit();
      remote(function (t) { return t.delete().eq("kind", kind).eq("key", key); });
    },
    toggle: function (kind, key, data) {
      if (M.has(kind, key)) { M.remove(kind, key); return false; }
      M.set(kind, key, data);
      if (window.BE_nudge && (kind === "done" || kind === "star")) window.BE_nudge("mark", (kind === "done" ? "Ticked as done" : "Starred") + ". This is saved on this device only. A free account keeps it on your phone and every other device too.");
      return true;
    },
    onChange: function (f) { listeners.push(f); },
    /* recently opened topics and papers: this device only */
    visit: function (item) {
      try {
        var g = item.group || item.href, list = JSON.parse(localStorage.getItem(RKEY) || "[]").filter(function (x) { return x && x.href !== item.href && (x.group || x.href) !== g; });   // one entry per topic or paper
        list.unshift({ href: item.href, title: item.title, sub: item.sub, subject: item.subject, group: g, t: Date.now() });
        localStorage.setItem(RKEY, JSON.stringify(list.slice(0, 8)));
      } catch (e) {}
    },
    recent: function () { try { return JSON.parse(localStorage.getItem(RKEY) || "[]").filter(function (x) { return x && x.href; }); } catch (e) { return []; } }
  };
  /* a day counts as active the first time the student taps, clicks or types on the site that day */
  function dayKey() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function touch() { var k = dayKey(); if (!M.has("day", k)) M.set("day", k, {}, true); }   // quiet: no page redraw for this
  ["pointerdown", "keydown"].forEach(function (ev) { document.addEventListener(ev, touch, { passive: true, capture: true }); });
  window.BE_marks = M;
  if (window.BE_auth) { window.BE_auth.onChange(sync); if (window.BE_auth.ready) window.BE_auth.ready.then(sync, function () {}); }
})();
