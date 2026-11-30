"""Question map for every past paper: which questions it has, each one's marks and the topic(s) it is filed under.
python qmap.py [subject key]...   Reads the year topical PDFs in the host folder; writes site/assets/qmap/<key>.json
as {paper id: [[question, marks, [topical ids]], ...]} so a mock can be marked question by question."""
import collections, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import pypdfium2

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
LIB = os.path.join(ROOT, 'site', 'assets', 'library.json')
OUT = os.path.join(ROOT, 'site', 'assets', 'qmap')
sys.path.insert(0, HERE)

SESS = {'M/J': 's', 'O/N': 'w', 'F/M': 'm'}
SRC = re.compile(r'(\d{4})/(\d{2})/(M/J|O/N|F/M)/(\d{2})\s+Q(\d+)')


ASSETS = os.path.join(ROOT, 'site', 'assets')


def per_question(tid, year, path):
    """{question in this file: (source text, marks)}. Sources and start pages come from the site's jump list, page
    kinds from its page map; multiple choice is 1 mark, a written question its [Total: n] or summed [n] marks."""
    rows = json.load(open(os.path.join(ASSETS, 'jump', f'{tid}-{year}.json'), encoding='utf8'))
    kinds = json.load(open(os.path.join(ASSETS, 'pages', f'{tid}.json'), encoding='utf8')).get(str(year), {}).get('p', '')
    starts = sorted(r[2] for r in rows)
    out, doc = {}, None
    try:
        for n, src, page in rows:
            i = page - 1
            if i < len(kinds) and kinds[i] == 'x':
                out[n] = (src, 1)
                continue
            nxt = min([s for s in starts if s > page] or [len(kinds) + 1])
            idx = [j for j in range(i, min(nxt - 1, len(kinds))) if kinds[j] == 'q'] or [i]
            if doc is None:
                doc = pypdfium2.PdfDocument(path)
            text = '\n'.join(doc[j].get_textpage().get_text_range() or '' for j in idx if j < len(doc))
            tot = re.findall(r'\[\s*Total\s*:?\s*(\d+)\s*\]', text, re.I)
            out[n] = (src, sum(map(int, tot)) if tot else sum(int(v) for v in re.findall(r'\[(\d{1,2})\]', text)))
    finally:
        if doc is not None:
            doc.close()
    return out


def job(args):
    tid, year, path = args
    full = os.path.join(HOST, path.lstrip('/').replace('/', os.sep))
    try:
        return tid, per_question(tid, year, full)
    except Exception as e:
        return tid, {'error': str(e)}


def main(keys):
    lib = json.load(open(LIB, encoding='utf8'))
    subj_of = {t[0]: t[1] for t in lib['topicals']}
    papers = {}
    for p in lib['papers']:
        papers[(p[2], f'{p[5]}{p[6]}', p[4], p[3] % 100)] = p
    jobs = [(tid, row[0], row[1]) for tid, rows in lib['years'].items() if not keys or subj_of.get(tid) in keys for row in rows]
    print(len(jobs), 'year files', flush=True)
    found = collections.defaultdict(lambda: collections.defaultdict(dict))   # subject -> paper id -> q -> [marks, set(tids)]
    missing, done = collections.Counter(), 0
    with ProcessPoolExecutor(max_workers=max(1, (os.cpu_count() or 2) // 2)) as ex:
        for tid, qs in ex.map(job, jobs, chunksize=8):
            done += 1
            if done % 250 == 0:
                print(done, 'of', len(jobs), flush=True)
            if 'error' in qs:
                missing['error'] += 1
                continue
            for src, mk in qs.values():
                m = SRC.search(src)
                if not m:
                    missing['no source'] += 1
                    continue
                code, comp, sess, yy, q = m[1], m[2], SESS[m[3]], int(m[4]), int(m[5])
                p = papers.get((code, comp, sess, yy))
                if not p:
                    missing['no paper'] += 1
                    continue
                cell = found[p[1]][p[0]].setdefault(q, [0, set()])
                cell[0] = max(cell[0], mk)
                cell[1].add(tid)
    os.makedirs(OUT, exist_ok=True)
    for key, by_paper in found.items():
        data = {pid: [[q, v[0], sorted(v[1])] for q, v in sorted(qs.items())] for pid, qs in by_paper.items()}
        json.dump(data, open(os.path.join(OUT, key + '.json'), 'w', encoding='utf8'), separators=(',', ':'))
        print(key, len(data), 'papers', round(os.path.getsize(os.path.join(OUT, key + '.json')) / 1024), 'KB', flush=True)
    print('skipped', dict(missing), flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
