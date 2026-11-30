"""Mistake sentences per topic from er_comments/<key>.json, for writing tips.  python er_digest.py <key> [per topic]
Topics with the same name on different papers are merged; practical-paper comments are pooled under _practical."""
import collections, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
key = sys.argv[1]
per = int(sys.argv[2]) if len(sys.argv) > 2 else 9
d = json.load(open(os.path.join(HERE, 'er_comments', key + '.json'), encoding='utf8'))
L = json.load(open(os.path.join(os.path.dirname(HERE), 'site', 'assets', 'library.json'), encoding='utf8'))
subj = next(s for s in L['subjects'] if s['key'] == key)
groups = {str(g.get('component', g.get('c', ''))): g for g in subj.get('topicalGroups', [])} if isinstance(subj.get('topicalGroups'), list) else {}
base = lambda n: re.sub(r'\s*\(\d{4}(?:[–-]\d{4})?\)\s*$', '', n)
BAD = re.compile(r'did not|didn.t|failed|forg[oe]t|omit|confus|incorrect|wrong|common (?:error|mistake)|misconception|lost (?:the )?mark|instead of|rather than|often|frequently|careless|significant figure|not (?:able|clear)|mistak|misread|ignored|unable', re.I)
GENERIC = re.compile(r'^(?:Some|A few|Many|Most) (?:weaker )?candidates (?:omitted|gave an incorrect|did not give) (?:the )?units?\b', re.I)
pool, order = collections.defaultdict(list), []
practical_comps = {str(t[3]) for t in L['topicals'] if t[1] == key and re.search(r'practical', json.dumps(subj.get('topicalGroups', '')).lower()) and False}
for t in L['topicals']:
    if t[1] != key:
        continue
    name = base(t[5])
    if name not in order:
        order.append(name)
    for src, c in d.get(t[0], []):
        comp = src.split('/')[1]
        tag = '_practical' if comp[0] in ('5', '6') and key.startswith('ig-') and key not in ('ig-maths', 'ig-cs') or (comp[0] in ('3', '5') and key in ('physics', 'chemistry', 'biology')) else name
        pool[tag].append(c)
out = []
for name in order + ['_practical']:
    sents, seen = [], set()
    for c in pool.get(name, []):
        for s in re.split(r'(?<=[.!?])\s+', c):
            if 40 < len(s) < 280 and BAD.search(s) and not GENERIC.search(s):
                k = re.sub(r'\W+', '', s.lower())[:50]
                if k not in seen:
                    seen.add(k); sents.append((len(BAD.findall(s)), s))
    if not sents:
        continue
    sents.sort(key=lambda x: -x[0])
    out.append(f'## {name} | {len(pool.get(name, []))} comments')
    out += ['- ' + s for _, s in sents[:per if name != '_practical' else per + 4]]
open(os.path.join(HERE, 'er_comments', key + '_digest.md'), 'w', encoding='utf8').write('\n'.join(out))
print(key, len(out), 'lines', sum(len(x) for x in out), 'chars')
