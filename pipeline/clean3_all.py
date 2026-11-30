"""Run clean3 on every topical PDF under a folder, 6 at a time. python clean2_all.py <folder>"""
import os, sys, time
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clean2, clean3

def one(f):
    try: return clean3.clean3(f) + (f, '')
    except Exception as e: return (0, 0, f, repr(e)[:200])

if __name__ == '__main__':
    fs = list(clean2.files([sys.argv[1]])); t = time.time()
    print(len(fs), 'topical PDFs', flush=True)
    done = tot = fail = 0; errs = []
    with Pool(6) as p:
        for c, x, f, e in p.imap_unordered(one, fs, chunksize=4):
            done += 1; tot += c; fail += x
            if e: errs.append((f, e))
            if done % 200 == 0: print(done, 'files', tot, 'clips', fail, 'failed', len(errs), 'errors', int(time.time() - t), 's', flush=True)
    print('DONE', done, 'files', tot, 'clips cleaned', fail, 'clip failures', len(errs), 'file errors', int(time.time() - t), 's')
    for f, e in errs[:30]: print('ERR', f, e)
