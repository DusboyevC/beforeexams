"""Write site/sw.js, the BeforeExams service worker. Run after any change to site/ (its version is a hash of the app files,
so students get the new site the next time they are online).   python build_sw.py
What it does:
  - keeps the app (index.html, every script, style, library and grade data, icons) so the site opens offline;
  - keeps question data (/assets/pages, jump, diff, qmap, tips...) as it is used, refreshed when online;
  - keeps the PDF and Supabase libraries from the CDNs after first use (exact versions, so they never change);
  - serves papers the student saved (Cache "be-files", filled by assets/offline.js) when anything asks for them;
  - pages: newest when online, the saved copy offline, else the app's start page."""
import glob, hashlib, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SITE = os.path.join(ROOT, 'site')
PAPERS = 'https://beforeexams-papers-03c3c7.pages.dev'
shell = ['/', '/index.html', '/manifest.webmanifest', '/assets/favicon.svg', '/assets/icons/icon-192.png']
shell += ['/assets/' + os.path.basename(p) for p in sorted(glob.glob(os.path.join(SITE, 'assets', '*.js')) + glob.glob(os.path.join(SITE, 'assets', '*.css')) + glob.glob(os.path.join(SITE, 'assets', '*.json')))]
h = hashlib.md5()
for u in shell:
    p = os.path.join(SITE, 'index.html') if u == '/' else os.path.join(SITE, u.strip('/').replace('/', os.sep))
    h.update(open(p, 'rb').read())
ver = h.hexdigest()[:10]

SW = r'''/* BeforeExams service worker VER (pipeline/build_sw.py): the site opens offline; papers the student saved open offline */
var SHELL = "be-shell-VER", DATA = "be-data", LIBS = "be-libs-2", FILES = "be-files", PAGES = "be-pages", NOTES = "be-notes";
var LIST = LISTJSON, PAPERS = "PAPERSURL";
self.addEventListener("install", function (e) { e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(LIST); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return (k.indexOf("be-shell-") === 0 && k !== SHELL) || k === "be-libs"; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function ranged(req, res) {   // media and PDF readers ask for byte ranges
  var m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || ""); if (!m) return res;
  return res.arrayBuffer().then(function (buf) {
    var s = m[1] ? +m[1] : 0, e = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
    return new Response(buf.slice(s, e + 1), { status: 206, headers: { "Content-Type": res.headers.get("Content-Type") || "application/octet-stream", "Content-Range": "bytes " + s + "-" + e + "/" + buf.byteLength, "Content-Length": String(e - s + 1), "Accept-Ranges": "bytes" } });
  });
}
function fresh(cacheName, req) {   // the device's copy at once, refreshed in the background
  return caches.open(cacheName).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) { if (r.ok) c.put(req, r.clone()); return r; }).catch(function () { return hit; });
      return hit || net;
    });
  });
}
function latest(cacheName, req) {   // the internet first (2.5 s at most), the device's copy when offline or slow
  return caches.open(cacheName).then(function (c) {
    var net = fetch(req).then(function (r) { if (r.ok) c.put(req, r.clone()); return r; });
    var slow = new Promise(function (ok) { setTimeout(ok, 2500); }).then(function () { return c.match(req); });
    return Promise.race([net.catch(function () { return c.match(req); }), slow.then(function (hit) { return hit || net; })])
      .then(function (r) { return r || net; });
  });
}
function kept(cacheName, req) {   // exact-version libraries and fonts: once fetched, never again
  return caches.open(cacheName).then(function (c) { return c.match(req).then(function (hit) { return hit || fetch(req).then(function (r) { if (r.ok) c.put(req, r.clone()); return r; }); }); });
}
self.addEventListener("fetch", function (e) {
  var req = e.request; if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin === PAPERS) {   // a paper: from the device if saved (signature ignored), else the internet
    var plain = url.origin + url.pathname;
    e.respondWith(caches.open(FILES).then(function (c) { return c.match(plain); }).then(function (hit) {
      if (hit) return ranged(req, hit);
      if (url.pathname.indexOf("/seq/") === 0) return kept(DATA, req);   // opening-scene frames
      return fetch(req);
    }));
    return;
  }
  if (url.origin === "https://fonts.googleapis.com") {   // font stylesheets: always try the internet first, so a failed copy is never kept forever
    e.respondWith(fetch(req).then(function (r) { if (r.ok) caches.open(LIBS).then(function (c) { c.put(req, r.clone()); }); return r; }).catch(function () { return caches.match(req); }));
    return;
  }
  if (/^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.gstatic\.com)$/.test(url.origin)) { e.respondWith(kept(LIBS, req)); return; }
  if (url.origin !== location.origin) return;   // Supabase and anything else: straight to the internet
  if (url.pathname === "/sw.js") return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then(function (r) { if (r.ok) { var copy = r.clone(); caches.open(PAGES).then(function (c) { c.put(url.pathname, copy); }); } return r; })
      .catch(function () { return caches.match(url.pathname).then(function (hit) { return hit || caches.match("/index.html"); }); }));
    return;
  }
  if (/^\/notes\/[a-z-]+\/[a-z0-9-]+\.html$/.test(url.pathname)) { e.respondWith(fresh(NOTES, req)); return; }   // revision notes: kept once read or saved, refreshed when online
  if (url.pathname.indexOf("/assets/") === 0) {
    var inShell = LIST.indexOf(url.pathname) >= 0;
    var key = url.pathname === req.url.slice(url.origin.length) ? req : new Request(url.pathname);
    e.respondWith(inShell ? latest(SHELL, key) : fresh(DATA, key));   // the app's own code: the newest copy when online, so an update shows on the first visit
    return;
  }
});
'''
open(os.path.join(SITE, 'sw.js'), 'w', encoding='utf8').write(SW.replace('VER', ver).replace('LISTJSON', json.dumps(shell)).replace('PAPERSURL', PAPERS))
print('sw.js written:', len(shell), 'app files, version', ver)
