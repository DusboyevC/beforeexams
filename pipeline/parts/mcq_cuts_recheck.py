"""Re-check only the questions a previous scan flagged (from cuts_progress.jsonl) with the current rules, and write
cuts_<key>.json. Use after making the rules stricter: a question the full scan did not flag cannot become flagged.
python mcq_cuts_recheck.py physics chemistry biology ig-physics ig-chemistry ig-biology"""
import json, os, sys
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
import mcq_cuts as C


def job(args):
    key, path, labs = args
    import mcqbuild as M
    M.KEY[0] = key
    out = {}
    try:
        pdf, items = M.read_items(path, M.P.CODE[key])
        for lab in labs:
            for i, (X, Y, W, H, mid, xo) in enumerate(items.get(lab, {}).get('blocks', [])):
                g = C.gap(lab, X, Y, W, H, mid, xo)
                if g: out.setdefault(lab, []).append([i] + g)
        pdf.close()
    except Exception as e:
        return key, out, repr(e)[:200]
    return key, out, ''


if __name__ == '__main__':
    keys = sys.argv[1:]
    first = {}
    for line in open(os.path.join(HERE, 'cuts_progress.jsonl'), encoding='utf8'):
        r = json.loads(line)
        if r['key'] in keys:
            for lab in r['d']: first.setdefault((r['key'], lab), r['path'])
    by = {}
    for (key, lab), path in first.items(): by.setdefault((key, path), []).append(lab)
    jobs = [(k, p, labs) for (k, p), labs in by.items()]
    print(len(first), 'flagged questions in', len(jobs), 'files', flush=True)
    res = {k: {} for k in keys}; errs = []
    with Pool(6, maxtasksperchild=40) as pool:
        for key, out, e in pool.imap_unordered(job, jobs):
            res[key].update(out)
            if e: errs.append(e)
    for k, d in res.items():
        json.dump(d, open(os.path.join(HERE, f'cuts_{k}.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=0)
        print(k, len(d), 'still flagged')
    print('errors', len(errs), errs[:3])
