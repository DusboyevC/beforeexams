"""Check that every multiple-choice question in the topical PDFs shows its own question: inside the first crop under each
'Paper NN · Session YYYY · Qk' label, the visible text must include the number k at the left margin, as printed in the
original paper. Uses pdfplumber, which reads text drawn inside the copied original pages.
python verify_crops.py [--root E:\\BeforeExams] [--files years|whole|both] [key ...]  ->  parts/verify_crops.json"""
import json, os, re, sys, time
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
LABEL = re.compile(rb'\(Paper \d+ \xb7 [^)]*? \xb7 Q(\d+)\) Tj')
PLACE = re.compile(rb'^q 1 0 0 1 0 (-?[\d.]+) cm (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re W n')
MCQ = ('physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology')


def check(path):
    import pdfplumber, pikepdf
    out = []
    try:
        pk = pikepdf.open(path); pl = pdfplumber.open(path)
    except Exception as e:
        return [(path, -1, 'unreadable', str(e)[:80])]
    for i, page in enumerate(pk.pages):
        c = page.obj.Contents
        b = b''.join(x.read_bytes() for x in c) if isinstance(c, pikepdf.Array) else c.read_bytes()
        want, first = [], None
        for line in b.split(b'\n'):
            m = LABEL.search(line)
            if m and b'Mark scheme' not in line: want.append([int(m[1]), line, None]); continue
            m = PLACE.match(line)
            if m and want and want[-1][2] is None:
                dy, X, Y, W, H = map(float, m.groups())
                want[-1][2] = (X, Y + dy, W, H)
        if not want: continue
        p = pl.pages[i]; ph = float(p.height)
        for n, lab, box in want:
            if not box: continue
            X, B, W, H = box
            bbox = (max(0, X), max(0, ph - (B + H)), min(float(p.width), X + W), min(ph, ph - B))
            try:
                words = p.within_bbox(bbox).extract_words()
            except Exception:
                words = []
            left = [w['text'] for w in words if w['x0'] < 80]
            ok = str(n) in left or any(w.startswith(str(n)) and len(w) <= len(str(n)) + 1 for w in left)
            if not ok:
                out.append((path, i + 1, lab.decode('latin-1').split('(')[1].split(')')[0], ' '.join(w['text'] for w in words[:14])[:120]))
    pk.close(); pl.close()
    return out


def files(lib, root, which, keys):
    fs = []
    for t in lib['topicals']:
        if t[1] not in keys or not lib['years'].get(t[0]): continue
        if which in ('whole', 'both'): fs.append(root + t[8].replace('/', os.sep))
        if which in ('years', 'both'): fs += [root + y[1].replace('/', os.sep) for y in lib['years'][t[0]]]
    return [f for f in fs if os.path.exists(f)]


if __name__ == '__main__':
    a = sys.argv[1:]
    root = a[a.index('--root') + 1] if '--root' in a else r'E:\BeforeExams'
    which = a[a.index('--files') + 1] if '--files' in a else 'both'
    outp = a[a.index('--out') + 1] if '--out' in a else os.path.join(HERE, 'verify_crops.json')
    procs = int(a[a.index('--procs') + 1]) if '--procs' in a else max(1, (os.cpu_count() or 4) - 2)
    keys = [k for k in a if k in MCQ] or list(MCQ)
    libp = os.path.join(root, 'assets', 'library.json') if os.path.exists(os.path.join(root, 'assets', 'library.json')) else os.path.join(ROOT, 'site', 'assets', 'library.json')
    lib = json.load(open(libp, encoding='utf8'))
    fs = files(lib, root, which, keys)
    print(len(fs), 'files', flush=True)
    t0, bad, done = time.time(), [], 0
    with Pool(procs) as pool:
        for r in pool.imap_unordered(check, fs, chunksize=2):
            bad += r; done += 1
            if done % 50 == 0: print(done, '/', len(fs), 'files,', len(bad), 'questions not showing their number,', f'{time.time() - t0:.0f}s', flush=True)
    json.dump(bad, open(outp, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    per = {}
    for f, *_ in bad: per[f] = per.get(f, 0) + 1
    print('done:', len(fs), 'files,', len(bad), 'questions flagged in', len(per), 'files')
    for f, n in sorted(per.items(), key=lambda kv: -kv[1])[:20]: print(f'  {n:4d}  {f[-90:]}')
