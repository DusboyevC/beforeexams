/* BeforeExams offline: install the app, save chosen papers and topical years on this device, and open them without internet.
   A saved PDF is kept in Cache Storage ("be-files") under its plain papers-host address (no signature), fetched once through
   the normal signed link. The viewer opens saved PDFs from the device (a blob), even online, so no signing is needed.
   localStorage "be-saved" lists what is saved: { id: { title, sub, href, paths, bytes, at } }. /sw.js keeps the app itself. */
(function () {
  var FILES = "be-files", REG = "be-saved";
  var ok = "caches" in window && "serviceWorker" in navigator && window.isSecureContext;
  var PAPERS = String(window.PAPERS_BASE || "").replace(/\/+$/, "");
  if (ok) {
    var hadWorker = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("/sw.js").then(function (reg) { reg.update().catch(function () {}); }).catch(function () {});
    navigator.serviceWorker.addEventListener("controllerchange", function () {   // a new version took over: show it now, once
      if (!hadWorker || window.__beReloaded) return;
      window.__beReloaded = true;
      var t = document.activeElement && document.activeElement.tagName;
      if (t === "INPUT" || t === "TEXTAREA" || (window.BE_offpack && window.BE_offpack.busy()) || /^#\/(practice|mock)\//.test(location.hash)) return;   // never interrupt typing, a download, practice or a mock
      location.reload();
    });
  }

  function list() { try { return JSON.parse(localStorage.getItem(REG) || "{}") || {}; } catch (e) { return {}; } }
  function keep(o) { try { localStorage.setItem(REG, JSON.stringify(o)); } catch (e) {} }
  function key(path) { return PAPERS + path.split("/").map(encodeURIComponent).join("/"); }   // one address per file, whatever signature it came with
  function savedPaths() { var o = {}, all = list(); Object.keys(all).forEach(function (k) { (all[k].paths || []).forEach(function (p) { o[p] = 1; }); }); return o; }
  function mb(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(1) + " GB" : b >= 104857600 ? Math.round(b / 1048576) + " MB" : b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }

  /* is this file on the device? (from the list, so it can be asked straight away) */
  function hasPath(path) { return !!savedPaths()[path]; }
  /* a blob address for a saved PDF, or null */
  var blobs = {};
  function blobUrl(path) {
    if (!ok || !hasPath(path)) return Promise.resolve(null);
    if (blobs[path]) return Promise.resolve(blobs[path]);
    return caches.open(FILES).then(function (c) { return c.match(key(path)); }).then(function (r) {
      if (!r) return null;
      return r.blob().then(function (b) { return blobs[path] = URL.createObjectURL(new Blob([b], { type: "application/pdf" })); });
    }).catch(function () { return null; });
  }

  /* save: item = { id, title, sub, href, paths: [paper paths], data: [/assets/... json the viewer needs] }
     opts (optional): { workers: files fetched at once (default 1), stop: function () { return true to stop } }.
     When stopped, what was already fetched is kept and listed with partial: true. */
  function save(item, step, opts) {
    if (!ok) return Promise.reject(new Error("unsupported"));
    opts = opts || {};
    var bytes = 0, n = 0, done = [], next = 0, stopped = false, total = item.paths.length;
    function one(c, path) {
      return c.match(key(path)).then(function (hit) {
        if (hit) return hit.blob().then(function (b) { bytes += b.size; });   // already on the device for another item
        return Promise.resolve(window.BE_auth ? window.BE_auth.signedUrl(path, PAPERS + path) : PAPERS + path).then(function (u) {
          return fetch(u, { mode: "cors" }).then(function (r) {
            if (!r.ok) throw new Error("fetch " + r.status);
            return r.blob().then(function (b) { bytes += b.size; return c.put(key(path), new Response(b, { headers: { "Content-Type": "application/pdf", "Content-Length": String(b.size) } })); });
          });
        });
      }).then(function () { done.push(path); n++; if (step) step(n, total, bytes); });
    }
    function worker(c) {
      if (opts.stop && opts.stop()) { stopped = true; return Promise.resolve(); }
      if (next >= total) return Promise.resolve();
      var path = item.paths[next++];
      return one(c, path).then(function () { return worker(c); });
    }
    return caches.open(FILES).then(function (c) {
      var w = [], k = Math.max(1, Math.min(opts.workers || 1, 8));
      for (var i = 0; i < k; i++) w.push(worker(c));
      return Promise.all(w);
    }).then(function () {
      var data = item.data || [], at = 0;
      function dw() {
        if (at >= data.length || stopped) return Promise.resolve();
        var u = data[at++];
        if (/^\/notes\//.test(u)) return fetch(u).then(function (r) {   // revision notes: kept here, whether or not the worker is running yet
          if (!r.ok) return;
          return r.blob().then(function (b) { bytes += b.size; return caches.open("be-notes").then(function (c) { return c.put(u, new Response(b, { headers: { "Content-Type": "text/html; charset=utf-8" } })); }); }).then(function () { done.push(u); });
        }).catch(function () {}).then(dw);
        return fetch(u).catch(function () {}).then(dw);   // the worker keeps these as they pass
      }
      return Promise.all([dw(), dw(), dw(), dw()]);
    }).then(function () {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      if (!done.length) return 0;
      var files = done.filter(function (p) { return !/^\/notes\//.test(p); });
      var all = list(); all[item.id] = { title: item.title, sub: item.sub || "", href: item.href, paths: stopped ? files : item.paths, notes: (item.data || []).filter(function (u) { return /^\/notes\//.test(u); }), bytes: bytes, at: Date.now(), partial: stopped || undefined }; keep(all);
      if (window.BE_admin) { window.BE_admin.track("offline_saved"); if (files.length) window.BE_admin.track("offline_files", files.length); }   // 3.41: counted for the admin page (supabase_v14.sql)
      return bytes;
    }, function (e) {   // a failure part-way: keep what arrived so it isn't fetched again, then report the error
      if (done.length) { var all = list(); all[item.id] = { title: item.title, sub: item.sub || "", href: item.href, paths: done, bytes: bytes, at: Date.now(), partial: true }; keep(all); }
      throw e;
    });
  }
  function remove(id) {
    var all = list(), it = all[id]; if (!it) return Promise.resolve();
    delete all[id]; keep(all);
    var still = savedPaths();
    var stillNotes = {}; Object.keys(all).forEach(function (k) { (all[k].notes || []).forEach(function (u) { stillNotes[u] = 1; }); });
    caches.open("be-notes").then(function (c) { (it.notes || []).forEach(function (u) { if (!stillNotes[u]) c.delete(u); }); }).catch(function () {});
    return caches.open(FILES).then(function (c) {
      return Promise.all((it.paths || []).filter(function (p) { return !still[p]; }).map(function (p) { if (blobs[p]) { URL.revokeObjectURL(blobs[p]); delete blobs[p]; } return c.delete(key(p)); }));
    });
  }
  function isSaved(id) { return !!list()[id]; }
  function removeAll() { keep({}); caches.delete("be-notes"); return caches.delete(FILES); }
  function estimate() { return navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve({}); }

  /* install button (Chrome, Edge, Android); iPhone and iPad use Share → Add to Home Screen */
  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; document.documentElement.classList.add("can-install"); });
  function install() { if (!deferred) return Promise.resolve(false); deferred.prompt(); return deferred.userChoice.then(function (c) { deferred = null; document.documentElement.classList.remove("can-install"); return c.outcome === "accepted"; }); }
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;

  window.BE_offline = { ok: ok, list: list, save: save, remove: remove, removeAll: removeAll, isSaved: isSaved, hasPath: hasPath, blobUrl: blobUrl, estimate: estimate, mb: mb, install: install, canInstall: function () { return !!deferred; }, ios: ios };
})();
