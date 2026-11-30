"""Page where each question starts in every past paper (question paper PDF).  python qpages.py [subject key]...
Adds the start page as a 4th value to each row of site/assets/qmap/<key>.json: [question, marks, [topics], page]."""
import json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import pypdfium2 as P

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
LIB = os.path.join(ROOT, 'site', 'assets', 'library.json')
QMAP = os.path.join(ROOT, 'site', 'assets', 'qmap')


def starts(path, wanted):
    """{question: page} for the question numbers in `wanted`, found as a number at the left margin, in order."""
    d = P.PdfDocument(path)
    found, want = {}, sorted(wanted)
    k = 0
    try:
        for i in range(1, len(d)):   # page 1 is the cover
            if k >= len(want):
                break
            pg = d[i]; tp = pg.get_textpage(); n = tp.count_chars()
            lines = {}
            for c in range(n):
                ch = tp.get_text_range(c, 1)
                if not ch.strip():
                    continue
                l, b, r, t = tp.get_charbox(c)
                y = round((b + t) / 2 / 3)   # chars on one line share y within ~3 pt
                lines.setdefault(y, []).append((l, ch))
            heads = []
            for y, cs in lines.items():
                cs.sort()
                if cs[0][0] > 80:
                    continue
                s = ''.join(ch for _, ch in cs[:6])
                m = re.match(r'(\d{1,2})(?!\d)', s)
                if m:
                    heads.append((-y, int(m[1])))
            for _, q in sorted(heads):   # next question, allowing a skip of up to two whose number isn't readable text
                if q in want and q not in found and (q <= want[0] + 1 if not found else max(found) < q <= max(found) + 3):
                    found[q] = i + 1; k = len(found)
    finally:
        d.close()
    return found


def job(a):
    pid, path, qs = a
    try:
        return pid, starts(os.path.join(HOST, path.lstrip('/').replace('/', os.sep)), qs)
    except Exception as e:
        return pid, {}


def main(keys):
    lib = json.load(open(LIB, encoding='utf8'))
    qp = {p[0]: p[7] for p in lib['papers']}
    for f in sorted(os.listdir(QMAP)):
        key = f[:-5]
        if keys and key not in keys:
            continue
        data = json.load(open(os.path.join(QMAP, f), encoding='utf8'))
        jobs = [(pid, qp[pid], [r[0] for r in rows]) for pid, rows in data.items() if pid in qp]
        hit = tot = 0
        with ProcessPoolExecutor(max_workers=int(os.environ.get("WORKERS", max(1, (os.cpu_count() or 2) // 2)))) as ex:
            for pid, pages in ex.map(job, jobs, chunksize=4):
                for r in data[pid]:
                    del r[3:]
                    tot += 1
                    if r[0] in pages:
                        r.append(pages[r[0]]); hit += 1
        json.dump(data, open(os.path.join(QMAP, f), 'w', encoding='utf8'), separators=(',', ':'))
        print(key, f'{hit}/{tot} questions have a page', flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
