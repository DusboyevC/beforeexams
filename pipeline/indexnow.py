"""Tell Bing (and every IndexNow search engine: Yandex, Seznam, Naver...) which pages changed, right after a Netlify deploy.
ChatGPT search and Copilot lean on Bing's index, so this gets new pages into AI answers sooner.
    python pipeline/indexnow.py            every page in site/sitemap.xml (fine after a big batch; the limit is 10,000)
    python pipeline/indexnow.py /topics/   only pages whose address contains /topics/
The key is public by design: search engines check it at https://beforexams.com/<key>.txt (site/<key>.txt)."""
import json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST, KEY = 'beforexams.com', 'fb07af9bb1ea00c26d718b594b65276c'
urls = re.findall(r'<loc>([^<]+)</loc>', open(os.path.join(ROOT, 'site', 'sitemap.xml'), encoding='utf8').read())
if len(sys.argv) > 1:
    urls = [u for u in urls if sys.argv[1] in u]
body = json.dumps({'host': HOST, 'key': KEY, 'keyLocation': f'https://{HOST}/{KEY}.txt', 'urlList': urls[:10000]}).encode()
req = urllib.request.Request('https://www.bing.com/indexnow', data=body, headers={'Content-Type': 'application/json; charset=utf-8'})
try:
    with urllib.request.urlopen(req, timeout=30) as r:
        print(r.status, 'sent', len(urls), 'pages')   # 200 or 202 = accepted
except urllib.error.HTTPError as err:
    print(err.code, err.reason, '(403 = key file not live yet: deploy first; 422 = a page is not on this host)')
