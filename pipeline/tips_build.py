"""Publish examiner tips: tips_src/<key>.json -> site/assets/tips/<key>.json, with how many examiner comments
each topic is based on (from er_comments/<key>.json).  python tips_build.py <key>"""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
key = sys.argv[1]
src = json.load(open(os.path.join(HERE, 'tips_src', key + '.json'), encoding='utf8'))
com = json.load(open(os.path.join(HERE, 'er_comments', key + '.json'), encoding='utf8'))
L = json.load(open(os.path.join(os.path.dirname(HERE), 'site', 'assets', 'library.json'), encoding='utf8'))
base = lambda n: re.sub(r'\s*\(\d{4}(?:[–-]\d{4})?\)\s*$', '', n)
counts, missing = {}, set()
for t in L['topicals']:
    if t[1] != key:
        continue
    n = base(t[5])
    counts[n] = counts.get(n, 0) + len(com.get(t[0], []))
    if n not in src:
        missing.add(n)
reports = sorted(f for f in os.listdir(os.path.join(HERE, 'er')) if f.startswith(L['subjects'][[s['key'] for s in L['subjects']].index(key)]['code']))
yrs = sorted({2000 + int(re.search(r'_[msw](\d\d)_', f)[1]) for f in reports})
out = {'years': f'{yrs[0]}–{yrs[-1]}', 'reports': len(reports), 'practical': src['_practical'],
       'tips': {k: v for k, v in src.items() if not k.startswith('_')}, 'n': counts}
os.makedirs(os.path.join(os.path.dirname(HERE), 'site', 'assets', 'tips'), exist_ok=True)
json.dump(out, open(os.path.join(os.path.dirname(HERE), 'site', 'assets', 'tips', key + '.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('topics with tips', len(out['tips']), 'missing', sorted(missing), out['years'], out['reports'], 'reports')
