"""Local preview of the site with caching turned off, so every reload shows the newest files.
python serve_local.py [port]   (default 8123), serves ../site on 127.0.0.1 only.
Sends the same security headers as Netlify (the "/*" block of site/_headers), so a too-strict rule shows up here first."""
import functools, http.server, os, sys

SITE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'site')


def site_headers():
    out, block = [], None
    for line in open(os.path.join(SITE, '_headers'), encoding='utf8'):
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        if not line[0].isspace():
            block = line.strip()
        elif block == '/*' and ':' in line:
            k, v = line.strip().split(':', 1)
            if k == 'Strict-Transport-Security':
                continue   # https only: meaningless on localhost
            out.append((k, v.strip().replace('; upgrade-insecure-requests', '')))
    return out


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        for k, v in site_headers():
            self.send_header(k, v)
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(NoCache, directory=SITE)).serve_forever()
