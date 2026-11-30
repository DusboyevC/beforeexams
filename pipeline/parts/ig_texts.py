"""Question text for subjects whose text files were lost (IGCSE): read it back from the built topical year PDFs.
A question's text is the visible words between its 'Question N' label and its mark scheme label (or the next label).
Writes parts/texts_<key>.json = {label: text}. python ig_texts.py ig-physics ig-chemistry ig-biology ig-maths"""
import json, os, re, sys
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)
CODES = {'ig-physics': '0625', 'ig-chemistry': '0620', 'ig-biology': '0610', 'ig-maths': '0580', 'ig-cs': '0478'}
SESN = {'Feb/March': 'F/M', 'May/June': 'M/J', 'Oct/Nov': 'O/N'}
LAB = re.compile(rb'rg 14 ([\d.]+) [\d.]+ 12 re f')


def one(job):
    key, path = job
    import pikepdf, pdfplumber
    import partcut as P
    out = {}
    try:
        with pikepdf.open(path) as pdf, pdfplumber.open(path) as pl:
            cur = None
            for pg, pp in zip(pdf.pages, pl.pages):
                b = P.stream(pg); H = float(pg.MediaBox[3])
                marks, last = [], None   # (y, kind, label)
                for line in b.split(b'\n'):
                    r = LAB.search(line)
                    if r: last = float(r[1]); continue
                    q, m, s = P.QLAB.search(line), P.MLAB.search(line), P.SUB.search(line)
                    if q and last is not None: marks.append([last, 'q', None])
                    if m and last is not None: marks.append([last, 'm', None])
                    if s and marks and marks[-1][1] == 'q':
                        pap, ses, yr, qn = (x.decode('cp1252') for x in s.groups()[1:5])
                        marks[-1][2] = f'{CODES[key]}/{pap}/{SESN[ses]}/{yr[2:]} Q{qn}'
                marks.sort(key=lambda z: -z[0])
                words = sorted(pp.extract_words(), key=lambda w: (round(w['top']), w['x0']))
                for w in words:
                    if w.get('fontname', '').endswith(('Helvetica', 'Helvetica-Bold')) and w['top'] < 30: continue
                    y = H - w['top']
                    owner = cur   # text above the first label on a page continues the previous question
                    for my, kind, lab in marks:
                        if y <= my: owner = lab if kind == 'q' else None
                    if owner: out.setdefault(owner, []).append(w['text'])
                for my, kind, lab in marks:
                    cur = lab if kind == 'q' else (None if kind == 'm' else cur)
    except Exception as e:
        return key, {}, f'{path}: {e!r}'[:200]
    return key, {k: ' '.join(v) for k, v in out.items()}, ''


if __name__ == '__main__':
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    keys = sys.argv[1:]
    jobs = [(t[1], HOST + y[1].replace('/', os.sep)) for t in lib['topicals'] if t[1] in keys for y in lib.get('years', {}).get(t[0], [])]
    jobs = [j for j in jobs if os.path.exists(j[1])]
    print(len(jobs), 'year files', flush=True)
    res = {k: {} for k in keys}; errs = []; n = 0
    with Pool(6) as p:
        for key, d, e in p.imap_unordered(one, jobs, chunksize=4):
            n += 1
            for k, v in d.items():
                if len(v) > len(res[key].get(k, '')): res[key][k] = v
            if e: errs.append(e)
            if n % 200 == 0: print(n, 'files', flush=True)
    for k, d in res.items():
        json.dump(d, open(os.path.join(HERE, f'texts_{k}.json'), 'w', encoding='utf8'), ensure_ascii=False)
        print(k, len(d), 'questions')
    print('errors', len(errs), errs[:5])
