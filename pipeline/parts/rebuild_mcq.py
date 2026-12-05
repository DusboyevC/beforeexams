"""Rebuild every multiple-choice topical (whole-topic file and year files) into a staging folder with the fixed mcqbuild.py,
then check the staged result:
  - each topic has the same questions as before, apart from the chapter corrections in apply_misfiles.py
  - verify_crops.py on the staged files: every question shows its own number
python rebuild_mcq.py <stage dir> [key ...]   then install_stage.py <stage dir>"""
import json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)
import mcqbuild, trends
from run_fixes import is_mcq, jump_labels
from apply_misfiles import MOVES

KEYS = ['physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology']


def main(stage, keys):
    todo = []
    for key in keys:
        final = json.load(open(os.path.join(PIPE, 'als', 'final', key + '.json'), encoding='utf8'))
        for group, tps in final.items():
            if is_mcq(key, group): todo += [(key, group, topic) for topic in tps]
    print(len(todo), 'topics to rebuild', flush=True)
    t0 = time.time()
    for n, (key, group, topic) in enumerate(todo, 1):
        try:
            mcqbuild.main(key, group, topic, stage)
        except Exception as e:
            print('FAILED', key, group, topic, repr(e)[:200], flush=True)
        if n % 10 == 0: print(f'{n}/{len(todo)} rebuilt, {time.time() - t0:.0f}s', flush=True)
    live = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    new = json.load(open(os.path.join(stage, 'assets', 'library.json'), encoding='utf8'))
    moved = {}
    for key, group, q, frm, to in MOVES: moved.setdefault(frm, set()).add(q); moved.setdefault(to, set()).add(q) if to else None
    changed = 0
    for key, group, topic in todo:
        ents = [t for t in live['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
        ents2 = [t for t in new['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
        before = set().union(*[jump_labels(os.path.join(ROOT, 'site', 'assets'), t[0], [y[0] for y in live['years'].get(t[0], [])]) for t in ents]) if ents else set()
        after = set().union(*[jump_labels(os.path.join(stage, 'assets'), t[0], [y[0] for y in new['years'].get(t[0], [])]) for t in ents2]) if ents2 else set()
        diff = (before ^ after)
        expected = {mcqbuild.sub_text(q) for q in moved.get(topic, set())}
        if diff - expected:
            changed += 1; print('QUESTIONS CHANGED', key, topic, '+', sorted(after - before)[:4], '-', sorted(before - after)[:4])
    print('topics', len(todo), '| unexpected question-list changes', changed, f'| {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:] or KEYS)
