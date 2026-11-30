"""Rebuild every multiple choice topic that holds a question mcq_cuts.py found cut off, into a staging folder, then check:
  - each rebuilt topic still has exactly the same questions as the live one
  - each fixed question, read back from the staged year files, no longer has anything cut off below it
python fix_cuts.py <stage dir> <key> ...   then install_stage.py <stage dir>"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)
import mcqbuild, trends, mcq_cuts
from run_fixes import is_mcq, jump_labels


def main(stage, keys):
    todo = []
    for key in keys:
        cuts = json.load(open(os.path.join(HERE, f'cuts_{key}.json'), encoding='utf8'))
        final = json.load(open(os.path.join(PIPE, 'als', 'final', key + '.json'), encoding='utf8'))
        for group, tps in final.items():
            if not is_mcq(key, group): continue
            for topic, qs in tps.items():
                if set(qs) & set(cuts): todo.append((key, group, topic, set(qs) & set(cuts)))
    print(len(todo), 'topics to rebuild', flush=True)
    for n, (key, group, topic, _) in enumerate(todo, 1):
        mcqbuild.main(key, group, topic, stage)
        if n % 10 == 0: print(n, 'rebuilt', flush=True)
    live = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    new = json.load(open(os.path.join(stage, 'assets', 'library.json'), encoding='utf8'))
    bad, still = 0, []
    for key, group, topic, fixed in todo:
        ents = [t for t in live['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
        before = set().union(*[jump_labels(os.path.join(ROOT, 'site', 'assets'), t[0], [y[0] for y in live['years'].get(t[0], [])]) for t in ents])
        after = set().union(*[jump_labels(os.path.join(stage, 'assets'), t[0], [y[0] for y in new['years'].get(t[0], [])]) for t in ents])
        if before != after:
            bad += 1; print('BAD', key, group, topic, '+', sorted(after - before)[:5], '-', sorted(before - after)[:5])
    # read the fixed questions back from the staged year files
    checked = set()
    for key, group, topic, fixed in todo:
        ents = [t for t in new['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
        mcqbuild.KEY[0] = key
        for t in ents:
            for y in new['years'].get(t[0], []):
                f = stage + y[1].replace('/', os.sep)
                if not os.path.exists(f): continue
                pdf, items = mcqbuild.read_items(f, mcqbuild.P.CODE[key])
                for lab in fixed - checked:
                    if lab in items:
                        checked.add(lab)
                        for X, Y, W, H, mid, xo in items[lab]['blocks']:
                            if mcq_cuts.gap(lab, X, Y, W, H, mid, xo): still.append(lab)
                pdf.close()
    print('topics', len(todo), 'question lists changed', bad, '| fixed questions checked', len(checked), 'still cut', len(still), sorted(set(still))[:20])


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
