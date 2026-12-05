"""Every multiple choice question once, with its text, official answer and where it sits, as input for writing explanations.
For each question label (e.g. 9702/12/M/J/25 Q3) the first topical year file that holds it gives the page and the crop
(the same area practice shows: from the line above down to the answer label), and pdfplumber reads the text inside it.
Diagrams are flagged (images, curves or many lines in the crop) so the writer looks at the picture for those.
python explain_extract.py [subject key ...]  ->  pipeline/explain/questions_<key>.jsonl"""
import json, os, sys, time
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
OUT = os.path.join(HERE, 'explain')
MCQ = ['physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology']


def crops(meta):
    """[(label, answer, page index, top, bottom)] in PDF points from the bottom, as practice.js questionsOf() does"""
    out, k = [], 0
    for i, ch in enumerate(meta.get('p', '')):
        if ch != 'x': continue
        top = 830
        for y in meta.get('s', {}).get(str(i), []):
            a = meta['a'][k] if k < len(meta['a']) else None; k += 1
            if a and a[2] in ('A', 'B', 'C', 'D'): out.append((a[1], a[2], i, top, y + 15))
            top = y - 3
    return out


def work(job):
    path, items = job
    import pdfplumber
    res = []
    try:
        pdf = pdfplumber.open(path)
    except Exception as e:
        return [dict(src=s, ans=a, error=str(e)[:80]) for s, a, *_ in items]
    for src, ans, i, top, bottom in items:
        try:
            pg = pdf.pages[i]; h = float(pg.height)
            box = (0, max(0, h - top), float(pg.width), min(h, h - bottom))
            c = pg.within_bbox(box)
            text = (c.extract_text() or '').strip()
            diagram = bool(c.images) or len(c.curves) > 2 or len(c.lines) + len(c.rects) > 12
            res.append(dict(src=src, ans=ans, text=text, file=path[len(HOST):].replace(os.sep, '/'), page=i + 1, top=top, bottom=bottom, diagram=diagram))
        except Exception as e:
            res.append(dict(src=src, ans=ans, error=str(e)[:80]))
    pdf.close()
    return res


def main(keys):
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    os.makedirs(OUT, exist_ok=True)
    for key in keys:
        seen, byfile = set(), {}
        for t in lib['topicals']:
            if t[1] != key: continue
            pm = os.path.join(ROOT, 'site', 'assets', 'pages', t[0] + '.json')
            if not os.path.exists(pm): continue
            years = {str(y[0]): y[1] for y in lib['years'].get(t[0], [])}
            for y, meta in json.load(open(pm, encoding='utf8')).items():
                if 'x' not in meta.get('p', '') or y not in years: continue
                path = HOST + years[y].replace('/', os.sep)
                for c in crops(meta):
                    if c[0] in seen: continue
                    seen.add(c[0]); byfile.setdefault(path, []).append(c)
        jobs = list(byfile.items())
        t0 = time.time(); rows = []
        with Pool(max(1, (os.cpu_count() or 4) - 2)) as pool:
            for r in pool.imap_unordered(work, jobs, chunksize=2): rows += r
        rows.sort(key=lambda r: r['src'])
        with open(os.path.join(OUT, f'questions_{key}.jsonl'), 'w', encoding='utf8') as f:
            for r in rows: f.write(json.dumps(r, ensure_ascii=False) + '\n')
        err = sum(1 for r in rows if 'error' in r); dia = sum(1 for r in rows if r.get('diagram'))
        print(f'{key}: {len(rows)} questions, {dia} with diagrams, {err} errors, {time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    main([k for k in sys.argv[1:] if k in MCQ] or MCQ)
