"""BeforeExams as an offline app on this computer.
Serves the site from ../site and the papers straight from E:\\BeforeExams (no internet, no account needed):
  /papers/<path>       a paper or topical PDF (and the opening scene frames in /papers/seq)
  /vendor/<file>       the PDF and font libraries the site normally loads from the internet (../local_app/vendor)
  /assets/config.js    replaced: papers come from /papers, accounts off (everything opens), offline mode on
Outside addresses in the site's pages and scripts are rewritten to the local copies on the way out.
python local_app.py [port]   (default 8130; 127.0.0.1 only). Started by local_app/BeforeExams.vbs."""
import functools, http.server, os, re, socketserver, sys, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site')
VENDOR = os.path.join(ROOT, 'local_app', 'vendor')
PAPERS = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
CONFIG = b'window.PAPERS_BASE = "/papers";\nwindow.BE_LOCAL_APP = true;   /* offline app on this computer: no accounts, papers from disk */\n'
SWAP = [
    (rb'https://cdn\.jsdelivr\.net/npm/@pdf-lib/fontkit@[\d.]+/dist/fontkit\.umd\.min\.js', b'/vendor/fontkit.umd.min.js'),
    (rb'https://cdn\.jsdelivr\.net/npm/pdf-lib@[\d.]+/dist/pdf-lib\.min\.js', b'/vendor/pdf-lib.min.js'),
    (rb'https://cdnjs\.cloudflare\.com/ajax/libs/pdf\.js/[\d.]+/pdf\.worker\.min\.js', b'/vendor/pdf.worker.min.js'),
    (rb'https://cdnjs\.cloudflare\.com/ajax/libs/pdf\.js/[\d.]+/pdf\.min\.js', b'/vendor/pdf.min.js'),
    (rb'https://cdn\.jsdelivr\.net/npm/@supabase/supabase-js@[\d.]+/dist/umd/supabase\.min\.js', b'/vendor/supabase.min.js'),
    (rb'https://fonts\.googleapis\.com/css2\?[^"\']+', b'/vendor/fonts/fonts.css'),
    (rb'https://beforeexams-papers-03c3c7\.pages\.dev', b'/papers'),   # addresses written straight into pages
]
TYPES = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.pdf': 'application/pdf',
         '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'}


class App(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def send_bytes(self, data, ctype, code=200):
        self.send_response(code)
        self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-cache'); self.end_headers()
        if self.command != 'HEAD': self.wfile.write(data)

    def file(self, path):
        ext = os.path.splitext(path)[1].lower()
        if ext in ('.js', '.css', '.html'):
            data = open(path, 'rb').read()
            for pat, rep in SWAP: data = re.sub(pat, rep, data)
            return self.send_bytes(data, TYPES[ext] + '; charset=utf-8')
        size = os.path.getsize(path)
        self.send_response(200)
        self.send_header('Content-Type', TYPES.get(ext, 'application/octet-stream')); self.send_header('Content-Length', str(size))
        self.send_header('Cache-Control', 'max-age=3600'); self.end_headers()
        if self.command == 'HEAD': return
        with open(path, 'rb') as f:
            while True:
                b = f.read(1 << 20)
                if not b: break
                self.wfile.write(b)

    def do_HEAD(self): self.do_GET()

    def do_GET(self):
        url = urllib.parse.urlparse(self.path); p = urllib.parse.unquote(url.path)
        if '..' in p: return self.send_bytes(b'bad path', 'text/plain', 400)
        if p == '/assets/config.js': return self.send_bytes(CONFIG, 'text/javascript')
        for prefix, base in (('/papers/', PAPERS), ('/vendor/', VENDOR)):
            if p.startswith(prefix):
                f = os.path.join(base, p[len(prefix):].replace('/', os.sep))
                return self.file(f) if os.path.isfile(f) else self.send_bytes(b'not found', 'text/plain', 404)
        if p == '/papers/robots.txt' or p == '/robots.txt': return self.send_bytes(b'User-agent: *\nDisallow: /\n', 'text/plain')
        f = os.path.join(SITE, p.lstrip('/').replace('/', os.sep))
        if os.path.isdir(f): f = os.path.join(f, 'index.html')
        if os.path.isfile(f): return self.file(f)
        return self.file(os.path.join(SITE, 'index.html'))   # unknown address: the app's own page


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True; allow_reuse_address = False   # a second copy must fail to start, not share the port


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8130
    Server(('127.0.0.1', port), App).serve_forever()
