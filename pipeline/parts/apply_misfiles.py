"""Correct questions filed under the wrong chapter in als/final/<key>.json (checked by hand, 2026-12-01).
A backup of each changed file is kept next to it as <key>.json.before-misfiles.   python apply_misfiles.py"""
import json, os, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); FINAL = os.path.join(os.path.dirname(HERE), 'als', 'final')

# (key, group, question, remove from, add to or None)
MOVES = [
    # feather falling in a vacuum: kinematics, not superposition
    ('physics', 'Paper 1', '9702/13/M/J/25 Q6', 'Superposition', 'Kinematics'),
    ('physics', 'Paper 1', '9702/12/M/J/24 Q5', 'Superposition', 'Kinematics'),
    # 2015 syllabus ecology (food chains, nitrogen cycle, fertilisers): no Paper 1 chapter in the current syllabus
    ('biology', 'Paper 1', '9700/11/O/N/15 Q40', 'Biological Molecules', None),
    ('biology', 'Paper 1', '9700/13/O/N/15 Q39', 'Biological Molecules', None),
    ('biology', 'Paper 1', '9700/13/O/N/15 Q40', 'Biological Molecules', None),
    ('biology', 'Paper 1', '9700/11/M/J/15 Q39', 'Biological Molecules', None),
    ('biology', 'Paper 1', '9700/11/M/J/15 Q40', 'Biological Molecules', None),
    ('biology', 'Paper 1', '9700/12/M/J/15 Q38', 'Biological Molecules', None),
    ('biology', 'Paper 1', '9700/13/M/J/15 Q38', 'Biological Molecules', None),
]

done = {}
for key, group, q, frm, to in MOVES:
    if key not in done:
        p = os.path.join(FINAL, key + '.json')
        if not os.path.exists(p + '.before-misfiles'): shutil.copy2(p, p + '.before-misfiles')
        done[key] = json.load(open(p, encoding='utf8'))
    g = done[key][group]
    if q in g[frm]: g[frm].remove(q)
    if to and q not in g[to]: g[to].append(q)
    print(key, q, frm, '->', to or '(removed)')
for key, data in done.items():
    json.dump(data, open(os.path.join(FINAL, key + '.json'), 'w', encoding='utf8'), ensure_ascii=False)   # same compact format as before
print('changed', len(MOVES), 'questions in', list(done))
