"""Find topical pages where a placed crop runs off the page (below the bottom, above the top or past the right edge).
python overflow_scan.py  ->  parts/overflow.json {path: [page numbers]}"""
import json, os, re, sys
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
PL = re.compile(rb'^q (?:1 0 0 1 0 (-?[\d.]+) cm )?(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re W n')


def one(path):
    import pikepdf
    sys.path.insert(0, HERE); import partcut as P
    bad = []
    try:
        with pikepdf.open(path) as pdf:
            for i, pg in enumerate(pdf.pages):
                W, H = float(pg.MediaBox[2]), float(pg.MediaBox[3])
                for line in P.stream(pg).split(b'\n'):
                    m = PL.match(line.strip())
                    if not m: continue
                    dy = float(m[1] or 0); x, y, w, h = map(float, m.groups()[1:])
                    lo, hi = y + dy, y + dy + h
                    if lo < -2 or hi > H + 2 or x + w > W + 2:
                        bad.append(i + 1); break
    except Exception as e:
        return path, None, repr(e)[:120]
    return path, bad, ''


if __name__ == '__main__':
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    paths = sorted({HOST + p.replace('/', os.sep) for t in lib['topicals'] for p in [t[8]] + [y[1] for y in lib['years'].get(t[0], [])]})
    paths = [p for p in paths if os.path.exists(p)]
    out, errs = {}, []
    with Pool(6, maxtasksperchild=50) as pool:
        for path, bad, e in pool.imap_unordered(one, paths, chunksize=8):
            if e: errs.append((path, e))
            elif bad: out[os.path.relpath(path, HOST).replace(os.sep, '/')] = bad
    json.dump(out, open(os.path.join(HERE, 'overflow.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=0)
    import collections
    print(len(paths), 'files;', len(out), 'with pages running off the edge;', sum(len(v) for v in out.values()), 'pages; errors', len(errs))
    print(collections.Counter(k.split('/')[0] for k in out).most_common())
