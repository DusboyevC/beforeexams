"""Run partmark on the files a staged rebuild produced (stage/_src/built.json).  python partmark_stage.py STAGE"""
import json, os, sys
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)


def one(job):
    key, topic, path = job
    import partmark
    try: return (partmark.mark(key, topic, path, path), path, '')
    except Exception as e: return (0, path, repr(e)[:200])


if __name__ == '__main__':
    import trends
    stage = sys.argv[1]
    lib = json.load(open(os.path.join(stage, 'assets', 'library.json'), encoding='utf8'))
    by = {}
    for t in lib['topicals']:
        for p in [t[8]] + [y[1] for y in lib['years'].get(t[0], [])]:
            by[os.path.normcase(os.path.normpath(stage + p))] = t
    jobs = []
    for f in json.load(open(os.path.join(stage, '_src', 'built.json'), encoding='utf8')):
        t = by[os.path.normcase(os.path.normpath(f))]
        jobs.append((t[1], trends.topic_of(t), f))
    with Pool(6) as pool:
        res = pool.map(one, jobs)
    print(len(res), 'files,', sum(r[0] for r in res), 'questions marked,', sum(1 for r in res if r[2]), 'errors')
    for r in res:
        if r[2]: print('ERR', r[1], r[2])
