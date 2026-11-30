"""Run partmark on every structured (not multiple choice) topical and year PDF of the given subjects, 6 at a time.
python partmark_all.py chemistry biology"""
import json, os, sys, time
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)

def one(job):
    key, topic, path = job
    import partmark
    try: return (partmark.mark(key, topic, path, path), path, '')
    except Exception as e: return (0, path, repr(e)[:200])

if __name__ == '__main__':
    import trends
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    jobs = []
    for t in lib['topicals']:
        if t[1] not in sys.argv[1:]:
            continue
        pm = os.path.join(ROOT, 'site', 'assets', 'pages', t[0] + '.json')   # multiple choice topicals have no parts
        if os.path.exists(pm) and any('x' in v.get('p', '') for v in json.load(open(pm)).values()):
            continue
        topic = trends.topic_of(t)
        paths = [t[8]] + [y[1] for y in lib.get('years', {}).get(t[0], [])]
        for p in paths:
            f = HOST + p.replace('/', os.sep)
            if os.path.exists(f): jobs.append((t[1], topic, f))
    print(len(jobs), 'PDFs', flush=True); t0 = time.time(); marked = files = 0; errs = []
    with Pool(6) as pool:
        for n, f, e in pool.imap_unordered(one, jobs, chunksize=2):
            files += 1; marked += n
            if e: errs.append((f, e))
            if files % 100 == 0: print(files, 'files', marked, 'questions marked', len(errs), 'errors', int(time.time() - t0), 's', flush=True)
    print('DONE', files, 'files', marked, 'questions marked', len(errs), 'errors', int(time.time() - t0), 's')
    for f, e in errs[:20]: print('ERR', f, e)
