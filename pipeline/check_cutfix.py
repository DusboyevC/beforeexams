"""Checks for the host files changed by the crop fix.  python check_cutfix.py <host list> [visual sample size]
1. integrity: every label (number, height, answer) still matches the original, and no old label is left;
2. verify_clean on a sample: nothing visible got lighter than the (fixed) original apart from the label row;
3. cutscan: crops still cutting text (only the ones the fixer reported and left alone should remain)."""
import multiprocessing, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import integrity, verify_clean, cutscan

if __name__ == '__main__':
    files = [l.strip() for l in open(sys.argv[1], encoding='utf8') if l.strip()]
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 150
    with multiprocessing.Pool(3) as pool:
        bad = [(f, r) for f, r in pool.imap_unordered(integrity.check, files, chunksize=4) if not r.startswith('ok')]
        for f, r in bad:
            print('INTEGRITY', f, r, flush=True)
        print('integrity:', len(files), 'files,', len(bad), 'problems', flush=True)
        pairs = [(f, verify_clean.original(f)) for f in files]
        pairs = [p for p in pairs if p[1]]
        random.seed(5); pairs = random.sample(pairs, min(n, len(pairs)))
        vbad = 0
        for f, r in pool.imap_unordered(verify_clean.compare, pairs):
            if isinstance(r, str) or r[0] > 30 or r[3] > 1.8:
                vbad += 1; print('VISUAL', f, r, flush=True)
        print('visual:', len(pairs), 'files compared,', vbad, 'problems', flush=True)
        cuts = 0
        for f, hits, err in pool.imap_unordered(cutscan.scan, files, chunksize=2):
            cuts += len(hits)
            if err:
                print('SCAN ERROR', f, err, flush=True)
        print('cuts left in these files:', cuts, flush=True)
