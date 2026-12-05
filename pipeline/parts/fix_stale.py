"""Rebuild every topic whose whole-topic PDF is out of date (stale_full.json) into a staging folder with mcqbuild.py, which
lays out the whole file and the year files from the same crops, read from the (correct) year files. Then check:
  - each rebuilt topic still has exactly the same questions as before
  - in the staged files, every question in the whole file crops the same page as in its year file
python fix_stale.py <stage dir>   then install_stage.py <stage dir>"""
import json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)
import mcqbuild, trends
from run_fixes import jump_labels
import stale_full as SF


def main(stage):
    stale = json.load(open(os.path.join(HERE, 'stale_full.json'), encoding='utf8'))
    live = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    T = {t[0]: t for t in live['topicals']}
    todo = sorted({(T[x['topical']][1], trends.group_of(T[x['topical']]), trends.topic_of(T[x['topical']])) for x in stale})
    print(len(todo), 'topics to rebuild', flush=True)
    t0 = time.time()
    for n, (key, group, topic) in enumerate(todo, 1):
        mcqbuild.main(key, group, topic, stage)
        print(f'{n}/{len(todo)} {key} | {topic} | {time.time() - t0:.0f}s', flush=True)
    new = json.load(open(os.path.join(stage, 'assets', 'library.json'), encoding='utf8'))
    changed, still = 0, []
    for key, group, topic in todo:
        ents = [t for t in live['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
        before = set().union(*[jump_labels(os.path.join(ROOT, 'site', 'assets'), t[0], [y[0] for y in live['years'].get(t[0], [])]) for t in ents])
        ents2 = [t for t in new['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
        after = set().union(*[jump_labels(os.path.join(stage, 'assets'), t[0], [y[0] for y in new['years'].get(t[0], [])]) for t in ents2])
        if before != after:
            changed += 1; print('QUESTIONS CHANGED', key, topic, '+', sorted(after - before)[:4], '-', sorted(before - after)[:4])
        for t in ents2:   # the staged whole file against the staged year files
            full = stage + t[8].replace('/', os.sep)
            if not os.path.exists(full): continue
            fc = SF.crops(full) or {}
            yc = {}
            for y in new['years'].get(t[0], []):
                f = stage + y[1].replace('/', os.sep)
                yc.update(SF.crops(f if os.path.exists(f) else SF.HOST + y[1].replace('/', os.sep)) or {})
            bad = [lab for lab in yc if [d for d, *_ in fc.get(lab, [])] != [d for d, *_ in yc[lab]]]
            if bad: still.append((t[0], t[5], len(bad), bad[:3]))
            SF._digest.clear()
    print('topics', len(todo), '| question lists changed', changed, '| whole files still different', len(still))
    for s in still[:20]: print('  STILL', s)


if __name__ == '__main__':
    main(sys.argv[1])
